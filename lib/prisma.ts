import { PrismaClient } from "@prisma/client";

/**
 * Singleton Prisma Client untuk Next.js
 * 
 * Di development, hot-reload bisa menyebabkan multiple instance Prisma.
 * Pattern ini memastikan hanya ada satu instance global.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
