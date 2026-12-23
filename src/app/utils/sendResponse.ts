import { Response } from 'express';

export interface IMeta {
  page: number;
  limit: number;
  total: number;
  totalPage?: number;
}

export interface IApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  meta?: IMeta;
  data?: T | null;
}

export const sendResponse = <T>(res: Response, payload: IApiResponse<T>): void => {
  const responseBody: IApiResponse<T> = {
    success: payload.success,
    statusCode: payload.statusCode,
    message: payload.message,
    ...(payload.meta !== undefined && { meta: payload.meta }),
    ...(payload.data !== undefined && { data: payload.data }),
  };

  res.status(payload.statusCode).json(responseBody);
};
