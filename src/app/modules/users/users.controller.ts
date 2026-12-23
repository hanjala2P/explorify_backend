import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { MESSAGES } from '../../constants/messages';
import { ApiError } from '../../errors/ApiError';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { isProfileCompleted, UserService } from './users.service';
import { updateMyProfileSchema, updateUserRoleOrStatusSchema } from './users.validation';

const getMyProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  const user = await UserService.getMyProfile(userId);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: user,
  });
});

const updateMyProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  const parseResult = updateMyProfileSchema.safeParse({ body: req.body });
  if (!parseResult.success) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.VALIDATION.VALIDATION_ERROR);
  }

  const user = await UserService.updateMyProfile(userId, parseResult.data.body);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: user,
  });
});

const getAllUsers = catchAsync(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;
  const role = req.query.role as string | undefined;
  const userStatus = req.query.status as string | undefined;

  const { users, meta } = await UserService.getAllUsers(page, limit, role, userStatus);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: users,
    meta,
  });
});

const getSingleUser = catchAsync(async (req: Request, res: Response) => {
  const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const user = await UserService.getSingleUser(userId);

  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.FETCHED,
    data: user,
  });
});

const updateUserRoleOrStatus = catchAsync(async (req: Request, res: Response) => {
  const userId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

  const parseResult = updateUserRoleOrStatusSchema.safeParse({ body: req.body });
  if (!parseResult.success) {
    throw new ApiError(status.BAD_REQUEST, MESSAGES.VALIDATION.VALIDATION_ERROR);
  }

  const user = await UserService.updateUserRoleOrStatus(userId, parseResult.data.body);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: user,
  });
});

const updateUserProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
  }

  let avatarUrl: string | undefined;
  if (req.file) {
    avatarUrl = await uploadToCloudinary(req.file.buffer, 'explorify/avatars');
  }

  const payload = {
    ...req.body,
    avatar: avatarUrl,
    isProfileCompleted: isProfileCompleted(req.body),
  };

  const user = await UserService.updateUserProfile(userId, avatarUrl, payload);
  sendResponse(res, {
    success: true,
    statusCode: status.OK,
    message: MESSAGES.COMMON.UPDATED,
    data: user,
  });
});

export const UserController = {
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  getSingleUser,
  updateUserRoleOrStatus,
  updateUserProfile,
};
