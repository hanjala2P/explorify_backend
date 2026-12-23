import { NextFunction, Request, Response } from 'express';
import status from '../utils/httpStatus';
import jwt from 'jsonwebtoken';
import { IAuthUser } from '../../types/express';
import { config } from '../config';
import { MESSAGES } from '../constants/messages';
import { ApiError } from '../errors/ApiError';
import { prisma } from '../lib/prisma';
import { catchAsync } from '../utils/catchAsync';

const normalizeRole = (role?: string): string => {
  const upper = (role || '').trim().toUpperCase();
  if (upper === 'ROOM-KEEPER' || upper === 'ROOM_KEEPER') return 'HOUSEKEEPING';
  return upper;
};

const extractToken = (req: Request): string | undefined => {
  const authHeader = req?.headers?.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const cookieToken = req?.cookies?.accessToken;
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return undefined;
};

const auth = (...userRoles: string[]) => {
  return catchAsync(async (req: Request, _res: Response, next: NextFunction) => {
    const token = extractToken(req);

    if (!token) {
      throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.UNAUTHORIZED);
    }

    let decoded: IAuthUser;
    try {
      decoded = jwt.verify(token, config.jwt_access_secret, {
        algorithms: ['HS256'],
      }) as IAuthUser;
    } catch {
      throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.TOKEN_INVALID);
    }

    const user = await prisma.user.findFirst({
      where: {
        id: decoded.userId,
        isDeleted: false,
      },
      include: {
        verification: true,
      },
    });

    if (!user) {
      throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
    }

    if (user.status === 'blocked') {
      throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_BLOCKED);
    }

    if (!user.verification?.status) {
      throw new ApiError(status.UNAUTHORIZED, MESSAGES.AUTH.ACCOUNT_NOT_VERIFIED);
    }

    const allowedRoles = userRoles.map(normalizeRole);
    const effectiveRole = normalizeRole(user.role);

    if (allowedRoles.length && !allowedRoles.includes(effectiveRole)) {
      throw new ApiError(status.FORBIDDEN, MESSAGES.AUTH.ACCESS_DENIED);
    }

    req.user = {
      ...decoded,
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    next();
  });
};

export default auth;
