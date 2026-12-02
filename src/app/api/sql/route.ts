
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import { pool } from "@/lib/db";

export async function POST(request: NextRequest) {
  let databasePool: Pool | null = null;
  let client: Awaited<ReturnType<Pool["connect"]>> | null = null;

  const startedAt = Date.now();

  try {
    const body = await request.json();

    const database =
      typeof body.database === "string" ? body.database : "postgres";

    const sql = typeof body.sql === "string" ? body.sql.trim() : "";

    if (!database || database.length > 63 || database.includes("\0")) {
      return NextResponse.json(
        { success: false, error: "Neispravan naziv baze." },
        { status: 400 }
      );
    }

    if (!sql) {
      return NextResponse.json(
        { success: false, error: "SQL upit ne može biti prazan." },
        { status: 400 }
      );
    }

    if (sql.length > 100000) {
      return NextResponse.json(
        { success: false, error: "SQL upit je predugačak." },
        { status: 400 }
      );
    }

    // Provjera postoji li odabrana baza
    const databaseCheck = await pool.query(
      `SELECT datname
       FROM pg_database
       WHERE datname = $1
         AND datallowconn = true`,
      [database]
    );

    if (databaseCheck.rowCount === 0) {
      return NextResponse.json(
        { success: false, error: "Odabrana baza ne postoji." },
        { status: 404 }
      );
    }

    // Povezivanje s odabranom bazom
    databasePool = new Pool({
      host: process.env.PGHOST,
      port: Number(process.env.PGPORT || 5432),
      user: process.env.PGUSER,
      password: process.env.PGPASSWORD,
      database,
      max: 1,
      connectionTimeoutMillis: 5000,
    });

    client = await databasePool.connect();

    // Ograničenje trajanja upita na 15 sekundi
    await client.query("SET statement_timeout = '15s'");

    // Izvršavanje SQL naredbe
    const rawResult = await client.query(sql);

    const resultList = Array.isArray(rawResult)
      ? rawResult
      : [rawResult];

    const results = resultList.map((result) => ({
      command: result.command,
      rowCount: result.rowCount,
      columns: result.fields?.map((field) => ({
        name: field.name,
        dataTypeID: field.dataTypeID,
      })) || [],
      rows: result.rows?.slice(0, 500) || [],
      truncated: (result.rows?.length || 0) > 500,
    }));

    return NextResponse.json({
      success: true,
      database,
      results,
      executionTime: Date.now() - startedAt,
    });
  } catch (error) {
    console.error("SQL execution failed:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Greška pri izvršavanju SQL upita.",
        executionTime: Date.now() - startedAt,
      },
      { status: 400 }
    );
  } finally {
    client?.release();

    if (databasePool) {
      await databasePool.end();
    }
  }
}
