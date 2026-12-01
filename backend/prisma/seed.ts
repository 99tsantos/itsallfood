import "dotenv/config";

import { normalizeName } from "../src/lib/normalizeName.js";
import { isKnownUnit } from "../src/lib/units.js";

type IngredientFixture = {
  name: string;
  category: string;
  staple?: boolean;
  floorQty?: number;
  floorUnit?: string;
};

type RecipeIngredientFixture = {
  name: string;
  quantity: number;
  unit: string;
};

type RecipeFixture = {
  key: string;
  title: string;
  description: string;
  sourceUrl: string;
  category: string;
  prepTimeMin: number;
  cookTimeMin: number;
  servings: number;
  steps: string[];
  ingredients: RecipeIngredientFixture[];
};

type PriceFixture = {
  ingredient: string;
  packQty: number;
  packUnit: string;
  prices: [number, number, number];
};

const ingredientFixtures: IngredientFixture[] = [
  {
    name: "Azeite virgem extra",
    category: "Mercearia",
    staple: true,
    floorQty: 250,
    floorUnit: "ml",
  },
  { name: "Óleo de girassol", category: "Mercearia" },
  {
    name: "Sal fino",
    category: "Temperos",
    staple: true,
    floorQty: 100,
    floorUnit: "g",
  },
  { name: "Pimenta-preta moída", category: "Temperos" },
  {
    name: "Açúcar branco",
    category: "Mercearia",
    staple: true,
    floorQty: 250,
    floorUnit: "g",
  },
  {
    name: "Farinha de trigo T55",
    category: "Mercearia",
    staple: true,
    floorQty: 500,
    floorUnit: "g",
  },
  { name: "Farinha de milho", category: "Mercearia" },
  { name: "Fermento em pó", category: "Sobremesas" },
  { name: "Fermento de padeiro seco", category: "Padaria" },
  {
    name: "Esparguete",
    category: "Mercearia",
    staple: true,
    floorQty: 1,
    floorUnit: "pack",
  },
  { name: "Arroz carolino", category: "Mercearia" },
  { name: "Arroz basmati", category: "Mercearia" },
  { name: "Flocos de aveia", category: "Mercearia" },
  { name: "Pão de forma", category: "Padaria" },
  { name: "Pão alentejano", category: "Padaria" },
  {
    name: "Ovos classe M",
    category: "Laticínios e ovos",
    staple: true,
    floorQty: 4,
    floorUnit: "pc",
  },
  {
    name: "Leite meio-gordo",
    category: "Laticínios e ovos",
    staple: true,
    floorQty: 1,
    floorUnit: "L",
  },
  { name: "Manteiga sem sal", category: "Laticínios e ovos" },
  { name: "Natas para culinária", category: "Laticínios e ovos" },
  { name: "Queijo cheddar", category: "Laticínios e ovos" },
  { name: "Queijo parmesão", category: "Laticínios e ovos" },
  { name: "Queijo mozzarella", category: "Laticínios e ovos" },
  { name: "Iogurte natural", category: "Laticínios e ovos" },
  { name: "Queijo fresco", category: "Laticínios e ovos" },
  { name: "Peito de frango", category: "Carne e peixe" },
  { name: "Carne picada de novilho", category: "Carne e peixe" },
  { name: "Lombos de bacalhau congelados", category: "Carne e peixe" },
  { name: "Atum em azeite (lata)", category: "Carne e peixe" },
  { name: "Fiambre de peru", category: "Carne e peixe" },
  { name: "Bacon fumado", category: "Carne e peixe" },
  { name: "Tomate", category: "Hortícolas" },
  { name: "Cebola", category: "Hortícolas" },
  { name: "Alho", category: "Hortícolas" },
  { name: "Alho-francês", category: "Hortícolas" },
  { name: "Pimento vermelho", category: "Hortícolas" },
  { name: "Cenoura", category: "Hortícolas" },
  { name: "Batata", category: "Hortícolas" },
  { name: "Batata-doce", category: "Hortícolas" },
  { name: "Curgete", category: "Hortícolas" },
  { name: "Cogumelos laminados", category: "Hortícolas" },
  { name: "Espinafres", category: "Hortícolas" },
  { name: "Brócolos", category: "Hortícolas" },
  { name: "Limão", category: "Fruta" },
  { name: "Maçã Gala", category: "Fruta" },
  { name: "Banana", category: "Fruta" },
  { name: "Salsa fresca", category: "Temperos" },
  { name: "Manjericão fresco", category: "Temperos" },
  { name: "Chocolate negro 70%", category: "Sobremesas" },
  { name: "Cacau em pó", category: "Sobremesas" },
  { name: "Flocos de malagueta", category: "Temperos" },
];

