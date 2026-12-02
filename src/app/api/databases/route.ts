
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";

function validDatabaseName(name: string) {
  return /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/.test(name);
}

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        d.datname AS name,
        pg_database_size(d.datname)::bigint AS size_bytes,
        pg_size_pretty(pg_database_size(d.datname)) AS size,
        d.datallowconn AS allow_connections
      FROM pg_database d
      WHERE d.datistemplate = false
      ORDER BY d.datname;
    `);

    return NextResponse.json({
      success: true,
      databases: result.rows,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database query failed";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();

    if (!validDatabaseName(name)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Naziv mora početi slovom ili _, a smije sadržavati slova, brojeve, _ i - (najviše 63 znaka).",
        },
        { status: 400 },
      );
    }

    const existing = await pool.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );

    if (existing.rowCount) {
      return NextResponse.json(
        { success: false, error: "Baza s tim nazivom već postoji." },
        { status: 409 },
      );
    }

    await pool.query(`CREATE DATABASE "${name}"`);

    return NextResponse.json({
      success: true,
      message: `Baza ${name} je uspješno stvorena.`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database creation failed";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();

    if (!validDatabaseName(name)) {
      return NextResponse.json(
        { success: false, error: "Neispravan naziv baze." },
        { status: 400 },
      );
    }

    if (["postgres", "template0", "template1"].includes(name)) {
      return NextResponse.json(
        { success: false, error: "Ovu sistemsku bazu nije moguće obrisati." },
        { status: 400 },
      );
    }

    const existing = await pool.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name],
    );

    if (!existing.rowCount) {
      return NextResponse.json(
        { success: false, error: "Baza ne postoji." },
        { status: 404 },
      );
    }

    await pool.query(`DROP DATABASE "${name}" WITH (FORCE)`);

    return NextResponse.json({
      success: true,
      message: `Baza ${name} je obrisana.`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database deletion failed";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
