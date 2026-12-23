import { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import status from '../../utils/httpStatus';
import { PropertyService } from './property.service';
import { IPropertyFilterRequest } from './property.interface';
import { MESSAGES } from '../../constants/messages';

const HTTP_OK = status.OK;
const HTTP_CREATED = status.CREATED;

const getSingleParam = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
};

const createProperty = catchAsync(async (req: Request, res: Response) => {
  const property = await PropertyService.createProperty(req.body);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_CREATED,
    message: MESSAGES.COMMON.CREATED,
    data: property,
  });
});

const getAllProperties = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as unknown as IPropertyFilterRequest;
  const result = await PropertyService.getAllProperties(query);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result.data,
    meta: result.meta,
  });
});

const getSingleProperty = catchAsync(async (req: Request, res: Response) => {
  const propertyId = getSingleParam(req.params.id);
  const property = await PropertyService.getSingleProperty(propertyId);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: property,
  });
});

const updateProperty = catchAsync(async (req: Request, res: Response) => {
  const propertyId = getSingleParam(req.params.id);
  const property = await PropertyService.updateProperty(propertyId, req.body);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.UPDATED,
    data: property,
  });
});

const deleteProperty = catchAsync(async (req: Request, res: Response) => {
  const propertyId = getSingleParam(req.params.id);
  const property = await PropertyService.deleteProperty(propertyId);

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.DELETED,
    data: property,
  });
});

export const PropertyController = {
  createProperty,
  getAllProperties,
  getSingleProperty,
  updateProperty,
  deleteProperty,
};
