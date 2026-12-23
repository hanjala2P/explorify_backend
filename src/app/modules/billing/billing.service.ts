import { PaymentStatus, Prisma } from '@prisma/client';
import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IAuthUser } from '../../../types/express';
import {
  IAddExtraChargePayload,
  IBillingFilterRequest,
  IExtraChargeItem,
  IGenerateInvoicePayload,
  InvoiceStatus,
} from './billing.interface';

const invoiceInclude = {
  booking: {
    select: {
      id: true,
      bookingCode: true,
      checkInDate: true,
      checkOutDate: true,
      status: true,
      paymentStatus: true,
      totalAmount: true,
      room: { select: { id: true, roomNumber: true, status: true } },
    },
  },
  user: {
    select: { id: true, fullName: true, email: true, phone: true },
  },
};

async function getPaidAmount(bookingId: string): Promise<number> {
  const payments = await prisma.payment.findMany({
    where: { bookingId, status: PaymentStatus.PAID },
    select: { amount: true },
  });

  return Number(payments.reduce((sum, p) => sum + (p.amount || 0), 0).toFixed(2));
}

function calculateDueAmount(grandTotal: number, paidAmount: number): number {
  return Number(Math.max(0, grandTotal - paidAmount).toFixed(2));
}

function determineInvoiceStatus(
  paidAmount: number,
  grandTotal: number,
  currentStatus?: InvoiceStatus,
): InvoiceStatus {
  if (currentStatus === InvoiceStatus.CANCELLED) return InvoiceStatus.CANCELLED;
  if (grandTotal > 0 && paidAmount >= grandTotal) return InvoiceStatus.PAID;
  if (paidAmount > 0) return InvoiceStatus.PARTIALLY_PAID;
  return InvoiceStatus.ISSUED;
}

function generateInvoiceNumber(): string {
  const randomSuffix = Math.floor(100000 + Math.random() * 900000);
  return `INV-${new Date().getFullYear()}-${randomSuffix}`;
}

function parseExtraCharges(raw: Prisma.JsonValue | null): IExtraChargeItem[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .filter(
      (item): item is Prisma.JsonObject =>
        typeof item === 'object' && item !== null && !Array.isArray(item),
    )
    .map((item) => {
      const parsed: IExtraChargeItem = {
        title: typeof item.title === 'string' ? item.title : 'Extra Charge',
        amount: typeof item.amount === 'number' ? item.amount : 0,
        quantity: typeof item.quantity === 'number' ? item.quantity : 1,
      };

      if (typeof item.category === 'string' && item.category.trim()) {
        parsed.category = item.category as IExtraChargeItem['category'];
      }

      return parsed;
    });
}

async function generateOrSyncInvoice(_user: IAuthUser, payload: IGenerateInvoicePayload) {
  const booking = await prisma.booking.findUnique({
    where: { id: payload.bookingId },
    include: {
      room: {
        select: { id: true, roomNumber: true },
      },
      user: {
        select: { id: true, fullName: true, email: true, phone: true },
      },
    },
  });

  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }

  const existingInvoice = await prisma.invoice.findUnique({
    where: { bookingId: booking.id },
  });

  const extraCharges: IExtraChargeItem[] =
    payload.extraCharges ??
    (existingInvoice ? parseExtraCharges(existingInvoice.extraCharges) : []);

  const roomCharge = booking.totalAmount;
  const extraChargesTotal = Number(
    extraCharges.reduce((sum, item) => sum + item.amount * (item.quantity || 1), 0).toFixed(2),
  );
  const discount = payload.discount ?? existingInvoice?.discount ?? 0;
  const taxableBase = Math.max(0, roomCharge + extraChargesTotal - discount);
  const taxAmount =
    payload.taxRate !== undefined
      ? Number(((taxableBase * payload.taxRate) / 100).toFixed(2))
      : (existingInvoice?.taxAmount ?? 0);

  const grandTotal = Number((taxableBase + taxAmount).toFixed(2));
  const paidAmount = await getPaidAmount(booking.id);
  const dueAmount = calculateDueAmount(grandTotal, paidAmount);
  const nextStatus = determineInvoiceStatus(
    paidAmount,
    grandTotal,
    existingInvoice?.status as InvoiceStatus | undefined,
  );

  const extraChargesJson = extraCharges as unknown as Prisma.InputJsonValue;

  const invoice = existingInvoice
    ? await prisma.invoice.update({
        where: { id: existingInvoice.id },
        data: {
          roomCharge,
          extraCharges: extraChargesJson,
          extraChargesTotal,
          discount,
          taxAmount,
          grandTotal,
          paidAmount,
          dueAmount,
          status: nextStatus,
          notes: payload.notes ?? existingInvoice.notes,
        },
        include: invoiceInclude,
      })
    : await prisma.invoice.create({
        data: {
          invoiceNumber: generateInvoiceNumber(),
          bookingId: booking.id,
          userId: booking.userId,
          roomCharge,
          extraCharges: extraChargesJson,
          extraChargesTotal,
          discount,
          taxAmount,
          grandTotal,
          paidAmount,
          dueAmount,
          status: nextStatus,
          notes: payload.notes,
        },
        include: invoiceInclude,
      });

  return { invoice };
}

