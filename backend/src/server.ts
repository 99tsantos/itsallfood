import "dotenv/config";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import type { FastifyRequest } from "fastify";
import Fastify from "fastify";
import { z } from "zod";
import {
  AuthInfrastructureError,
  assertAuthConfig,
  verifyAccessToken,
} from "./lib/auth.js";
import { categoriesRoutes } from "./routes/categories.js";
import { expenseRoutes } from "./routes/expenses.js";
import { importRecipesRoutes } from "./routes/importRecipes.js";
import { ingredientsRoutes } from "./routes/ingredients.js";
import { pantryRoutes } from "./routes/pantry.js";
import { recipesRoutes } from "./routes/recipes.js";
import { shoppingListRoutes } from "./routes/shoppingLists.js";
import { supermarketsRoutes } from "./routes/supermarkets.js";

const server = Fastify({ logger: true });

// Reading request.userId outside a route behind the auth hook must fail loudly:
// Prisma treats `where: { userId: undefined }` as no filter, which would leak
// every user's data. The hidden symbol field is only set by the hook itself.
const userIdFieldKey = Symbol("userId");

server.decorateRequest("userId", {
  getter(this: FastifyRequest) {
    const value = (this as unknown as Record<symbol, unknown>)[userIdFieldKey];
    if (typeof value !== "string" || !value) {
      throw new Error(
        "userId is not available - route is not behind the auth hook",
      );
    }
    return value;
  },
  setter(this: FastifyRequest, value: string) {
    (this as unknown as Record<symbol, unknown>)[userIdFieldKey] = value;
  },
});

assertAuthConfig();

const prismaErrorCode = (error: unknown): string | null => {
  if (error instanceof Error && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
};

server.setErrorHandler((error, request, reply) => {
  if (error instanceof z.ZodError) {
    return reply.code(400).send({
      error: "Invalid request",
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const code = prismaErrorCode(error);
  if (code === "P2025") {
    return reply.code(404).send({ error: "Not found" });
  }
  if (code === "P2002") {
    return reply.code(409).send({ error: "Already exists" });
  }
  if (code === "P2003") {
    return reply.code(400).send({ error: "Invalid reference" });
  }

  const statusCode =
    error instanceof Error && "statusCode" in error
      ? (error as { statusCode?: unknown }).statusCode
      : null;
  if (statusCode === 429) {
    return reply.code(429).send({ error: "Too many requests" });
  }

  // Anything unexpected (Prisma, a bug): log the details, never send them.
  // Raw messages can carry queries, table names and values.
  const status =
    typeof statusCode === "number" && statusCode >= 400 ? statusCode : 500;
  if (status >= 500) {
    request.log.error({ err: error }, "Unhandled error");
    return reply.code(status).send({ error: "Internal server error" });
  }

  // Fastify's own 4xx errors (malformed JSON, body too large, CORS): their
  // messages are written for clients.
  return reply.code(status).send({
    error: error instanceof Error ? error.message : "Bad request",
  });
});

await server.register(helmet);

// gzip/brotli for JSON responses over 1 KB (the plugin's default threshold),
// picked from the client's Accept-Encoding. The full ingredient and recipe
// lists compress well; native fetch on iOS/Android decodes it transparently.
// Must be registered before the routes so its hook applies to them.
await server.register(compress, { global: true });

await server.register(rateLimit, {
  global: true,
  max: (request) =>
    request.method === "GET" ||
    request.method === "HEAD" ||
    request.method === "OPTIONS"
      ? 300
      : 100,
  timeWindow: "1 minute",
  allowList: (request) => {
    const url = request.url.split("?")[0];
    if (url === "/health") {
      return true;
    }
    if (process.env.NODE_ENV !== "production") {
      return request.ip === "127.0.0.1" || request.ip === "::1";
    }
    return false;
  },
  errorResponseBuilder: () =>
    Object.assign(new Error("Too many requests"), { statusCode: 429 }),
});

await server.register(cors, {
  origin: (origin: string | undefined, cb) => {
    const allowedOrigins: string[] = (process.env.CORS_ORIGIN ?? "")
      .split(",")
      .map((value: string) => value.trim())
      .filter(Boolean);

    if (!origin) {
      cb(null, true);
      return;
    }

    if (allowedOrigins.includes(origin)) {
      cb(null, true);
      return;
    }

    if (process.env.NODE_ENV !== "production" && origin.startsWith("exp://")) {
      cb(null, true);
      return;
    }

    // 403, not the 500 a bare Error would become.
    cb(
      Object.assign(new Error("Not allowed by CORS"), { statusCode: 403 }),
      false,
    );
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  credentials: true,
});

server.get("/health", async () => ({
  ok: true,
  timestamp: new Date().toISOString(),
}));

// onRequest (not preHandler) so an unauthenticated caller cannot make the
// server parse and validate large request bodies.
server.addHook("onRequest", async (request, reply) => {
  if (request.method === "OPTIONS") {
    return;
  }
  if (request.url.split("?")[0] === "/health") {
    return;
  }

  // RFC 7235 allows any casing for the auth scheme, e.g. "bearer ...".
  const bearerToken = /^Bearer\s+(.+)$/i.exec(
    request.headers.authorization ?? "",
  )?.[1];
  if (!bearerToken?.trim()) {
    return reply.code(401).send({ error: "Unauthorized" });
  }

  try {
    request.userId = await verifyAccessToken(bearerToken.trim());
  } catch (error) {
    if (error instanceof AuthInfrastructureError) {
      // A Supabase/JWKS outage is not the user's fault; 503 keeps clients from
      // dropping their session over a problem they cannot fix.
      request.log.error({ err: error }, "Access token verification failed");
      return reply.code(503).send({ error: "Service unavailable" });
    }
    return reply.code(401).send({ error: "Unauthorized" });
  }
});

await server.register(ingredientsRoutes);
await server.register(pantryRoutes);
await server.register(shoppingListRoutes);
await server.register(recipesRoutes);
await server.register(importRecipesRoutes);
await server.register(categoriesRoutes);
await server.register(supermarketsRoutes);
await server.register(expenseRoutes);

const port = Number(process.env.PORT ?? 4000);

try {
  await server.listen({ port, host: "0.0.0.0" });
  console.log(`Server listening on http://localhost:${port}`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
