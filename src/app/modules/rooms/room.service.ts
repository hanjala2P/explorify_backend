import { BookingStatus, Prisma, RoomStatus } from '@prisma/client';
import status from '../../utils/httpStatus';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../errors/ApiError';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { ICreateRoomPayload, IUpdateRoomPayload } from './room.interface';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const buildRoomSlug = (payload: { slug?: string; title?: string; roomNumber: string }): string => {
  const raw = payload.slug?.trim() || payload.title?.trim() || `room-${payload.roomNumber}`;
  const normalized = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'room';
  return payload.slug?.trim() ? normalized : `${normalized}-${Date.now().toString(36)}`;
};

const uploadFiles = async (files?: Express.Multer.File[]): Promise<string[]> => {
  if (!files || files.length === 0) return [];
  const uploaded: string[] = [];
  for (const file of files) {
    const url = await uploadToCloudinary(file.buffer, 'explorify/rooms');
    uploaded.push(url);
  }
  return uploaded;
};

const createRoom = async (payload: ICreateRoomPayload, files?: Express.Multer.File[]) => {
  const existingRoom = await prisma.room.findFirst({
    where: {
      roomNumber: payload.roomNumber,
      propertyId: payload.propertyId,
    },
  });

  if (existingRoom) {
    throw new ApiError(status.CONFLICT, 'Room number already exists in this property');
  }

  const uploadedUrls = await uploadFiles(files);
  const images =
    uploadedUrls.length > 0
      ? Array.from(new Set([...(payload.images ?? []), ...uploadedUrls]))
      : (payload.images ?? []);

  const slug = buildRoomSlug({
    slug: payload.slug,
    title: payload.title,
    roomNumber: payload.roomNumber,
  });

  return prisma.room.create({
    data: {
      roomNumber: payload.roomNumber,
      propertyId: payload.propertyId,
      categoryId: payload.categoryId,
      slug,
      title: payload.title,
      price: payload.price !== undefined ? Number(payload.price) : undefined,
      floor: payload.floor !== undefined ? Number(payload.floor) : undefined,
      beds: payload.beds,
      size: payload.size,
      amenities: payload.amenities ?? [],
      images,
      isActive: payload.isActive ?? true,
      status: payload.status ?? RoomStatus.AVAILABLE,
    },
    include: {
      category: true,
      property: true,
    },
  });
};

const getAllRooms = async (query: Record<string, unknown>) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const roomStatus = query.status as RoomStatus | undefined;
  const propertyId = query.propertyId as string | undefined;
  const categoryId = query.categoryId as string | undefined;
  const isActive = query.isActive !== undefined ? String(query.isActive) === 'true' : undefined;
  const searchTerm = query.searchTerm as string | undefined;

  const whereConditions: Prisma.RoomWhereInput = {};

  if (roomStatus) whereConditions.status = roomStatus;
  if (propertyId) whereConditions.propertyId = propertyId;
  if (categoryId) whereConditions.categoryId = categoryId;
  if (isActive !== undefined) whereConditions.isActive = isActive;

  if (searchTerm?.trim()) {
    whereConditions.OR = [
      { roomNumber: { contains: searchTerm.trim(), mode: 'insensitive' } },
      { title: { contains: searchTerm.trim(), mode: 'insensitive' } },
      { slug: { contains: searchTerm.trim(), mode: 'insensitive' } },
    ];
  }

  const [rooms, total] = await Promise.all([
    prisma.room.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        property: true,
      },
    }),
    prisma.room.count({ where: whereConditions }),
  ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalPage: Math.ceil(total / limit),
    },
    data: rooms,
  };
};

const getSingleRoom = async (idOrSlug: string) => {
  const isObjectId = OBJECT_ID_REGEX.test(idOrSlug);
  const room = await prisma.room.findFirst({
    where: isObjectId ? { id: idOrSlug } : { slug: idOrSlug },
    include: {
      category: true,
      property: true,
    },
  });

  if (!room) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }

  return room;
};

const updateRoom = async (
  id: string,
  payload: IUpdateRoomPayload,
  files?: Express.Multer.File[],
) => {
  const existingRoom = await prisma.room.findFirst({ where: { id } });

  if (!existingRoom) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }

  if (payload.roomNumber && payload.roomNumber !== existingRoom.roomNumber) {
    const duplicate = await prisma.room.findFirst({
      where: {
        id: { not: id },
        roomNumber: payload.roomNumber,
        propertyId: existingRoom.propertyId,
      },
    });

    if (duplicate) {
      throw new ApiError(status.CONFLICT, 'Room number already exists in this property');
    }
  }

  const uploadedUrls = await uploadFiles(files);
  const nextImages =
    uploadedUrls.length > 0
      ? Array.from(new Set([...(payload.images ?? existingRoom.images ?? []), ...uploadedUrls]))
      : payload.images;

  const nextSlug =
    payload.slug !== undefined
      ? buildRoomSlug({
          slug: payload.slug,
          title: payload.title ?? existingRoom.title ?? undefined,
          roomNumber: payload.roomNumber ?? existingRoom.roomNumber,
        })
      : undefined;

  return prisma.room.update({
    where: { id },
    data: {
      ...(payload.roomNumber !== undefined && { roomNumber: payload.roomNumber }),
      ...(payload.categoryId !== undefined && { categoryId: payload.categoryId }),
      ...(nextSlug !== undefined && { slug: nextSlug }),
      ...(payload.title !== undefined && { title: payload.title }),
      ...(payload.price !== undefined && { price: Number(payload.price) }),
      ...(payload.floor !== undefined && { floor: Number(payload.floor) }),
      ...(payload.beds !== undefined && { beds: payload.beds }),
      ...(payload.size !== undefined && { size: payload.size }),
      ...(payload.amenities !== undefined && { amenities: payload.amenities }),
      ...(nextImages !== undefined && { images: nextImages }),
      ...(payload.isActive !== undefined && { isActive: payload.isActive }),
      ...(payload.status !== undefined && { status: payload.status }),
    },
    include: {
      category: true,
      property: true,
    },
  });
};

const deleteRoom = async (id: string) => {
  const existingRoom = await prisma.room.findFirst({ where: { id } });

  if (!existingRoom) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }

  const activeBookings = await prisma.booking.count({
    where: {
      roomId: id,
      status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
  });

  if (activeBookings > 0) {
    return prisma.room.update({
      where: { id },
      data: { isActive: false },
    });
  }

  return prisma.room.delete({ where: { id } });
};

export const RoomService = {
  createRoom,
  getAllRooms,
  getSingleRoom,
  updateRoom,
  deleteRoom,
};
