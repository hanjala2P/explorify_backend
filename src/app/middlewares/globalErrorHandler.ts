import { Prisma } from '@prisma/client';
import { ErrorRequestHandler } from 'express';
import status from '../utils/httpStatus';
import { ZodError } from 'zod';
import { config } from '../config';
import { MESSAGES } from '../constants/messages';
import { ApiError, IErrorSource } from '../errors/ApiError';
import { handlePrismaKnownError, handlePrismaValidationError } from '../errors/handlePrismaError';
import { handleZodError } from '../errors/handleZodError';
import { logger } from '../lib/logger';

export const globalErrorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let statusCode: number = status.INTERNAL_SERVER_ERROR;
  let message: string = MESSAGES.COMMON.INTERNAL_SERVER_ERROR;
  let errorSources: IErrorSource[] = [
    {
      path: '',
      message: MESSAGES.COMMON.INTERNAL_SERVER_ERROR,
    },
  ];

  if (err instanceof ZodError) {
    const simplified = handleZodError(err);
    statusCode = simplified.statusCode;
    message = simplified.message;
    errorSources = simplified.errorSources;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const simplified = handlePrismaKnownError(err);
    statusCode = simplified.statusCode;
    message = simplified.message;
    errorSources = simplified.errorSources;
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    const simplified = handlePrismaValidationError(err);
    statusCode = simplified.statusCode;
    message = simplified.message;
    errorSources = simplified.errorSources;
  } else if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errorSources = [
      {
        path: '',
        message: err.message,
      },
    ];
  } else if (err instanceof Error) {
    message = err.message || MESSAGES.COMMON.INTERNAL_SERVER_ERROR;
    errorSources = [
      {
        path: '',
        message: err.message || MESSAGES.COMMON.INTERNAL_SERVER_ERROR,
      },
    ];
  }

  logger.error(`[${req.method}] ${req.originalUrl} -> ${statusCode}: ${message}`, {
    stack: err instanceof Error ? err.stack : undefined,
    errorSources,
  });

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    errorSources,
    ...(config.isProduction ? {} : { stack: err instanceof Error ? err.stack : undefined }),
  });
};
