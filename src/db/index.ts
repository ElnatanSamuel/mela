import dns from "node:dns";
import net from "node:net";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

dns.setDefaultResultOrder("ipv4first");
if (typeof net.setDefaultAutoSelectFamily === "function") {
  net.setDefaultAutoSelectFamily(false);
}

const connectionString = process.env.DATABASE_URL!;

// Use a global variable to store the connection in development to prevent
// creating a new connection on every hot-reload.
const globalForPostgres = global as unknown as {
  client: postgres.Sql<{}> | undefined;
};

// Disable prefetch as it is not supported for "Transaction" mode in Supabase/PgBouncer
const client =
  globalForPostgres.client ??
  postgres(connectionString, {
    prepare: false,
    ssl: "require",
    connect_timeout: 45,
    idle_timeout: 60,
    max_lifetime: 60 * 30,
    keep_alive: 30,
    max: process.env.NODE_ENV === "production" ? 10 : 2,
  });

if (process.env.NODE_ENV !== "production") globalForPostgres.client = client;

export const db = drizzle(client, { schema });
