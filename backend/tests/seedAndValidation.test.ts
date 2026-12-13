import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/db/database';
import {
  createAdminAndToken,
  createTestContext,
  createUserAndToken,
  TestContext,
} from './helpers/testApp';

describe('Database Seeding & Edge Case Guards', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  afterEach(() => {
    ctx.cleanup();
  });

  it('GET /api/health returns ok status', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('seedDatabase idempotently seeds default admin and sample upcoming events', async () => {
    seedDatabase(ctx.db);
    seedDatabase(ctx.db);

    const admins = ctx.db
      .prepare("SELECT * FROM users WHERE role = 'admin'")
      .all();
    const events = ctx.db.prepare('SELECT * FROM events').all();

    expect(admins).toHaveLength(1);
    expect(events.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects malformed IDs and non-existent resources cleanly', async () => {
    const adminToken = await createAdminAndToken(ctx.app, ctx.db);
    const { token: userToken } = await createUserAndToken(ctx.app);

    const badEventId = await request(ctx.app)
      .post('/api/events/abc/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(badEventId.status).toBe(400);

    const badBookingId = await request(ctx.app)
      .post('/api/bookings/0/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badBookingId.status).toBe(400);

    const missingBooking = await request(ctx.app)
      .post('/api/bookings/9999/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(missingBooking.status).toBe(404);

    const missingUpdate = await request(ctx.app)
      .put('/api/events/9999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Nope' });
    expect(missingUpdate.status).toBe(404);

    const missingDelete = await request(ctx.app)
      .delete('/api/events/9999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(missingDelete.status).toBe(404);

    const missingAddSeats = await request(ctx.app)
      .post('/api/events/9999/add-seats')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 10 });
    expect(missingAddSeats.status).toBe(404);
  });
});
