import { prisma } from "../lib/prisma.js";
export async function pantryRoutes(server) {
    server.get("/pantry", async () => prisma.pantryEntry.findMany({
        include: { ingredient: true },
        orderBy: { addedAt: "desc" },
    }));
    server.get("/pantry/:id", async (request, reply) => {
        const { id } = request.params;
        const entry = await prisma.pantryEntry.findUnique({
            where: { id },
            include: { ingredient: true },
        });
        if (!entry) {
            return reply.code(404).send({ error: "Pantry entry not found" });
        }
        return entry;
    });
    server.post("/pantry", async (request, reply) => {
        const { ingredientId, quantity } = (request.body ?? {});
        if (!ingredientId) {
            return reply.code(400).send({ error: "ingredientId is required" });
        }
        return prisma.pantryEntry.create({
            data: { ingredientId, quantity: quantity ?? 1 },
            include: { ingredient: true },
        });
    });
    server.patch("/pantry/:id", async (request, reply) => {
        const { id } = request.params;
        const { quantity } = (request.body ?? {});
        if (typeof quantity !== "number") {
            return reply.code(400).send({ error: "quantity must be a number" });
        }
        const existingEntry = await prisma.pantryEntry.findUnique({
            where: { id },
        });
        if (!existingEntry) {
            return reply.code(404).send({ error: "Pantry entry not found" });
        }
        return prisma.pantryEntry.update({
            where: { id },
            data: { quantity },
            include: { ingredient: true },
        });
    });
    server.delete("/pantry/:id", async (request, reply) => {
        const { id } = request.params;
        try {
            await prisma.pantryEntry.delete({ where: { id } });
            return reply.code(204).send();
        }
        catch {
            return reply.code(404).send({ error: "Pantry entry not found" });
        }
    });
}
