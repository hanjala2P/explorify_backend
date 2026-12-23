import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { MESSAGES } from '../../constants/messages';
import { IAuthUser } from '../../../types/express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { IBillingFilterRequest } from './billing.interface';
import { BillingService } from './billing.service';

const generateOrSyncInvoice = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const result = await BillingService.generateOrSyncInvoice(user, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: result.invoice,
  });
});

const addExtraChargeToInvoice = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const bookingId = Array.isArray(req.params.bookingId)
    ? req.params.bookingId[0]
    : req.params.bookingId;
  const result = await BillingService.addExtraChargeToInvoice(bookingId, user, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: result.invoice,
  });
});

const getInvoiceByBooking = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const bookingId = Array.isArray(req.params.bookingId)
    ? req.params.bookingId[0]
    : req.params.bookingId;
  const result = await BillingService.getInvoiceByBooking(bookingId, user);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result,
  });
});

const getAllInvoices = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const query = req.query as unknown as IBillingFilterRequest;
  const result = await BillingService.getAllInvoices(user, query);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.invoices,
    meta: result.meta,
  });
});

export const BillingController = {
  generateOrSyncInvoice,
  addExtraChargeToInvoice,
  getInvoiceByBooking,
  getAllInvoices,
};
