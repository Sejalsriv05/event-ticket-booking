import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import { Application } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { createDatabase } from '../../src/db/database';

export interface TestContext {
  app: Application;
  db: Database.Database;
  cleanup: () => void;
}

export function createTestContext(): TestContext {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = createDatabase(dbPath);
  const app = createApp(db);

  return {
    app,
    db,
    cleanup: () => {
      db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

export async function createAdminAndToken(
  app: Application,
  db: Database.Database,
  email = 'admin@test.com',
  password = 'AdminPassword1!'
): Promise<string> {
  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
  ).run('Test Admin', email, hash, 'admin');

  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token as string;
}

export async function createUserAndToken(
  app: Application,
  email = 'user@test.com',
  password = 'UserPassword1!',
  name = 'Test User'
): Promise<{ token: string; userId: number }> {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  return {
    token: res.body.token as string,
    userId: res.body.user.id as number,
  };
}
