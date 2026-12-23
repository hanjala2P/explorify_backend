import { NextFunction, Request, Response } from 'express';
import status from '../utils/httpStatus';
import { MESSAGES } from '../constants/messages';

export const notFound = (req: Request, res: Response, _next: NextFunction): void => {
  res.status(status.NOT_FOUND).json({
    success: false,
    statusCode: status.NOT_FOUND,
    message: MESSAGES.COMMON.ROUTE_NOT_FOUND,
    errorSources: [
      {
        path: req.originalUrl,
        message: `Cannot ${req.method} ${req.originalUrl}`,
      },
    ],
  });
};
