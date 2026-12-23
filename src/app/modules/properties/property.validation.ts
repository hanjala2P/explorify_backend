import { z } from 'zod';

const optionalQueryBoolean = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((val) => {
    if (val === undefined || val === '') return undefined;
    if (typeof val === 'boolean') return val;
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
    return undefined;
  });

export const createPropertySchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, 'Property name must be at least 2 characters')
      .max(100, 'Property name must not exceed 100 characters'),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, 'Slug must be at least 2 characters')
      .max(100, 'Slug must not exceed 100 characters'),
    city: z
      .string()
      .trim()
      .min(2, 'City must be at least 2 characters')
      .max(100, 'City must not exceed 100 characters'),
    country: z
      .string()
      .trim()
      .min(2, 'Country must be at least 2 characters')
      .max(100, 'Country must not exceed 100 characters'),
    address: z
      .string()
      .trim()
      .min(2, 'Address must be at least 2 characters')
      .max(200, 'Address must not exceed 200 characters'),
    description: z.string().trim().optional(),
    images: z.array(z.string().url('Each image must be a valid URL')).optional().default([]),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updatePropertySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    slug: z.string().trim().toLowerCase().min(2).max(100).optional(),
    city: z.string().trim().min(2).max(100).optional(),
    country: z.string().trim().min(2).max(100).optional(),
    address: z.string().trim().min(2).max(200).optional(),
    description: z.string().trim().optional(),
    images: z.array(z.string().url('Each image must be a valid URL')).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const propertyFilterSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    isActive: optionalQueryBoolean,
    city: z.string().trim().optional(),
    country: z.string().trim().optional(),
    searchTerm: z.string().trim().optional(),
  }),
});
