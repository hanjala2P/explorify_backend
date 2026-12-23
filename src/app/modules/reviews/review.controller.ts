import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { MESSAGES } from '../../constants/messages';
import { IAuthUser } from '../../../types/express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { IReviewFilterRequest } from './review.interface';
import { ReviewService } from './review.service';

const getSingleParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const createReview = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const result = await ReviewService.createReview(user.userId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: result,
  });
});

const getReviewsByRoom = catchAsync(async (req: Request, res: Response) => {
  const roomId = getSingleParam(req.params.roomId);
  const query = req.query as unknown as IReviewFilterRequest;
  const result = await ReviewService.getReviewsByRoom(roomId, query);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: {
      reviews: result.reviews,
      averageRating: result.averageRating,
      totalReviews: result.totalReviews,
    },
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.totalReviews,
      totalPage: result.totalPage,
    },
  });
});

const getAllReviews = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as unknown as IReviewFilterRequest;
  const result = await ReviewService.getAllReviews(query);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: {
      reviews: result.reviews,
      averageRating: result.averageRating,
      totalReviews: result.totalReviews,
    },
    meta: {
      page: result.page,
      limit: result.limit,
      total: result.totalReviews,
      totalPage: result.totalPage,
    },
  });
});

const updateOwnReview = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const id = getSingleParam(req.params.id);
  const result = await ReviewService.updateOwnReview(id, user.userId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: result,
  });
});

const replyToReview = catchAsync(async (req: Request, res: Response) => {
  const id = getSingleParam(req.params.id);
  const result = await ReviewService.replyToReview(id, req.body);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: result,
  });
});

const deleteReview = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const id = getSingleParam(req.params.id);
  const result = await ReviewService.deleteReview(id, user);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.DELETED,
    data: result,
  });
});

export const ReviewController = {
  createReview,
  getReviewsByRoom,
  getAllReviews,
  updateOwnReview,
  replyToReview,
  deleteReview,
};
