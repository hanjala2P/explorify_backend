import { Prisma } from '@prisma/client';
import status from '../utils/httpStatus';
import { MESSAGES } from '../constants/messages';
import { IErrorSource, IGenericErrorResponse } from './ApiError';

export const handlePrismaKnownError = (
  err: Prisma.PrismaClientKnownRequestError,
): IGenericErrorResponse => {
  let statusCode: number;
  let message: string;
  let errorSources: IErrorSource[];

  switch (err.code) {
    case 'P2002': {
      statusCode = status.CONFLICT;
      message = MESSAGES.PRISMA.DUPLICATE_ENTRY;
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : String(err.meta?.target ?? 'unique field');
      errorSources = [
        {
          path: target,
          message: `${target} already exists`,
        },
      ];
      break;
    }
    case 'P2025': {
      statusCode = status.NOT_FOUND;
      message = MESSAGES.PRISMA.RECORD_NOT_FOUND;
      errorSources = [
        {
          path: String(err.meta?.modelName ?? ''),
          message: String(err.meta?.cause ?? MESSAGES.PRISMA.RECORD_NOT_FOUND),
        },
      ];
      break;
    }
    case 'P2003': {
      statusCode = status.BAD_REQUEST;
      message = MESSAGES.PRISMA.FOREIGN_KEY_CONSTRAINT;
      errorSources = [
        {
          path: String(err.meta?.field_name ?? ''),
          message: MESSAGES.PRISMA.FOREIGN_KEY_CONSTRAINT,
        },
      ];
      break;
    }
    case 'P2023': {
      statusCode = status.BAD_REQUEST;
      message = MESSAGES.VALIDATION.INVALID_ID;
      errorSources = [
        {
          path: 'id',
          message: String(err.meta?.message ?? MESSAGES.VALIDATION.INVALID_ID),
        },
      ];
      break;
    }
    default: {
      statusCode = status.BAD_REQUEST;
      message = MESSAGES.PRISMA.VALIDATION_ERROR;
      errorSources = [
        {
          path: err.code,
          message: err.message,
        },
      ];
      break;
    }
  }

  return {
    statusCode,
    message,
    errorSources,
  };
};

export const handlePrismaValidationError = (
  err: Prisma.PrismaClientValidationError,
): IGenericErrorResponse => {
  return {
    statusCode: status.BAD_REQUEST,
    message: MESSAGES.PRISMA.VALIDATION_ERROR,
    errorSources: [
      {
        path: 'prisma',
        message: err.message,
      },
    ],
  };
};
