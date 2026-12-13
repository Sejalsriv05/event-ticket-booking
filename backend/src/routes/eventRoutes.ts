import { Router } from 'express';
import { AppError } from '../errors/AppError';
import { createAuthMiddleware } from '../middleware/authMiddleware';
import { EventService } from '../services/eventService';

type AuthMiddleware = ReturnType<typeof createAuthMiddleware>;

function parseEventId(rawId: string): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError('Invalid event ID', 400);
  }
  return id;
}

export function createEventRouter(
  eventService: EventService,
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
      const id = parseEventId(req.params.id);
      const event = eventService.updateEvent(id, (req.body ?? {}) as Record<string, unknown>);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', auth.requireAdmin, (req, res, next) => {
    try {
      const id = parseEventId(req.params.id);
      eventService.deleteEvent(id);
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
