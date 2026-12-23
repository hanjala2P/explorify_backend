import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { IAuthUser } from '../../../types/express';
import { PaymentService } from './payment.service';
import { IPaymentFilterRequest, ISslCallbackPayload } from './payment.interface';

const getSingleParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const getHeaderString = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const getAuthUser = (req: Request): IAuthUser => req.user as IAuthUser;

const createPayment = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.createPayment(getAuthUser(req), req.body);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: 'Payment created successfully',
    data: result,
  });
});

const initSslCommerzPayment = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.initSslCommerzPayment(getAuthUser(req), req.body);

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: 'SSLCommerz session initialized',
    data: result,
  });
});

const handleSslCommerzSuccess = catchAsync(async (req: Request, res: Response) => {
  const callbackData = {
    ...(req.query as Record<string, unknown>),
    ...(req.body as Record<string, unknown>),
  } as unknown as ISslCallbackPayload;

  const result = await PaymentService.handleSslCommerzSuccess(callbackData);

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: result.message,
    data: result,
  });
});

const handleSslCommerzFail = catchAsync(async (req: Request, res: Response) => {
  const callbackData = {
    ...(req.query as Record<string, unknown>),
    ...(req.body as Record<string, unknown>),
  } as unknown as ISslCallbackPayload;

  const result = await PaymentService.handleSslCommerzFailOrCancel(callbackData, 'FAILED');

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: result.message,
    data: result,
  });
});

const handleSslCommerzCancel = catchAsync(async (req: Request, res: Response) => {
  const callbackData = {
    ...(req.query as Record<string, unknown>),
    ...(req.body as Record<string, unknown>),
  } as unknown as ISslCallbackPayload;

  const result = await PaymentService.handleSslCommerzFailOrCancel(callbackData, 'REFUNDED');

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: result.message,
    data: result,
  });
});

const getAllPayments = catchAsync(async (req: Request, res: Response) => {
  const filter = req.query as unknown as IPaymentFilterRequest;
  const result = await PaymentService.getAllPayments(getAuthUser(req), filter);

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: 'Payments fetched successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getPaymentsByBooking = catchAsync(async (req: Request, res: Response) => {
  const bookingId = getSingleParam(req.params.bookingId ?? req.params.id);
  const result = await PaymentService.getPaymentsByBooking(bookingId, getAuthUser(req));

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: 'Payments fetched successfully',
    data: result,
  });
});

const updatePaymentStatus = catchAsync(async (req: Request, res: Response) => {
  const paymentId = getSingleParam(req.params.paymentId ?? req.params.id);
  const result = await PaymentService.updatePaymentStatus(getAuthUser(req), paymentId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: 'Payment status updated successfully',
    data: result,
  });
});

const createStripePaymentIntent = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.createStripePaymentIntent(getAuthUser(req), req.body);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: 'Stripe payment intent created successfully',
    data: result,
  });
});

const createStripeCheckoutSession = catchAsync(async (req: Request, res: Response) => {
  const result = await PaymentService.createStripeCheckoutSession(getAuthUser(req), req.body);

  sendResponse(res, {
    success: true,
    statusCode: 201,
    message: 'Stripe checkout session created successfully',
    data: result,
  });
});

const handleStripeWebhook = catchAsync(async (req: Request, res: Response) => {
  const signature = getHeaderString(req.headers['stripe-signature']);
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(JSON.stringify(req.body ?? {}));

  const result = await PaymentService.handleStripeWebhook(rawBody, signature);

  sendResponse(res, {
    success: true,
    statusCode: 200,
    message: 'Stripe webhook processed',
    data: result,
  });
});

export const PaymentController = {
  createPayment,
  initSslCommerzPayment,
  handleSslCommerzSuccess,
  handleSslCommerzFail,
  handleSslCommerzCancel,
  getAllPayments,
  getPaymentsByBooking,
  updatePaymentStatus,
  createStripePaymentIntent,
  createStripeCheckoutSession,
  handleStripeWebhook,
};
