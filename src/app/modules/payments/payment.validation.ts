import { z } from 'zod';
import { PaymentMethod, PaymentStatus } from '@prisma/client';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const createPaymentSchema = z.object({
  body: z.object({
    bookingId: objectIdSchema,
    amount: z.coerce.number().positive(),
    paymentMethod: z.nativeEnum(PaymentMethod),
  }),
});

export const createStripeCheckoutSessionSchema = z.object({
  body: z.object({
    bookingId: objectIdSchema,
    amount: z.coerce.number().positive(),
    currency: z.string().trim().min(3).max(5).optional(),
    successUrl: z.string().trim().url(),
    cancelUrl: z.string().trim().url(),
  }),
});

export const initSslPaymentSchema = z.object({
  body: z.object({
    bookingId: objectIdSchema,
    amount: z.coerce.number().positive(),
    customerName: z.string().trim().min(1),
    customerEmail: z.string().trim().email(),
    customerPhone: z.string().trim().min(1),
    successUrl: z.string().trim().url(),
    failUrl: z.string().trim().url(),
    cancelUrl: z.string().trim().url(),
    ipnUrl: z.string().trim().url(),
  }),
});

export const updatePaymentStatusSchema = z.object({
  body: z.object({
    status: z.nativeEnum(PaymentStatus),
    paymentMethod: z.nativeEnum(PaymentMethod).optional(),
    failureReason: z.string().trim().optional(),
  }),
});

export const sslCallbackSchema = z.object({
  body: z
    .object({
      total_amount: z.string().optional(),
      currency: z.string().optional(),
      tran_id: z.string().min(1),
      val_id: z.string().optional(),
      status: z.string().optional(),
      card_type: z.string().optional(),
      card_brand: z.string().optional(),
      bank_type: z.string().optional(),
      transaction_id: z.string().optional(),
      by_id: z.string().optional(),
      by_url: z.string().optional(),
      risk: z.string().optional(),
    })
    .passthrough(),
});
