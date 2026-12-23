import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const createRoomCategorySchema = z.object({
  body: z.object({
    propertyId: objectIdSchema,
    name: z
      .string()
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(100, 'Category name must not exceed 100 characters'),
    description: z.string().trim().optional(),
    basePrice: z.coerce.number().positive('Base price must be positive'),
    maxGuests: z.coerce.number().int().positive('Max guests must be at least 1').default(2),
    amenities: z.array(z.string().trim().min(1)).optional().default([]),
    highlights: z.array(z.string().trim().min(1)).optional().default([]),
    images: z.array(z.string().url('Each image must be a valid URL')).optional().default([]),
  }),
});

export const updateRoomCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().optional(),
    basePrice: z.coerce.number().positive().optional(),
    maxGuests: z.coerce.number().int().positive().optional(),
    amenities: z.array(z.string().trim().min(1)).optional(),
    highlights: z.array(z.string().trim().min(1)).optional(),
    images: z.array(z.string().url('Each image must be a valid URL')).optional(),
  }),
});

export const roomCategoryFilterSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    propertyId: objectIdSchema.optional(),
  }),
});
