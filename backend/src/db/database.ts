import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';

/**
 * Opens (or creates) a file-backed SQLite database, enforces foreign keys,
 * and initializes the core schema.
 */
export function createDatabase(dbPath: string): Database.Database {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL,
      date_time TEXT NOT NULL,
      ticket_price REAL NOT NULL CHECK (ticket_price >= 0),
      seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      tickets INTEGER NOT NULL CHECK (tickets >= 1),
      total_price REAL NOT NULL CHECK (total_price >= 0),
      booked_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_events_date_time ON events(date_time);
    CREATE INDEX IF NOT EXISTS idx_events_category ON events(category);
    CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings(user_id);
  `);

  return db;
}

/**
 * Idempotently seeds a default admin user and sample upcoming events
 * when the database is freshly initialized.
 */
export function seedDatabase(db: Database.Database): void {
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@eventhub.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const adminName = process.env.ADMIN_NAME || 'System Admin';

  const existingAdmin = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(adminEmail) as { id: number } | undefined;

  if (!existingAdmin) {
    const hash = bcrypt.hashSync(adminPassword, 10);
    db.prepare(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)'
    ).run(adminName, adminEmail, hash, 'admin');
  }

  const eventCount = db.prepare('SELECT COUNT(*) as count FROM events').get() as {
    count: number;
  };

  if (eventCount.count === 0) {
    const now = Date.now();
    const daysFromNow = (days: number) =>
      new Date(now + days * 24 * 60 * 60 * 1000).toISOString();

    const insertEvent = db.prepare(`
      INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const seedEvents = [
      ['CONF-2026-01', 'Cloud Native Summit 2026', 'Moscone West, San Francisco', 'conference', daysFromNow(14), 149.0, 120],
      ['CONC-2026-02', 'Midnight Synthwave Live', 'Red Rocks Amphitheatre, Denver', 'concert', daysFromNow(21), 79.5, 85],
      ['SPRT-2026-03', 'Metro City Championship Finals', 'Apex Arena, Chicago', 'sports', daysFromNow(30), 95.0, 200],
      ['THTR-2026-04', 'The Glass Horizon', 'Royal Lyric Theatre, New York', 'theatre', daysFromNow(10), 65.0, 40],
      ['CONC-2026-05', 'Acoustic Unplugged Evening', 'Blue Note Hall, Austin', 'concert', daysFromNow(7), 45.0, 0],
    ];

    const tx = db.transaction(() => {
      for (const ev of seedEvents) {
        insertEvent.run(...ev);
      }
    });
    tx();
  }
}
