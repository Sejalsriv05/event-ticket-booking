import { Router } from 'express';
import { AuthenticatedRequest, createAuthMiddleware } from '../middleware/authMiddleware';
import { BookingService } from '../services/bookingService';
import { parsePositiveIntParam } from '../utils/params';

type AuthMiddleware = ReturnType<typeof createAuthMiddleware>;

export function createBookingRouter(
  bookingService: BookingService,
  auth: AuthMiddleware
): Router {
  const router = Router();

  router.use(auth.authenticate);

  router.get('/me', (req: AuthenticatedRequest, res, next) => {
    try {
      const bookings = bookingService.getMyBookings(req.user!.userId);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cancel', (req: AuthenticatedRequest, res, next) => {
    try {
      const bookingId = parsePositiveIntParam(req.params.id, 'booking ID');
      const result = bookingService.cancelBooking(req.user!.userId, bookingId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
