import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Application } from 'express';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { BookingRepository } from './repositories/bookingRepository';
import { EventRepository } from './repositories/eventRepository';
import { UserRepository } from './repositories/userRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/authService';
import { BookingService } from './services/bookingService';
import { EventService } from './services/eventService';

/**
 * Composes the Express application with injected SQLite database connection.
 */
export function createApp(db: Database.Database): Application {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const userRepo = new UserRepository(db);
  const eventRepo = new EventRepository(db);
  const bookingRepo = new BookingRepository(db, eventRepo);
  const authService = new AuthService(userRepo);
  const eventService = new EventService(eventRepo);
  const bookingService = new BookingService(bookingRepo);
  const authMiddleware = createAuthMiddleware(authService);

  app.use('/api/auth', createAuthRouter(authService, authMiddleware.authenticate));
  app.use('/api/events', createEventRouter(eventService, bookingService, authMiddleware));
  app.use('/api/bookings', createBookingRouter(bookingService, authMiddleware));

  app.use(errorHandler);
  return app;
}
