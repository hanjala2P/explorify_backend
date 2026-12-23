import { Router } from 'express';
import auth from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validateRequest';
import { BillingController } from './billing.controller';
import { addExtraChargeSchema, generateInvoiceSchema } from './billing.validation';

const router = Router();

router.post(
  '/generate',
  auth('ADMIN', 'MANAGER'),
  validateRequest(generateInvoiceSchema),
  BillingController.generateOrSyncInvoice,
);

router.patch(
  '/booking/:bookingId/extra-charges',
  auth('ADMIN', 'MANAGER'),
  validateRequest(addExtraChargeSchema),
  BillingController.addExtraChargeToInvoice,
);

router.get('/booking/:bookingId', auth(), BillingController.getInvoiceByBooking);
router.get('/', auth(), BillingController.getAllInvoices);

export const BillingRoutes = router;
