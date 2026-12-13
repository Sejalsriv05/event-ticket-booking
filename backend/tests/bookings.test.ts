import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createAdminAndToken,
  createTestContext,
  createUserAndToken,
  TestContext,
} from './helpers/testApp';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

describe('Bookings & Seat Management API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let upcomingEventId: number;
  let pastEventId: number;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = await createAdminAndToken(ctx.app, ctx.db);
    const user1 = await createUserAndToken(ctx.app, 'alice@test.com', 'Password123!', 'Alice');
    const user2 = await createUserAndToken(ctx.app, 'bob@test.com', 'Password123!', 'Bob');
    userToken = user1.token;
    otherUserToken = user2.token;

    const upcomingRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'BOOK-01',
        name: 'Future Concert',
        venue: 'Grand Hall',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 50,
        seatsAvailable: 10,
      });
    upcomingEventId = upcomingRes.body.event.id;

    const pastRes = await request(ctx.app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: 'PAST-01',
        name: 'Started Event',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: pastIso(2),
        ticketPrice: 30,
        seatsAvailable: 10,
      });
    pastEventId = pastRes.body.event.id;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, decrements seatsAvailable, and snapshots totalPrice', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        eventId: upcomingEventId,
        tickets: 3,
        totalPrice: 150,
        status: 'confirmed',
      });
      expect(bookRes.body.booking.bookedAt).toBeTypeOf('string');
      expect(bookRes.body.event.seatsAvailable).toBe(7);

      // Updating event ticketPrice later must not mutate historical booking totalPrice
      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 90 });

      const myBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings).toHaveLength(1);
      expect(myBookings.body.bookings[0].totalPrice).toBe(150);
    });

    it('rejects invalid ticket counts (0, negative, decimal, non-number, or exceeding seatsAvailable) without modifying seats', async () => {
      const invalidPayloads = [
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        {},
        { tickets: 11 },
      ];

      for (const payload of invalidPayloads) {
        const res = await request(ctx.app)
          .post(`/api/events/${upcomingEventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const eventsRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      const event = eventsRes.body.events.find((e: { id: number }) => e.id === upcomingEventId);
      expect(event.seatsAvailable).toBe(10);
    });

    it('rejects booking a past or already-started event', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);
    });

    it('returns 404 when booking a non-existent event', async () => {
      const res = await request(ctx.app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows admin to add seats and forbids non-admin users', async () => {
      const userAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(userAttempt.status).toBe(403);

      const badAmount = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badAmount.status).toBe(400);

      const adminAttempt = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(adminAttempt.status).toBe(200);
      expect(adminAttempt.body.event.seatsAvailable).toBe(60);
    });
  });

  describe('GET /api/bookings/me & POST /api/bookings/:id/cancel', () => {
    it('lists only the authenticated user bookings with event details', async () => {
      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${otherUserToken}`)
        .send({ tickets: 4 });

      const aliceBookings = await request(ctx.app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(aliceBookings.status).toBe(200);
      expect(aliceBookings.body.bookings).toHaveLength(1);
      expect(aliceBookings.body.bookings[0]).toMatchObject({
        tickets: 2,
        totalPrice: 100,
        status: 'confirmed',
        event: {
          eventCode: 'BOOK-01',
          name: 'Future Concert',
          venue: 'Grand Hall',
        },
      });
    });

    it('cancels a booking, restores seats, and rejects cancelling twice', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');
      expect(cancelRes.body.event.seatsAvailable).toBe(10);

      const secondCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(secondCancel.status).toBe(400);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);
    });

    it('prevents cancelling another user booking (403)', async () => {
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      const otherCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);
      expect(otherCancel.status).toBe(403);

      const adminCancel = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminCancel.status).toBe(403);
    });

    it('prevents cancelling a booking after the event has started', async () => {
      // Book an event first, then move its dateTime into the past to simulate event start
      const bookRes = await request(ctx.app)
        .post(`/api/events/${upcomingEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id;

      await request(ctx.app)
        .put(`/api/events/${upcomingEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: pastIso(1) });

      const cancelRes = await request(ctx.app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(cancelRes.status).toBe(400);
      expect(cancelRes.body.error).toMatch(/started|past/i);
    });
  });
});
