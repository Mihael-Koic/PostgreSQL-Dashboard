
import "server-only";
import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  postgresPool?: Pool;
};

export const pool =
  globalForPg.postgresPool ??
  new Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    database: process.env.PGDATABASE || "postgres",
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.postgresPool = pool;
}
