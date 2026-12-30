import { PrismaClient } from "@prisma/client";

const global_for_prisma = globalThis as unknown as { prisma?: PrismaClient };

// DATABASE_URL everywhere else; on Netlify the runtime injects NETLIFY_DB_URL for the site's database.
const datasource_url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || undefined;

export const prisma =
  global_for_prisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    ...(datasource_url ? { datasourceUrl: datasource_url } : {}),
  });

if (process.env.NODE_ENV !== "production") global_for_prisma.prisma = prisma;
