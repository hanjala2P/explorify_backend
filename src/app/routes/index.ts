import { Router } from 'express';
import { authRoutes } from '../modules/auth/auth.route';
import { healthRoutes } from '../modules/health/health.route';
import { UserRoutes } from '../modules/users/users.routes';
import { PropertyRoutes } from '../modules/properties/property.route';
import { RoomCategoryRoutes } from '../modules/roomCategories/roomCategory.route';
import { RoomRoutes } from '../modules/rooms/room.routes';
import { BookingRoutes } from '../modules/bookings/booking.route';
import { PaymentRoutes } from '../modules/payments/payment.route';
import { BillingRoutes } from '../modules/billing/billing.route';
import { ReviewRoutes } from '../modules/reviews/review.route';
import { WishlistRoutes } from '../modules/wishlist/wishlist.route';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route';

const router = Router();

interface IModuleRoute {
  path: string;
  route: Router;
}

const moduleRoutes: IModuleRoute[] = [
  { path: '/health', route: healthRoutes },
  { path: '/auth', route: authRoutes },
  { path: '/users', route: UserRoutes },
  { path: '/properties', route: PropertyRoutes },
  { path: '/room-categories', route: RoomCategoryRoutes },
  { path: '/rooms', route: RoomRoutes },
  { path: '/bookings', route: BookingRoutes },
  { path: '/payments', route: PaymentRoutes },
  { path: '/billing', route: BillingRoutes },
  { path: '/reviews', route: ReviewRoutes },
  { path: '/wishlist', route: WishlistRoutes },
  { path: '/dashboard', route: DashboardRoutes },
];

moduleRoutes.forEach((route) => { router.use(route.path, route.route) });

export default router;