const markets = ["Continente", "Pingo Doce", "Lidl"] as const;
const observationDaysAgo = [29, 22, 15, 8, 2] as const;

const priceFixtures: PriceFixture[] = [
  {
    ingredient: "Azeite virgem extra",
    packQty: 750,
    packUnit: "ml",
    prices: [629, 649, 589],
  },
  {
    ingredient: "Ovos classe M",
    packQty: 12,
    packUnit: "pc",
    prices: [319, 329, 299],
  },
  {
    ingredient: "Leite meio-gordo",
    packQty: 1,
    packUnit: "L",
    prices: [94, 93, 89],
  },
  {
    ingredient: "Manteiga sem sal",
    packQty: 250,
    packUnit: "g",
    prices: [219, 229, 209],
  },
  {
    ingredient: "Farinha de trigo T55",
    packQty: 1,
    packUnit: "kg",
    prices: [89, 99, 79],
  },
  {
    ingredient: "Açúcar branco",
    packQty: 1,
    packUnit: "kg",
    prices: [109, 105, 99],
  },
  { ingredient: "Tomate", packQty: 1, packUnit: "kg", prices: [219, 239, 199] },
  { ingredient: "Cebola", packQty: 1, packUnit: "kg", prices: [159, 179, 149] },
  {
    ingredient: "Peito de frango",
    packQty: 1,
    packUnit: "kg",
    prices: [799, 849, 749],
  },
  {
    ingredient: "Esparguete",
    packQty: 500,
    packUnit: "g",
    prices: [109, 115, 89],
  },
  {
    ingredient: "Queijo cheddar",
    packQty: 200,
    packUnit: "g",
    prices: [249, 269, 229],
  },
  {
    ingredient: "Chocolate negro 70%",
    packQty: 200,
    packUnit: "g",
    prices: [219, 229, 199],
  },
  {
    ingredient: "Cacau em pó",
    packQty: 125,
    packUnit: "g",
    prices: [209, 229, 189],
  },
  { ingredient: "Banana", packQty: 1, packUnit: "kg", prices: [149, 159, 139] },
  { ingredient: "Batata", packQty: 1, packUnit: "kg", prices: [179, 169, 149] },
  {
    ingredient: "Atum em azeite (lata)",
    packQty: 3,
    packUnit: "pack",
    prices: [429, 449, 399],
  },
];

