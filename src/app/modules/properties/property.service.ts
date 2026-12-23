import { Prisma } from '@prisma/client';
import status from '../../utils/httpStatus';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../lib/prisma';
import { IPropertyFilterRequest } from './property.interface';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

async function createProperty(payload: {
  name: string;
  slug: string;
  city: string;
  country: string;
  address: string;
  description?: string;
  images?: string[];
  isActive?: boolean;
}) {
  const normalizedSlug = payload.slug.trim().toLowerCase();

  const existingProperty = await prisma.property.findUnique({
    where: { slug: normalizedSlug },
  });

  if (existingProperty) {
    throw new ApiError(status.CONFLICT, 'A property with this slug already exists');
  }

  return prisma.property.create({
    data: {
      name: payload.name,
      slug: normalizedSlug,
      city: payload.city,
      country: payload.country,
      address: payload.address,
      description: payload.description,
      images: payload.images ?? [],
      isActive: payload.isActive ?? true,
    },
    include: {
      categories: true,
    },
  });
}

async function getAllProperties(query: IPropertyFilterRequest) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const skip = (page - 1) * limit;

  const whereConditions: Prisma.PropertyWhereInput = {};

  if (query.isActive !== undefined) {
    whereConditions.isActive = query.isActive;
  }

  if (query.city?.trim()) {
    whereConditions.city = { contains: query.city.trim(), mode: 'insensitive' };
  }

  if (query.country?.trim()) {
    whereConditions.country = { contains: query.country.trim(), mode: 'insensitive' };
  }

  if (query.searchTerm?.trim()) {
    const term = query.searchTerm.trim();
    whereConditions.OR = [
      { name: { contains: term, mode: 'insensitive' } },
      { slug: { contains: term, mode: 'insensitive' } },
      { city: { contains: term, mode: 'insensitive' } },
      { country: { contains: term, mode: 'insensitive' } },
    ];
  }

  const [properties, total] = await Promise.all([
    prisma.property.findMany({
      where: whereConditions,
      skip,
      take: limit,
      include: {
        categories: true,
        _count: {
          select: { rooms: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.property.count({ where: whereConditions }),
  ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalPage: Math.ceil(total / limit),
    },
    data: properties,
  };
}

async function getSingleProperty(idOrSlug: string) {
  const isObjectId = OBJECT_ID_REGEX.test(idOrSlug);

  const property = await prisma.property.findFirst({
    where: isObjectId ? { id: idOrSlug } : { slug: idOrSlug.toLowerCase() },
    include: {
      categories: {
        include: {
          rooms: true,
        },
      },
      rooms: true,
    },
  });

  if (!property) {
    throw new ApiError(status.NOT_FOUND, 'Property not found');
  }

  return property;
}

async function updateProperty(
  id: string,
  payload: Partial<{
    name: string;
    slug: string;
    city: string;
    country: string;
    address: string;
    description: string;
    images: string[];
    isActive: boolean;
  }>,
) {
  const existingProperty = await prisma.property.findFirst({ where: { id } });

  if (!existingProperty) {
    throw new ApiError(status.NOT_FOUND, 'Property not found');
  }

  const normalizedSlug = payload.slug?.trim().toLowerCase();
  if (normalizedSlug && normalizedSlug !== existingProperty.slug) {
    const slugExists = await prisma.property.findFirst({
      where: {
        id: { not: id },
        slug: normalizedSlug,
      },
    });

    if (slugExists) {
      throw new ApiError(status.CONFLICT, 'A property with this slug already exists');
    }
  }

  return prisma.property.update({
    where: { id },
    data: {
      ...payload,
      ...(normalizedSlug !== undefined ? { slug: normalizedSlug } : {}),
    },
    include: {
      categories: true,
    },
  });
}

async function deleteProperty(id: string) {
  const existingProperty = await prisma.property.findFirst({ where: { id } });

  if (!existingProperty) {
    throw new ApiError(status.NOT_FOUND, 'Property not found');
  }

  const roomCount = await prisma.room.count({ where: { propertyId: id } });
  if (roomCount > 0) {
    return prisma.property.update({
      where: { id },
      data: { isActive: false },
    });
  }

  return prisma.property.delete({ where: { id } });
}

export const PropertyService = {
  createProperty,
  getAllProperties,
  getSingleProperty,
  updateProperty,
  deleteProperty,
};
