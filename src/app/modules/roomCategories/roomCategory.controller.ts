import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import status from '../../utils/httpStatus';
import { RoomCategoryService } from './roomCategory.service';
import { IRoomCategoryFilterRequest } from './roomCategory.interface';
import { MESSAGES } from '../../constants/messages';

const HTTP_OK = status.OK;
const HTTP_CREATED = status.CREATED;

const getSingleParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const createRoomCategory = catchAsync(async (req: Request, res: Response) => {
  const roomCategory = await RoomCategoryService.createRoomCategory(req.body);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: roomCategory,
  });
});

const getAllRoomCategories = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as unknown as IRoomCategoryFilterRequest;
  const result = await RoomCategoryService.getAllRoomCategories(query);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.data,
    meta: result.meta,
  });
});

const getSingleRoomCategory = catchAsync(async (req: Request, res: Response) => {
  const id = getSingleParam(req.params.id);
  const roomCategory = await RoomCategoryService.getSingleRoomCategory(id);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: roomCategory,
  });
});

const updateRoomCategory = catchAsync(async (req: Request, res: Response) => {
  const id = getSingleParam(req.params.id);
  const roomCategory = await RoomCategoryService.updateRoomCategory(id, req.body);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.UPDATED,
    data: roomCategory,
  });
});

const deleteRoomCategory = catchAsync(async (req: Request, res: Response) => {
  const id = getSingleParam(req.params.id);
  const roomCategory = await RoomCategoryService.deleteRoomCategory(id);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.DELETED,
    data: roomCategory,
  });
});

export const RoomCategoryController = {
  createRoomCategory,
  getAllRoomCategories,
  getSingleRoomCategory,
  updateRoomCategory,
  deleteRoomCategory,
};
