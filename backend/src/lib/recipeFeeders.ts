// Feeders for fetched HTML: JSON-LD -> microdata -> the paste heuristics, in
// that order. Whichever feeder produces a usable draft wins. All drafts go
// through the same review screen as pasted text — parsing never writes.

import type { CheerioAPI } from "cheerio";
import * as cheerio from "cheerio";
import { normalizeName } from "./normalizeName.js";
import {
  emptyRecipeDraft,
  parseIngredientLine,
  parsePastedRecipe,
  type RecipeDraft,
  type RecipeDraftIngredient,
} from "./recipeParse.js";

const MAX_INGREDIENTS = 50;
const MAX_STEPS = 50;

type FeederData = {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  prepTimeMin: number | null;
  cookTimeMin: number | null;
  servings: number | null;
  ingredientLines: string[];
  stepLines: string[];
};

// ---- shared field parsing --------------------------------------------------

// Same caps as createRecipeSchema: a value past them is a misparse (a yield
// of "500 g" is not 500 servings), so it is dropped rather than failing the
// confirm with a 400.
const MAX_MINUTES = 7 * 24 * 60;
const MAX_SERVINGS = 100;

const withinCap = (value: number | null, max: number): number | null =>
  value != null && value > 0 && value <= max ? value : null;

// ISO-8601 duration ("PT1H30M") or bare minutes -> minutes.
const durationToMinutes = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const iso = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(trimmed);
  if (iso) {
    const total = Number(iso[1] ?? 0) * 60 + Number(iso[2] ?? 0);
    const withSeconds = Math.round(total + Number(iso[3] ?? 0));
    return withSeconds > 0 ? withinCap(withSeconds, MAX_MINUTES) : null;
  }
  const plainMinutes = /^(\d+)$/.exec(trimmed);
  return plainMinutes
    ? withinCap(Number(plainMinutes[1]) || null, MAX_MINUTES)
    : null;
};

// recipeYield: "4 servings" | "Serves 4" | "4" -> 4; an array uses the first
// entry that reads as a number (["4", "4 servings"]).
const yieldToServings = (value: unknown): number | null => {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const servings = yieldToServings(entry);
      if (servings != null) return servings;
    }
    return null;
  }
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return withinCap(Math.round(value), MAX_SERVINGS);
  }
  if (typeof value !== "string") return null;
  const match = /\d+/.exec(value);
  return match ? withinCap(Number(match[0]) || null, MAX_SERVINGS) : null;
};

const asCleanLine = (value: string): string =>
  value.replace(/\s+/g, " ").trim();

// Real pages nest HowToSection one or two levels; anything deeper is hostile
// or broken, and unbounded recursion would overflow the stack (a 500).
const MAX_SECTION_DEPTH = 5;

// schema.org instructions accept plain strings, HowToStep objects (text),
// and HowToSection objects (itemListElement recursion). A plain string with
// line breaks is one step per line.
const instructionsToLines = (
  value: unknown,
  out: string[],
  depth = 0,
): void => {
  if (depth > MAX_SECTION_DEPTH) return;
  const entries = Array.isArray(value) ? value : value == null ? [] : [value];
  for (const entry of entries) {
    if (typeof entry === "string") {
      for (const line of entry.split(/\n+/)) {
        const text = asCleanLine(line);
        if (text) out.push(text);
      }
      continue;
    }
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.text === "string") {
      const text = asCleanLine(record.text);
      if (text) out.push(text);
      continue;
    }
    if (Array.isArray(record.itemListElement)) {
      instructionsToLines(record.itemListElement, out, depth + 1);
    }
  }
};

// JSON-LD recipeIngredient entries and microdata ones arrive as one-line
// strings — run them through the same line lexer as pasted text.
const parseIngredientLines = (lines: string[]): RecipeDraftIngredient[] => {
  const merged: RecipeDraftIngredient[] = [];
  for (const rawLine of lines) {
    if (merged.length >= MAX_INGREDIENTS) break;
    const parsed = parseIngredientLine(asCleanLine(rawLine));
    if (!parsed) continue;
    const key = normalizeName(parsed.rawName);
    const existing = merged.find((row) => normalizeName(row.rawName) === key);
    if (existing) {
      if (parsed.note) {
        existing.note = existing.note
          ? `${existing.note}; ${parsed.note}`
          : parsed.note;
      }
      continue;
    }
    merged.push(parsed);
  }
  return merged;
};

