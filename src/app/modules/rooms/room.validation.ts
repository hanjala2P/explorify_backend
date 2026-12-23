import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

const roomStatusSchema = z.enum([
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'CLEANING',
  'MAINTENANCE',
]);

export const createRoomSchema = z.object({
  body: z.object({
    roomNumber: z.string().trim().min(1, 'Room number is required'),
    propertyId: objectIdSchema,
    categoryId: objectIdSchema,
    slug: z.string().trim().optional(),
    title: z.string().trim().optional(),
    price: z.coerce.number().positive('Price must be positive').optional(),
    floor: z.coerce.number().int().optional(),
    beds: z.string().trim().optional(),
    size: z.string().trim().optional(),
    images: z.array(z.string().trim()).optional().default([]),
    amenities: z.array(z.string().trim()).optional().default([]),
    isActive: z.coerce.boolean().optional().default(true),
    status: roomStatusSchema.optional().default('AVAILABLE'),
  }),
});

export const updateRoomSchema = z.object({
  body: z.object({
    roomNumber: z.string().trim().min(1).optional(),
    categoryId: objectIdSchema.optional(),
    slug: z.string().trim().optional(),
    title: z.string().trim().optional(),
    price: z.coerce.number().positive('Price must be positive').optional(),
    floor: z.coerce.number().int().optional(),
    beds: z.string().trim().optional(),
    size: z.string().trim().optional(),
    images: z.array(z.string().trim()).optional(),
    amenities: z.array(z.string().trim()).optional(),
    isActive: z.coerce.boolean().optional(),
    status: roomStatusSchema.optional(),
  }),
});