const recipeFixtures: RecipeFixture[] = [
  {
    key: "sandes-queijo-sopa-tomate",
    title: "Sandes de queijo grelhado com sopa de tomate",
    description:
      "Uma refeição reconfortante de pão tostado, queijo derretido e sopa cremosa.",
    sourceUrl:
      "https://www.joshuaweissman.com/recipes/the-best-grilled-cheese-sandwich-recipe",
    category: "Pratos principais",
    prepTimeMin: 20,
    cookTimeMin: 30,
    servings: 2,
    steps: [
      "Refoga alho e pimento num fio de azeite. Junta o tomate, tempera e deixa cozinhar até amolecer.",
      "Tritura o preparado, envolve as natas e mantém a sopa quente em lume brando.",
      "Recheia o pão com cheddar e tosta numa frigideira com manteiga até ficar dourado e o queijo derreter.",
      "Serve as sandes quentes com a sopa de tomate.",
    ],
    ingredients: [
      { name: "Pão de forma", quantity: 4, unit: "slice" },
      { name: "Queijo cheddar", quantity: 120, unit: "g" },
      { name: "Manteiga sem sal", quantity: 30, unit: "g" },
      { name: "Tomate", quantity: 400, unit: "g" },
      { name: "Pimento vermelho", quantity: 0.5, unit: "pc" },
      { name: "Alho", quantity: 2, unit: "pc" },
      { name: "Natas para culinária", quantity: 100, unit: "ml" },
      { name: "Azeite virgem extra", quantity: 15, unit: "ml" },
      { name: "Sal fino", quantity: 2, unit: "g" },
      { name: "Pimenta-preta moída", quantity: 1, unit: "g" },
    ],
  },
  {
    key: "esparguete-alho-azeite",
    title: "Esparguete com alho, azeite e salsa",
    description:
      "Uma massa simples e rápida, inspirada no clássico italiano aglio e olio.",
    sourceUrl:
      "https://www.joshuaweissman.com/recipes/quick-easy-aglio-e-olio-recipe",
    category: "Pratos principais",
    prepTimeMin: 5,
    cookTimeMin: 15,
    servings: 2,
    steps: [
      "Coze o esparguete em água com sal até ficar al dente e reserva um pouco da água da cozedura.",
      "Aquece o azeite em lume brando e cozinha o alho e a malagueta sem deixar queimar.",
      "Junta a massa escorrida, um pouco da água reservada e envolve até ficar brilhante.",
      "Termina com salsa picada e parmesão ralado.",
    ],
    ingredients: [
      { name: "Esparguete", quantity: 200, unit: "g" },
      { name: "Azeite virgem extra", quantity: 45, unit: "ml" },
      { name: "Alho", quantity: 4, unit: "pc" },
      { name: "Flocos de malagueta", quantity: 1, unit: "tsp" },
      { name: "Salsa fresca", quantity: 10, unit: "g" },
      { name: "Queijo parmesão", quantity: 25, unit: "g" },
      { name: "Sal fino", quantity: 3, unit: "g" },
      { name: "Pimenta-preta moída", quantity: 1, unit: "g" },
    ],
  },
  {
    key: "brownies-chocolate-textura-mastigavel",
    title: "Brownies de chocolate com textura mastigável",
    description:
      "Quadrados intensos de chocolate com interior húmido; receita de teste ligada à fonte original.",
    sourceUrl:
      "https://www.joshuaweissman.com/recipes/best-ever-chewy-brownies-recipe",
    category: "Sobremesas",
    prepTimeMin: 20,
    cookTimeMin: 25,
    servings: 9,
    steps: [
      "Aquece o forno a 175 °C e forra uma forma quadrada com papel vegetal.",
      "Derrete o chocolate com a manteiga e deixa arrefecer ligeiramente.",
      "Bate os ovos com o açúcar, incorpora o chocolate e envolve a farinha, o cacau e uma pitada de sal.",
      "Leva ao forno até o centro estar firme nas bordas mas ainda húmido. Deixa arrefecer antes de cortar.",
    ],
    ingredients: [
      { name: "Chocolate negro 70%", quantity: 200, unit: "g" },
      { name: "Manteiga sem sal", quantity: 150, unit: "g" },
      { name: "Açúcar branco", quantity: 180, unit: "g" },
      { name: "Ovos classe M", quantity: 3, unit: "pc" },
      { name: "Farinha de trigo T55", quantity: 100, unit: "g" },
      { name: "Cacau em pó", quantity: 25, unit: "g" },
      { name: "Sal fino", quantity: 1, unit: "g" },
    ],
  },
];

