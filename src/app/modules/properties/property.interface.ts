import { Property } from '@prisma/client';

export interface IPropertyFilterRequest {
  page?: number;
  limit?: number;
  isActive?: boolean;
  city?: string;
  country?: string;
  searchTerm?: string;
}

export interface IPropertyResponse extends Omit<Property, 'createdAt' | 'updatedAt'> {
  createdAt: string;
  updatedAt: string;
}