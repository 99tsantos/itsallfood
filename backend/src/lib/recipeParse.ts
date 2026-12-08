// Paste-in recipe heuristics: one pure function text -> RecipeDraft. Shared
// with the URL feeders (recipeFeeders.ts calls this as the last fallback), so
// both flows produce the exact same draft shape. Parsing never touches the
// database — the confirm flow writes through the normal recipe routes.
// Unknown units are never guessed: anything outside UNIT_LIST + the alias
// table stays as raw name text with a null unit, so nothing is lost or faked.

import { normalizeName } from "./normalizeName.js";
import { UNIT_LIST } from "./units.js";

export type RecipeDraftIngredient = {
  rawName: string;
  quantity: number | null;
  // Always null or a known unit. Unrecognized unit words stay in rawName.
  unit: string | null;
  note: string | null;
};

export type RecipeDraft = {
  title: string;
  description: string | null;
  // Carried through from URL imports only ("og:image" or JSON-LD); the
  // importer itself never fetches images.
  imageUrl: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  servings: number | null;
  sourceUrl: string | null;
  steps: string[];
  ingredients: RecipeDraftIngredient[];
  /** Codes, translated by the app (i18n `recipes.importWarnings`). */
  warnings: RecipeDraftWarning[];
};

export type RecipeDraftWarning = "tooManyIngredients" | "tooManySteps";

export const emptyRecipeDraft = (sourceUrl: string | null): RecipeDraft => ({
  title: "",
  description: null,
  imageUrl: null,
  prepTimeMin: null,
  cookTimeMin: null,
  servings: null,
  sourceUrl,
  steps: [],
  ingredients: [],
  warnings: [],
});

const MAX_STEPS = 50;
const MAX_INGREDIENTS = 50; // same caps as createRecipeSchema

// PT/EN cooking aliases -> the app's UNIT_LIST. Only lossless conversions are
// mapped (volumes to volumes, counts to counts); density guesses (cups ->
// grams) must never land here. "dl" is the one factor!=1 entry: exactly x100.
type UnitAlias = {
  keys: string[];
  unit: (typeof UNIT_LIST)[number];
  factor: number;
};

const UNIT_ALIASES: UnitAlias[] = [
  {
    keys: [
      "colher de sopa",
      "colheres de sopa",
      "colher sopa",
      "colheres sopa",
      "c sopa",
      "cs",
    ],
    unit: "tbsp",
    factor: 1,
  },
  {
    keys: [
      "colher de cha",
      "colheres de cha",
      "colher cha",
      "colheres cha",
      "c cha",
      "cc",
    ],
    unit: "tsp",
    factor: 1,
  },
  { keys: ["dl", "decilitro", "decilitros"], unit: "ml", factor: 100 },
  { keys: ["unidade", "unidades"], unit: "pc", factor: 1 },
  { keys: ["lata", "latas"], unit: "can", factor: 1 },
  { keys: ["fatia", "fatias"], unit: "slice", factor: 1 },
  { keys: ["pacote", "pacotes"], unit: "pack", factor: 1 },
  { keys: ["garrafa", "garrafas"], unit: "bottle", factor: 1 },
  { keys: ["caixa", "caixas"], unit: "box", factor: 1 },
  // English plurals of the known units (singulars hit UNIT_LIST directly).
  { keys: ["grams", "grammes", "grama", "gramas"], unit: "g", factor: 1 },
  { keys: ["kilogram", "quilograma", "quilogramas"], unit: "kg", factor: 1 },
  {
    keys: ["milliliters", "millilitres", "mililitro", "mililitros"],
    unit: "ml",
    factor: 1,
  },
  { keys: ["liters", "litres", "litro", "litros"], unit: "L", factor: 1 },
  { keys: ["tablespoons", "tablespoon"], unit: "tbsp", factor: 1 },
  { keys: ["teaspoons", "teaspoon"], unit: "tsp", factor: 1 },
  { keys: ["pieces"], unit: "pc", factor: 1 },
];

