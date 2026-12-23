import { z } from 'zod';

export const generateInvoiceSchema = z.object({
  body: z.object({
    bookingId: z.string().trim().min(1, 'Booking ID is required'),
    extraCharges: z
      .array(
        z.object({
          title: z.string().trim().min(1, 'Charge title is required'),
          amount: z.coerce.number().positive('Amount must be positive'),
          quantity: z.coerce
            .number()
            .int()
            .positive('Quantity must be a positive integer')
            .default(1),
          category: z
            .enum(['ROOM_SERVICE', 'LAUNDRY', 'FOOD', 'EXTRA_BED', 'OTHER'])
            .optional(),
        })
      )
      .optional(),
    discount: z.coerce.number().min(0, 'Discount must be non-negative').default(0),
    taxRate: z.coerce
      .number()
      .min(0, 'Tax rate must be at least 0')
      .max(100, 'Tax rate must be at most 100')
      .default(0),
    notes: z.string().trim().optional(),
  }),
});

export const addExtraChargeSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Charge title is required'),
    amount: z.coerce.number().positive('Amount must be positive'),
    quantity: z.coerce
      .number()
      .int()
      .positive('Quantity must be a positive integer')
      .default(1),
    category: z
      .enum(['ROOM_SERVICE', 'LAUNDRY', 'FOOD', 'EXTRA_BED', 'OTHER'])
      .optional(),
  }),
});

export const updateInvoiceSchema = z.object({
  body: z.object({
    discount: z.coerce.number().min(0, 'Discount must be non-negative').optional(),
    taxAmount: z.coerce.number().min(0, 'Tax amount must be non-negative').optional(),
    status: z
      .enum(['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'])
      .optional(),
    notes: z.string().trim().optional(),
  }),
});

export const billingFilterSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().default(10),
  status: z
    .enum(['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'])
    .optional(),
  bookingId: z.string().trim().optional(),
  userId: z.string().trim().optional(),
});
