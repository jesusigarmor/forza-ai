import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * One driver for every environment: node-postgres over TCP.
 * Locally it talks to the Docker Postgres; in production to Neon's pooled connection string.
 */
function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (see .env.local.example)");
  const pool = new Pool({ connectionString: url, max: 10 });
  return drizzle(pool, { schema });
}

export type Db = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as { forzaDb?: Db };

/**
 * Lazily created so importing this module never requires the environment.
 * Kept on globalThis so Next.js hot reload doesn't open a new pool on every change.
 */
export function getDb(): Db {
  globalForDb.forzaDb ??= createDb();
  return globalForDb.forzaDb;
}
