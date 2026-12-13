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

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Events API', () => {
  let ctx: TestContext;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    ctx = createTestContext();
    adminToken = await createAdminAndToken(ctx.app, ctx.db);
    const user = await createUserAndToken(ctx.app);
    userToken = user.token;
  });

  afterEach(() => {
    ctx.cleanup();
  });

  describe('Authorization & Creation (POST /api/events)', () => {
    it('allows an admin to create a new event', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'CONF-101',
          name: 'TypeScript Summit',
          venue: 'Convention Center',
          category: 'conference',
          dateTime: futureIso(10),
          ticketPrice: 120,
          seatsAvailable: 50,
        });

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: 'CONF-101',
        name: 'TypeScript Summit',
        venue: 'Convention Center',
        category: 'conference',
        ticketPrice: 120,
        seatsAvailable: 50,
      });
      expect(res.body.event.id).toBeTypeOf('number');
    });

    it('forbids non-admin users from creating events (403)', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CONF-102',
          name: 'Unauthorized Event',
          venue: 'Main Hall',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 20,
        });

      expect(res.status).toBe(403);
    });

    it('rejects unauthenticated requests (401)', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(401);
    });

    it('enforces unique eventCode when creating an event', async () => {
      await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQ-01',
          name: 'First Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: futureIso(4),
          ticketPrice: 40,
          seatsAvailable: 100,
        });

      const dup = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'UNIQ-01',
          name: 'Duplicate Code Event',
          venue: 'Hall B',
          category: 'concert',
          dateTime: futureIso(6),
          ticketPrice: 60,
          seatsAvailable: 80,
        });

      expect(dup.status).toBe(409);
      expect(dup.body.error).toMatch(/event code/i);
    });
  });

  describe('Listing & Searching Events', () => {
    beforeEach(async () => {
      const events = [
        {
          eventCode: 'ROCK-01',
          name: 'Neon Rock Night',
          venue: 'Red Rocks Arena',
          category: 'concert',
          dateTime: futureIso(15),
          ticketPrice: 80,
          seatsAvailable: 100,
        },
        {
          eventCode: 'TECH-01',
          name: 'AI Builders Conf',
          venue: 'Moscone Center',
          category: 'conference',
          dateTime: futureIso(5),
          ticketPrice: 200,
          seatsAvailable: 40,
        },
        {
          eventCode: 'PLAY-01',
          name: 'Hamlet Modern',
          venue: 'Lyric Theatre',
          category: 'theatre',
          dateTime: futureIso(25),
          ticketPrice: 45,
          seatsAvailable: 30,
        },
        {
          eventCode: 'PAST-01',
          name: 'Yesterday Jazz',
          venue: 'Blue Note',
          category: 'concert',
          dateTime: pastIso(2),
          ticketPrice: 30,
          seatsAvailable: 10,
        },
      ];

      for (const ev of events) {
        await request(ctx.app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(ev);
      }
    });

    it('GET /api/events returns only upcoming events sorted by dateTime ascending', async () => {
      const res = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(3);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'TECH-01',
        'ROCK-01',
        'PLAY-01',
      ]);
    });

    it('GET /api/events/search filters by name, venue, category, date range, and price range', async () => {
      const byCategory = await request(ctx.app)
        .get('/api/events/search?category=concert')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events).toHaveLength(1);
      expect(byCategory.body.events[0].eventCode).toBe('ROCK-01');

      const byNameAndVenue = await request(ctx.app)
        .get('/api/events/search?name=Hamlet&venue=Lyric')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byNameAndVenue.status).toBe(200);
      expect(byNameAndVenue.body.events).toHaveLength(1);
      expect(byNameAndVenue.body.events[0].eventCode).toBe('PLAY-01');

      const byPriceRange = await request(ctx.app)
        .get('/api/events/search?minPrice=50&maxPrice=150')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byPriceRange.status).toBe(200);
      expect(byPriceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'ROCK-01',
      ]);

      const start = futureIso(10);
      const end = futureIso(20);
      const byDateRange = await request(ctx.app)
        .get(`/api/events/search?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'ROCK-01',
      ]);
    });
  });

  describe('Updating & Deleting Events (PUT / DELETE /api/events/:id)', () => {
    it('allows admin to update an event and rejects duplicate eventCode on update', async () => {
      const ev1 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EV-001',
          name: 'Event One',
          venue: 'Venue 1',
          category: 'sports',
          dateTime: futureIso(8),
          ticketPrice: 55,
          seatsAvailable: 100,
        });

      const ev2 = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EV-002',
          name: 'Event Two',
          venue: 'Venue 2',
          category: 'sports',
          dateTime: futureIso(9),
          ticketPrice: 75,
          seatsAvailable: 100,
        });

      const id1 = ev1.body.event.id;
      const id2 = ev2.body.event.id;

      // Updating own code to same value succeeds
      const okUpdate = await request(ctx.app)
        .put(`/api/events/${id1}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EV-001',
          name: 'Event One Updated',
          ticketPrice: 60,
        });
      expect(okUpdate.status).toBe(200);
      expect(okUpdate.body.event.name).toBe('Event One Updated');
      expect(okUpdate.body.event.ticketPrice).toBe(60);

      // Updating to another event's code is rejected
      const conflictUpdate = await request(ctx.app)
        .put(`/api/events/${id2}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EV-001' });
      expect(conflictUpdate.status).toBe(409);
    });

    it('allows admin to delete an event and forbids non-admin', async () => {
      const created = await request(ctx.app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-01',
          name: 'Deletable Event',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureIso(12),
          ticketPrice: 25,
          seatsAvailable: 10,
        });

      const eventId = created.body.event.id;

      const userDel = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDel.status).toBe(403);

      const adminDel = await request(ctx.app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDel.status).toBe(200);

      const listRes = await request(ctx.app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.body.events).toHaveLength(0);
    });
  });
});
