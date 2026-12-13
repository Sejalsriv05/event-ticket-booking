import Database from 'better-sqlite3';
import { EventDto, EventRecord } from '../types/models';

export interface CreateEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface EventSearchFilters {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

/**
 * Data access layer for event records and search queries.
 */
export class EventRepository {
  constructor(private readonly db: Database.Database) {}

  findById(id: number): EventRecord | undefined {
    return this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(id) as EventRecord | undefined;
  }

  findByCode(eventCode: string): EventRecord | undefined {
    return this.db
      .prepare('SELECT * FROM events WHERE LOWER(event_code) = LOWER(?)')
      .get(eventCode) as EventRecord | undefined;
  }

  listUpcoming(includePast = false, nowIso = new Date().toISOString()): EventRecord[] {
    if (includePast) {
      return this.db
        .prepare('SELECT * FROM events ORDER BY date_time ASC')
        .all() as EventRecord[];
    }
    return this.db
      .prepare('SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC')
      .all(nowIso) as EventRecord[];
  }

  search(filters: EventSearchFilters, nowIso = new Date().toISOString()): EventRecord[] {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filters.includePast) {
      conditions.push('date_time > ?');
      params.push(nowIso);
    }
    if (filters.q) {
      conditions.push(
        '(LOWER(name) LIKE LOWER(?) OR LOWER(venue) LIKE LOWER(?) OR LOWER(event_code) LIKE LOWER(?))'
      );
      const pattern = `%${filters.q}%`;
      params.push(pattern, pattern, pattern);
    }
    if (filters.name) {
      conditions.push('LOWER(name) LIKE LOWER(?)');
      params.push(`%${filters.name}%`);
    }
    if (filters.venue) {
      conditions.push('LOWER(venue) LIKE LOWER(?)');
      params.push(`%${filters.venue}%`);
    }
    if (filters.category) {
      conditions.push('LOWER(category) = LOWER(?)');
      params.push(filters.category);
    }
    if (filters.startDate) {
      conditions.push('date_time >= ?');
      params.push(filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('date_time <= ?');
      params.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(filters.maxPrice);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM events ${whereClause} ORDER BY date_time ASC`;
    return this.db.prepare(sql).all(...params) as EventRecord[];
  }

  create(data: CreateEventData): EventRecord {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.eventCode,
        data.name,
        data.venue,
        data.category,
        data.dateTime,
        data.ticketPrice,
        data.seatsAvailable,
        now,
        now
      );

    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, data: CreateEventData): EventRecord {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE events
         SET event_code = ?, name = ?, venue = ?, category = ?, date_time = ?, ticket_price = ?, seats_available = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        data.eventCode,
        data.name,
        data.venue,
        data.category,
        data.dateTime,
        data.ticketPrice,
        data.seatsAvailable,
        now,
        id
      );

    return this.findById(id)!;
  }

  delete(id: number): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return result.changes > 0;
  }

  addSeats(id: number, seats: number): EventRecord | undefined {
    const now = new Date().toISOString();
    const result = this.db
      .prepare(
        'UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?'
      )
      .run(seats, now, id);
    if (result.changes === 0) {
      return undefined;
    }
    return this.findById(id);
  }

  toDto(record: EventRecord): EventDto {
    return {
      id: record.id,
      eventCode: record.event_code,
      name: record.name,
      venue: record.venue,
      category: record.category,
      dateTime: record.date_time,
      ticketPrice: record.ticket_price,
      seatsAvailable: record.seats_available,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    };
  }
}
