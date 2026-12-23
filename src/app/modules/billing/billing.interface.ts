export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  ISSUED = 'ISSUED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
  CANCELLED = 'CANCELLED',
}

export enum ExtraChargeCategory {
  ROOM_SERVICE = 'ROOM_SERVICE',
  LAUNDRY = 'LAUNDRY',
  FOOD = 'FOOD',
  EXTRA_BED = 'EXTRA_BED',
  OTHER = 'OTHER',
}

export interface IExtraChargeItem {
  title: string;
  amount: number;
  quantity: number;
  category?: ExtraChargeCategory;
}

export interface IGenerateInvoicePayload {
  bookingId: string;
  extraCharges?: IExtraChargeItem[];
  discount?: number;
  taxRate?: number;
  notes?: string;
}

export interface IAddExtraChargePayload {
  title: string;
  amount: number;
  quantity?: number;
  category?: ExtraChargeCategory;
}

export interface IUpdateInvoicePayload {
  discount?: number;
  taxAmount?: number;
  status?: InvoiceStatus;
  notes?: string;
}

export interface IBillingFilterRequest {
  page?: number;
  limit?: number;
  status?: InvoiceStatus;
  bookingId?: string;
  userId?: string;
}
