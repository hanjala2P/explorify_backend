import { Prisma, RoomStatus } from '@prisma/client';

// Type for creating a room (payload) - aligned with prisma schema
export interface ICreateRoomPayload {
  roomNumber: string;
  propertyId: string;
  categoryId: string;
  slug?: string;
  title?: string;
  price?: number;
  floor?: number;
  beds?: string;
  size?: string;
  images?: string[];
  amenities?: string[];
  isActive?: boolean;
  status?: RoomStatus;
}

// Type for updating a room
export interface IUpdateRoomPayload {
  roomNumber?: string;
  categoryId?: string;
  slug?: string;
  title?: string;
  price?: number;
  floor?: number;
  beds?: string;
  size?: string;
  images?: string[];
  amenities?: string[];
  isActive?: boolean;
  status?: RoomStatus;
}

// Room status enum aligned with schema
export enum RoomStatusEnum {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  RESERVED = 'RESERVED',
  CLEANING = 'CLEANING',
  MAINTENANCE = 'MAINTENANCE',
}

// Prisma RoomWhereInput type for getAllRooms filtering
export type RoomWhereInput = Prisma.RoomWhereInput & {
  status?: string | null;
};

// HOUSEKEEPING can only transition to CLEANING or MAINTENANCE
export const HOUSEKEEPING_ALLOWED_STATUSES = [RoomStatusEnum.CLEANING, RoomStatusEnum.MAINTENANCE];
