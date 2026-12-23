import { z } from 'zod';
import { UserRole, UserStatus } from '@prisma/client';

export const updateMyProfileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100, 'Full name must not exceed 100 characters').optional(),
    phone: z.string().trim().min(6, 'Phone must be at least 6 characters').max(20, 'Phone must not exceed 20 characters').optional(),
    address: z.string().trim().min(2, 'Address must be at least 2 characters').max(200, 'Address must not exceed 200 characters').optional(),
    city: z.string().trim().min(1, 'City must be at least 1 character').max(100, 'City must not exceed 100 characters').optional(),
    country: z.string().trim().min(1, 'Country must be at least 1 character').max(100, 'Country must not exceed 100 characters').optional(),
    gender: z.string().trim().max(20, 'Gender must not exceed 20 characters').optional(),
    dateOfBirth: z.string().optional().refine((val) => !val || !isNaN(Date.parse(val)), {
      message: 'dateOfBirth must be a valid date string',
    }),
    nidOrPassport: z.string().trim().min(4, 'NID/Passport must be at least 4 characters').max(50, 'NID/Passport must not exceed 50 characters').optional(),
    emergencyContactName: z.string().trim().optional(),
    emergencyContactPhone: z.string().trim().optional(),
  }),
});

export const updateUserRoleOrStatusSchema = z.object({
  body: z.object({
    role: z.enum([UserRole.GUEST, UserRole.RECEPTIONIST, UserRole.HOUSEKEEPING, UserRole.MANAGER, UserRole.ADMIN]).optional(),
    status: z.enum([UserStatus.active, UserStatus.blocked]).optional(),
  }),
});

export const profileCompletionSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100, 'Full name must not exceed 100 characters').optional(),
    phone: z.string().trim().min(6, 'Phone must be at least 6 characters').max(20, 'Phone must not exceed 20 characters').optional(),
    address: z.string().trim().min(2, 'Address must be at least 2 characters').max(200, 'Address must not exceed 200 characters').optional(),
    city: z.string().trim().min(1, 'City must be at least 1 character').max(100, 'City must not exceed 100 characters').optional(),
    country: z.string().trim().min(1, 'Country must be at least 1 character').max(100, 'Country must not exceed 100 characters').optional(),
    gender: z.string().trim().max(20, 'Gender must not exceed 20 characters').optional(),
    dateOfBirth: z.string().optional().refine((val) => !val || !isNaN(Date.parse(val)), {
      message: 'dateOfBirth must be a valid date string',
    }),
    nidOrPassport: z.string().trim().min(4, 'NID/Passport must be at least 4 characters').max(50, 'NID/Passport must not exceed 50 characters').optional(),
    emergencyContactName: z.string().trim().optional(),
    emergencyContactPhone: z.string().trim().optional(),
  }),
  // Extra fields for metadata (not part of the user model directly, but used for validation)
});