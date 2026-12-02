
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        table_schema AS schema,
        table_name AS name,
        table_type AS type
      FROM information_schema.tables
      WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
      ORDER BY table_schema, table_name;
    `);

    return NextResponse.json({
      success: true,
      tables: result.rows,
    });
  } catch (error) {
    console.error("Tables listing failed:", error);

    return NextResponse.json(
      { success: false, error: "Could not load tables" },
      { status: 500 }
    );
  }
}
