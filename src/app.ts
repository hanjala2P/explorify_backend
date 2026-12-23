import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import status from './app/utils/httpStatus';
import router from './app/routes';
import { HealthService } from './app/modules/health/health.service';
import { config } from './app/config';
import { MESSAGES } from './app/constants/messages';
import { morganStream } from './app/lib/logger';
import { globalErrorHandler } from './app/middlewares/globalErrorHandler';
import { notFound } from './app/middlewares/notFound';
import { sendResponse } from './app/utils/sendResponse';

const app: Application = express();

// Reverse proxy (Vercel / Nginx / Cloudflare / Render) 
app.set('trust proxy', 1);
app.disable('x-powered-by');

const rawOrigins = [
  config.cors_origin,
  process.env.CORS_ORIGIN,
  process.env.FRONTEND_URL,
  'https://explorify-64b2e.web.app',
  'https://explorify-64b2e.firebaseapp.com',
  'http://localhost:5173',
]
  .flatMap((v) => (Array.isArray(v) ? v : [v]))
  .filter(Boolean)
  .flatMap((v) => String(v).split(','))
  .map((origin) =>
    origin
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\/$/, ''),
  )
  .filter(Boolean);

const allowedOrigins = Array.from(new Set(rawOrigins));

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.trim().replace(/\/$/, '');
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    const corsError = Object.assign(
      new Error(`CORS blocked for origin: ${origin}`),
      { statusCode: 403 },
    );
    return callback(corsError);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  exposedHeaders: ['Set-Cookie'],
  optionsSuccessStatus: 204,
};

// Security & HTTP middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
);
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(morgan(config.isProduction ? 'combined' : 'dev', { stream: morganStream }));

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
});

// Auth / OTP brute-force protection
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again after 15 minutes.',
  },
});


const stripeWebhookRaw = express.raw({ type: 'application/json', limit: '2mb' });
app.use('/api/v1/payments/stripe/webhook', stripeWebhookRaw);
app.use('/api/v1/payments/webhook', stripeWebhookRaw);

// Parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Root endpoint
app.get('/', (_req: Request, res: Response) => {
  const healthData = HealthService.getHealthStatus();
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.SERVER_RUNNING,
    data: healthData,
  });
});

// Application routes
app.use('/api/v1/auth', authLimiter);
app.use('/api/v1', apiLimiter, router);

// 404 & global error handling
app.use(notFound);
app.use(globalErrorHandler);

export default app;
