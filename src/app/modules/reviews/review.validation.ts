import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const createReviewSchema = z.object({
  body: z.object({
    bookingId: objectIdSchema,
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().max(120).optional(),
    comment: z.string().trim().min(1, 'Comment is required').max(2000),
  }),
});

export const updateReviewSchema = z.object({
  body: z.object({
    rating: z.coerce.number().int().min(1).max(5).optional(),
    title: z.string().trim().max(120).optional(),
    comment: z.string().trim().min(1).max(2000).optional(),
  }),
});

export const adminReplyReviewSchema = z.object({
  body: z.object({
    adminReply: z.string().trim().min(1, 'Admin reply is required').max(2000),
  }),
});

export const reviewFilterSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    bookingId: objectIdSchema.optional(),
    userId: objectIdSchema.optional(),
  }),
});
