import "server-only";
import { createPool, pool, type Queryable } from "@/lib/db";
import { getSessionConnection } from "@/lib/db";

const MAX_IDENTIFIER_LENGTH = 63;
const ALLOWED_COLUMN_TYPE =
  /^(smallint|integer|bigint|decimal(\(\d+(,\s*\d+)?\))?|numeric(\(\d+(,\s*\d+)?\))?|real|double precision|serial|bigserial|smallserial|boolean|text|varchar(\(\d+\))?|character varying(\(\d+\))?|char(\(\d+\))?|character(\(\d+\))?|uuid|json|jsonb|date|time( without time zone)?|time with time zone|timestamp( without time zone)?|timestamp with time zone|timestamptz|interval|bytea|inet|cidr|macaddr|money|xml)(\[\])?$/i;

export function quoteIdentifier(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export function quoteLiteral(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

export function isValidDatabaseName(name: string) {
  return /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/.test(name);
}

export function isValidIdentifier(name: unknown): name is string {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    name.length <= MAX_IDENTIFIER_LENGTH &&
    !name.includes("\0")
  );
}

export function isAllowedColumnType(type: string) {
  return ALLOWED_COLUMN_TYPE.test(type);
}

export function sanitizeDefaultValue(value: string) {
  const trimmed = value.trim();

  if (!trimmed) return null;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return trimmed;
  if (/^'([^']|'')*'$/.test(trimmed)) return trimmed;
  if (/^(true|false|null)$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^(now\(\)|current_timestamp|current_date|current_time|gen_random_uuid\(\)|uuid_generate_v4\(\))$/i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export async function createDatabasePool(database: string, max = 2) {
  const session = await getSessionConnection();
  return createPool(session, database, max);
}

export async function assertDatabaseExists(database: string) {
  if (!isValidDatabaseName(database)) {
    return false;
  }

  const result = await pool.query(
    `SELECT 1
     FROM pg_database
     WHERE datname = $1 AND datallowconn = true`,
    [database],
  );

  return (result.rowCount ?? 0) > 0;
}

function escapeTablePath(schema: string, table: string) {
  return `${quoteIdentifier(schema)}.${quoteIdentifier(table)}`;
}

export async function tableExists(
  client: Queryable,
  schema: string,
  table: string,
) {
  const result = await client.query(
    `SELECT 1
     FROM information_schema.tables
     WHERE table_schema = $1
       AND table_name = $2
       AND table_type = 'BASE TABLE'`,
    [schema, table],
  );

  return (result.rowCount ?? 0) > 0;
}

export async function getPrimaryKeyColumns(
  client: Queryable,
  schema: string,
  table: string,
) {
  const result = await client.query<{ name: string }>(
    `SELECT a.attname AS name
     FROM pg_index i
     JOIN pg_class c ON c.oid = i.indrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     JOIN pg_attribute a
       ON a.attrelid = c.oid
      AND a.attnum = ANY (i.indkey)
     WHERE n.nspname = $1
       AND c.relname = $2
       AND i.indisprimary
     ORDER BY array_position(i.indkey, a.attnum)`,
    [schema, table],
  );

  return result.rows.map((row) => row.name);
}

export async function getTableColumns(
  client: Queryable,
  schema: string,
  table: string,
) {
  const result = await client.query<{
    name: string;
    type: string;
    nullable: string;
    default_value: string | null;
    position: number;
  }>(
    `SELECT
       column_name AS name,
       data_type AS type,
       is_nullable AS nullable,
       column_default AS default_value,
       ordinal_position AS position
     FROM information_schema.columns
     WHERE table_schema = $1
       AND table_name = $2
     ORDER BY ordinal_position`,
    [schema, table],
  );

  return result.rows;
}

export function qualifiedName(schema: string, table: string) {
  return escapeTablePath(schema, table);
}

export function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
