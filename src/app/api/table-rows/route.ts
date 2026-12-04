import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import {
  assertDatabaseExists,
  createDatabasePool,
  errorMessage,
  getPrimaryKeyColumns,
  getTableColumns,
  isValidDatabaseName,
  isValidIdentifier,
  qualifiedName,
  quoteIdentifier,
  tableExists,
} from "@/lib/pg-utils";

type RowPayload = Record<string, unknown>;

type MutationBody = {
  database?: string;
  schema?: string;
  table?: string;
  action?: "update" | "insert" | "delete";
  values?: RowPayload;
  keys?: RowPayload;
  rows?: RowPayload[];
};

function isPlainObject(value: unknown): value is RowPayload {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const body = (await request.json()) as MutationBody;

    const database = String(body.database || "").trim();
    const schema = String(body.schema || "").trim();
    const table = String(body.table || "").trim();
    const action = body.action;

    if (
      !isValidDatabaseName(database) ||
      !isValidIdentifier(schema) ||
      !isValidIdentifier(table) ||
      !action ||
      !["update", "insert", "delete"].includes(action)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid request parameters." },
        { status: 400 },
      );
    }

    const databaseExists = await assertDatabaseExists(database);

    if (!databaseExists) {
      return NextResponse.json(
        { success: false, error: "Database not found." },
        { status: 404 },
      );
    }

    databasePool = await createDatabasePool(database, 2);

    const exists = await tableExists(databasePool, schema, table);

    if (!exists) {
      return NextResponse.json(
        { success: false, error: "Table not found." },
        { status: 404 },
      );
    }

    const [columns, primaryKey] = await Promise.all([
      getTableColumns(databasePool, schema, table),
      getPrimaryKeyColumns(databasePool, schema, table),
    ]);

    const columnNames = new Set(columns.map((column) => column.name));
    const relation = qualifiedName(schema, table);

    function assertColumns(values: RowPayload, allowed: Set<string>) {
      for (const key of Object.keys(values)) {
        if (!allowed.has(key)) {
          throw new Error(`Unknown column: ${key}`);
        }
      }
    }

    if (action === "insert") {
      const values = isPlainObject(body.values) ? body.values : null;

      if (!values) {
        return NextResponse.json(
          { success: false, error: "Missing values." },
          { status: 400 },
        );
      }

      assertColumns(values, columnNames);

      const entries = Object.entries(values);

      const query = entries.length
        ? `INSERT INTO ${relation} (${entries
            .map(([column]) => quoteIdentifier(column))
            .join(", ")})
           VALUES (${entries.map((_, index) => `$${index + 1}`).join(", ")})
           RETURNING *`
        : `INSERT INTO ${relation} DEFAULT VALUES RETURNING *`;

      const result = await databasePool.query(
        query,
        entries.map(([, value]) => value ?? null),
      );

      return NextResponse.json({
        success: true,
        message: "Row inserted.",
        row: result.rows[0] ?? null,
      });
    }

    if (!primaryKey.length) {
      return NextResponse.json(
        {
          success: false,
          error:
            "This table has no primary key, so rows cannot be safely updated or deleted.",
        },
        { status: 400 },
      );
    }

    if (action === "update") {
      const values = isPlainObject(body.values) ? body.values : null;
      const keys = isPlainObject(body.keys) ? body.keys : null;

      if (!values || !keys) {
        return NextResponse.json(
          { success: false, error: "Missing values or row keys." },
          { status: 400 },
        );
      }

      assertColumns(values, columnNames);
      assertColumns(keys, columnNames);

      const valueEntries = Object.entries(values);

      if (!valueEntries.length) {
        return NextResponse.json(
          { success: false, error: "No values to update." },
          { status: 400 },
        );
      }

      for (const key of primaryKey) {
        if (!(key in keys)) {
          return NextResponse.json(
            { success: false, error: `Missing primary key column: ${key}` },
            { status: 400 },
          );
        }
      }

      const params: unknown[] = [];
      const setClauses = valueEntries.map(([column, value]) => {
        params.push(value ?? null);
        return `${quoteIdentifier(column)} = $${params.length}`;
      });

      const whereClauses = primaryKey.map((column) => {
        params.push(keys[column] ?? null);
        return `${quoteIdentifier(column)} = $${params.length}`;
      });

      const result = await databasePool.query(
        `UPDATE ${relation}
         SET ${setClauses.join(", ")}
         WHERE ${whereClauses.join(" AND ")}
         RETURNING *`,
        params,
      );

      if (!result.rowCount) {
        return NextResponse.json(
          {
            success: false,
            error: "Row was not found. It may have been changed or deleted.",
          },
          { status: 404 },
        );
      }

      return NextResponse.json({
        success: true,
        message: "Row updated.",
        row: result.rows[0],
      });
    }

    const rows = Array.isArray(body.rows) ? body.rows : [];

    if (!rows.length) {
      return NextResponse.json(
        { success: false, error: "No rows selected." },
        { status: 400 },
      );
    }

    if (rows.length > 500) {
      return NextResponse.json(
        { success: false, error: "Too many rows selected (max 500)." },
        { status: 400 },
      );
    }

    for (const row of rows) {
      if (!isPlainObject(row)) {
        return NextResponse.json(
          { success: false, error: "Invalid row payload." },
          { status: 400 },
        );
      }

      assertColumns(row, columnNames);

      for (const key of primaryKey) {
        if (!(key in row)) {
          return NextResponse.json(
            { success: false, error: `Missing primary key column: ${key}` },
            { status: 400 },
          );
        }
      }
    }

    const client = await databasePool.connect();

    try {
      await client.query("BEGIN");

      let deleted = 0;

      for (const row of rows) {
        const params = primaryKey.map((column) => row[column] ?? null);
        const whereClauses = primaryKey.map(
          (column, index) =>
            `${quoteIdentifier(column)} = $${index + 1}`,
        );

        const result = await client.query(
          `DELETE FROM ${relation} WHERE ${whereClauses.join(" AND ")}`,
          params,
        );

        deleted += result.rowCount ?? 0;
      }

      await client.query("COMMIT");

      return NextResponse.json({
        success: true,
        message: `${deleted} row${deleted === 1 ? "" : "s"} deleted.`,
        deleted,
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Table mutation failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not modify rows.") },
      { status: 500 },
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}
