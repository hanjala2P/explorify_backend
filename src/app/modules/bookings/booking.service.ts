import { BookingStatus, Prisma, RoomStatus } from '@prisma/client';
import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IAuthUser } from '../../../types/express';
import { IBookingFilterRequest, ICreateBookingPayload } from './booking.interface';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function toUtcMidnight(date: Date | string): Date {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function generateBookingCode(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `BK-${timestamp}-${random}`;
}

async function createBooking(userId: string, payload: ICreateBookingPayload) {
  const room = await prisma.room.findFirst({
    where: { id: payload.roomId },
  });

  if (!room) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }
  if (!room.isActive) {
    throw new ApiError(status.BAD_REQUEST, 'Room is not active');
  }
  if (room.status === RoomStatus.MAINTENANCE) {
    throw new ApiError(status.CONFLICT, 'Room is under maintenance');
  }

  const category = await prisma.roomCategory.findFirst({
    where: { id: room.categoryId },
  });
  if (!category) {
    throw new ApiError(status.NOT_FOUND, 'Room category not found');
  }

  const adults = payload.adults ?? 1;
  const children = payload.children ?? 0;
  const pets = payload.pets ?? 0;
  const guestsCount = payload.guestsCount ?? adults + children;

  if (guestsCount > category.maxGuests) {
    throw new ApiError(
      status.BAD_REQUEST,
      `Guests count exceeds room capacity of ${category.maxGuests}`,
    );
  }

  const checkIn = toUtcMidnight(payload.checkInDate);
  const checkOut = toUtcMidnight(payload.checkOutDate);

  if (checkOut <= checkIn) {
    throw new ApiError(status.BAD_REQUEST, 'Check-out date must be after check-in date');
  }

  const overlappingBookings = await prisma.booking.count({
    where: {
      roomId: payload.roomId,
      status: { not: BookingStatus.CANCELLED },
      AND: [{ checkInDate: { lt: checkOut } }, { checkOutDate: { gt: checkIn } }],
    },
  });

  if (overlappingBookings > 0) {
    throw new ApiError(status.CONFLICT, 'Room is already booked for the selected dates');
  }

  const calculatedNights = Math.max(1, Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY));
  const nights = payload.nights ?? calculatedNights;
  const petFee = payload.petFee ?? 0;
  const totalAmount = payload.totalAmount ?? nights * Number(category.basePrice) + petFee;

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        bookingCode: generateBookingCode(),
        userId,
        roomId: payload.roomId,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        nights,
        guestsCount,
        adults,
        children,
        pets,
        petFee,
        guestName: payload.guestName,
        guestEmail: payload.guestEmail,
        guestPhone: payload.guestPhone,
        totalAmount,
        notes: payload.notes,
        status: BookingStatus.PENDING,
        paymentStatus: 'PENDING',
      },
      include: {
        room: {
          select: { id: true, roomNumber: true, status: true },
        },
        payments: {
          select: {
            id: true,
            transactionId: true,
            amount: true,
            currency: true,
            status: true,
            paymentMethod: true,
            paidAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (room.status === RoomStatus.AVAILABLE) {
      await tx.room.update({
        where: { id: room.id },
        data: { status: RoomStatus.RESERVED },
      });
    }

    return created;
  });

  return booking;
}

async function getAllBookings(query: IBookingFilterRequest, user: IAuthUser) {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.BookingWhereInput = {};

  if (user.role === 'GUEST') {
    whereConditions.userId = user.userId;
  } else if (query.userId) {
    whereConditions.userId = query.userId;
  }

  if (query.status) {
    whereConditions.status = query.status as Prisma.EnumBookingStatusFilter;
  }
  if (query.paymentStatus) {
    whereConditions.paymentStatus = query.paymentStatus as Prisma.EnumPaymentStatusFilter;
  }
  if (query.roomId) {
    whereConditions.roomId = query.roomId;
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        room: { select: { id: true, roomNumber: true, status: true } },
        payments: {
          select: {
            id: true,
            transactionId: true,
            amount: true,
            currency: true,
            status: true,
            paymentMethod: true,
            paidAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.booking.count({ where: whereConditions }),
  ]);

  return {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    data: bookings,
  };
}

async function getSingleBooking(id: string, user: IAuthUser) {
  const booking = await prisma.booking.findFirst({
    where: { id },
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      room: { select: { id: true, roomNumber: true, status: true } },
      payments: {
        select: {
          id: true,
          transactionId: true,
          amount: true,
          currency: true,
          status: true,
          paymentMethod: true,
          paidAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (user.role === 'GUEST' && booking.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to access this booking');
  }

  return booking;
}

async function updateBookingStatus(id: string, statusValue: BookingStatus, user: IAuthUser) {
  const booking = await prisma.booking.findFirst({ where: { id } });
  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }

  if (user.role === 'GUEST') {
    if (booking.userId !== user.userId) {
      throw new ApiError(status.FORBIDDEN, 'You do not have permission to update this booking');
    }
    if (statusValue !== BookingStatus.CANCELLED) {
      throw new ApiError(status.FORBIDDEN, 'Guests are only allowed to cancel their own bookings');
    }
    if (booking.status !== BookingStatus.PENDING && booking.status !== BookingStatus.CONFIRMED) {
      throw new ApiError(status.BAD_REQUEST, 'Only PENDING or CONFIRMED bookings can be cancelled by a guest');
    }
  }

  const roomStatusMap: Partial<Record<BookingStatus, RoomStatus>> = {
    [BookingStatus.CONFIRMED]: RoomStatus.RESERVED,
    [BookingStatus.CHECKED_IN]: RoomStatus.OCCUPIED,
    [BookingStatus.CHECKED_OUT]: RoomStatus.CLEANING,
    [BookingStatus.CANCELLED]: RoomStatus.AVAILABLE,
  };

  return prisma.$transaction(async (tx) => {
    const updatedBooking = await tx.booking.update({
      where: { id },
      data: { status: statusValue },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        room: { select: { id: true, roomNumber: true, status: true } },
        payments: {
          select: {
            id: true,
            transactionId: true,
            amount: true,
            currency: true,
            status: true,
            paymentMethod: true,
            paidAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const nextRoomStatus = roomStatusMap[statusValue];
    if (nextRoomStatus) {
      const currentRoom = await tx.room.findUnique({
        where: { id: booking.roomId },
        select: { status: true },
      });

      if (currentRoom && currentRoom.status !== RoomStatus.MAINTENANCE) {
        if (statusValue === BookingStatus.CANCELLED) {
          const activeOtherBookings = await tx.booking.count({
            where: {
              roomId: booking.roomId,
              id: { not: id },
              status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
            },
          });
          if (activeOtherBookings === 0) {
            await tx.room.update({
              where: { id: booking.roomId },
              data: { status: RoomStatus.AVAILABLE },
            });
          }
        } else {
          await tx.room.update({
            where: { id: booking.roomId },
            data: { status: nextRoomStatus },
          });
        }
      }
    }

    return updatedBooking;
  });
}

export const BookingService = {
  createBooking,
  getAllBookings,
  getSingleBooking,
  updateBookingStatus,
};