const pantryFixtures = [
  {
    ingredient: "Azeite virgem extra",
    quantity: 500,
    unit: "ml",
    note: "Garrafa aberta",
  },
  { ingredient: "Sal fino", quantity: 750, unit: "g", note: null },
  { ingredient: "Açúcar branco", quantity: 400, unit: "g", note: null },
  {
    ingredient: "Farinha de trigo T55",
    quantity: 1,
    unit: "kg",
    note: "Em recipiente hermético",
  },
  { ingredient: "Esparguete", quantity: 2, unit: "pack", note: null },
  { ingredient: "Arroz carolino", quantity: 500, unit: "g", note: null },
  {
    ingredient: "Ovos classe M",
    quantity: 6,
    unit: "pc",
    note: "No frigorífico",
  },
  { ingredient: "Leite meio-gordo", quantity: 1, unit: "L", note: null },
  { ingredient: "Manteiga sem sal", quantity: 200, unit: "g", note: null },
  {
    ingredient: "Peito de frango",
    quantity: 350,
    unit: "g",
    note: "Congelado",
  },
  { ingredient: "Tomate", quantity: 4, unit: "pc", note: null },
  { ingredient: "Cebola", quantity: 3, unit: "pc", note: null },
  { ingredient: "Alho", quantity: 1, unit: "pc", note: "Cabeça" },
  { ingredient: "Batata", quantity: 1, unit: "kg", note: null },
  { ingredient: "Banana", quantity: 4, unit: "pc", note: null },
  {
    ingredient: "Chocolate negro 70%",
    quantity: 100,
    unit: "g",
    note: "Para sobremesas",
  },
];

const shoppingListFixtures = [
  {
    ingredient: "Ovos classe M",
    quantity: 6,
    unit: "pc",
    checked: false,
    note: null,
  },
  { ingredient: "Tomate", quantity: 4, unit: "pc", checked: true, note: null },
  {
    ingredient: "Leite meio-gordo",
    quantity: 1,
    unit: "L",
    checked: false,
    note: "Meio-gordo",
  },
  { ingredient: "Cebola", quantity: 2, unit: "pc", checked: false, note: null },
  {
    ingredient: "Pão de forma",
    quantity: 1,
    unit: "pack",
    checked: false,
    note: null,
  },
  {
    ingredient: "Queijo cheddar",
    quantity: 1,
    unit: "pack",
    checked: false,
    note: null,
  },
  { ingredient: "Alho", quantity: 1, unit: "pc", checked: false, note: null },
];

const shoppingListEntryLimit = 3;

const expenseFixtures = [
  {
    daysAgo: 29,
    amountMinor: 3278,
    market: "Continente",
    note: "Compras semanais",
  },
  { daysAgo: 27, amountMinor: 845, market: "Lidl", note: "Fruta e legumes" },
  {
    daysAgo: 24,
    amountMinor: 2195,
    market: "Pingo Doce",
    note: "Reposição de mercearia",
  },
  {
    daysAgo: 22,
    amountMinor: 1280,
    market: "Continente",
    note: "Produtos para o jantar",
  },
  { daysAgo: 20, amountMinor: 3914, market: "Lidl", note: "Compras semanais" },
  {
    daysAgo: 18,
    amountMinor: 1075,
    market: "Pingo Doce",
    note: "Fruta, leite e pão",
  },
  {
    daysAgo: 16,
    amountMinor: 2640,
    market: "Continente",
    note: "Compras para várias refeições",
  },
  { daysAgo: 14, amountMinor: 995, market: "Lidl", note: "Pequena reposição" },
  {
    daysAgo: 12,
    amountMinor: 3475,
    market: "Pingo Doce",
    note: "Compras semanais",
  },
  {
    daysAgo: 10,
    amountMinor: 1540,
    market: "Continente",
    note: "Hortícolas e lacticínios",
  },
  {
    daysAgo: 8,
    amountMinor: 2890,
    market: "Lidl",
    note: "Compras de despensa",
  },
  { daysAgo: 6, amountMinor: 1195, market: "Pingo Doce", note: "Fruta e pão" },
  {
    daysAgo: 4,
    amountMinor: 4125,
    market: "Continente",
    note: "Compras semanais",
  },
  { daysAgo: 2, amountMinor: 875, market: "Lidl", note: "Pequena reposição" },
  {
    daysAgo: 0,
    amountMinor: 2360,
    market: "Pingo Doce",
    note: "Compras para a semana",
  },
];

