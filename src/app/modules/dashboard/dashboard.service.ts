import { BookingStatus, PaymentStatus, RoomStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import {
  IDashboardOperations,
  IDashboardOverview,
  IPaymentMethodBreakdown,
  IRevenueReportQuery,
  IRevenueReportResponse,
} from './dashboard.interface';

function startOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0));
}

function endOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));
}

function startOfUtcMonth(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
}

export async function getOverviewStats(): Promise<IDashboardOverview> {
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const monthStart = startOfUtcMonth(now);

  const [
    totalRooms,
    availableRooms,
    occupiedRooms,
    cleaningRooms,
    reservedRooms,
    maintenanceRooms,
    totalBookings,
    pendingBookings,
    confirmedBookings,
    checkedInBookings,
    checkedOutBookings,
    cancelledBookings,
    totalRevenueResult,
    todayRevenueResult,
    currentMonthRevenueResult,
    dueAmountResult,
    pendingAdvanceBookings,
    ratingsAgg,
    totalReviews,
  ] = await Promise.all([
    prisma.room.count(),
    prisma.room.count({ where: { status: RoomStatus.AVAILABLE } }),
    prisma.room.count({ where: { status: RoomStatus.OCCUPIED } }),
    prisma.room.count({ where: { status: RoomStatus.CLEANING } }),
    prisma.room.count({ where: { status: RoomStatus.RESERVED } }),
    prisma.room.count({ where: { status: RoomStatus.MAINTENANCE } }),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: BookingStatus.PENDING } }),
    prisma.booking.count({ where: { status: BookingStatus.CONFIRMED } }),
    prisma.booking.count({ where: { status: BookingStatus.CHECKED_IN } }),
    prisma.booking.count({ where: { status: BookingStatus.CHECKED_OUT } }),
    prisma.booking.count({ where: { status: BookingStatus.CANCELLED } }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID, paidAt: { gte: todayStart } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID, paidAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.invoice.aggregate({
      where: { status: { not: 'CANCELLED' }, isDeleted: false },
      _sum: { dueAmount: true },
    }),
    prisma.booking.count({
      where: {
        status: BookingStatus.PENDING,
        paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.PARTIAL] },
      },
    }),
    prisma.review.aggregate({
      where: { isDeleted: false },
      _avg: { rating: true },
    }),
    prisma.review.count({ where: { isDeleted: false } }),
  ]);

  const averageRating = ratingsAgg._avg.rating
    ? Math.round(ratingsAgg._avg.rating * 10) / 10
    : 0;

  return {
    totalRooms,
    availableRooms,
    occupiedRooms,
    cleaningRooms,
    reservedRooms,
    maintenanceRooms,
    totalBookings,
    pendingBookings,
    confirmedBookings,
    checkedInBookings,
    checkedOutBookings,
    cancelledBookings,
    totalRevenue: totalRevenueResult._sum.amount ?? 0,
    todayRevenue: todayRevenueResult._sum.amount ?? 0,
    currentMonthRevenue: currentMonthRevenueResult._sum.amount ?? 0,
    totalDueFromInvoices: dueAmountResult._sum.dueAmount ?? 0,
    pendingAdvanceBookings,
    averageRating,
    totalReviews,
  };
}

export async function getTodayOperations(): Promise<IDashboardOperations> {
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const todayEnd = endOfUtcDay(now);

  const [todayCheckIns, todayCheckOuts, unpaidBookings] = await Promise.all([
    prisma.booking.count({
      where: {
        checkInDate: { gte: todayStart, lte: todayEnd },
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
      },
    }),
    prisma.booking.count({
      where: {
        checkOutDate: { gte: todayStart, lte: todayEnd },
        status: { in: [BookingStatus.CHECKED_IN, BookingStatus.CHECKED_OUT] },
      },
    }),
    prisma.booking.findMany({
      where: {
        status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
        paymentStatus: { in: [PaymentStatus.PENDING, PaymentStatus.PARTIAL] },
      },
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, email: true } },
        room: { select: { roomNumber: true } },
        payments: {
          where: { status: PaymentStatus.PAID },
          select: { amount: true },
        },
      },
    }),
  ]);

  const unpaidLargeBookings = unpaidBookings.map((booking) => {
    const paidSum = booking.payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const advanceRequired = Math.max(0, Math.round(booking.totalAmount * 0.3));
    return {
      bookingId: booking.id,
      bookingCode: booking.bookingCode,
      userName: booking.user.fullName ?? booking.user.email,
      roomNumber: booking.room.roomNumber,
      advanceRequired,
      isAdvancePaid: paidSum >= advanceRequired,
    };
  });

  return {
    todayCheckIns,
    todayCheckOuts,
    unpaidLargeBookings,
  };
}

export async function getRevenueReport(query: IRevenueReportQuery): Promise<IRevenueReportResponse> {
  const now = new Date();
  const defaultFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const fromDate = query.fromDate ? startOfUtcDay(new Date(query.fromDate)) : startOfUtcDay(defaultFrom);
  const toDate = query.toDate ? endOfUtcDay(new Date(query.toDate)) : endOfUtcDay(now);

  const payments = await prisma.payment.findMany({
    where: {
      status: PaymentStatus.PAID,
      paidAt: { gte: fromDate, lte: toDate },
    },
    select: {
      amount: true,
      paymentMethod: true,
    },
  });

  const totalRevenue = payments.reduce((sum, payment) => sum + (payment.amount || 0), 0);
  const transactionCount = payments.length;

  const methodMap = new Map<string, { amount: number; count: number }>();
  for (const payment of payments) {
    const method = payment.paymentMethod || 'UNKNOWN';
    const current = methodMap.get(method) ?? { amount: 0, count: 0 };
    current.amount += payment.amount || 0;
    current.count += 1;
    methodMap.set(method, current);
  }

  const breakdownByMethod: IPaymentMethodBreakdown[] = Array.from(methodMap.entries()).map(
    ([paymentMethod, stats]) => ({
      paymentMethod,
      amount: stats.amount,
      count: stats.count,
    }),
  );

  return {
    totalRevenue,
    transactionCount,
    breakdownByMethod,
  };
}

export const DashboardService = {
  getOverviewStats,
  getTodayOperations,
  getRevenueReport,
};
