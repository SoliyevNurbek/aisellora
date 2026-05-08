import { PrismaClient } from "@prisma/client";

declare global {
  var __selloraPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__selloraPrisma ??
  new PrismaClient({
    log: ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__selloraPrisma = prisma;
}
