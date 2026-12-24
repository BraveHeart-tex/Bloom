import { applyD1Migrations, type D1Migration, reset } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    migrations: D1Migration[];
  }
}

export async function migratedDatabase(): Promise<D1Database> {
  await reset();
  await applyD1Migrations(env.DB, inject("migrations"));
  return env.DB;
}
