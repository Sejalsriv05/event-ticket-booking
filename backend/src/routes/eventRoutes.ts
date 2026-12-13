import { Router } from 'express';
import { AuthenticatedRequest, createAuthMiddleware } from '../middleware/authMiddleware';
import { BookingService } from '../services/bookingService';
import { EventService } from '../services/eventService';
import { parsePositiveIntParam } from '../utils/params';

type AuthMiddleware = ReturnType<typeof createAuthMiddleware>;

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService,
  auth: AuthMiddleware
): Router {
  const router = Router();

  router.use(auth.authenticate);

  router.get('/', (req, res, next) => {
    try {
      const includePast = req.query.includePast === 'true';
      const events = eventService.listEvents(includePast);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', (req, res, next) => {
    try {
      const events = eventService.searchEvents(req.query as Record<string, unknown>);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', auth.requireAdmin, (req, res, next) => {
    try {
      const event = eventService.createEvent((req.body ?? {}) as Record<string, unknown>);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id', auth.requireAdmin, (req, res, next) => {
    try {
      const id = parsePositiveIntParam(req.params.id, 'event ID');
      const event = eventService.updateEvent(id, (req.body ?? {}) as Record<string, unknown>);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', auth.requireAdmin, (req, res, next) => {
    try {
      const id = parsePositiveIntParam(req.params.id, 'event ID');
      eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/book', (req: AuthenticatedRequest, res, next) => {
    try {
      const eventId = parsePositiveIntParam(req.params.id, 'event ID');
      const result = bookingService.bookTickets(
        req.user!.userId,
        eventId,
        req.body?.tickets
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/add-seats', auth.requireAdmin, (req, res, next) => {
    try {
      const eventId = parsePositiveIntParam(req.params.id, 'event ID');
      const event = eventService.addSeats(eventId, req.body?.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
