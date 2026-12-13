import { BookingRepository } from '../repositories/bookingRepository';
import { BookingDto, EventDto } from '../types/models';
import { requirePositiveInt } from '../utils/validation';

/**
 * Business logic for ticket reservations, user booking history, and cancellations.
 */
export class BookingService {
  constructor(private readonly bookingRepo: BookingRepository) {}

  bookTickets(
    userId: number,
    eventId: number,
    rawTickets: unknown
  ): { booking: BookingDto; event: EventDto } {
    const tickets = requirePositiveInt(rawTickets, 'tickets');
    return this.bookingRepo.bookAtomic(userId, eventId, tickets);
  }

  getMyBookings(userId: number): BookingDto[] {
    return this.bookingRepo.findByUserId(userId);
  }

  cancelBooking(
    userId: number,
    bookingId: number
  ): { booking: BookingDto; event: EventDto } {
    return this.bookingRepo.cancelAtomic(userId, bookingId);
  }
}
