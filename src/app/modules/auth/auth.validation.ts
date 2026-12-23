import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(100, 'Password must not exceed 100 characters');

export const registerSchema = z.object({
  body: z.object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must not exceed 100 characters'),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: passwordSchema,
    phone: z.string().trim().min(6).max(20).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const verifyLoginOtpSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    otp: z.string().trim().length(6, 'Verification code must be 6 digits'),
  }),
});

export const verifyOtpSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    otp: z.string().trim().length(6, 'Verification code must be 6 digits'),
  }),
});

export const resendOtpSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z
    .object({
      email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
      otp: z.string().trim().length(6, 'Verification code must be 6 digits'),
      newPassword: passwordSchema,
      confirmPassword: z.string().min(1, 'Confirm password is required'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: 'New password and confirm password do not match',
      path: ['confirmPassword'],
    }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      oldPassword: z.string().min(1, 'Current password is required'),
      newPassword: passwordSchema,
      confirmPassword: z.string().min(1, 'Confirm password is required'),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: 'New password and confirm password do not match',
      path: ['confirmPassword'],
    }),
});

export const googleAuthSchema = z.object({
  body: z.object({
    idToken: z.string().min(1, 'Firebase ID token is required'),
    email: z.string().trim().email().toLowerCase().optional(),
    fullName: z.string().trim().max(100).optional(),
    avatar: z.string().trim().optional(),
  }),
});

export const refreshTokenSchema = z.object({
  cookies: z
    .object({
      refreshToken: z.string().min(1).optional(),
    })
    .optional(),
  body: z
    .object({
      refreshToken: z.string().min(1).optional(),
    })
    .optional(),
});