async function addExtraChargeToInvoice(
  bookingId: string,
  user: IAuthUser,
  item: IAddExtraChargePayload,
) {
  let existingInvoice = await prisma.invoice.findUnique({ where: { bookingId } });

  if (!existingInvoice) {
    const generated = await generateOrSyncInvoice(user, { bookingId });
    existingInvoice = generated.invoice;
  }

  const currentItems = parseExtraCharges(existingInvoice.extraCharges);
  const newItem: IExtraChargeItem = {
    title: item.title,
    amount: item.amount,
    quantity: item.quantity ?? 1,
    ...(item.category ? { category: item.category } : {}),
  };

  const updatedItems = [...currentItems, newItem];
  const extraChargesTotal = Number(
    updatedItems.reduce((sum, entry) => sum + entry.amount * entry.quantity, 0).toFixed(2),
  );

  const taxableBase = Math.max(0, existingInvoice.roomCharge + extraChargesTotal - existingInvoice.discount);
  const grandTotal = Number((taxableBase + existingInvoice.taxAmount).toFixed(2));
  const paidAmount = await getPaidAmount(bookingId);
  const dueAmount = calculateDueAmount(grandTotal, paidAmount);
  const nextStatus = determineInvoiceStatus(
    paidAmount,
    grandTotal,
    existingInvoice.status as InvoiceStatus,
  );

  const invoice = await prisma.invoice.update({
    where: { id: existingInvoice.id },
    data: {
      extraCharges: updatedItems as unknown as Prisma.InputJsonValue,
      extraChargesTotal,
      grandTotal,
      paidAmount,
      dueAmount,
      status: nextStatus,
    },
    include: invoiceInclude,
  });

  return { invoice };
}

async function getInvoiceByBooking(bookingId: string, user: IAuthUser) {
  const invoice = await prisma.invoice.findUnique({
    where: { bookingId },
    include: invoiceInclude,
  });

  if (!invoice || invoice.isDeleted) {
    throw new ApiError(status.NOT_FOUND, 'Invoice not found for this booking');
  }
  if (user.role === 'GUEST' && invoice.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to view this invoice');
  }

  const paidAmount = await getPaidAmount(bookingId);
  const dueAmount = calculateDueAmount(invoice.grandTotal, paidAmount);
  const nextStatus = determineInvoiceStatus(
    paidAmount,
    invoice.grandTotal,
    invoice.status as InvoiceStatus,
  );

  if (
    paidAmount !== invoice.paidAmount ||
    dueAmount !== invoice.dueAmount ||
    nextStatus !== invoice.status
  ) {
    return prisma.invoice.update({
      where: { id: invoice.id },
      data: { paidAmount, dueAmount, status: nextStatus },
      include: invoiceInclude,
    });
  }

  return invoice;
}

async function getAllInvoices(user: IAuthUser, query: IBillingFilterRequest) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.InvoiceWhereInput = { isDeleted: false };

  if (user.role === 'GUEST') {
    whereConditions.userId = user.userId;
  } else if (query.userId) {
    whereConditions.userId = query.userId;
  }

  if (query.status) whereConditions.status = query.status;
  if (query.bookingId) whereConditions.bookingId = query.bookingId;

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: invoiceInclude,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.invoice.count({ where: whereConditions }),
  ]);

  return {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    invoices,
  };
}

export const BillingService = {
  generateOrSyncInvoice,
  addExtraChargeToInvoice,
  getInvoiceByBooking,
  getAllInvoices,
};
