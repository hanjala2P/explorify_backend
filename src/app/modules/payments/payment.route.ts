import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { PaymentController } from './payment.controller';
import {
  createPaymentSchema,
  createStripeCheckoutSessionSchema,
  initSslPaymentSchema,
  sslCallbackSchema,
  updatePaymentStatusSchema,
} from './payment.validation';

const router = Router();

router.post(
  '/',
  auth(),
  validateRequest(createPaymentSchema),
  PaymentController.createPayment,
);

router.post(
  '/stripe/intent',
  auth(),
  PaymentController.createStripePaymentIntent,
);

router.post(
  '/stripe/checkout-session',
  auth(),
  validateRequest(createStripeCheckoutSessionSchema),
  PaymentController.createStripeCheckoutSession,
);

router.post(
  '/stripe/webhook',
  PaymentController.handleStripeWebhook,
);

router.post(
  '/sslcommerz/init',
  auth(),
  validateRequest(initSslPaymentSchema),
  PaymentController.initSslCommerzPayment,
);

// Public gateway callbacks / IPN (no JWT auth header from SSLCommerz)
router.all(
  '/sslcommerz/success',
  validateRequest(sslCallbackSchema),
  PaymentController.handleSslCommerzSuccess,
);
router.all(
  '/sslcommerz/fail',
  validateRequest(sslCallbackSchema),
  PaymentController.handleSslCommerzFail,
);
router.all(
  '/sslcommerz/cancel',
  validateRequest(sslCallbackSchema),
  PaymentController.handleSslCommerzCancel,
);
router.post('/sslcommerz/ipn', PaymentController.handleSslCommerzSuccess);

router.get('/', auth(), PaymentController.getAllPayments);
router.get('/booking/:bookingId', auth(), PaymentController.getPaymentsByBooking);

router.patch(
  '/:paymentId/status',
  auth('ADMIN', 'MANAGER'),
  validateRequest(updatePaymentStatusSchema),
  PaymentController.updatePaymentStatus,
);

export const PaymentRoutes = router;