// Pages often give "/img.jpg" or "//cdn/x.jpg"; POST /recipes only accepts
// absolute URLs, so a relative one would fail the confirm with a 400.
const absoluteHttpUrl = (
  value: string | null | undefined,
  baseUrl: string,
): string | null => {
  if (!value) return null;
  try {
    const url = new URL(value, baseUrl);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

const draftFromFeederData = (
  data: FeederData,
  sourceUrl: string,
): RecipeDraft => {
  const draft = emptyRecipeDraft(sourceUrl);
  draft.title = (data.title ?? "").trim().slice(0, 150);
  draft.description = data.description?.slice(0, 1000) || null;
  draft.imageUrl = absoluteHttpUrl(data.imageUrl, sourceUrl);
  draft.prepTimeMin = data.prepTimeMin;
  draft.cookTimeMin = data.cookTimeMin;
  draft.servings = data.servings;
  draft.ingredients = parseIngredientLines(data.ingredientLines);
  const stepLines = data.stepLines
    .map((line) => line.slice(0, 2000))
    .filter(Boolean);
  draft.steps = stepLines.slice(0, MAX_STEPS);
  // Same warnings as pasted text when a cap drops lines.
  if (
    data.ingredientLines.length > MAX_INGREDIENTS &&
    draft.ingredients.length >= MAX_INGREDIENTS
  ) {
    draft.warnings.push("tooManyIngredients");
  }
  if (stepLines.length > MAX_STEPS) {
    draft.warnings.push("tooManySteps");
  }
  return draft;
};

// ---- JSON-LD feeder ---------------------------------------------------------

const isRecipeType = (node: Record<string, unknown>): boolean => {
  const type = node["@type"];
  if (typeof type === "string") return type === "Recipe";
  return Array.isArray(type) && type.includes("Recipe");
};

// Walk JSON-LD: arrays, "@graph" buckets and a WebPage's "mainEntity" all
// hide Recipe nodes. Depth-capped like the instructions walk.
const walkLdJson = (
  node: unknown,
  out: Record<string, unknown>[],
  depth = 0,
): void => {
  if (depth > MAX_SECTION_DEPTH) return;
  if (Array.isArray(node)) {
    for (const entry of node) {
      walkLdJson(entry, out, depth + 1);
    }
    return;
  }
  if (!node || typeof node !== "object") return;
  const record = node as Record<string, unknown>;
  if (Array.isArray(record["@graph"])) {
    for (const entry of record["@graph"]) {
      walkLdJson(entry, out, depth + 1);
    }
    return;
  }
  if (isRecipeType(record)) {
    out.push(record);
    return;
  }
  if (record.mainEntity) walkLdJson(record.mainEntity, out, depth + 1);
};

const firstImageUrl = (value: unknown): string | null => {
  const entries = Array.isArray(value) ? value : [value];
  for (const entry of entries) {
    if (typeof entry === "string" && entry.trim()) return entry.trim();
    if (entry && typeof entry === "object") {
      const url = (entry as Record<string, unknown>).url;
      if (typeof url === "string" && url.trim()) return url.trim();
    }
  }
  return null;
};

const extractJsonLd = ($: CheerioAPI): FeederData | null => {
  const candidates: Record<string, unknown>[] = [];
  $('script[type="application/ld+json"]').each((_index, element) => {
    const raw = $(element).contents().text();
    if (!raw.trim()) return;
    try {
      walkLdJson(JSON.parse(raw), candidates);
    } catch {
      // Malformed JSON-LD is common; skip that script and keep looking.
    }
  });

  // Prefer a node that actually carries the ingredient list over a bare one.
  const preferred = candidates.filter(
    (node) => typeof node.recipeIngredient !== "undefined",
  );
  const picked = preferred[0] ?? candidates[0];
  if (!picked) return null;

  const ingredientLines = (
    Array.isArray(picked.recipeIngredient)
      ? picked.recipeIngredient
      : typeof picked.recipeIngredient === "string"
        ? [picked.recipeIngredient]
        : []
  ).filter((entry): entry is string => typeof entry === "string");

  const stepLines: string[] = [];
  instructionsToLines(picked.recipeInstructions, stepLines);

  return {
    title: typeof picked.name === "string" ? asCleanLine(picked.name) : null,
    description:
      typeof picked.description === "string"
        ? asCleanLine(picked.description)
        : null,
    imageUrl: firstImageUrl(picked.image),
    prepTimeMin: durationToMinutes(picked.prepTime),
    // Fallback chain: cookTime, then totalTime as the cook phase.
    cookTimeMin:
      durationToMinutes(picked.cookTime) ?? durationToMinutes(picked.totalTime),
    servings: yieldToServings(picked.recipeYield),
    ingredientLines,
    stepLines,
  };
};

// ---- microdata feeder --------------------------------------------------------

const extractMicrodata = ($: CheerioAPI): FeederData | null => {
  const scope = $('*[itemtype*="schema.org/Recipe"]').first();
  if (scope.length === 0) return null;

  const prop = (name: string): string | null => {
    const element = scope.find(`*[itemprop="${name}"]`).first();
    return element.length > 0 ? asCleanLine(element.text()) : null;
  };

  const imageElement = scope.find('*[itemprop="image"]').first();
  const imageUrl =
    imageElement.attr("content") ??
    imageElement.attr("src") ??
    (imageElement.length > 0 ? imageElement.text() : null);

  return {
    title: prop("name"),
    description: prop("description"),
    imageUrl: imageUrl?.trim() ? imageUrl.trim() : null,
    prepTimeMin: durationToMinutes(
      scope.find('*[itemprop="prepTime"]').first().attr("datetime") ??
        prop("prepTime"),
    ),
    // cookTime falls back to totalTime when the page splits time differently.
    cookTimeMin:
      durationToMinutes(
        scope.find('*[itemprop="cookTime"]').first().attr("datetime") ??
          prop("cookTime"),
      ) ?? durationToMinutes(prop("totalTime")),
    servings: yieldToServings(prop("recipeYield")),
    ingredientLines: scope
      .find('*[itemprop="recipeIngredient"], *[itemprop="ingredients"]')
      .map((_index, element) => asCleanLine($(element).text()))
      .get()
      .filter((line) => line.length > 0),
    stepLines: scope
      .find('*[itemprop="recipeInstructions"]')
      .map((_index, element) => {
        const nested = $(element).find('*[itemprop="text"]').first();
        return asCleanLine(
          nested.length > 0 ? nested.text() : $(element).text(),
        );
      })
      .get()
      .filter((line) => line.length > 0),
  };
};

// ---- draft assembly -----------------------------------------------------------

export const extractRecipeDraftFromHtml = (
  html: string,
  finalUrl: string,
): RecipeDraft | null => {
  const $ = cheerio.load(html);

  // Site-level metadata fills gaps regardless of which feeder wins.
  const metaTitle = asCleanLine(
    $('meta[property="og:title"]').attr("content") ?? "",
  );
  const metaImage = asCleanLine(
    $('meta[property="og:image"]').attr("content") ?? "",
  );
  const metaDescription = asCleanLine(
    $('meta[property="og:description"]').attr("content") ?? "",
  );

  const feederData = extractJsonLd($) ?? extractMicrodata($);

  if (feederData) {
    const draft = draftFromFeederData(
      {
        ...feederData,
        title: feederData.title ?? (metaTitle || null),
        description: feederData.description ?? (metaDescription || null),
        imageUrl: feederData.imageUrl ?? (metaImage || null),
      },
      finalUrl,
    );
    if (draft.ingredients.length > 0 || draft.steps.length > 0) {
      return draft;
    }
  }

  // Last resort: strip the page to text lines and run the paste heuristics.
  const pageText: string[] = [];
  $("script, style, noscript, head").remove();
  $("p, li, h1, h2, h3, h4, td, dt, dd").each((_index, element) => {
    const text = asCleanLine($(element).text());
    if (text) pageText.push(text);
  });

  const pasted = parsePastedRecipe(pageText.join("\n"), finalUrl);
  if (!pasted) return null;
  return {
    ...pasted,
    title: pasted.title || metaTitle.slice(0, 150),
    imageUrl: pasted.imageUrl ?? (metaImage || null),
    description: pasted.description ?? (metaDescription.slice(0, 1000) || null),
  };
};
