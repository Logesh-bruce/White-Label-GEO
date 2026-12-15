import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Database = NeonHttpDatabase<typeof schema>;

let cachedDb: Database | undefined;
let fetchConfigured = false;

const TRANSIENT_FETCH_RETRIES = 2;
const TRANSIENT_RETRY_BASE_MS = 350;

function isCallerAborted(init?: RequestInit): boolean {
  return Boolean(init?.signal?.aborted);
}

/**
 * Configures `@neondatabase/serverless` with a lightweight retry wrapper around
 * `globalThis.fetch` for transient network/connect errors (e.g. `TypeError: fetch failed`
 * during Neon compute wake-up). HTTP responses (including SQL errors) are returned immediately.
 */
function configureNeonFetch(): void {
  if (fetchConfigured) {
    return;
  }
  fetchConfigured = true;

  const baseFetch = globalThis.fetch.bind(globalThis);
  neonConfig.fetchFunction = async (
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= TRANSIENT_FETCH_RETRIES; attempt++) {
      try {
        return await baseFetch(input, init);
      } catch (err) {
        lastError = err;
        if (isCallerAborted(init) || attempt === TRANSIENT_FETCH_RETRIES) {
          throw err;
        }
        await new Promise((resolve) =>
          setTimeout(resolve, TRANSIENT_RETRY_BASE_MS * (attempt + 1))
        );
      }
    }
    throw lastError;
  };
}

/**
 * Returns a lazily initialized Drizzle/Neon HTTP database instance.
 * Defers reading `DATABASE_URL` until runtime so `next build` succeeds without env vars.
 */
export function getDb(): Database {
  if (cachedDb) {
    return cachedDb;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL environment variable is not set. Set it to your Neon Postgres connection string (postgresql://...?sslmode=require) in .env.local or Cloudflare environment secrets."
    );
  }

  configureNeonFetch();
  const sql = neon(databaseUrl);
  cachedDb = drizzle(sql, { schema });
  return cachedDb;
}

/**
 * Lazy database proxy safe to import at module scope during `next build`.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
