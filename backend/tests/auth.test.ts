import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createDatabase } from '../src/db/database';

describe('Authentication API', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-auth-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  function setupApp() {
    const db = createDatabase(dbPath);
    const app = createApp(db);
    return { app, db };
  }

  describe('POST /api/auth/register', () => {
    it('registers a new user with hashed password and returns a JWT token', async () => {
      const { app, db } = setupApp();

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTypeOf('string');
      expect(res.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();

      const row = db
        .prepare('SELECT password_hash, role FROM users WHERE email = ?')
        .get('alice@example.com') as { password_hash: string; role: string } | undefined;
      expect(row).toBeDefined();
      expect(row?.password_hash).not.toBe('Password123!');
      expect(row?.role).toBe('user');
      db.close();
    });

    it('rejects duplicate email registration with 409 Conflict', async () => {
      const { app, db } = setupApp();

      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123!',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password123!',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error).toMatch(/already registered/i);
      db.close();
    });

    it('rejects invalid input (short password, invalid email, missing name) with 400', async () => {
      const { app, db } = setupApp();

      const badEmail = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'not-an-email',
        password: 'Password123!',
      });
      expect(badEmail.status).toBe(400);

      const shortPwd = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: '123',
      });
      expect(shortPwd.status).toBe(400);

      const missingName = await request(app).post('/api/auth/register').send({
        name: ' ',
        email: 'bob@example.com',
        password: 'Password123!',
      });
      expect(missingName.status).toBe(400);
      db.close();
    });

    it('never allows self-assigning admin role during public registration', async () => {
      const { app, db } = setupApp();

      const res = await request(app).post('/api/auth/register').send({
        name: 'Mallory',
        email: 'mallory@example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');
      db.close();
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in an existing user with valid credentials and returns JWT', async () => {
      const { app, db } = setupApp();

      await request(app).post('/api/auth/register').send({
        name: 'Charlie',
        email: 'charlie@example.com',
        password: 'SecretPassword1',
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'charlie@example.com',
        password: 'SecretPassword1',
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.token).toBeTypeOf('string');
      expect(loginRes.body.user).toMatchObject({
        name: 'Charlie',
        email: 'charlie@example.com',
        role: 'user',
      });
      db.close();
    });

    it('rejects wrong password or unknown email with 401', async () => {
      const { app, db } = setupApp();

      await request(app).post('/api/auth/register').send({
        name: 'Charlie',
        email: 'charlie@example.com',
        password: 'SecretPassword1',
      });

      const wrongPwd = await request(app).post('/api/auth/login').send({
        email: 'charlie@example.com',
        password: 'WrongPassword',
      });
      expect(wrongPwd.status).toBe(401);

      const unknownUser = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'SecretPassword1',
      });
      expect(unknownUser.status).toBe(401);
      db.close();
    });
  });

  describe('Protected profile check GET /api/auth/me', () => {
    it('requires a valid bearer token', async () => {
      const { app, db } = setupApp();

      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      const invalid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(invalid.status).toBe(401);

      const reg = await request(app).post('/api/auth/register').send({
        name: 'Dana',
        email: 'dana@example.com',
        password: 'Password123!',
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.token}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        name: 'Dana',
        email: 'dana@example.com',
        role: 'user',
      });
      db.close();
    });
  });
});