// Section headings: anything matching these starts the ingredient or steps
// block. Deliberately small — long keyword lists misfire on body text.
const INGREDIENT_HEADINGS = [
  "ingredientes",
  "ingredient",
  "ingredients",
  "o que precisa",
  "o que vai precisar",
  "what you need",
];
const STEP_HEADINGS = [
  "instrucoes",
  "instrucao",
  "preparacao",
  "preparo",
  "modo de preparo",
  "modo de preparacao",
  "preparation",
  "directions",
  "method",
  "steps",
  "instructions",
  "how to make",
  "how to prepare",
];

// Fold lowercase + strip accents, preserving string length 1:1 so match
// offsets found on the folded string are valid cuts on the original text.
const FOLD_MAP: Record<string, string> = {
  á: "a",
  à: "a",
  â: "a",
  ã: "a",
  ä: "a",
  é: "e",
  è: "e",
  ê: "e",
  ë: "e",
  í: "i",
  ì: "i",
  î: "i",
  ï: "i",
  ó: "o",
  ò: "o",
  ô: "o",
  õ: "o",
  ö: "o",
  ú: "u",
  ù: "u",
  û: "u",
  ü: "u",
  ç: "c",
  ñ: "n",
};

export const foldAsciiSafe = (value: string): string =>
  value
    .replace(
      /[áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ]/g,
      (char) => FOLD_MAP[char.toLowerCase()] ?? char.toLowerCase(),
    )
    .toLowerCase();

// Folded spelling -> canonical UNIT_LIST value ("l" -> "L"), so a match
// never returns a unit the API would reject.
const UNITS_BY_FOLDED = new Map<string, string>(
  UNIT_LIST.map((unit) => [foldAsciiSafe(unit), unit]),
);

