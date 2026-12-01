import "dotenv/config";

import { normalizeName } from "../src/lib/normalizeName.js";
import { prisma } from "../src/lib/prisma.js";

const main = async () => {
  const ingredients = await prisma.ingredient.findMany({
    select: { id: true, name: true, nameKey: true, categoryId: true },
  });
  const categories = await prisma.category.findMany({
    select: { id: true, type: true, name: true, nameKey: true },
  });

  // 1. Report normalized collisions before writing.
  const keyGroups = new Map<string, string[]>();
  for (const item of ingredients) {
    const key = normalizeName(item.name);
    keyGroups.set(key, [
      ...(keyGroups.get(key) ?? []),
      `${item.name} (${item.id})`,
    ]);
  }
  const collisions = [...keyGroups.entries()].filter(
    ([, names]) => names.length > 1,
  );
  if (collisions.length > 0) {
    console.error(
      "Normalized collisions found — resolve manually before backfill:",
    );
    for (const [key, names] of collisions) {
      console.error(`  ${key}: ${names.join(" | ")}`);
    }
    process.exitCode = 1;
    return;
  }

  const categoryGroups = new Map<string, string[]>();
  for (const item of categories) {
    const key = `${item.type}:${normalizeName(item.name)}`;
    categoryGroups.set(key, [
      ...(categoryGroups.get(key) ?? []),
      `${item.name} (${item.id})`,
    ]);
  }
  const categoryCollisions = [...categoryGroups.entries()].filter(
    ([, names]) => names.length > 1,
  );
  if (categoryCollisions.length > 0) {
    console.error(
      "Category collisions found — resolve manually before backfill:",
    );
    for (const [key, names] of categoryCollisions) {
      console.error(`  ${key}: ${names.join(" | ")}`);
    }
    process.exitCode = 1;
    return;
  }

  // 2. Backfill nameKeys.
  let ingredientCount = 0;
  for (const item of ingredients) {
    const key = normalizeName(item.name);
    if (item.nameKey !== key) {
      await prisma.ingredient.update({
        where: { id: item.id },
        data: { nameKey: key },
      });
      ingredientCount += 1;
    }
  }

  let categoryCount = 0;
  for (const item of categories) {
    const key = normalizeName(item.name);
    if (item.nameKey !== key) {
      await prisma.category.update({
        where: { id: item.id },
        data: { nameKey: key },
      });
      categoryCount += 1;
    }
  }

  // 3. Legacy `Ingredient.category` string column has been dropped in favour of
  //    the `categoryId` FK, so there is nothing left to link here.

  console.log(
    `Backfilled ${ingredientCount} ingredient nameKeys, ${categoryCount} category nameKeys.`,
  );
};

try {
  await main();
} finally {
  await prisma.$disconnect();
}
