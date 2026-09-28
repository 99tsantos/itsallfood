import type { FastifyInstance } from "fastify";
import { prisma } from "../lib/prisma.js";

export async function categoriesRoutes(server: FastifyInstance) {
  server.get("/categories", async (request) => {
    const { type } = request.query as { type?: string };
    return prisma.category.findMany({
      where: type ? { type } : undefined,
      orderBy: { name: "asc" },
    });
  });

  server.post("/categories", async (request, reply) => {
    const { name, type } = (request.body ?? {}) as {
      name?: string;
      type?: string;
    };

    if (!name || !name.trim()) {
      return reply.code(400).send({ error: "name is required" });
    }

    if (!type || !["INGREDIENT", "RECIPE"].includes(type)) {
      return reply.code(400).send({ error: "type must be INGREDIENT or RECIPE" });
    }

    try {
      return await prisma.category.create({
        data: {
          name: name.trim(),
          type,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "P2002"
      ) {
        return reply.code(409).send({ error: "category already exists" });
      }
      throw error;
    }
  });

  server.delete("/categories/:id", async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await prisma.category.delete({ where: { id } });
      return reply.code(204).send();
    } catch {
      return reply.code(404).send({ error: "Category not found" });
    }
  });
}