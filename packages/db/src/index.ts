import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "./env";
import * as schema from "./schema";

const globalForDb = globalThis as { postgresClient?: postgres.Sql };
const client =
  globalForDb.postgresClient ??
  postgres(env.DATABASE_URL, { idle_timeout: 20, max_lifetime: 60 * 30 });
if (process.env.NODE_ENV !== "production") globalForDb.postgresClient = client;

export const db = drizzle(client, { schema, casing: "snake_case" });
export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
