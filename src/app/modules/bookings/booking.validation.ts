import { z } from 'zod';
import { BookingStatus } from '@prisma/client';

export const createBookingSchema = z
  .object({
    body: z.object({
      roomId: z.string().trim().min(1, 'Room ID is required'),
      checkInDate: z.coerce.date({
        message: 'Check-in date must be a valid date',
      }),
      checkOutDate: z.coerce.date({
        message: 'Check-out date must be a valid date',
      }),
      nights: z.coerce.number().int().positive().optional(),
      guestsCount: z.coerce.number().int().positive().optional(),
      adults: z.coerce.number().int().positive().default(1),
      children: z.coerce.number().int().nonnegative().default(0),
      pets: z.coerce.number().int().nonnegative().default(0),
      petFee: z.coerce.number().nonnegative().default(0),
      totalAmount: z.coerce.number().nonnegative().optional(),
      guestName: z.string().trim().optional(),
      guestEmail: z.string().trim().email('Invalid guest email').optional(),
      guestPhone: z.string().trim().optional(),
      notes: z.string().trim().optional(),
      paymentMethod: z.string().trim().optional(),
    }),
  })
  .refine(
    (data) => data.body.checkOutDate > data.body.checkInDate,
    {
      message: 'Check-out date must be after check-in date',
      path: ['body', 'checkOutDate'],
    },
  );

export const updateBookingStatusSchema = z.object({
  body: z.object({
    status: z.enum(BookingStatus),
  }),
});
