import { RoomCategory } from '@prisma/client';

export interface IRoomCategoryFilterRequest {
  page?: number;
  limit?: number;
  propertyId?: string;
}

export interface IRoomCategoryResponse extends Omit<RoomCategory, 'createdAt' | 'updatedAt'> {
  createdAt: string;
  updatedAt: string;
}