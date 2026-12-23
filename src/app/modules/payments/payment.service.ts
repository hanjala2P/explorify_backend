import { BookingStatus, PaymentMethod, PaymentStatus, Prisma, RoomStatus } from '@prisma/client';
import Stripe from 'stripe';
import status from '../../utils/httpStatus';
import { config } from '../../config';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IAuthUser } from '../../../types/express';
import { initSslCommerzSession, validateSslCommerzPayment } from '../../utils/sslcommerz';
import {
  createStripeCheckoutSession as createStripeCheckoutSessionHelper,
  getStripeClient,
} from '../../utils/stripe';
import {
  ICreatePaymentPayload,
  ICreateStripeCheckoutSessionPayload,
  ICreateStripeIntentPayload,
  IInitSslPaymentPayload,
  IPaymentFilterRequest,
  IPaymentResponse,
  ISslCallbackPayload,
  IUpdatePaymentStatusPayload,
} from './payment.interface';

function getStripeWebhookSecretSafe(): string {
  const cfg = config as Record<string, unknown>;
  const raw =
    cfg.stripe_webhook_secret ??
    cfg.stripeWebhookSecret ??
    process.env.STRIPE_WEBHOOK_SECRET ??
    '';
  return typeof raw === 'string' ? raw.trim() : '';
}

function getStripeClientSafe(): Stripe | null {
  try {
    return getStripeClient();
  } catch {
    return null;
  }
}

function mapPaymentToResponse(payment: {
  id: string;
  transactionId: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAt: Date | null;
  failureReason: string | null;
  gatewayResponse: Prisma.JsonValue;
}): IPaymentResponse {
  return {
    id: payment.id,
    transactionId: payment.transactionId,
    bookingId: payment.bookingId,
    amount: payment.amount,
    currency: payment.currency,
    status: payment.status,
    paymentMethod: payment.paymentMethod,
    paidAt: payment.paidAt?.toISOString(),
    failureReason: payment.failureReason,
    gatewayResponse: payment.gatewayResponse,
  };
}

function mapCardTypeToMethod(cardType?: string): PaymentMethod {
  const lower = (cardType || '').toLowerCase();
  if (lower.includes('bkash')) return PaymentMethod.BKASH;
  if (lower.includes('nagad')) return PaymentMethod.NAGAD;
  if (lower.includes('rocket')) return PaymentMethod.ROCKET;
  return PaymentMethod.CARD;
}

async function getTotalPaidAndDue(bookingId: string): Promise<{ totalPaid: number; remainingDue: number }> {
  const [payments, booking] = await Promise.all([
    prisma.payment.findMany({
      where: { bookingId, status: PaymentStatus.PAID },
      select: { amount: true },
    }),
    prisma.booking.findUnique({
      where: { id: bookingId },
      select: { totalAmount: true },
    }),
  ]);

  const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const remainingDue = Math.max(0, (booking?.totalAmount ?? 0) - totalPaid);
  return { totalPaid, remainingDue };
}

export async function createPayment(
  user: IAuthUser,
  payload: ICreatePaymentPayload,
): Promise<IPaymentResponse> {
  const booking = await prisma.booking.findUnique({
    where: { id: payload.bookingId },
  });

  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to pay for this booking');
  }
  if (booking.status === BookingStatus.CANCELLED) {
    throw new ApiError(status.BAD_REQUEST, 'Cannot pay for a cancelled booking');
  }

  const { remainingDue } = await getTotalPaidAndDue(payload.bookingId);
  if (remainingDue <= 0) {
    throw new ApiError(status.BAD_REQUEST, 'Booking already fully paid');
  }
  if (payload.amount > remainingDue) {
    throw new ApiError(status.BAD_REQUEST, `Amount exceeds remaining due of ${remainingDue}`);
  }

  const payment = await prisma.payment.create({
    data: {
      transactionId: `PAY-${Date.now()}-${payload.bookingId.slice(-6)}`,
      bookingId: payload.bookingId,
      amount: payload.amount,
      currency: 'BDT',
      status: PaymentStatus.PENDING,
      paymentMethod: payload.paymentMethod,
    },
  });

  return mapPaymentToResponse(payment);
}

