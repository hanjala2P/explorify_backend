import { Request, Response } from 'express';
import status from '../../utils/httpStatus';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import { RoomService } from './room.service';
import { MESSAGES } from '../../constants/messages';
import { ApiError } from '../../errors/ApiError';
import { IAuthUser } from '../../../types/express';

const HTTP_OK = status.OK;
const HTTP_CREATED = status.CREATED;

const HOUSEKEEPING_ALLOWED_STATUSES = ['CLEANING', 'MAINTENANCE', 'AVAILABLE'];

const normalizeRole = (role?: string): string => {
  const upper = (role || '').trim().toUpperCase();
  if (upper === 'ROOM-KEEPER' || upper === 'ROOM_KEEPER') return 'HOUSEKEEPING';
  return upper;
};

const createRoom = catchAsync(async (req: Request, res: Response) => {
  const files = req.files as Express.Multer.File[] | undefined;
  const room = await RoomService.createRoom(req.body, files);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: room,
  });
});

const getAllRooms = catchAsync(async (req: Request, res: Response) => {
  const result = await RoomService.getAllRooms(req.query as Record<string, unknown>);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.data,
    meta: result.meta,
  });
});

const getSingleRoom = catchAsync(async (req: Request, res: Response) => {
  const room = await RoomService.getSingleRoom(String(req.params.id));

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: room,
  });
});

const updateRoom = catchAsync(async (req: Request, res: Response) => {
  const user = req.user as IAuthUser;
  const files = req.files as Express.Multer.File[] | undefined;
  const role = normalizeRole(user?.role);

  // HOUSEKEEPING can only update room status (cleaning / maintenance / available after cleaning)
  if (role === 'HOUSEKEEPING') {
    const allowedFields = ['status'];
    const bodyKeys = Object.keys(req.body || {});
    const hasNonStatusField = bodyKeys.some((key) => !allowedFields.includes(key));

    if (hasNonStatusField || files?.length) {
      throw new ApiError(status.FORBIDDEN, 'Housekeeping can only update room status');
    }

    const nextStatus = String(req.body?.status || '').toUpperCase();
    if (!HOUSEKEEPING_ALLOWED_STATUSES.includes(nextStatus)) {
      throw new ApiError(
        status.FORBIDDEN,
        'Housekeeping can only set status to CLEANING, MAINTENANCE, or AVAILABLE',
      );
    }

    req.body = { status: nextStatus };
  }

  const room = await RoomService.updateRoom(String(req.params.id), req.body, files);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.UPDATED,
    data: room,
  });
});

const deleteRoom = catchAsync(async (req: Request, res: Response) => {
  const room = await RoomService.deleteRoom(String(req.params.id));

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.DELETED,
    data: room,
  });
});

export const RoomController = {
  createRoom,
  getAllRooms,
  getSingleRoom,
  updateRoom,
  deleteRoom,
};
