import { Prisma, UserRole, UserStatus } from '@prisma/client';
import status from '../../utils/httpStatus';
import { z } from 'zod';
import { MESSAGES } from '../../constants/messages';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import {
  profileCompletionSchema,
  updateMyProfileSchema,
  updateUserRoleOrStatusSchema,
} from './users.validation';

const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  status: true,
  isDeleted: true,
  needsPasswordChange: true,
  passwordChangedAt: true,
  avatar: true,
  gender: true,
  dateOfBirth: true,
  address: true,
  city: true,
  country: true,
  nidOrPassport: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  isProfileCompleted: true,
  createdAt: true,
  updatedAt: true,
  verification: {
    select: {
      status: true,
    },
  },
} satisfies Prisma.UserSelect;

export const isProfileCompleted = (payload: {
  fullName?: string | null;
  phone?: string | null;
  address?: string | null;
  nidOrPassport?: string | null;
}): boolean => {
  const coreFields = [payload.fullName, payload.phone, payload.address, payload.nidOrPassport];
  return coreFields.every((field) => typeof field === 'string' && field.trim().length > 0);
};

const getMyProfile = async (userId: string) => {
  const user = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: safeUserSelect,
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  return user;
};

const updateMyProfile = async (
  userId: string,
  payload: z.infer<typeof updateMyProfileSchema>['body'],
) => {
  const existing = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: { id: true },
  });

  if (!existing) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  return prisma.user.update({
    where: { id: userId },
    data: payload,
    select: safeUserSelect,
  });
};

const updateUserProfile = async (
  userId: string,
  avatarUrl: string | undefined,
  payload: z.infer<typeof profileCompletionSchema>['body'],
) => {
  const existing = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: {
      id: true,
      fullName: true,
      phone: true,
      address: true,
      nidOrPassport: true,
      avatar: true,
    },
  });

  if (!existing) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  const mergedForCompletion = {
    fullName: payload.fullName ?? existing.fullName,
    phone: payload.phone ?? existing.phone,
    address: payload.address ?? existing.address,
    nidOrPassport: payload.nidOrPassport ?? existing.nidOrPassport,
  };

  return prisma.user.update({
    where: { id: userId },
    data: {
      ...payload,
      ...(avatarUrl !== undefined ? { avatar: avatarUrl } : {}),
      isProfileCompleted: isProfileCompleted(mergedForCompletion),
    },
    select: safeUserSelect,
  });
};

const getAllUsers = async (
  page: number = 1,
  limit: number = 10,
  role?: string,
  userStatus?: string,
) => {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  const skip = (safePage - 1) * safeLimit;

  const whereConditions: Prisma.UserWhereInput = {
    isDeleted: false,
  };

  if (role) {
    const normalizedRole = role.trim().toUpperCase();
    if (Object.values(UserRole).includes(normalizedRole as UserRole)) {
      whereConditions.role = normalizedRole as UserRole;
    }
  }

  if (userStatus) {
    const normalizedStatus = userStatus.trim().toLowerCase();
    if (Object.values(UserStatus).includes(normalizedStatus as UserStatus)) {
      whereConditions.status = normalizedStatus as UserStatus;
    }
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where: whereConditions,
      skip,
      take: safeLimit,
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        status: true,
        avatar: true,
        isProfileCompleted: true,
        isDeleted: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where: whereConditions }),
  ]);

  return {
    users,
    meta: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPage: Math.ceil(total / safeLimit),
    },
  } as const;
};

const getSingleUser = async (id: string) => {
  const userId = Array.isArray(id) ? id[0] : id;

  const user = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: safeUserSelect,
  });

  if (!user) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  return user;
};

const updateUserRoleOrStatus = async (
  id: string,
  payload: z.infer<typeof updateUserRoleOrStatusSchema>['body'],
) => {
  const userId = Array.isArray(id) ? id[0] : id;

  const existing = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: { id: true },
  });

  if (!existing) {
    throw new ApiError(status.NOT_FOUND, MESSAGES.AUTH.USER_NOT_FOUND);
  }

  return prisma.user.update({
    where: { id: userId },
    data: payload,
    select: safeUserSelect,
  });
};

export const UserService = {
  getMyProfile,
  updateMyProfile,
  updateUserProfile,
  getAllUsers,
  getSingleUser,
  updateUserRoleOrStatus,
};
