import type { Prisma } from "@prisma/client";
import type { SizePricesKoboInput } from "@/lib/validators/admin-menu";

export async function syncDishSizePricing(
  tx: Prisma.TransactionClient,
  dishId: string,
  sizePrices: SizePricesKoboInput
): Promise<void> {
  const customSlug = `portion-size-${dishId}`;

  // Disconnect any shared generic portion-size group from this dish so edits stay per-dish
  const sharedGroup = await tx.modifierGroup.findUnique({
    where: { slug: "portion-size" },
    select: { id: true },
  });
  if (sharedGroup) {
    await tx.menuItem.update({
      where: { id: dishId },
      data: {
        modifierGroups: { disconnect: { id: sharedGroup.id } },
      },
    });
  }

  const existingCustomGroup = await tx.modifierGroup.findUnique({
    where: { slug: customSlug },
    include: { options: true },
  });

  const hasTiers =
    sizePrices.mediumKobo != null || sizePrices.largeKobo != null;

  if (!hasTiers) {
    if (existingCustomGroup) {
      await tx.menuItem.update({
        where: { id: dishId },
        data: {
          modifierGroups: { disconnect: { id: existingCustomGroup.id } },
        },
      });
    }
    return;
  }

  const group = existingCustomGroup
    ? await tx.modifierGroup.update({
        where: { id: existingCustomGroup.id },
        data: {
          name: "Portion Size",
          isRequired: true,
          maxSelections: 1,
          sortOrder: 0,
          menuItems: { connect: { id: dishId } },
        },
      })
    : await tx.modifierGroup.create({
        data: {
          slug: customSlug,
          name: "Portion Size",
          isRequired: true,
          maxSelections: 1,
          sortOrder: 0,
          menuItems: { connect: { id: dishId } },
        },
      });

  const desiredTiers: Array<{
    name: string;
    priceDeltaKobo: number;
    sortOrder: number;
  }> = [
    { name: "Small", priceDeltaKobo: 0, sortOrder: 1 },
  ];

  if (sizePrices.mediumKobo != null) {
    desiredTiers.push({
      name: "Medium",
      priceDeltaKobo: Math.max(0, sizePrices.mediumKobo - sizePrices.smallKobo),
      sortOrder: 2,
    });
  }

  if (sizePrices.largeKobo != null) {
    desiredTiers.push({
      name: "Large",
      priceDeltaKobo: Math.max(0, sizePrices.largeKobo - sizePrices.smallKobo),
      sortOrder: 3,
    });
  }

  await tx.modifierOption.deleteMany({
    where: { modifierGroupId: group.id },
  });

  await tx.modifierOption.createMany({
    data: desiredTiers.map((tier) => ({
      modifierGroupId: group.id,
      name: tier.name,
      priceDeltaKobo: tier.priceDeltaKobo,
      isAvailable: true,
      sortOrder: tier.sortOrder,
    })),
  });
}

export const ADMIN_MENU_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  modifierGroups: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      options: { orderBy: { sortOrder: "asc" as const } },
    },
  },
};