const isHeading = (line: string, headings: string[]): boolean => {
  const cleaned = foldAsciiSafe(line)
    .replace(/^#+\s*/, "")
    .replace(/[:.]+\s*$/, "")
    .trim();
  return headings.some(
    (heading) => cleaned === heading || cleaned.startsWith(`${heading} `),
  );
};

const UNICODE_FRACTIONS: Record<string, number> = {
  "¼": 0.25,
  "½": 0.5,
  "¾": 0.75,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
};

// "1,5" / "1.5" / "1/2" / "½" / "1 1/2" / "1 ½" at the start of a line. Thousands separators
// ("1.000 g") are out of scope on purpose — ambiguous against decimals.
const parseLeadingQuantity = (
  line: string,
): { quantity: number; rest: string } | null => {
  const fraction = UNICODE_FRACTIONS[line[0]];
  if (fraction !== undefined && (line[1] === undefined || /\s/.test(line[1]))) {
    return { quantity: fraction, rest: line.slice(1).trim() };
  }

  // "1 1/2 cups": a whole number and a fraction.
  const mixed = /^(\d+)\s+(\d+)\/(\d+)\b\s*(.*)$/.exec(line);
  if (mixed && Number(mixed[3]) > 0) {
    const quantity = Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
    return { quantity, rest: mixed[4] };
  }

  const match = /^(\d+\/\d+|\d+(?:[.,]\d+)?)\s*(.*)$/.exec(line);
  if (!match) return null;

  const raw = match[1];
  // "1 ½ cups": a whole number followed by a unicode fraction.
  const trailingFraction = UNICODE_FRACTIONS[match[2][0]];
  if (
    trailingFraction !== undefined &&
    /^\d+$/.test(raw) &&
    (match[2][1] === undefined || /\s/.test(match[2][1]))
  ) {
    return {
      quantity: Number(raw) + trailingFraction,
      rest: match[2].slice(1).trim(),
    };
  }
  let quantity: number;
  if (raw.includes("/")) {
    const [numerator, denominator] = raw.split("/").map(Number);
    if (!denominator) return null;
    quantity = numerator / denominator;
  } else {
    quantity = Number(raw.replace(",", "."));
  }
  if (!Number.isFinite(quantity) || quantity <= 0) return null;

  return { quantity, rest: match[2] };
};

// Alias table first (longest key wins), then a bare known unit as the next
// word. Matching runs on the length-preserving folded string (dots folded to
// spaces too, since "1 c. sopa" must equal "1 c sopa") so `length` cuts the
// original `rest` at the same offset, including the trailing separator.
const matchUnitToken = (
  foldedRest: string,
): { length: number; unit: string; factor: number } | null => {
  const foldedForMatch = foldedRest.replace(/\./g, " ");
  for (const alias of UNIT_ALIASES) {
    for (const rawKey of alias.keys) {
      const key = foldAsciiSafe(rawKey).replace(/\./g, " ");
      const pattern = new RegExp(
        `^${key.replace(/ /g, "[ .]+")}(?:\\b|[ .]|$)`,
      );
      const match = pattern.exec(foldedForMatch);
      if (match) {
        return {
          length: match[0].length,
          unit: alias.unit,
          factor: alias.factor,
        };
      }
    }
  }

  const firstWord = /^\S+/.exec(foldedForMatch)?.[0] ?? "";
  if (!firstWord) return null;
  // Plurals: "cans" and "boxes" both resolve, without "slices" -> "slic".
  const candidates = [
    firstWord,
    firstWord.replace(/s$/, ""),
    firstWord.replace(/es$/, ""),
  ];
  for (const candidate of candidates) {
    const unit = UNITS_BY_FOLDED.get(candidate);
    if (unit) {
      return { length: firstWord.length, unit, factor: 1 };
    }
  }
  return null;
};

const QB_PATTERN = /(?:\bq\.?\s?b\.?|\ba\s+gosto\b|\bto\s+taste\b)\s*$/i;

// "(optional note)" at the end of a line becomes the note; a trailing
// "q.b." / "a gosto" / "to taste" is stripped so the row is presence-only.
const extractTrailingMeta = (
  name: string,
): { name: string; note: string | null; hadQb: boolean } => {
  const hadQb = QB_PATTERN.test(name);
  const withoutQb = name.replace(QB_PATTERN, "").trim();
  const match = /\(([^()]+)\)\s*$/.exec(withoutQb);
  if (!match) return { name: withoutQb, note: null, hadQb };
  return {
    name: withoutQb.slice(0, match.index).trim(),
    // Same cap as the API's note field (noteSchema).
    note: match[1].trim().slice(0, 80) || null,
    hadQb,
  };
};

const stripOneConnective = (value: string): string =>
  value.replace(/^(de|of)\s+/i, "").trim();

// One-line ingredient lexer: used for pasted lines AND for JSON-LD /
// microdata entries (recipeFeeders.ts), which also arrive as "230 g flour"
// style strings. Exported as the single definition.
export const parseIngredientLine = (
  line: string,
): RecipeDraftIngredient | null => {
  const cleaned = line
    .replace(/^[-*•–—+]+\s*/, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
  if (!cleaned) return null;

  const quantityResult = parseLeadingQuantity(cleaned);
  let rawQuantity = quantityResult ? quantityResult.quantity : null;
  let rest = quantityResult ? quantityResult.rest : cleaned;

  // With a quantity, one unit token (known or aliased) may follow. If it is
  // not one of ours it stays inside the name — nothing is guessed.
  let unit: string | null = null;
  if (rawQuantity != null) {
    const unitMatch = matchUnitToken(foldAsciiSafe(rest));
    if (unitMatch) {
      const after = foldAsciiSafe(rest).slice(unitMatch.length);
      const connective = /^\s*(?:de|of)\b/i.exec(after);
      const cut = unitMatch.length + (connective ? connective[0].length : 0);
      rawQuantity = rawQuantity * unitMatch.factor;
      unit = unitMatch.unit;
      rest = rest.slice(Math.min(cut, rest.length)).trim();
    }
  }

  rest = stripOneConnective(rest);
  const { name, note } = extractTrailingMeta(rest);
  if (!name) return null;

  return {
    rawName: name,
    quantity: rawQuantity,
    unit,
    note,
  };
};

// Merge rows that resolve to the same ingredient name (the RecipeIngredient
// unique would throw on duplicates at insert time otherwise).
const mergeIngredient = (
  merged: RecipeDraftIngredient[],
  next: RecipeDraftIngredient,
): void => {
  const key = normalizeName(next.rawName);
  const existing = merged.find((row) => normalizeName(row.rawName) === key);
  if (!existing) {
    merged.push(next);
    return;
  }
  if (next.note) {
    existing.note = existing.note
      ? `${existing.note}; ${next.note}`
      : next.note;
  }
};

export const parsePastedRecipe = (
  text: string,
  sourceUrl: string | null = null,
): RecipeDraft | null => {
  const warnings: RecipeDraftWarning[] = [];
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const draft = emptyRecipeDraft(sourceUrl);

  const ingredientLines: string[] = [];
  const stepLines: string[] = [];
  const preHeadingLines: string[] = [];
  let sawIngredientHeading = false;
  let sawStepHeading = false;

  for (const line of lines) {
    if (
      !sawIngredientHeading &&
      !sawStepHeading &&
      isHeading(line, INGREDIENT_HEADINGS)
    ) {
      sawIngredientHeading = true;
      continue;
    }
    if (!sawStepHeading && isHeading(line, STEP_HEADINGS)) {
      sawStepHeading = true;
      continue;
    }
    if (sawIngredientHeading && !sawStepHeading) {
      ingredientLines.push(line);
    } else if (sawStepHeading) {
      stepLines.push(line);
    } else {
      preHeadingLines.push(line);
    }
  }

  // No headings at all: lines that parse as ingredient rows are the
  // ingredient block, everything else becomes steps. Deterministic; the
  // confirm screen still shows every row for review.
  if (!sawIngredientHeading && !sawStepHeading) {
    for (const line of lines) {
      const looksIngredient =
        /^[#*\-•–—+\d½¼¾]/.test(line) && parseIngredientLine(line) !== null;
      if (looksIngredient) {
        ingredientLines.push(line);
      } else if (!draft.title) {
        draft.title = line.replace(/^#+\s*/, "").slice(0, 150);
      } else {
        stepLines.push(line);
      }
    }
  }

  // With headings: title is the first pre-heading line, the rest is blurb.
  if (!draft.title && preHeadingLines.length > 0) {
    draft.title = preHeadingLines[0].replace(/^#+\s*/, "").slice(0, 150);
    draft.description =
      preHeadingLines
        .slice(1)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1000) || null;
  }

  const merged: RecipeDraftIngredient[] = [];
  for (const line of ingredientLines) {
    const parsed = parseIngredientLine(line);
    if (!parsed) continue;
    if (merged.length >= MAX_INGREDIENTS) {
      warnings.push("tooManyIngredients");
      break;
    }
    mergeIngredient(merged, parsed);
  }
  draft.ingredients = merged;

  for (const line of stepLines) {
    const stepText = line
      .replace(/^[-*•–—]+\s*/, "")
      .replace(/^\d+[.)]\s+/, "")
      .trim();
    if (!stepText) continue;
    if (draft.steps.length >= MAX_STEPS) {
      warnings.push("tooManySteps");
      break;
    }
    draft.steps.push(stepText.slice(0, 2000));
  }

  // Empty-ingredient recipes are legal, but a draft with neither side gives
  // the confirm screen nothing to review.
  if (draft.ingredients.length === 0 && draft.steps.length === 0) {
    return null;
  }

  draft.warnings = warnings;
  return draft;
};
