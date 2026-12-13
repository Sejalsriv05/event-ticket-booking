import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { AuthService } from '../services/authService';
import { AuthTokenPayload } from '../types/models';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

/**
 * Extracts and verifies the Bearer JWT token from the Authorization header.
 */
export function createAuthMiddleware(authService: AuthService) {
  const authenticate = (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new AppError('Authentication token is required', 401));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError('Authentication token is required', 401));
      return;
    }

    req.user = authService.verifyToken(token);
    next();
  };

  const requireAdmin = (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }
    if (req.user.role !== 'admin') {
      next(new AppError('Admin privileges are required for this action', 403));
      return;
    }
    next();
  };

  return { authenticate, requireAdmin };
}
