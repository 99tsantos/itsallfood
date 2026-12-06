import type { Ingredient, IngredientStats } from "../apis/ingredients";
import { normalizeName } from "./normalizeName";

export type ProductSort = "az" | "mostBought" | "recent" | "lastBought";

export const PRODUCT_SORTS: ProductSort[] = [
  "az",
  "mostBought",
  "recent",
  "lastBought",
];

/** Section key for products with no category; always the last group. */
export const UNCATEGORISED = "__uncategorised__";

export type ProductGroup = {
  key: string;
  title: string;
  products: Ingredient[];
};

type GroupOptions = {
  query: string;
  sort: ProductSort;
  stats: IngredientStats[];
  locale: string;
  uncategorisedLabel: string;
};

const time = (iso: string | undefined) => (iso ? Date.parse(iso) : 0);

/**
 * The Products tab: filter by the search query (same rule as the typeahead),
 * bucket by category (A–Z, "Uncategorised" last, empty groups dropped), then
 * order each group by the chosen sort. Ties always fall back to A–Z.
 */
export function groupProducts(
  products: Ingredient[],
  { query, sort, stats, locale, uncategorisedLabel }: GroupOptions,
): ProductGroup[] {
  const byName = (a: Ingredient, b: Ingredient) =>
    a.name.localeCompare(b.name, locale, { sensitivity: "base" });
  const statsById = new Map(stats.map((row) => [row.ingredientId, row]));

  const compare = (a: Ingredient, b: Ingredient): number => {
    const sa = statsById.get(a.id);
    const sb = statsById.get(b.id);
    switch (sort) {
      case "mostBought":
        return (sb?.boughtCount ?? 0) - (sa?.boughtCount ?? 0) || byName(a, b);
      case "recent":
        return time(b.createdAt) - time(a.createdAt) || byName(a, b);
      case "lastBought": // Bought longest ago first; never-bought products go to the end.
        {
          const la = sa?.lastBoughtAt;
          const lb = sb?.lastBoughtAt;
          if (!la || !lb) return (la ? -1 : 0) + (lb ? 1 : 0) || byName(a, b);
          return time(la) - time(lb) || byName(a, b);
        }
      default:
        return byName(a, b);
    }
  };

  const needle = normalizeName(query);
  const groups = new Map<string, ProductGroup>();
  for (const product of products) {
    if (needle && !normalizeName(product.name).includes(needle)) continue;
    const key = product.categoryId ?? UNCATEGORISED;
    const title =
      key === UNCATEGORISED
        ? uncategorisedLabel
        : (product.categoryRef?.name ?? uncategorisedLabel);
    const group = groups.get(key);
    if (group) {
      group.products.push(product);
    } else {
      groups.set(key, { key, title, products: [product] });
    }
  }

  return [...groups.values()]
    .sort((a, b) => {
      if (a.key === UNCATEGORISED) return 1;
      if (b.key === UNCATEGORISED) return -1;
      return a.title.localeCompare(b.title, locale, { sensitivity: "base" });
    })
    .map((group) => ({ ...group, products: group.products.sort(compare) }));
}

/** True when the query names no existing product exactly (normalised). */
export function canCreateProduct(products: Ingredient[], query: string) {
  const needle = normalizeName(query);
  return (
    needle.length > 0 &&
    !products.some((product) => normalizeName(product.name) === needle)
  );
}
