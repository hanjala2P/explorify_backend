import status from '../utils/httpStatus';
import { ZodError } from 'zod';
import { MESSAGES } from '../constants/messages';
import { IErrorSource, IGenericErrorResponse } from './ApiError';

export const handleZodError = (err: ZodError): IGenericErrorResponse => {
  const errorSources: IErrorSource[] = err.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join('.') : 'root',
    message: issue.message,
  }));

  return {
    statusCode: status.BAD_REQUEST,
    message: MESSAGES.VALIDATION.VALIDATION_ERROR,
    errorSources,
  };
};
