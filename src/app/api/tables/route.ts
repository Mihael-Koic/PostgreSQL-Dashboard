import { NextRequest, NextResponse } from "next/server";
import type { Pool } from "pg";
import { pool } from "@/lib/db";
import {
  assertDatabaseExists,
  createDatabasePool,
  errorMessage,
  isAllowedColumnType,
  isValidDatabaseName,
  isValidIdentifier,
  qualifiedName,
  quoteIdentifier,
  sanitizeDefaultValue,
} from "@/lib/pg-utils";

const TABLES_QUERY = `
  SELECT
    table_schema AS schema,
    table_name AS name,
    table_type AS type
  FROM information_schema.tables
  WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
    AND table_type = 'BASE TABLE'
  ORDER BY table_schema, table_name
`;

export async function GET(request: NextRequest) {
  const database =
    request.nextUrl.searchParams.get("database")?.trim() || undefined;

  if (database && !isValidDatabaseName(database)) {
    return NextResponse.json(
      { success: false, error: "Invalid database name" },
      { status: 400 },
    );
  }

  let databasePool: Pool | null = null;

  try {
    if (database) {
      const exists = await assertDatabaseExists(database);

      if (!exists) {
        return NextResponse.json(
          { success: false, error: "Database not found" },
          { status: 404 },
        );
      }

      databasePool = await createDatabasePool(database, 2);
    }

    const client = databasePool ?? pool;
    const tablesResult = await client.query(TABLES_QUERY);

    const schemas = Array.from(
      new Set(tablesResult.rows.map((row) => String(row.schema))),
    );

    return NextResponse.json({
      success: true,
      database: database || null,
      tables: tablesResult.rows,
      schemas,
    });
  } catch (error) {
    console.error("Tables listing failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not load tables") },
      { status: 500 },
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}

type ColumnBody = {
  name?: string;
  type?: string;
  nullable?: boolean;
  primaryKey?: boolean;
  unique?: boolean;
  defaultValue?: string;
};

type CreateTableBody = {
  database?: string;
  schema?: string;
  name?: string;
  columns?: ColumnBody[];
};

export async function POST(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const body = (await request.json()) as CreateTableBody;
    const database = String(body.database || "").trim();
    const schema = String(body.schema || "public").trim();
    const name = String(body.name || "").trim();
    const columns = Array.isArray(body.columns) ? body.columns : [];

    if (!isValidDatabaseName(database)) {
      return NextResponse.json(
        { success: false, error: "Select a valid database." },
        { status: 400 },
      );
    }

    if (!isValidIdentifier(schema) || !isValidIdentifier(name)) {
      return NextResponse.json(
        { success: false, error: "Enter a valid schema and table name." },
        { status: 400 },
      );
    }

    if (columns.length === 0 || columns.length > 100) {
      return NextResponse.json(
        { success: false, error: "A table needs between 1 and 100 columns." },
        { status: 400 },
      );
    }

    const seen = new Set<string>();
    const definitions: string[] = [];
    const primaryKeys: string[] = [];

    for (const column of columns) {
      const columnName = String(column.name || "").trim();
      const type = String(column.type || "").trim();

      if (!isValidIdentifier(columnName)) {
        return NextResponse.json(
          { success: false, error: "Every column needs a valid name." },
          { status: 400 },
        );
      }

      const key = columnName.toLowerCase();
      if (seen.has(key)) {
        return NextResponse.json(
          { success: false, error: `Duplicate column name: ${columnName}` },
          { status: 400 },
        );
      }
      seen.add(key);

      if (!isAllowedColumnType(type)) {
        return NextResponse.json(
          {
            success: false,
            error: `Unsupported column type "${type}" for "${columnName}".`,
          },
          { status: 400 },
        );
      }

      const defaultValue = column.defaultValue
        ? sanitizeDefaultValue(column.defaultValue)
        : null;

      if (column.defaultValue && !defaultValue) {
        return NextResponse.json(
          {
            success: false,
            error: `Unsupported default value for "${columnName}". Use a number, quoted string, boolean, now() or gen_random_uuid().`,
          },
          { status: 400 },
        );
      }

      let definition = `${quoteIdentifier(columnName)} ${type}`;

      if (column.primaryKey) {
        definition += " NOT NULL";
        primaryKeys.push(quoteIdentifier(columnName));
      } else if (!column.nullable) {
        definition += " NOT NULL";
      }

      if (defaultValue) {
        definition += ` DEFAULT ${defaultValue}`;
      }

      if (column.unique && !column.primaryKey) {
        definition += " UNIQUE";
      }

      definitions.push(definition);
    }

    if (primaryKeys.length > 0) {
      definitions.push(`PRIMARY KEY (${primaryKeys.join(", ")})`);
    }

    if (!(await assertDatabaseExists(database))) {
      return NextResponse.json(
        { success: false, error: "Database not found." },
        { status: 404 },
      );
    }

    databasePool = await createDatabasePool(database, 2);

    const exists = await databasePool.query(
      `SELECT 1
       FROM information_schema.tables
       WHERE table_schema = $1 AND table_name = $2`,
      [schema, name],
    );

    if (exists.rowCount) {
      return NextResponse.json(
        { success: false, error: `Table "${schema}.${name}" already exists.` },
        { status: 409 },
      );
    }

    const schemaExists = await databasePool.query(
      `SELECT 1 FROM information_schema.schemata WHERE schema_name = $1`,
      [schema],
    );

    if (!schemaExists.rowCount) {
      return NextResponse.json(
        { success: false, error: `Schema "${schema}" does not exist.` },
        { status: 400 },
      );
    }

    await databasePool.query(
      `CREATE TABLE ${qualifiedName(schema, name)} (${definitions.join(", ")})`,
    );

    return NextResponse.json({
      success: true,
      message: `Table "${schema}.${name}" created.`,
      table: { schema, name, type: "BASE TABLE" },
    });
  } catch (error) {
    console.error("Table creation failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: errorMessage(error, "Could not create the table."),
      },
      { status: 500 },
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}

export async function DELETE(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const params = request.nextUrl.searchParams;
    const database = params.get("database")?.trim() || "";
    const schema = params.get("schema")?.trim() || "public";
    const table = params.get("table")?.trim() || "";

    if (!isValidDatabaseName(database)) {
      return NextResponse.json(
        { success: false, error: "Select a valid database." },
        { status: 400 },
      );
    }

    if (!isValidIdentifier(schema) || !isValidIdentifier(table)) {
      return NextResponse.json(
        { success: false, error: "Invalid schema or table name." },
        { status: 400 },
      );
    }

    if (!(await assertDatabaseExists(database))) {
      return NextResponse.json(
        { success: false, error: "Database not found." },
        { status: 404 },
      );
    }

    databasePool = await createDatabasePool(database, 2);

    const exists = await databasePool.query(
      `SELECT 1
       FROM information_schema.tables
       WHERE table_schema = $1 AND table_name = $2 AND table_type = 'BASE TABLE'`,
      [schema, table],
    );

    if (!exists.rowCount) {
      return NextResponse.json(
        { success: false, error: "Table not found." },
        { status: 404 },
      );
    }

    await databasePool.query(
      `DROP TABLE ${qualifiedName(schema, table)}`,
    );

    return NextResponse.json({
      success: true,
      message: `Table "${schema}.${table}" dropped.`,
    });
  } catch (error) {
    console.error("Table drop failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: errorMessage(error, "Could not drop the table."),
      },
      { status: 500 },
    );
  } finally {
    if (databasePool) {
      await databasePool.end();
    }
  }
}
