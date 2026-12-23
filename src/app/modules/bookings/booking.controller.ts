import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { BookingService } from './booking.service';
import { IAuthUser } from '../../../types/express';
import { IBookingFilterRequest } from './booking.interface';
import { MESSAGES } from '../../constants/messages';
import status from '../../utils/httpStatus';

const HTTP_OK = status.OK;
const HTTP_CREATED = status.CREATED;

const getSingleParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const createBooking = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const payload = req.body;

  const result = await BookingService.createBooking(user.userId, payload);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: result,
  });
});

const getAllBookings = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const query = req.query as unknown as IBookingFilterRequest;

  const result = await BookingService.getAllBookings(query, user);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.data,
    meta: result.meta,
  });
});

const getSingleBooking = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const bookingId = getSingleParam(req.params.id);

  const result = await BookingService.getSingleBooking(bookingId, user);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result,
  });
});

const updateBookingStatus = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const bookingId = getSingleParam(req.params.id);
  const { status: statusValue } = req.body;

  const result = await BookingService.updateBookingStatus(bookingId, statusValue, user);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.UPDATED,
    data: result,
  });
});

export const BookingController = {
  createBooking,
  getAllBookings,
  getSingleBooking,
  updateBookingStatus,
};
