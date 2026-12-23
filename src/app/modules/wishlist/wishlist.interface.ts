import { WishlistItem } from '@prisma/client';

export interface IWishlistTogglePayload {
  roomId: string;
}

export interface IWishlistItemResponse extends Omit<WishlistItem, 'createdAt'> {
  createdAt: string;
  room: {
    id: string;
    slug: string | null;
    title: string | null;
    roomNumber: string;
    floor: number | null;
    beds: string | null;
    size: string | null;
    images: string[];
    amenities: string[];
    rating: number;
    reviewsCount: number;
    isActive: boolean;
    status: string;
  };
}