import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { MenuQueryInput } from "@/lib/validators/commerce";

export async function listMenuCatalog(filters: MenuQueryInput = {}) {
  const includeUnavailable = filters.includeUnavailable === "true";
  const normalizedQuery = filters.query?.trim().toLowerCase();

  const itemWhere: Prisma.MenuItemWhereInput = {
    ...(includeUnavailable ? {} : { isAvailable: true }),
    category: filters.category
      ? { slug: filters.category.toLowerCase(), isActive: true }
      : { isActive: true },
    ...(filters.dietaryTag
      ? { dietaryTags: { has: filters.dietaryTag.toLowerCase() } }
      : {}),
    ...(filters.spiceLevel ? { spiceLevel: filters.spiceLevel } : {}),
    ...(filters.featured === "true" ? { isFeatured: true } : {}),
    ...(normalizedQuery
      ? {
          OR: [
            { name: { contains: normalizedQuery, mode: "insensitive" } },
            { description: { contains: normalizedQuery, mode: "insensitive" } },
            { aliases: { has: normalizedQuery } },
          ],
        }
      : {}),
  };

  const [categories, items] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        sortOrder: true,
      },
    }),
    prisma.menuItem.findMany({
      where: itemWhere,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        modifierGroups: {
          orderBy: { sortOrder: "asc" },
          include: {
            options: {
              where: includeUnavailable ? {} : { isAvailable: true },
              orderBy: { sortOrder: "asc" },
            },
          },
        },
      },
      orderBy: [{ isFeatured: "desc" }, { category: { sortOrder: "asc" } }, { name: "asc" }],
    }),
  ]);

  return { categories, items };
}

export async function getMenuItemByIdOrSlug(idOrSlug: string) {
  return prisma.menuItem.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      category: true,
      modifierGroups: {
        orderBy: { sortOrder: "asc" },
        include: {
          options: {
            where: { isAvailable: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });
}