export async function initSslCommerzPayment(user: IAuthUser, payload: IInitSslPaymentPayload) {
  const booking = await prisma.booking.findUnique({
    where: { id: payload.bookingId },
  });

  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to initiate payment for this booking');
  }
  if (booking.status === BookingStatus.CANCELLED) {
    throw new ApiError(status.BAD_REQUEST, 'Cannot initiate payment for a cancelled booking');
  }

  const { remainingDue } = await getTotalPaidAndDue(payload.bookingId);
  if (payload.amount <= 0 || payload.amount > remainingDue) {
    throw new ApiError(status.BAD_REQUEST, `Requested amount exceeds remaining due of ${remainingDue}`);
  }

  const tranId = `TXN-${Date.now()}-${payload.bookingId.slice(-6)}`;

  const payment = await prisma.payment.create({
    data: {
      transactionId: tranId,
      bookingId: payload.bookingId,
      amount: payload.amount,
      currency: 'BDT',
      status: PaymentStatus.PENDING,
      paymentMethod: PaymentMethod.SSLCOMMERZ,
    },
  });

  const sslResponse = await initSslCommerzSession({
    total_amount: payload.amount,
    currency: 'BDT',
    tran_id: tranId,
    success_url: payload.successUrl,
    fail_url: payload.failUrl,
    cancel_url: payload.cancelUrl,
    ipn_url: payload.ipnUrl,
    customer_name: payload.customerName,
    customer_email: payload.customerEmail,
    customer_phone: payload.customerPhone,
  });

  return {
    gatewayUrl: sslResponse.GatewayURL,
    transactionId: tranId,
    amount: payload.amount,
    paymentId: payment.id,
  };
}

export async function handleSslCommerzSuccess(callbackData: ISslCallbackPayload) {
  const payment = await prisma.payment.findUnique({
    where: { transactionId: callbackData.tran_id },
  });

  if (!payment) {
    throw new ApiError(status.NOT_FOUND, 'Payment not found');
  }
  if (payment.status === PaymentStatus.PAID) {
    return {
      success: true,
      message: 'Payment already completed',
      paymentId: payment.id,
      transactionId: payment.transactionId,
      amount: payment.amount,
    };
  }

  let sslValidation: { status?: string; card_type?: string } | null = null;
  if (callbackData.val_id) {
    sslValidation = await validateSslCommerzPayment(callbackData.val_id);
    const isValid = sslValidation?.status === 'VALID' || sslValidation?.status === 'VALIDATED';
    if (!isValid) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.FAILED,
          failureReason: 'SSLCommerz validation failed',
          gatewayResponse: callbackData as unknown as Prisma.InputJsonValue,
        },
      });
      return { success: false, message: 'Payment validation failed', paymentId: payment.id };
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.PAID,
        paidAt: new Date(),
        paymentMethod: sslValidation?.card_type
          ? mapCardTypeToMethod(sslValidation.card_type)
          : payment.paymentMethod,
        gatewayResponse: (sslValidation ?? callbackData) as unknown as Prisma.InputJsonValue,
      },
    });

    const booking = await tx.booking.findUnique({ where: { id: payment.bookingId } });
    if (booking && booking.status === BookingStatus.PENDING) {
      const paidAgg = await tx.payment.aggregate({
        where: { bookingId: booking.id, status: PaymentStatus.PAID },
        _sum: { amount: true },
      });
      const paidSum = paidAgg._sum.amount ?? 0;
      const nextPaymentStatus =
        paidSum >= booking.totalAmount ? PaymentStatus.PAID : PaymentStatus.PARTIAL;

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CONFIRMED,
          paymentStatus: nextPaymentStatus,
        },
      });

      const room = await tx.room.findUnique({ where: { id: booking.roomId } });
      if (room && room.status === RoomStatus.AVAILABLE) {
        await tx.room.update({
          where: { id: room.id },
          data: { status: RoomStatus.RESERVED },
        });
      }
    }
  });

  return {
    success: true,
    message: 'Payment successful',
    paymentId: payment.id,
    transactionId: payment.transactionId,
    amount: payment.amount,
  };
}

