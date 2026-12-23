import { PaymentMethod, PaymentStatus } from '@prisma/client';

export interface ICreatePaymentPayload {
  bookingId: string;
  amount: number;
  paymentMethod: PaymentMethod;
}

export interface ICreateStripeIntentPayload {
  bookingId: string;
  amount: number;
}

export interface ICreateStripeCheckoutSessionPayload {
  bookingId: string;
  amount: number;
  currency?: string;
  successUrl: string;
  cancelUrl: string;
}

export interface IInitSslPaymentPayload {
  bookingId: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  ipnUrl: string;
}

export interface ISslCallbackPayload {
  total_amount?: string;
  currency?: string;
  tran_id: string;
  val_id?: string;
  status?: string;
  card_type?: string;
  card_brand?: string;
  bank_type?: string;
  transaction_id?: string;
  by_id?: string;
  by_url?: string;
  risk?: string;
}

export interface IUpdatePaymentStatusPayload {
  status: PaymentStatus;
  paymentMethod?: PaymentMethod;
  failureReason?: string;
}

export interface IPaymentFilterRequest {
  page?: number;
  limit?: number;
  status?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  bookingId?: string;
  userId?: string;
}

export interface IPaymentResponse {
  id: string;
  transactionId: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAt?: string;
  failureReason?: string | null;
  gatewayResponse?: unknown;
}
