import Database from 'better-sqlite3';
import { AppError } from '../errors/AppError';
import { BookingDto, BookingRecord, EventDto, EventRecord } from '../types/models';
import { EventRepository } from './eventRepository';

interface BookingWithEventRow extends BookingRecord {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_date_time: string;
  event_ticket_price: number;
}

/**
 * Data access layer for ticket bookings, using atomic SQLite transactions
 * so seat availability and booking state never drift out of sync.
 */
export class BookingRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly eventRepo: EventRepository
  ) {}

  findByUserId(userId: number): BookingDto[] {
    const rows = this.db
      .prepare(
        `SELECT
           b.*,
           e.event_code,
           e.name AS event_name,
           e.venue AS event_venue,
           e.category AS event_category,
           e.date_time AS event_date_time,
           e.ticket_price AS event_ticket_price
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`
      )
      .all(userId) as BookingWithEventRow[];

    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      eventId: row.event_id,
      tickets: row.tickets,
      totalPrice: row.total_price,
      bookedAt: row.booked_at,
      status: row.status,
      event: {
        id: row.event_id,
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        dateTime: row.event_date_time,
        ticketPrice: row.event_ticket_price,
      },
    }));
  }

  bookAtomic(
    userId: number,
    eventId: number,
    tickets: number,
    nowIso = new Date().toISOString()
  ): { booking: BookingDto; event: EventDto } {
    const tx = this.db.transaction(() => {
      const event = this.db
        .prepare('SELECT * FROM events WHERE id = ?')
        .get(eventId) as EventRecord | undefined;

      if (!event) {
        throw new AppError('Event not found', 404);
      }
      if (new Date(event.date_time).getTime() <= new Date(nowIso).getTime()) {
        throw new AppError('Cannot book tickets for a past or already started event', 400);
      }

      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available - ?, updated_at = ?
           WHERE id = ? AND seats_available >= ?`
        )
        .run(tickets, nowIso, eventId, tickets);

      if (updateResult.changes === 0) {
        throw new AppError(
          `Not enough seats available (requested ${tickets}, available ${event.seats_available})`,
          400
        );
      }

      const totalPrice = Number((event.ticket_price * tickets).toFixed(2));
      const insertResult = this.db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status)
           VALUES (?, ?, ?, ?, ?, 'confirmed')`
        )
        .run(userId, eventId, tickets, totalPrice, nowIso);

      const bookingId = Number(insertResult.lastInsertRowid);
      const updatedEvent = this.eventRepo.findById(eventId)!;

      return {
        booking: {
          id: bookingId,
          userId,
          eventId,
          tickets,
          totalPrice,
          bookedAt: nowIso,
          status: 'confirmed' as const,
        },
        event: this.eventRepo.toDto(updatedEvent),
      };
    });

    return tx();
  }

  cancelAtomic(
    userId: number,
    bookingId: number,
    nowIso = new Date().toISOString()
  ): { booking: BookingDto; event: EventDto } {
    const tx = this.db.transaction(() => {
      const booking = this.db
        .prepare('SELECT * FROM bookings WHERE id = ?')
        .get(bookingId) as BookingRecord | undefined;

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }
      if (booking.user_id !== userId) {
        throw new AppError('Only the user who made this booking can cancel it', 403);
      }
      if (booking.status === 'cancelled') {
        throw new AppError('Booking is already cancelled', 400);
      }

      const event = this.eventRepo.findById(booking.event_id);
      if (!event) {
        throw new AppError('Associated event not found', 404);
      }
      if (new Date(event.date_time).getTime() <= new Date(nowIso).getTime()) {
        throw new AppError('Cannot cancel a booking after the event has started', 400);
      }

      this.db
        .prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?")
        .run(bookingId);

      this.db
        .prepare(
          'UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?'
        )
        .run(booking.tickets, nowIso, event.id);

      const updatedEvent = this.eventRepo.findById(event.id)!;

      return {
        booking: {
          id: booking.id,
          userId: booking.user_id,
          eventId: booking.event_id,
          tickets: booking.tickets,
          totalPrice: booking.total_price,
          bookedAt: booking.booked_at,
          status: 'cancelled' as const,
        },
        event: this.eventRepo.toDto(updatedEvent),
      };
    });

    return tx();
  }
}
