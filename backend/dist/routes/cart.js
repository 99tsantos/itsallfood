import { prisma } from "../lib/prisma.js";
export async function cartRoutes(server) {
    server.get("/cart", async () => prisma.shoppingList.findMany({
        include: { entries: { include: { ingredient: true } } },
        orderBy: { createdAt: "desc" },
    }));
    server.get("/cart/:id", async (request, reply) => {
        const { id } = request.params;
        const cart = await prisma.shoppingList.findUnique({
            where: { id },
            include: { entries: { include: { ingredient: true } } },
        });
        if (!cart) {
            return reply.code(404).send({ error: "Cart not found" });
        }
        return cart;
    });
    server.post("/cart", async (request, reply) => {
        const { name } = (request.body ?? {});
        if (!name || !name.trim()) {
            return reply.code(400).send({ error: "List name is required" });
        }
        return prisma.shoppingList.create({
            data: { name: name.trim() },
            include: { entries: { include: { ingredient: true } } },
        });
    });
    server.patch("/cart/:id", async (request, reply) => {
        const { id } = request.params;
        const { name } = (request.body ?? {});
        if (!name || !name.trim()) {
            return reply.code(400).send({ error: "List name is required" });
        }
        const cart = await prisma.shoppingList.findUnique({ where: { id } });
        if (!cart) {
            return reply.code(404).send({ error: "Cart not found" });
        }
        return prisma.shoppingList.update({
            where: { id },
            data: { name: name.trim() },
            include: { entries: { include: { ingredient: true } } },
        });
    });
    server.delete("/cart/:id", async (request, reply) => {
        const { id } = request.params;
        try {
            await prisma.shoppingList.delete({ where: { id } });
            return reply.code(204).send();
        }
        catch {
            return reply.code(404).send({ error: "Cart not found" });
        }
    });
    server.post("/cart/ingredients", async (request, reply) => {
        const { shoppingListId, ingredientId, quantity, checked } = (request.body ??
            {});
        if (!shoppingListId || !ingredientId) {
            return reply
                .code(400)
                .send({ error: "shoppingListId and ingredientId are required" });
        }
        return prisma.shoppingListEntry.create({
            data: {
                shoppingListId,
                ingredientId,
                quantity: quantity ?? 1,
                checked: checked ?? false,
            },
            include: { ingredient: true },
        });
    });
    server.patch("/cart/ingredients/:id", async (request, reply) => {
        const { id } = request.params;
        const { quantity, checked } = (request.body ?? {});
        const existingEntry = await prisma.shoppingListEntry.findUnique({
            where: { id },
        });
        if (!existingEntry) {
            return reply.code(404).send({ error: "Cart ingredient not found" });
        }
        if (typeof quantity === "number" && quantity <= 0) {
            return reply.code(400).send({ error: "quantity must be greater than 0" });
        }
        return prisma.shoppingListEntry.update({
            where: { id },
            data: {
                ...(typeof quantity === "number" ? { quantity } : {}),
                ...(typeof checked === "boolean" ? { checked } : {}),
            },
            include: { ingredient: true },
        });
    });
    server.delete("/cart/ingredients/:id", async (request, reply) => {
        const { id } = request.params;
        try {
            await prisma.shoppingListEntry.delete({ where: { id } });
            return reply.code(204).send();
        }
        catch {
            return reply.code(404).send({ error: "Cart ingredient not found" });
        }
    });
    server.get("/shopping-lists", async () => prisma.shoppingList.findMany({
        include: { entries: { include: { ingredient: true } } },
        orderBy: { createdAt: "desc" },
    }));
    server.post("/shopping-lists", async (request, reply) => {
        const { name } = (request.body ?? {});
        if (!name || !name.trim()) {
            return reply.code(400).send({ error: "List name is required" });
        }
        return prisma.shoppingList.create({
            data: { name: name.trim() },
            include: { entries: { include: { ingredient: true } } },
        });
    });
    server.post("/shopping-list-entries", async (request, reply) => {
        const { shoppingListId, ingredientId, quantity, checked } = (request.body ??
            {});
        if (!shoppingListId || !ingredientId) {
            return reply
                .code(400)
                .send({ error: "shoppingListId and ingredientId are required" });
        }
        return prisma.shoppingListEntry.create({
            data: {
                shoppingListId,
                ingredientId,
                quantity: quantity ?? 1,
                checked: checked ?? false,
            },
            include: { ingredient: true },
        });
    });
    server.patch("/shopping-list-entries/:id", async (request, reply) => {
        const { id } = request.params;
        const { quantity, checked } = (request.body ?? {});
        const existingEntry = await prisma.shoppingListEntry.findUnique({
            where: { id },
        });
        if (!existingEntry) {
            return reply.code(404).send({ error: "Shopping list entry not found" });
        }
        if (typeof quantity === "number" && quantity <= 0) {
            return reply.code(400).send({ error: "quantity must be greater than 0" });
        }
        return prisma.shoppingListEntry.update({
            where: { id },
            data: {
                ...(typeof quantity === "number" ? { quantity } : {}),
                ...(typeof checked === "boolean" ? { checked } : {}),
            },
            include: { ingredient: true },
        });
    });
}
