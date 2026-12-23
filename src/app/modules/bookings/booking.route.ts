import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { BookingController } from './booking.controller';
import {
  createBookingSchema,
  updateBookingStatusSchema,
} from './booking.validation';

const router = Router();

router.post(
  '/',
  auth(),
  validateRequest(createBookingSchema),
  BookingController.createBooking
);

router.get('/', auth(), BookingController.getAllBookings);

router.get('/:id', auth(), BookingController.getSingleBooking);

router.patch(
  '/:id/status',
  auth('ADMIN', 'MANAGER', 'RECEPTIONIST'),
  validateRequest(updateBookingStatusSchema),
  BookingController.updateBookingStatus
);

export const BookingRoutes = router;
