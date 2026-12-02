
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { pool } from "@/lib/db";

function quoteIdentifier(value: string) {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const { searchParams } = new URL(request.url);

    const database = searchParams.get("database") || "postgres";
    const schema = searchParams.get("schema") || "public";
    const table = searchParams.get("table");

    const limit = Math.min(
      Math.max(Number(searchParams.get("limit") || 50), 1),
      100
    );

    const offset = Math.max(
      Number(searchParams.get("offset") || 0),
      0
    );

    if (
      !table ||
      !database ||
      database.length > 63 ||
      schema.length > 63 ||
      table.length > 63 ||
      database.includes("\0") ||
      schema.includes("\0") ||
      table.includes("\0") ||
      !Number.isSafeInteger(limit) ||
      !Number.isSafeInteger(offset)
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid request parameters" },
        { status: 400 }
      );
    }

    // Provjeri postoji li baza
    const databaseCheck = await pool.query(
      `SELECT datname
       FROM pg_database
       WHERE datname = $1 AND datallowconn = true`,
      [database]
    );

    if (databaseCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: "Database not found" },
        { status: 404 }
      );
    }

    // Spoji se na odabranu bazu
    databasePool = new Pool({
      host: process.env.PGHOST,
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
      database,
      max: 2,
      connectionTimeoutMillis: 5000,
    });

    // Provjeri postoji li tablica
    const tableCheck = await databasePool.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = $1
         AND table_name = $2
         AND table_type = 'BASE TABLE'`,
      [schema, table]
    );

    if (tableCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: "Table not found" },
        { status: 404 }
      );
    }

    // Dohvati strukturu stupaca
    const columnsResult = await databasePool.query(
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
      [schema, table]
    );

    const safeSchema = quoteIdentifier(schema);
    const safeTable = quoteIdentifier(table);

    // Broj redaka u tablici
    const countResult = await databasePool.query(
      `SELECT COUNT(*)::bigint AS total
       FROM ${safeSchema}.${safeTable}`
    );

    // Dohvati podatke
    const rowsResult = await databasePool.query(
      `SELECT *
       FROM ${safeSchema}.${safeTable}
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    return NextResponse.json({
      success: true,
      database,
      schema,
      table,
      columns: columnsResult.rows,
      rows: rowsResult.rows,
      total: Number(countResult.rows[0].total),
      limit,
      offset,
    });
  } catch (error) {
    console.error("Table data loading failed:", error);

    return NextResponse.json(
      { success: false, error: "Could not load table data" },
      { status: 500 }
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}
