import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "../prisma/schema.d.ts";
import contractJson from "../prisma/schema.json" with { type: "json" };

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const contract = contractFromJson<Contract>(contractJson);

function createPrismaClient() {
  return postgres({
    contract,
    url: process.env.DATABASE_URL!,
  });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
