import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';

const wishlistRoomSelect = {
  id: true,
  slug: true,
  title: true,
  roomNumber: true,
  floor: true,
  beds: true,
  size: true,
  images: true,
  amenities: true,
  rating: true,
  reviewsCount: true,
  isActive: true,
  status: true,
};

async function getWishlist(userId: string, query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const [wishlistItems, total] = await Promise.all([
    prisma.wishlistItem.findMany({
      where: { userId },
      skip,
      take: limit,
      include: { room: { select: wishlistRoomSelect } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.wishlistItem.count({ where: { userId } }),
  ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalPage: Math.ceil(total / limit),
    },
    data: wishlistItems,
  };
}

async function toggleWishlist(userId: string, payload: { roomId: string }) {
  const room = await prisma.room.findFirst({ where: { id: payload.roomId } });
  if (!room) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_roomId: { userId, roomId: payload.roomId } },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return { action: 'removed' as const, roomId: payload.roomId };
  }

  const wishlistItem = await prisma.wishlistItem.create({
    data: { userId, roomId: payload.roomId },
    include: { room: { select: wishlistRoomSelect } },
  });

  return { action: 'added' as const, roomId: payload.roomId, wishlistItem };
}

async function removeFromWishlist(userId: string, roomId: string) {
  const room = await prisma.room.findFirst({ where: { id: roomId } });
  if (!room) {
    throw new ApiError(status.NOT_FOUND, 'Room not found');
  }

  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_roomId: { userId, roomId } },
  });
  if (!existing) {
    throw new ApiError(status.NOT_FOUND, 'Room is not in your wishlist');
  }

  await prisma.wishlistItem.delete({ where: { id: existing.id } });
  return { action: 'removed' as const, roomId };
}

export const WishlistService = {
  getWishlist,
  toggleWishlist,
  removeFromWishlist,
};
