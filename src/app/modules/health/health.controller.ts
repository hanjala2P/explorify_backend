import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { MESSAGES } from '../../constants/messages';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { HealthService } from './health.service';

const checkHealth = catchAsync(async (_req: Request, res: Response) => {
  const healthData = HealthService.getHealthStatus();

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.HEALTH_CHECK_SUCCESS,
    data: healthData,
  });
});

export const HealthController = {
  checkHealth,
};
