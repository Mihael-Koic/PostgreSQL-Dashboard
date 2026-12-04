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

export async function GET(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const { searchParams } = new URL(request.url);

    const database = searchParams.get("database")?.trim() || "postgres";
    const schema = searchParams.get("schema")?.trim() || "public";
    const table = searchParams.get("table");

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit") || 50), 1),
      100,
    );

    const offset = Math.max(Number(searchParams.get("offset") || 0), 0);

    if (
      !isValidDatabaseName(database) ||
      !isValidIdentifier(schema) ||
      !isValidIdentifier(table) ||
      !Number.isSafeInteger(limit) ||
      !Number.isSafeInteger(offset)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid request parameters" },
        { status: 400 },
      );
    }

    const databaseExists = await assertDatabaseExists(database);

    if (!databaseExists) {
      return NextResponse.json(
        { success: false, error: "Database not found" },
        { status: 404 },
      );
    }

    databasePool = await createDatabasePool(database, 2);

    const exists = await tableExists(databasePool, schema, table);

    if (!exists) {
      return NextResponse.json(
        { success: false, error: "Table not found" },
        { status: 404 },
      );
    }

    const [columns, primaryKey] = await Promise.all([
      getTableColumns(databasePool, schema, table),
      getPrimaryKeyColumns(databasePool, schema, table),
    ]);

    const relation = qualifiedName(schema, table);

    const orderBy = primaryKey.length
      ? primaryKey.map(quoteIdentifier).join(", ")
      : "ctid";

    const countResult = await databasePool.query<{ total: string }>(
      `SELECT COUNT(*)::bigint AS total FROM ${relation}`,
    );

    const rowsResult = await databasePool.query(
      `SELECT *
       FROM ${relation}
       ORDER BY ${orderBy}
       LIMIT $1 OFFSET $2`,
      [limit, offset],
    );

    return NextResponse.json({
      success: true,
      database,
      schema,
      table,
      columns,
      primaryKey,
      editable: primaryKey.length > 0,
      rows: rowsResult.rows,
      total: Number(countResult.rows[0]?.total ?? 0),
      limit,
      offset,
    });
  } catch (error) {
    console.error("Table data loading failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: errorMessage(error, "Could not load table data"),
      },
      { status: 500 },
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}