const cookLogDaysAgo = [9, 5, 2] as const;
const dateOffsetsPercent = [-0.025, 0.01, 0.035, -0.04, 0] as const;

const slug = (value: string): string =>
  normalizeName(value)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const daysAgo = (now: Date, count: number): Date =>
  new Date(now.getTime() - count * 24 * 60 * 60 * 1000);

function validateFixtures() {
  const ingredientKeys = new Set(
    ingredientFixtures.map((item) => normalizeName(item.name)),
  );
  if (ingredientKeys.size < 50) {
    throw new Error("The test dataset must contain at least 50 ingredients");
  }
  if (ingredientKeys.size !== ingredientFixtures.length) {
    throw new Error("Ingredient fixture names must be unique");
  }

  const referencedIngredients = [
    ...recipeFixtures.flatMap((recipe) =>
      recipe.ingredients.map((item) => item.name),
    ),
    ...pantryFixtures.map((item) => item.ingredient),
    ...shoppingListFixtures.map((item) => item.ingredient),
    ...priceFixtures.map((item) => item.ingredient),
  ];
  for (const name of referencedIngredients) {
    if (!ingredientKeys.has(normalizeName(name))) {
      throw new Error(`Unknown ingredient referenced by seed data: ${name}`);
    }
  }

  for (const market of expenseFixtures.map((entry) => entry.market)) {
    if (!markets.some((knownMarket) => knownMarket === market)) {
      throw new Error(`Unknown supermarket referenced by seed data: ${market}`);
    }
  }

  const units = [
    ...ingredientFixtures.flatMap((item) =>
      item.floorUnit ? [item.floorUnit] : [],
    ),
    ...recipeFixtures.flatMap((recipe) =>
      recipe.ingredients.map((item) => item.unit),
    ),
    ...pantryFixtures.map((item) => item.unit),
    ...shoppingListFixtures.map((item) => item.unit),
    ...priceFixtures.map((item) => item.packUnit),
  ];
  for (const unit of units) {
    if (!isKnownUnit(unit)) {
      throw new Error(`Unknown unit in seed data: ${unit}`);
    }
  }

  for (const days of observationDaysAgo) {
    if (days < 0 || days > 30) {
      throw new Error("Price observations must be within the past 30 days");
    }
  }
}

function parseArgs(args: string[]) {
  let userId: string | undefined;
  let allowProduction = false;
  let allowRemote = false;
  let dryRun = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--user-id") {
      userId = args[index + 1];
      if (!userId) {
        throw new Error("--user-id requires a Supabase user UUID");
      }
      index += 1;
    } else if (arg === "--allow-production") {
      allowProduction = true;
    } else if (arg === "--allow-remote") {
      allowRemote = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else {
      throw new Error(`Unknown seed argument: ${arg}`);
    }
  }

  if (
    !userId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      userId,
    )
  ) {
    throw new Error("Provide a valid UUID with --user-id");
  }
  return { userId, allowProduction, allowRemote, dryRun };
}

