import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { z } from "zod";
import { ingredientsRoutes } from "./routes/ingredients.js";
import { pantryRoutes } from "./routes/pantry.js";
import { shoppingListRoutes } from "./routes/shoppingLists.js";
import { recipesRoutes } from "./routes/recipes.js";
import { categoriesRoutes } from "./routes/categories.js";
import { supermarketsRoutes } from "./routes/supermarkets.js";

const server = Fastify({ logger: true });

const apiKey = process.env.API_KEY?.trim() || null;
if (!apiKey && process.env.NODE_ENV === "production") {
  throw new Error("API_KEY is required in production");
}
if (!apiKey) {
  server.log.warn("API_KEY is not set – API key check is disabled");
}

const prismaErrorCode = (error: unknown): string | null => {
  if (error instanceof Error && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === "string" ? code : null;
  }
  return null;
};

server.setErrorHandler((error, _request, reply) => {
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

  throw error;
});

await server.register(helmet);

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

    if (
      process.env.NODE_ENV !== "production" &&
      origin.startsWith("exp://")
    ) {
      cb(null, true);
      return;
    }

    cb(new Error("Not allowed by CORS"), false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept", "x-api-key"],
  credentials: true,
});

server.get("/health", async () => ({
  ok: true,
  timestamp: new Date().toISOString(),
}));

if (apiKey) {
  server.addHook("preHandler", async (request, reply) => {
    if (request.method === "OPTIONS") {
      return;
    }
    if (request.url.split("?")[0] === "/health") {
      return;
    }
    if (request.headers["x-api-key"] !== apiKey) {
      return reply.code(401).send({ error: "Unauthorized" });
    }
  });
}

await server.register(ingredientsRoutes);
await server.register(pantryRoutes);
await server.register(shoppingListRoutes);
await server.register(recipesRoutes);
await server.register(categoriesRoutes);
await server.register(supermarketsRoutes);

const port = Number(process.env.PORT ?? 4000);

try {
  await server.listen({ port, host: "0.0.0.0" });
  console.log(`Server listening on http://localhost:${port}`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
