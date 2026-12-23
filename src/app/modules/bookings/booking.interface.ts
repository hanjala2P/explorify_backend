import { BookingStatus } from '@prisma/client';

export interface ICreateBookingPayload {
  roomId: string;
  checkInDate: Date | string;
  checkOutDate: Date | string;
  nights?: number;
  guestsCount?: number;
  adults?: number;
  children?: number;
  pets?: number;
  petFee?: number;
  totalAmount?: number;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  notes?: string;
  paymentMethod?: string;
}

export interface IUpdateBookingStatusPayload {
  status: BookingStatus;
}

export interface IBookingFilterRequest {
  page?: number;
  limit?: number;
  status?: string;
  paymentStatus?: string;
  roomId?: string;
  userId?: string;
}
