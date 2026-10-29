import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

// Runtime connection (prisma.config.ts DIRECT_URL is only for migrations).
const url = process.env.DATABASE_URL?.trim() || "";

if (!url) {
  throw new Error("DATABASE_URL is required to build the Prisma client");
}

const adapter = new PrismaPg({ connectionString: url });

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