async function seed(userId: string) {
  const now = new Date();
  const prefix = `seed_${userId.replace(/-/g, "")}_`;
  const id = (kind: string, value: string) => `${prefix}${kind}_${slug(value)}`;
  const nameKey = (name: string) => normalizeName(name);

  const { prisma } = await import("../src/lib/prisma.js");

  try {
    await prisma.$transaction(
      async (tx) => {
        const seedIds = { startsWith: prefix };

        await tx.expense.deleteMany({ where: { userId, id: seedIds } });
        await tx.cookLog.deleteMany({ where: { id: seedIds } });
        await tx.ingredientPrice.deleteMany({ where: { id: seedIds } });
        await tx.pantryEntry.deleteMany({ where: { userId, id: seedIds } });
        await tx.shoppingListEntry.deleteMany({ where: { id: seedIds } });
        // Recipe children go by parent, not id prefix: saving a seeded recipe
        // in the app recreates its steps/ingredients with random ids, which a
        // prefix delete would miss (then createMany hits the unique keys).
        const seededRecipeIds = recipeFixtures.map((recipe) =>
          id("recipe", recipe.key),
        );
        await tx.recipeIngredient.deleteMany({
          where: { recipeId: { in: seededRecipeIds }, recipe: { userId } },
        });
        await tx.recipeStep.deleteMany({
          where: { recipeId: { in: seededRecipeIds }, recipe: { userId } },
        });

        const categoryIds = new Map<string, string>();
        const ensureCategory = async (
          name: string,
          type: "INGREDIENT" | "RECIPE",
        ): Promise<string> => {
          const key = `${type}:${name}`;
          const cachedId = categoryIds.get(key);
          if (cachedId) return cachedId;

          const keyValue = nameKey(name);
          const existing = await tx.category.findUnique({
            where: {
              userId_type_nameKey: { userId, type, nameKey: keyValue },
            },
          });
          const category =
            existing ??
            (await tx.category.create({
              data: {
                id: id("category", key),
                userId,
                type,
                name,
                nameKey: keyValue,
              },
            }));
          categoryIds.set(key, category.id);
          return category.id;
        };

        const ingredientCategoryNames = [
          ...new Set(ingredientFixtures.map((item) => item.category)),
        ];
        for (const name of ingredientCategoryNames) {
          await ensureCategory(name, "INGREDIENT");
        }
        for (const name of [
          ...new Set(recipeFixtures.map((item) => item.category)),
        ]) {
          await ensureCategory(name, "RECIPE");
        }

        const marketIds = new Map<string, string>();
        for (const name of markets) {
          const keyValue = nameKey(name);
          const existing = await tx.supermarket.findUnique({
            where: { userId_nameKey: { userId, nameKey: keyValue } },
          });
          const market =
            existing ??
            (await tx.supermarket.create({
              data: {
                id: id("supermarket", name),
                userId,
                name,
                nameKey: keyValue,
              },
            }));
          marketIds.set(name, market.id);
        }

        const ingredientNameKeys = ingredientFixtures.map((item) =>
          nameKey(item.name),
        );
        const existingIngredients = await tx.ingredient.findMany({
          where: { userId, nameKey: { in: ingredientNameKeys } },
        });
        const ingredientIds = new Map(
          existingIngredients.map((item) => [item.nameKey, item.id]),
        );

        const missingIngredients = ingredientFixtures.filter(
          (item) => !ingredientIds.has(nameKey(item.name)),
        );
        if (missingIngredients.length > 0) {
          await tx.ingredient.createMany({
            data: missingIngredients.map((item) => ({
              id: id("ingredient", item.name),
              userId,
              name: item.name,
              nameKey: nameKey(item.name),
              categoryId:
                categoryIds.get(`INGREDIENT:${item.category}`) ?? null,
              isStaple: item.staple ?? false,
              stapleFloorQty: item.floorQty ?? null,
              stapleFloorUnit: item.floorUnit ?? null,
            })),
          });
        }

        const allIngredients = await tx.ingredient.findMany({
          where: { userId, nameKey: { in: ingredientNameKeys } },
        });
        for (const ingredient of allIngredients) {
          ingredientIds.set(ingredient.nameKey, ingredient.id);
        }

        const lookupIngredient = (name: string): string => {
          const found = ingredientIds.get(nameKey(name));
          if (!found)
            throw new Error(`Seed ingredient was not created: ${name}`);
          return found;
        };
        const lookupMarket = (name: string): string => {
          const found = marketIds.get(name);
          if (!found)
            throw new Error(`Seed supermarket was not created: ${name}`);
          return found;
        };
        const lookupCategory = (
          name: string,
          type: "INGREDIENT" | "RECIPE",
        ): string => {
          const found = categoryIds.get(`${type}:${name}`);
          if (!found) throw new Error(`Seed category was not created: ${name}`);
          return found;
        };
        const recipeIdFor = (key: string) => id("recipe", key);

        for (const recipe of recipeFixtures) {
          await tx.recipe.upsert({
            where: { id: recipeIdFor(recipe.key) },
            create: {
              id: recipeIdFor(recipe.key),
              userId,
              title: recipe.title,
              description: recipe.description,
              sourceUrl: recipe.sourceUrl,
              prepTimeMin: recipe.prepTimeMin,
              cookTimeMin: recipe.cookTimeMin,
              servings: recipe.servings,
              categoryId: lookupCategory(recipe.category, "RECIPE"),
            },
            update: {
              title: recipe.title,
              description: recipe.description,
              sourceUrl: recipe.sourceUrl,
              prepTimeMin: recipe.prepTimeMin,
              cookTimeMin: recipe.cookTimeMin,
              servings: recipe.servings,
              categoryId: lookupCategory(recipe.category, "RECIPE"),
            },
          });
        }

        await tx.recipeStep.createMany({
          data: recipeFixtures.flatMap((recipe) =>
            recipe.steps.map((text, order) => ({
              id: id("recipe_step", `${recipe.key}_${order}`),
              recipeId: recipeIdFor(recipe.key),
              order,
              text,
            })),
          ),
        });

        await tx.recipeIngredient.createMany({
          data: recipeFixtures.flatMap((recipe) =>
            recipe.ingredients.map((item) => ({
              id: id("recipe_ingredient", `${recipe.key}_${item.name}`),
              recipeId: recipeIdFor(recipe.key),
              ingredientId: lookupIngredient(item.name),
              quantity: item.quantity,
              unit: item.unit,
            })),
          ),
        });

        await tx.cookLog.createMany({
          data: recipeFixtures.map((recipe, index) => ({
            id: id("cook_log", recipe.key),
            recipeId: recipeIdFor(recipe.key),
            cookedAt: daysAgo(now, cookLogDaysAgo[index]),
          })),
        });

        await tx.pantryEntry.createMany({
          data: pantryFixtures.map((entry) => ({
            id: id("pantry", entry.ingredient),
            userId,
            ingredientId: lookupIngredient(entry.ingredient),
            quantity: entry.quantity,
            unit: entry.unit,
            note: entry.note,
            addedAt: daysAgo(now, 1),
          })),
        });

        let currentList = await tx.shoppingList.findFirst({
          where: { userId, currentMarker: true },
        });
        if (!currentList) {
          const oldestList = await tx.shoppingList.findFirst({
            where: { userId, completedAt: null },
            orderBy: [{ createdAt: "asc" }, { id: "asc" }],
            select: { id: true },
          });
          if (oldestList) {
            await tx.shoppingList.updateMany({
              where: {
                id: oldestList.id,
                userId,
                currentMarker: null,
              },
              data: { currentMarker: true },
            });
            currentList = await tx.shoppingList.findFirst({
              where: { userId, currentMarker: true },
            });
          }
        }
        if (!currentList) {
          currentList = await tx.shoppingList.create({
            data: {
              id: id("shopping_list", "lista-de-compras-de-teste"),
              userId,
              name: "Compras da semana (teste)",
              currentMarker: true,
              supermarketId: lookupMarket("Pingo Doce"),
              createdAt: daysAgo(now, 1),
            },
          });
        }

        const existingListEntries = await tx.shoppingListEntry.findMany({
          where: { shoppingListId: currentList.id },
          select: { ingredientId: true },
        });
        const existingIngredientIds = new Set(
          existingListEntries.map((entry) => entry.ingredientId),
        );
        const newShoppingListFixtures = shoppingListFixtures
          .filter(
            (entry) =>
              !existingIngredientIds.has(lookupIngredient(entry.ingredient)),
          )
          .slice(0, shoppingListEntryLimit);

        await tx.shoppingListEntry.createMany({
          data: newShoppingListFixtures.map((entry) => ({
            id: id("shopping_entry", entry.ingredient),
            shoppingListId: currentList.id,
            ingredientId: lookupIngredient(entry.ingredient),
            quantity: entry.quantity,
            unit: entry.unit,
            checked: entry.checked,
            note: entry.note,
          })),
        });

        const priceRows = priceFixtures.flatMap((item, itemIndex) =>
          markets.flatMap((market, marketIndex) =>
            observationDaysAgo.map((days, dateIndex) => {
              const variation =
                dateOffsetsPercent[
                  (dateIndex + itemIndex) % dateOffsetsPercent.length
                ];
              const minorUnitNudge =
                ((itemIndex * 3 + marketIndex + dateIndex) % 5) - 2;
              const priceMinor = Math.max(
                1,
                Math.round(item.prices[marketIndex] * (1 + variation)) +
                  minorUnitNudge,
              );
              return {
                id: id("price", `${item.ingredient}_${market}_${days}`),
                ingredientId: lookupIngredient(item.ingredient),
                supermarketId: lookupMarket(market),
                priceMinor,
                currency: "EUR",
                observedAt: daysAgo(now, days),
                packQty: item.packQty,
                packUnit: item.packUnit,
                brand: "Marca própria",
                isPromo: dateIndex === 3 && marketIndex === 2,
              };
            }),
          ),
        );
        await tx.ingredientPrice.createMany({ data: priceRows });

        await tx.expense.createMany({
          data: expenseFixtures.map((entry) => ({
            id: id("expense", `${entry.daysAgo}_${entry.market}`),
            userId,
            amountMinor: entry.amountMinor,
            currency: "EUR",
            spentAt: daysAgo(now, entry.daysAgo),
            source: "MANUAL",
            supermarketId: lookupMarket(entry.market),
            note: `${entry.note} — dados de teste`,
          })),
        });
      },
      { timeout: 30000 },
    );

    console.info(
      `Seed concluído para ${userId}: ${ingredientFixtures.length} ingredientes, ${priceFixtures.length * markets.length * observationDaysAgo.length} preços, ${recipeFixtures.length} receitas, ${pantryFixtures.length} entradas de despensa, até ${Math.min(shoppingListFixtures.length, shoppingListEntryLimit)} itens de lista e ${expenseFixtures.length} despesas.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const { userId, allowProduction, allowRemote, dryRun } = parseArgs(
    process.argv.slice(2),
  );
  validateFixtures();

  if (dryRun) {
    console.info(
      `Pré-visualização para ${userId}: ${ingredientFixtures.length} ingredientes, ${priceFixtures.length * markets.length * observationDaysAgo.length} preços, ${recipeFixtures.length} receitas, ${pantryFixtures.length} entradas de despensa, até ${Math.min(shoppingListFixtures.length, shoppingListEntryLimit)} itens de lista e ${expenseFixtures.length} despesas. Nenhuma ligação à base de dados foi feita.`,
    );
    return;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to seed data");
  }
  let databaseHost: string;
  try {
    databaseHost = new URL(databaseUrl).hostname;
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL");
  }
  const isLocalDatabase = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(
    databaseHost,
  );
  if (!isLocalDatabase && !allowRemote) {
    throw new Error(
      "DATABASE_URL points to a non-local database; confirm the target and pass --allow-remote to continue.",
    );
  }

  if (process.env.NODE_ENV === "production" && !allowProduction) {
    throw new Error(
      "NODE_ENV=production; repita com --allow-production apenas se confirmou a DATABASE_URL e pretende semear a conta de teste.",
    );
  }

  await seed(userId);
}

main().catch((error: unknown) => {
  console.error("Falha ao semear dados de teste:", error);
  process.exitCode = 1;
});