export async function handleSslCommerzFailOrCancel(
  callbackData: ISslCallbackPayload,
  nextStatus: 'FAILED' | 'REFUNDED' | 'PENDING',
) {
  const payment = await prisma.payment.findUnique({
    where: { transactionId: callbackData.tran_id },
  });
  if (!payment) {
    throw new ApiError(status.NOT_FOUND, 'Payment not found');
  }

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      status: nextStatus,
      failureReason: nextStatus === 'FAILED' ? 'SSLCommerz payment failed' : null,
      gatewayResponse: callbackData as unknown as Prisma.InputJsonValue,
    },
  });

  return { success: true, message: `Payment ${nextStatus}`, paymentId: payment.id };
}

export async function getAllPayments(user: IAuthUser, filter: IPaymentFilterRequest = {}) {
  const page = Math.max(1, Number(filter.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filter.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.PaymentWhereInput = {};
  if (filter.status) whereConditions.status = filter.status;
  if (filter.paymentMethod) whereConditions.paymentMethod = filter.paymentMethod;
  if (filter.bookingId) whereConditions.bookingId = filter.bookingId;

  if (user.role === 'GUEST') {
    whereConditions.booking = { userId: user.userId };
  } else if (filter.userId) {
    whereConditions.booking = { userId: filter.userId };
  }

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: {
        booking: {
          select: { id: true, bookingCode: true, totalAmount: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.count({ where: whereConditions }),
  ]);

  return {
    data: payments.map(mapPaymentToResponse),
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
  };
}

export async function getPaymentsByBooking(
  bookingId: string,
  user: IAuthUser,
): Promise<IPaymentResponse[]> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to access payments for this booking');
  }

  const payments = await prisma.payment.findMany({
    where: { bookingId },
    orderBy: { createdAt: 'desc' },
  });

  return payments.map(mapPaymentToResponse);
}

export async function updatePaymentStatus(
  user: IAuthUser,
  paymentId: string,
  payload: IUpdatePaymentStatusPayload,
): Promise<IPaymentResponse> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: true },
  });

  if (!payment) {
    throw new ApiError(status.NOT_FOUND, 'Payment not found');
  }
  if (user.role === 'GUEST') {
    if (!payment.booking || payment.booking.userId !== user.userId) {
      throw new ApiError(status.FORBIDDEN, 'You do not have permission to update this payment');
    }
    if (payload.status !== PaymentStatus.FAILED && payload.status !== PaymentStatus.PENDING) {
      throw new ApiError(status.FORBIDDEN, 'Guests can only set payment status to FAILED or PENDING');
    }
  }

  const updated = await prisma.payment.update({
    where: { id: paymentId },
    data: {
      status: payload.status,
      ...(payload.status === PaymentStatus.PAID && { paidAt: new Date() }),
      ...(payload.failureReason !== undefined && { failureReason: payload.failureReason }),
      ...(payload.paymentMethod !== undefined && { paymentMethod: payload.paymentMethod }),
    },
  });

  return mapPaymentToResponse(updated);
}

export async function createStripePaymentIntent(
  user: IAuthUser,
  payload: ICreateStripeIntentPayload,
): Promise<{ clientSecret: string; paymentIntentId: string; amount: number }> {
  const stripeClient = getStripeClientSafe();
  if (!stripeClient) {
    throw new ApiError(status.BAD_REQUEST, 'Stripe is not configured');
  }

  const booking = await prisma.booking.findUnique({ where: { id: payload.bookingId } });
  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to initiate payment for this booking');
  }
  if (booking.status === BookingStatus.CANCELLED) {
    throw new ApiError(status.BAD_REQUEST, 'Cannot initiate payment for a cancelled booking');
  }

  const { remainingDue } = await getTotalPaidAndDue(payload.bookingId);
  if (payload.amount <= 0 || payload.amount > remainingDue) {
    throw new ApiError(status.BAD_REQUEST, `Requested amount exceeds remaining due of ${remainingDue}`);
  }

  const intent = await stripeClient.paymentIntents.create({
    amount: Math.round(payload.amount * 100),
    currency: 'usd',
    metadata: { bookingId: payload.bookingId },
  });

  const payment = await prisma.payment.create({
    data: {
      transactionId: intent.id,
      bookingId: payload.bookingId,
      amount: payload.amount,
      currency: 'USD',
      status: PaymentStatus.PENDING,
      paymentMethod: PaymentMethod.STRIPE,
    },
  });

  return {
    clientSecret: intent.client_secret ?? '',
    paymentIntentId: intent.id,
    amount: payment.amount,
  };
}

