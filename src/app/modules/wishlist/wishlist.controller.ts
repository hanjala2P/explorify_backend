import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { ApiError } from '../../errors/ApiError';
import { MESSAGES } from '../../constants/messages';
import { WishlistService } from './wishlist.service';

const HTTP_OK = status.OK;

const getWishlist = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, 'User not authenticated');
  }

  const result = await WishlistService.getWishlist(userId, req.query as Record<string, unknown>);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.data,
    meta: result.meta,
  });
});

const toggleWishlist = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, 'User not authenticated');
  }

  const result = await WishlistService.toggleWishlist(userId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: result.action === 'added' ? 'Room added to wishlist' : 'Room removed from wishlist',
    data: result,
  });
});

const removeFromWishlist = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, 'User not authenticated');
  }

  const result = await WishlistService.removeFromWishlist(userId, String(req.params.roomId));

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: 'Room removed from wishlist',
    data: result,
  });
});

export const WishlistController = {
  getWishlist,
  toggleWishlist,
  removeFromWishlist,
};
