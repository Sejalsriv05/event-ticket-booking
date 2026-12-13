import { Router } from 'express';
import { AuthenticatedRequest } from '../middleware/authMiddleware';
import { AuthService } from '../services/authService';

export function createAuthRouter(
  authService: AuthService,
  authenticate: ReturnType<typeof import('../middleware/authMiddleware').createAuthMiddleware>['authenticate']
): Router {
  const router = Router();

  router.post('/register', (req, res, next) => {
    try {
      const result = authService.register(req.body ?? {});
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/login', (req, res, next) => {
    try {
      const result = authService.login(req.body ?? {});
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authenticate, (req: AuthenticatedRequest, res, next) => {
    try {
      const user = authService.getProfile(req.user!.userId);
      res.status(200).json({ user });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