export async function createStripeCheckoutSession(
  user: IAuthUser,
  payload: ICreateStripeCheckoutSessionPayload,
): Promise<{ sessionId: string; checkoutUrl: string; amount: number }> {
  const stripeClient = getStripeClientSafe();
  if (!stripeClient) {
    throw new ApiError(status.BAD_REQUEST, 'Stripe is not configured');
  }

  const booking = await prisma.booking.findUnique({
    where: { id: payload.bookingId },
    include: { room: { select: { title: true } } },
  });
  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to initiate payment for this booking');
  }
  if (booking.status === BookingStatus.CANCELLED) {
    throw new ApiError(status.BAD_REQUEST, 'Cannot initiate payment for a cancelled booking');
  }

  const { remainingDue } = await getTotalPaidAndDue(payload.bookingId);
  if (payload.amount <= 0 || payload.amount > remainingDue) {
    throw new ApiError(status.BAD_REQUEST, `Requested amount exceeds remaining due of ${remainingDue}`);
  }

  const currency = (payload.currency || 'usd').trim().toLowerCase();
  const session = await createStripeCheckoutSessionHelper({
    bookingId: booking.id,
    amount: payload.amount,
    currency,
    title: booking.room?.title || 'Room Reservation',
    customerEmail: user.email,
    successUrl: payload.successUrl,
    cancelUrl: payload.cancelUrl,
    metadata: { userId: user.userId },
  });

  await prisma.payment.create({
    data: {
      transactionId: session.sessionId,
      bookingId: booking.id,
      amount: payload.amount,
      currency: currency.toUpperCase(),
      status: PaymentStatus.PENDING,
      paymentMethod: PaymentMethod.STRIPE,
    },
  });

  return {
    sessionId: session.sessionId,
    checkoutUrl: session.checkoutUrl,
    amount: payload.amount,
  };
}

export async function handleStripeWebhook(rawBody: Buffer, signature: string) {
  const stripeClient = getStripeClientSafe();
  const webhookSecret = getStripeWebhookSecretSafe();

  if (!stripeClient || !webhookSecret) {
    throw new ApiError(status.BAD_REQUEST, 'Stripe webhook is not configured');
  }

  let event: Stripe.Event;
  try {
    event = stripeClient.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid signature';
    throw new ApiError(status.BAD_REQUEST, `Webhook signature verification failed: ${msg}`);
  }

  if (event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded') {
    const txId =
      event.type === 'checkout.session.completed'
        ? (event.data.object as Stripe.Checkout.Session).id
        : (event.data.object as Stripe.PaymentIntent).id;

    const payment = await prisma.payment.findUnique({ where: { transactionId: txId } });
    if (!payment) {
      return { success: false, status: 'PAYMENT_NOT_FOUND', transactionId: txId };
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.PAID,
          paidAt: new Date(),
          paymentMethod: PaymentMethod.STRIPE,
          gatewayResponse: event.data.object as unknown as Prisma.InputJsonValue,
        },
      });

      const booking = await tx.booking.findUnique({ where: { id: payment.bookingId } });
      if (booking && booking.status !== BookingStatus.CANCELLED) {
        const paidAgg = await tx.payment.aggregate({
          where: { bookingId: booking.id, status: PaymentStatus.PAID },
          _sum: { amount: true },
        });
        const paidSum = paidAgg._sum.amount ?? 0;
        const nextPaymentStatus =
          paidSum >= booking.totalAmount ? PaymentStatus.PAID : PaymentStatus.PARTIAL;

        await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: BookingStatus.CONFIRMED,
            paymentStatus: nextPaymentStatus,
          },
        });

        const room = await tx.room.findUnique({ where: { id: booking.roomId } });
        if (room && room.status === RoomStatus.AVAILABLE) {
          await tx.room.update({
            where: { id: room.id },
            data: { status: RoomStatus.RESERVED },
          });
        }
      }
    });

    return { success: true, paymentId: payment.id, status: PaymentStatus.PAID };
  }

  return { success: false, status: 'IGNORED' };
}

export const PaymentService = {
  createPayment,
  initSslCommerzPayment,
  handleSslCommerzSuccess,
  handleSslCommerzFailOrCancel,
  getAllPayments,
  getPaymentsByBooking,
  updatePaymentStatus,
  createStripePaymentIntent,
  createStripeCheckoutSession,
  handleStripeWebhook,
};
