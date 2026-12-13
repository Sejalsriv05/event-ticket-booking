import { AppError } from '../errors/AppError';
import {
  CreateEventData,
  EventRepository,
  EventSearchFilters,
} from '../repositories/eventRepository';
import { EventDto } from '../types/models';
import {
  requireNonEmptyString,
  requireNonNegativeInt,
  requireNonNegativeNumber,
  requirePositiveInt,
  requireValidIsoDate,
} from '../utils/validation';

/**
 * Business logic for creating, updating, deleting, listing, and searching events.
 */
export class EventService {
  constructor(private readonly eventRepo: EventRepository) {}

  listEvents(includePast = false): EventDto[] {
    return this.eventRepo.listUpcoming(includePast).map((r) => this.eventRepo.toDto(r));
  }

  searchEvents(rawQuery: Record<string, unknown>): EventDto[] {
    const filters: EventSearchFilters = {
      includePast: rawQuery.includePast === 'true',
    };

    if (typeof rawQuery.q === 'string' && rawQuery.q.trim()) {
      filters.q = rawQuery.q.trim();
    }
    if (typeof rawQuery.name === 'string' && rawQuery.name.trim()) {
      filters.name = rawQuery.name.trim();
    }
    if (typeof rawQuery.venue === 'string' && rawQuery.venue.trim()) {
      filters.venue = rawQuery.venue.trim();
    }
    if (typeof rawQuery.category === 'string' && rawQuery.category.trim()) {
      filters.category = rawQuery.category.trim();
    }
    if (typeof rawQuery.startDate === 'string' && rawQuery.startDate.trim()) {
      filters.startDate = requireValidIsoDate(rawQuery.startDate, 'startDate');
    }
    if (typeof rawQuery.endDate === 'string' && rawQuery.endDate.trim()) {
      filters.endDate = requireValidIsoDate(rawQuery.endDate, 'endDate');
    }
    if (rawQuery.minPrice !== undefined && rawQuery.minPrice !== '') {
      const min = Number(rawQuery.minPrice);
      filters.minPrice = requireNonNegativeNumber(min, 'minPrice');
    }
    if (rawQuery.maxPrice !== undefined && rawQuery.maxPrice !== '') {
      const max = Number(rawQuery.maxPrice);
      filters.maxPrice = requireNonNegativeNumber(max, 'maxPrice');
    }

    return this.eventRepo.search(filters).map((r) => this.eventRepo.toDto(r));
  }

  createEvent(input: Record<string, unknown>): EventDto {
    const data = this.validateEventPayload(input);

    const existing = this.eventRepo.findByCode(data.eventCode);
    if (existing) {
      throw new AppError(`Event code "${data.eventCode}" already exists`, 409);
    }

    const created = this.eventRepo.create(data);
    return this.eventRepo.toDto(created);
  }

  updateEvent(id: number, input: Record<string, unknown>): EventDto {
    const existing = this.eventRepo.findById(id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const merged: Record<string, unknown> = {
      eventCode: input.eventCode ?? existing.event_code,
      name: input.name ?? existing.name,
      venue: input.venue ?? existing.venue,
      category: input.category ?? existing.category,
      dateTime: input.dateTime ?? existing.date_time,
      ticketPrice: input.ticketPrice ?? existing.ticket_price,
      seatsAvailable: input.seatsAvailable ?? existing.seats_available,
    };

    const data = this.validateEventPayload(merged);

    const codeOwner = this.eventRepo.findByCode(data.eventCode);
    if (codeOwner && codeOwner.id !== id) {
      throw new AppError(`Event code "${data.eventCode}" already exists`, 409);
    }

    const updated = this.eventRepo.update(id, data);
    return this.eventRepo.toDto(updated);
  }

  deleteEvent(id: number): void {
    const deleted = this.eventRepo.delete(id);
    if (!deleted) {
      throw new AppError('Event not found', 404);
    }
  }

  addSeats(id: number, rawSeats: unknown): EventDto {
    const seats = requirePositiveInt(rawSeats, 'seats');
    const updated = this.eventRepo.addSeats(id, seats);
    if (!updated) {
      throw new AppError('Event not found', 404);
    }
    return this.eventRepo.toDto(updated);
  }

  private validateEventPayload(input: Record<string, unknown>): CreateEventData {
    const eventCode = requireNonEmptyString(input.eventCode, 'eventCode');
    const name = requireNonEmptyString(input.name, 'name');
    const venue = requireNonEmptyString(input.venue, 'venue');
    const category = requireNonEmptyString(input.category, 'category').toLowerCase();
    const dateTime = requireValidIsoDate(input.dateTime, 'dateTime');
    const ticketPrice = requireNonNegativeNumber(input.ticketPrice, 'ticketPrice');
    const seatsAvailable = requireNonNegativeInt(input.seatsAvailable, 'seatsAvailable');

    return {
      eventCode,
      name,
      venue,
      category,
      dateTime,
      ticketPrice,
      seatsAvailable,
    };
  }
}
