import cors from 'cors';
import Database from 'better-sqlite3';
import express, { Application } from 'express';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { UserRepository } from './repositories/userRepository';
import { createAuthRouter } from './routes/authRoutes';
import { AuthService } from './services/authService';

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
  const authService = new AuthService(userRepo);
  const { authenticate } = createAuthMiddleware(authService);

  app.use('/api/auth', createAuthRouter(authService, authenticate));

  app.use(errorHandler);
  return app;
}
