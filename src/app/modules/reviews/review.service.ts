import { Prisma } from '@prisma/client';
import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IAuthUser } from '../../../types/express';
import {
  IAdminReplyReviewPayload,
  ICreateReviewPayload,
  IReviewFilterRequest,
  IUpdateReviewPayload,
} from './review.interface';

const reviewInclude = {
  user: {
    select: { id: true, fullName: true },
  },
  room: {
    select: { id: true, roomNumber: true },
  },
} satisfies Prisma.ReviewInclude;

function computeAverageRating(ratings: number[]): number {
  if (ratings.length === 0) return 0;
  const sum = ratings.reduce((a, b) => a + b, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

async function syncRoomRating(roomId: string): Promise<void> {
  const ratings = await prisma.review.findMany({
    where: { roomId, isDeleted: false },
    select: { rating: true },
  });

  const reviewsCount = ratings.length;
  const average = reviewsCount > 0 ? computeAverageRating(ratings.map((r) => r.rating)) : 4.8;

  await prisma.room.update({
    where: { id: roomId },
    data: { rating: average, reviewsCount },
  });
}

async function createReview(userId: string, payload: ICreateReviewPayload) {
  const booking = await prisma.booking.findFirst({
    where: { id: payload.bookingId },
  });

  if (!booking) {
    throw new ApiError(status.NOT_FOUND, 'Booking not found');
  }
  if (booking.userId !== userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to review this booking');
  }
  if (booking.status !== 'CHECKED_OUT') {
    throw new ApiError(status.BAD_REQUEST, 'Only bookings with status CHECKED_OUT can be reviewed');
  }

  const existingReview = await prisma.review.findUnique({
    where: { bookingId: payload.bookingId },
  });
  if (existingReview) {
    throw new ApiError(status.CONFLICT, 'Booking already has a review');
  }

  const review = await prisma.review.create({
    data: {
      bookingId: payload.bookingId,
      roomId: booking.roomId,
      userId,
      rating: payload.rating,
      title: payload.title,
      comment: payload.comment,
    },
    include: reviewInclude,
  });

  await syncRoomRating(booking.roomId);
  return review;
}

async function getReviewsByRoom(roomId: string, query: IReviewFilterRequest) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.ReviewWhereInput = {
    roomId,
    isDeleted: false,
  };

  if (query.rating) {
    whereConditions.rating = Number(query.rating);
  }

  const [reviews, total, allRatings] = await Promise.all([
    prisma.review.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.review.count({ where: whereConditions }),
    prisma.review.findMany({
      where: { roomId, isDeleted: false },
      select: { rating: true },
    }),
  ]);

  return {
    reviews,
    averageRating: computeAverageRating(allRatings.map((r) => r.rating)),
    totalReviews: total,
    page,
    limit,
    totalPage: Math.ceil(total / limit),
  };
}

async function getAllReviews(query: IReviewFilterRequest) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.ReviewWhereInput = {
    isDeleted: false,
  };

  if (query.rating) whereConditions.rating = Number(query.rating);
  if (query.bookingId) whereConditions.bookingId = query.bookingId;
  if (query.userId) whereConditions.userId = query.userId;

  const [reviews, total, allRatings] = await Promise.all([
    prisma.review.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: reviewInclude,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.review.count({ where: whereConditions }),
    prisma.review.findMany({
      where: whereConditions,
      select: { rating: true },
    }),
  ]);

  return {
    reviews,
    averageRating: computeAverageRating(allRatings.map((r) => r.rating)),
    totalReviews: total,
    page,
    limit,
    totalPage: Math.ceil(total / limit),
  };
}

async function updateOwnReview(id: string, userId: string, payload: IUpdateReviewPayload) {
  const existingReview = await prisma.review.findFirst({
    where: { id, userId },
  });

  if (!existingReview) {
    throw new ApiError(status.NOT_FOUND, 'Review not found');
  }
  if (existingReview.isDeleted) {
    throw new ApiError(status.BAD_REQUEST, 'Review is deleted');
  }

  const review = await prisma.review.update({
    where: { id },
    data: {
      ...(payload.rating !== undefined && { rating: payload.rating }),
      ...(payload.title !== undefined && { title: payload.title }),
      ...(payload.comment !== undefined && { comment: payload.comment }),
    },
    include: reviewInclude,
  });

  if (payload.rating !== undefined) {
    await syncRoomRating(existingReview.roomId);
  }

  return review;
}

async function replyToReview(id: string, payload: IAdminReplyReviewPayload) {
  const existingReview = await prisma.review.findFirst({
    where: { id, isDeleted: false },
  });

  if (!existingReview) {
    throw new ApiError(status.NOT_FOUND, 'Review not found');
  }

  return prisma.review.update({
    where: { id },
    data: {
      adminReply: payload.adminReply,
      repliedAt: new Date(),
    },
    include: reviewInclude,
  });
}

async function deleteReview(id: string, user: IAuthUser) {
  const existingReview = await prisma.review.findFirst({ where: { id } });

  if (!existingReview) {
    throw new ApiError(status.NOT_FOUND, 'Review not found');
  }
  if (user.role === 'GUEST' && existingReview.userId !== user.userId) {
    throw new ApiError(status.FORBIDDEN, 'You do not have permission to delete this review');
  }

  const review = await prisma.review.update({
    where: { id },
    data: { isDeleted: true },
  });

  await syncRoomRating(existingReview.roomId);
  return review;
}

export const ReviewService = {
  createReview,
  getReviewsByRoom,
  getAllReviews,
  updateOwnReview,
  replyToReview,
  deleteReview,
};
