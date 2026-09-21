import { prisma } from "../lib/prisma.js";
export async function itemsRoutes(server) {
    server.get("/items", async () => prisma.item.findMany({ orderBy: { name: "asc" } }));
    server.get("/items/:id", async (request, reply) => {
        const { id } = request.params;
        const item = await prisma.item.findUnique({ where: { id } });
        if (!item) {
            return reply.code(404).send({ error: "Item not found" });
        }
        return item;
    });
    server.post("/items", async (request, reply) => {
        const { name, unit, category, price, supermarket } = (request.body ?? {});
        if (!name || !name.trim()) {
            return reply.code(400).send({ error: "Name is required" });
        }
        return prisma.item.create({
            data: {
                name: name.trim(),
                unit: unit?.trim() || null,
                category: category?.trim() || null,
                price: typeof price === "number" ? price : null,
                supermarket: supermarket?.trim() || null,
            },
        });
    });
    server.patch("/items/:id", async (request, reply) => {
        const { id } = request.params;
        const { name, unit, category, price, supermarket } = (request.body ?? {});
        const existingItem = await prisma.item.findUnique({ where: { id } });
        if (!existingItem) {
            return reply.code(404).send({ error: "Item not found" });
        }
        return prisma.item.update({
            where: { id },
            data: {
                name: name?.trim() || existingItem.name,
                unit: unit === undefined ? existingItem.unit : unit.trim() || null,
                category: category === undefined
                    ? existingItem.category
                    : category.trim() || null,
                price: price === undefined ? existingItem.price : price,
                supermarket: supermarket === undefined
                    ? existingItem.supermarket
                    : supermarket?.trim() || null,
            },
        });
    });
    server.delete("/items/:id", async (request, reply) => {
        const { id } = request.params;
        try {
            await prisma.item.delete({ where: { id } });
            return reply.code(204).send();
        }
        catch (error) {
            return reply.code(400).send({
                error: "Item could not be deleted because it is still linked to other data.",
            });
        }
    });
}
