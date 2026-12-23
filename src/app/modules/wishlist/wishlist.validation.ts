import { z } from 'zod';

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

export const wishlistToggleSchema = z.object({
  body: z.object({
    roomId: objectIdSchema,
  }),
});

export const wishlistFilterSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().max(10000).default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
  }),
});

export const wishlistRoomIdParamSchema = z.object({
  params: z.object({
    roomId: objectIdSchema,
  }),
});
