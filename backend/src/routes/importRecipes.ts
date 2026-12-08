// Import routes: paste and URL both produce a DRAFT — this file never writes
// recipes. The confirm happens in the app through the normal POST /recipes,
// so ownership, validation and shaping stay in one place.
//
// Both routes sit behind the global auth hook (request.userId is always set
// here) and a per-user import limiter as preHandler — never per-IP. Paste
// and URL have separate budgets: only the URL route fetches remote pages.

import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import {
  type ImportLimiter,
  pasteImportLimit,
  urlImportLimit,
} from "../lib/importRateLimit.js";
import { extractRecipeDraftFromHtml } from "../lib/recipeFeeders.js";
import {
  type FetchedPage,
  fetchRecipeHtml,
  RecipeFetchError,
} from "../lib/recipeFetch.js";
import { parsePastedRecipe } from "../lib/recipeParse.js";

const parseRecipeSchema = z.object({
  text: z.string().trim().min(1).max(20_000),
});

const importUrlSchema = z.object({
  url: z.string().trim().url().max(2000),
});

// Per-user budget, one limiter per route (see importRateLimit.ts). Keyed by
// userId because the global auth hook has already run (onRequest) by the
// time preHandlers execute. A body that fails validation costs nothing: the
// handler rejects it with a 400 before any work is done.
const requireBudget =
  (limiter: ImportLimiter, schema: z.ZodType) =>
  async (request: FastifyRequest, reply: FastifyReply) => {
    if (!schema.safeParse(request.body ?? {}).success) return;
    const check = limiter(request.userId, Date.now());
    if (!check.allowed) {
      return reply
        .code(429)
        .header("retry-after", String(check.retryAfterSeconds))
        .send({ error: "Too many requests" });
    }
  };

export async function importRecipesRoutes(server: FastifyInstance) {
  server.post(
    "/recipes/import/parse",
    { preHandler: requireBudget(pasteImportLimit, parseRecipeSchema) },
    async (request, reply) => {
      const { text } = parseRecipeSchema.parse(request.body ?? {});

      const draft = parsePastedRecipe(text);
      if (!draft) {
        return reply.code(400).send({ error: "Could not parse recipe text" });
      }

      return draft;
    },
  );

  server.post(
    "/recipes/import/url",
    { preHandler: requireBudget(urlImportLimit, importUrlSchema) },
    async (request, reply) => {
      const { url } = importUrlSchema.parse(request.body ?? {});

      let fetched: FetchedPage;
      try {
        fetched = await fetchRecipeHtml(url);
      } catch (error) {
        if (error instanceof RecipeFetchError) {
          request.log.warn(
            { url, message: error.message },
            "Recipe URL fetch blocked",
          );
          return reply.code(error.statusCode).send({ error: error.message });
        }
        throw error;
      }

      const draft = extractRecipeDraftFromHtml(fetched.html, fetched.finalUrl);
      if (!draft) {
        return reply.code(422).send({ error: "No recipe found on that page" });
      }

      return draft;
    },
  );
}
