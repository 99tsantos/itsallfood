import Fastify from "fastify";
import cors from "@fastify/cors";
import { z } from "zod";
import { ingredientsRoutes } from "./routes/ingredients.js";
import { pantryRoutes } from "./routes/pantry.js";
import { shoppingListRoutes } from "./routes/shoppingLists.js";
import { recipesRoutes } from "./routes/recipes.js";
import { categoriesRoutes } from "./routes/categories.js";

const server = Fastify({ logger: true });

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

  throw error;
});

await server.register(cors, {
  origin: (origin: string | undefined, cb) => {
    const allowedOrigins: string[] = (process.env.CORS_ORIGIN ?? "")
      .split(",")
      .map((value: string) => value.trim())
      .filter(Boolean);

    if (!origin || allowedOrigins.includes(origin) || origin.startsWith("exp://")) {
      cb(null, true);
      return;
    }

    cb(new Error("Not allowed by CORS"), false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Accept"],
  credentials: true,
});

server.get("/health", async () => ({
  ok: true,
  timestamp: new Date().toISOString(),
}));

await server.register(ingredientsRoutes);
await server.register(pantryRoutes);
await server.register(shoppingListRoutes);
await server.register(recipesRoutes);
await server.register(categoriesRoutes);

const port = Number(process.env.PORT ?? 4000);

try {
  await server.listen({ port, host: "0.0.0.0" });
  console.log(`Server listening on http://localhost:${port}`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
