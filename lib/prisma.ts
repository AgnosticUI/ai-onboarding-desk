// Prevents accidental import of database credentials or PrismaClient into Client Components ("use client").
import "server-only";

// Prisma 7 requires an explicit driver adapter (`@prisma/adapter-pg`) to communicate
// over node-postgres (`pg`) connection pools instead of the legacy Rust query engine binary.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Attach the singleton reference to `globalThis` so it survives Next.js HMR module reloads
// in development AND stays cached across warm invocations of a Vercel Serverless Function container.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getPrismaClient(): PrismaClient {
  // Fast path: return the already-initialized client if this container/process already created one.
  if (globalForPrisma.prisma) {
    return globalForPrisma.prisma;
  }

  // Read Neon's pooled connection string (`-pooler` hostname) at query time rather than module load time,
  // allowing `next build` / CI static analysis to succeed without live database credentials.
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL environment variable is required to initialize PrismaClient."
    );
  }

  const adapter = new PrismaPg({ connectionString });
  const client = new PrismaClient({ adapter });

  // Cache unconditionally (both dev and prod) so concurrent requests inside a warm Vercel Function
  // reuse the same underlying pg connection pool instead of exhausting Neon's connection limit.
  globalForPrisma.prisma = client;

  return client;
}

// Lazy Proxy wrapper: defers `getPrismaClient()` until a model method (e.g., `prisma.onboardingRequest.findMany`)
// is actually called at request time, preventing build-time prerender crashes when DATABASE_URL is absent.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
