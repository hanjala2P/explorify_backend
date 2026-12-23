import { Prisma } from '@prisma/client';
import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IRoomCategoryFilterRequest } from './roomCategory.interface';

interface ICreateRoomCategoryPayload {
  propertyId: string;
  name: string;
  description?: string;
  basePrice: number;
  maxGuests?: number;
  amenities?: string[];
  highlights?: string[];
  images?: string[];
}

interface IUpdateRoomCategoryPayload {
  name?: string;
  description?: string;
  basePrice?: number;
  maxGuests?: number;
  amenities?: string[];
  highlights?: string[];
  images?: string[];
}

async function createRoomCategory(payload: ICreateRoomCategoryPayload) {
  const property = await prisma.property.findUnique({ where: { id: payload.propertyId } });
  if (!property) {
    throw new ApiError(status.NOT_FOUND, 'Property not found');
  }

  const normalizedName = payload.name.trim();
  const duplicate = await prisma.roomCategory.findFirst({
    where: {
      propertyId: payload.propertyId,
      name: { equals: normalizedName, mode: 'insensitive' },
    },
  });

  if (duplicate) {
    throw new ApiError(status.CONFLICT, 'A room category with this name already exists in this property');
  }

  return prisma.roomCategory.create({
    data: {
      propertyId: payload.propertyId,
      name: normalizedName,
      description: payload.description,
      basePrice: payload.basePrice,
      maxGuests: payload.maxGuests ?? 2,
      amenities: payload.amenities ?? [],
      highlights: payload.highlights ?? [],
      images: payload.images ?? [],
    },
    include: {
      property: true,
    },
  });
}

async function getAllRoomCategories(query: IRoomCategoryFilterRequest) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.RoomCategoryWhereInput = {};
  if (query.propertyId) {
    whereConditions.propertyId = query.propertyId;
  }

  const [roomCategories, total] = await Promise.all([
    prisma.roomCategory.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: {
        property: true,
        _count: {
          select: { rooms: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.roomCategory.count({ where: whereConditions }),
  ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalPage: Math.ceil(total / limit),
    },
    data: roomCategories,
  };
}

async function getSingleRoomCategory(id: string) {
  const roomCategory = await prisma.roomCategory.findUnique({
    where: { id },
    include: {
      property: true,
      rooms: true,
    },
  });

  if (!roomCategory) {
    throw new ApiError(status.NOT_FOUND, 'Room category not found');
  }

  return roomCategory;
}

async function updateRoomCategory(id: string, payload: IUpdateRoomCategoryPayload) {
  const existing = await prisma.roomCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(status.NOT_FOUND, 'Room category not found');
  }

  const normalizedName = payload.name?.trim();
  if (normalizedName && normalizedName.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.roomCategory.findFirst({
      where: {
        id: { not: id },
        propertyId: existing.propertyId,
        name: { equals: normalizedName, mode: 'insensitive' },
      },
    });

    if (duplicate) {
      throw new ApiError(status.CONFLICT, 'A room category with this name already exists in this property');
    }
  }

  return prisma.roomCategory.update({
    where: { id },
    data: {
      ...(normalizedName !== undefined && { name: normalizedName }),
      ...(payload.description !== undefined && { description: payload.description }),
      ...(payload.basePrice !== undefined && { basePrice: payload.basePrice }),
      ...(payload.maxGuests !== undefined && { maxGuests: payload.maxGuests }),
      ...(payload.amenities !== undefined && { amenities: payload.amenities }),
      ...(payload.highlights !== undefined && { highlights: payload.highlights }),
      ...(payload.images !== undefined && { images: payload.images }),
    },
    include: {
      property: true,
    },
  });
}

async function deleteRoomCategory(id: string) {
  const existing = await prisma.roomCategory.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(status.NOT_FOUND, 'Room category not found');
  }

  const roomCount = await prisma.room.count({ where: { categoryId: id } });
  if (roomCount > 0) {
    throw new ApiError(
      status.CONFLICT,
      'Cannot delete a room category that still has rooms assigned',
    );
  }

  return prisma.roomCategory.delete({ where: { id } });
}

export const RoomCategoryService = {
  createRoomCategory,
  getAllRoomCategories,
  getSingleRoomCategory,
  updateRoomCategory,
  deleteRoomCategory,
};
