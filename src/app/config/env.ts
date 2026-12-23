import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.join(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'debug']).default('info'),
  STRIPE_SECRET_KEY: z.string().min(1, 'STRIPE_SECRET_KEY is required'),
  STRIPE_WEBHOOK_SECRET: z.string().min(1, 'STRIPE_WEBHOOK_SECRET is required'),
  JWT_ACCESS_SECRET: z.string().min(1).default('explorify-dev-access-secret'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_SECRET: z.string().min(1).default('explorify-dev-refresh-secret'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().positive().default(12),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('Explorify <noreply@explorify.com>'),
  CLOUDINARY_CLOUD_NAME: z.string().min(1, 'CLOUDINARY_CLOUD_NAME is required'),
  CLOUDINARY_API_KEY: z.string().min(1, 'CLOUDINARY_API_KEY is required'),
  CLOUDINARY_API_SECRET: z.string().min(1, 'CLOUDINARY_API_SECRET is required'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const formattedErrors = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${formattedErrors}`);
}

export const config = {
  env: parsedEnv.data.NODE_ENV,
  port: parsedEnv.data.PORT,
  database_url: parsedEnv.data.DATABASE_URL,
  cors_origin: parsedEnv.data.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
  log_level: parsedEnv.data.LOG_LEVEL,
  stripe_secret_key: parsedEnv.data.STRIPE_SECRET_KEY,
  stripe_webhook_secret: parsedEnv.data.STRIPE_WEBHOOK_SECRET,
  jwt_access_secret: parsedEnv.data.JWT_ACCESS_SECRET,
  jwt_access_expires_in: parsedEnv.data.JWT_ACCESS_EXPIRES_IN,
  jwt_refresh_secret: parsedEnv.data.JWT_REFRESH_SECRET,
  jwt_refresh_expires_in: parsedEnv.data.JWT_REFRESH_EXPIRES_IN,
  bcrypt_salt_rounds: parsedEnv.data.BCRYPT_SALT_ROUNDS,
  smtp_host: parsedEnv.data.SMTP_HOST,
  smtp_port: parsedEnv.data.SMTP_PORT,
  smtp_user: parsedEnv.data.SMTP_USER,
  smtp_pass: parsedEnv.data.SMTP_PASS,
  smtp_from: parsedEnv.data.SMTP_FROM,
  isProduction: parsedEnv.data.NODE_ENV === 'production',
  isDevelopment: parsedEnv.data.NODE_ENV === 'development',
} as const;

export type AppConfig = typeof config;