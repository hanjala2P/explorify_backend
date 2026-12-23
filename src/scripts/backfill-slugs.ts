import { prisma } from '../app/lib/prisma';

function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

async function run(): Promise<void> {
  const properties = await prisma.property.findMany({
    select: { id: true, name: true, slug: true },
  });

  for (const prop of properties) {
    if (!prop.slug || !prop.slug.trim()) {
      const slug = `${toSlug(prop.name)}-${prop.id.slice(-6)}`;
      await prisma.property.update({
        where: { id: prop.id },
        data: { slug },
      });
    }
  }

  const rooms = await prisma.room.findMany({
    select: { id: true, title: true, roomNumber: true, slug: true },
  });

  for (const room of rooms) {
    if (!room.slug || !room.slug.trim()) {
      const base = room.title || `room-${room.roomNumber}`;
      const slug = `${toSlug(base)}-${room.id.slice(-6)}`;
      await prisma.room.update({
        where: { id: room.id },
        data: { slug },
      });
    }
  }

  console.log('Slug backfill completed.');
}

run()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
