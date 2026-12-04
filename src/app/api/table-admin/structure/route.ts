import { NextRequest, NextResponse } from "next/server";
import type { Pool } from "pg";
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
  tableExists,
} from "@/lib/pg-utils";

type RequestBody = {
  database?: unknown;
  schema?: unknown;
  table?: unknown;
  action?: unknown;
  name?: unknown;
  columnName?: unknown;
  type?: unknown;
  nullable?: unknown;
  defaultValue?: unknown;
  columns?: unknown;
  unique?: unknown;
  method?: unknown;
  indexName?: unknown;
  constraintName?: unknown;
  constraintKind?: unknown;
  expression?: unknown;
  targetSchema?: unknown;
  targetTable?: unknown;
  targetColumns?: unknown;
  onDelete?: unknown;
  onUpdate?: unknown;
  confirmed?: unknown;
};

const INDEX_METHODS = ["btree", "hash", "gist", "gin", "brin"] as const;
const CONSTRAINT_KINDS = ["primary", "unique", "check", "foreign-key"] as const;
const FOREIGN_KEY_ACTIONS = [
  "NO ACTION",
  "RESTRICT",
  "CASCADE",
  "SET NULL",
  "SET DEFAULT",
] as const;

async function connectToTable(database: string, schema: string, table: string) {
  if (!isValidDatabaseName(database)) {
    throw new Error("Select a valid database.");
  }
  if (!isValidIdentifier(schema) || !isValidIdentifier(table)) {
    throw new Error("Enter a valid schema and table.");
  }
  if (!(await assertDatabaseExists(database))) {
    throw new Error("Database not found.");
  }

  const databasePool = await createDatabasePool(database, 2);
  try {
    if (!(await tableExists(databasePool, schema, table))) {
      throw new Error("Table not found.");
    }
    return databasePool;
  } catch (error) {
    await databasePool.end();
    throw error;
  }
}

function readName(value: unknown, label: string) {
  const name = String(value ?? "").trim();
  if (!isValidIdentifier(name)) {
    throw new Error(`Enter a valid ${label}.`);
  }
  return name;
}

function readNames(value: unknown, label: string) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 32) {
    throw new Error(`Choose between 1 and 32 ${label}.`);
  }

  const names = value.map((item) => readName(item, label));
  if (new Set(names).size !== names.length) {
    throw new Error(`Choose each ${label} only once.`);
  }
  return names;
}

function readExpression(value: unknown, label: string) {
  if (typeof value !== "string") {
    throw new Error(`Enter a ${label} expression.`);
  }

  const expression = value.trim();
  if (
    !expression ||
    expression.length > 4000 ||
    expression.includes("\0") ||
    /;|--|\/\*/.test(expression)
  ) {
    throw new Error(`${label} must be a single SQL expression without comments.`);
  }
  return expression;
}

function readDefault(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error("Column defaults must be text.");
  }
  const result = sanitizeDefaultValue(value);
  if (!result) {
    throw new Error("Unsupported default. Use a number, quoted string, boolean, now() or gen_random_uuid().");
  }
  return result;
}

function statusFor(error: unknown) {
  const message = errorMessage(error, "");
  if (/valid|choose|enter|must be|unsupported|between/i.test(message)) return 400;
  if (/not found/i.test(message)) return 404;
  return 500;
}

export async function GET(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const params = request.nextUrl.searchParams;
    const database = params.get("database")?.trim() || "";
    const schema = params.get("schema")?.trim() || "";
    const table = params.get("table")?.trim() || "";

    databasePool = await connectToTable(database, schema, table);

    const [columnsResult, indexesResult, constraintsResult] = await Promise.all([
      databasePool.query(
        `SELECT
           column_name AS name,
           format_type(a.atttypid, a.atttypmod) AS type,
           (c.is_nullable = 'YES') AS nullable,
           c.column_default AS default_value,
           a.attidentity AS identity,
           a.attgenerated AS generated
         FROM information_schema.columns c
         JOIN pg_namespace n ON n.nspname = c.table_schema
         JOIN pg_class t ON t.relnamespace = n.oid AND t.relname = c.table_name
         JOIN pg_attribute a ON a.attrelid = t.oid AND a.attname = c.column_name
         WHERE c.table_schema = $1 AND c.table_name = $2
         ORDER BY c.ordinal_position`,
        [schema, table],
      ),
      databasePool.query(
        `SELECT
           index_class.relname AS name,
           pg_get_indexdef(index_relation.indexrelid) AS definition,
           index_relation.indisunique AS unique,
           EXISTS (
             SELECT 1 FROM pg_constraint constraint_row
             WHERE constraint_row.conindid = index_relation.indexrelid
           ) AS constraint_backed
         FROM pg_index index_relation
         JOIN pg_class table_class ON table_class.oid = index_relation.indrelid
         JOIN pg_namespace table_schema ON table_schema.oid = table_class.relnamespace
         JOIN pg_class index_class ON index_class.oid = index_relation.indexrelid
         WHERE table_schema.nspname = $1 AND table_class.relname = $2
         ORDER BY index_class.relname`,
        [schema, table],
      ),
      databasePool.query(
        `SELECT
           conname AS name,
           CASE contype
             WHEN 'p' THEN 'primary'
             WHEN 'u' THEN 'unique'
             WHEN 'f' THEN 'foreign-key'
             WHEN 'c' THEN 'check'
             ELSE contype::text
           END AS kind,
           pg_get_constraintdef(oid, true) AS definition
         FROM pg_constraint
         WHERE conrelid = (
           SELECT c.oid
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = $1 AND c.relname = $2
         )
           AND contype IN ('p', 'u', 'f', 'c')
         ORDER BY conname`,
        [schema, table],
      ),
    ]);

    return NextResponse.json({
      success: true,
      columns: columnsResult.rows,
      indexes: indexesResult.rows,
      constraints: constraintsResult.rows,
    });
  } catch (error) {
    console.error("Table structure load failed:", error);
    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not load table structure.") },
      { status: statusFor(error) },
    );
  } finally {
    if (databasePool) await databasePool.end();
  }
}

export async function POST(request: NextRequest) {
  let databasePool: Pool | null = null;

  try {
    const body = (await request.json()) as RequestBody;
    const database = String(body.database ?? "").trim();
    const schema = String(body.schema ?? "").trim();
    const table = String(body.table ?? "").trim();
    databasePool = await connectToTable(database, schema, table);

    const relation = qualifiedName(schema, table);
    const columnsResult = await databasePool.query<{ name: string }>(
      `SELECT column_name AS name
       FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = $2`,
      [schema, table],
    );
    const existingColumns = new Set(columnsResult.rows.map((column) => column.name));

    if (body.action === "add-column") {
      const name = readName(body.name, "column name");
      const type = String(body.type ?? "").trim();
      if (!isAllowedColumnType(type)) {
        return NextResponse.json({ success: false, error: "Unsupported column type." }, { status: 400 });
      }
      if (existingColumns.has(name)) {
        return NextResponse.json({ success: false, error: `Column "${name}" already exists.` }, { status: 409 });
      }
      if (typeof body.nullable !== "boolean") {
        return NextResponse.json({ success: false, error: "Choose whether the column allows NULL values." }, { status: 400 });
      }

      const defaultValue = readDefault(body.defaultValue);
      const definition = [
        quoteIdentifier(name),
        type,
        body.nullable ? "NULL" : "NOT NULL",
        defaultValue ? `DEFAULT ${defaultValue}` : "",
      ].filter(Boolean).join(" ");

      await databasePool.query(`ALTER TABLE ${relation} ADD COLUMN ${definition}`);
      return NextResponse.json({ success: true, message: `Column "${name}" added.` });
    }

    if (body.action === "update-column") {
      const currentName = readName(body.columnName, "column name");
      if (!existingColumns.has(currentName)) {
        return NextResponse.json({ success: false, error: "Column not found." }, { status: 404 });
      }

      const nextName = body.name === undefined ? currentName : readName(body.name, "column name");
      const type = body.type === undefined ? undefined : String(body.type).trim();
      if (type !== undefined && !isAllowedColumnType(type)) {
        return NextResponse.json({ success: false, error: "Unsupported column type." }, { status: 400 });
      }
      if (nextName !== currentName && existingColumns.has(nextName)) {
        return NextResponse.json({ success: false, error: `Column "${nextName}" already exists.` }, { status: 409 });
      }
      if (body.nullable !== undefined && typeof body.nullable !== "boolean") {
        return NextResponse.json({ success: false, error: "Nullable must be a boolean." }, { status: 400 });
      }

      const defaultValue =
        body.defaultValue === undefined ? undefined : readDefault(body.defaultValue);
      const client = await databasePool.connect();
      try {
        await client.query("BEGIN");
        let activeName = currentName;

        if (nextName !== currentName) {
          await client.query(
            `ALTER TABLE ${relation} RENAME COLUMN ${quoteIdentifier(currentName)} TO ${quoteIdentifier(nextName)}`,
          );
          activeName = nextName;
        }

        if (type !== undefined) {
          await client.query(
            `ALTER TABLE ${relation} ALTER COLUMN ${quoteIdentifier(activeName)} TYPE ${type} USING ${quoteIdentifier(activeName)}::${type}`,
          );
        }

        if (typeof body.nullable === "boolean") {
          await client.query(
            `ALTER TABLE ${relation} ALTER COLUMN ${quoteIdentifier(activeName)} ${body.nullable ? "DROP" : "SET"} NOT NULL`,
          );
        }

        if (defaultValue !== undefined) {
          await client.query(
            defaultValue
              ? `ALTER TABLE ${relation} ALTER COLUMN ${quoteIdentifier(activeName)} SET DEFAULT ${defaultValue}`
              : `ALTER TABLE ${relation} ALTER COLUMN ${quoteIdentifier(activeName)} DROP DEFAULT`,
          );
        }

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }

      return NextResponse.json({ success: true, message: `Column "${nextName}" updated.` });
    }

    if (body.action === "drop-column") {
      const name = readName(body.name, "column name");
      if (body.confirmed !== true) {
        return NextResponse.json({ success: false, error: "Confirm the column removal." }, { status: 400 });
      }
      if (!existingColumns.has(name)) {
        return NextResponse.json({ success: false, error: "Column not found." }, { status: 404 });
      }

      await databasePool.query(
        `ALTER TABLE ${relation} DROP COLUMN ${quoteIdentifier(name)}`,
      );
      return NextResponse.json({ success: true, message: `Column "${name}" removed.` });
    }

    if (body.action === "create-index") {
      const name = readName(body.name, "index name");
      const columns = readNames(body.columns, "index columns");
      const method = String(body.method ?? "btree").toLowerCase();
      if (!INDEX_METHODS.includes(method as (typeof INDEX_METHODS)[number])) {
        return NextResponse.json({ success: false, error: "Choose a supported index method." }, { status: 400 });
      }
      if (typeof body.unique !== "boolean") {
        return NextResponse.json({ success: false, error: "Choose whether the index is unique." }, { status: 400 });
      }
      if (columns.some((column) => !existingColumns.has(column))) {
        return NextResponse.json({ success: false, error: "One or more index columns do not exist." }, { status: 400 });
      }

      const indexColumns = columns.map(quoteIdentifier).join(", ");
      await databasePool.query(
        `CREATE ${body.unique ? "UNIQUE " : ""}INDEX ${quoteIdentifier(name)} ON ${relation} USING ${method} (${indexColumns})`,
      );
      return NextResponse.json({ success: true, message: `Index "${name}" created.` });
    }

    if (body.action === "drop-index") {
      const name = readName(body.indexName, "index name");
      if (body.confirmed !== true) {
        return NextResponse.json({ success: false, error: "Confirm the index removal." }, { status: 400 });
      }

      const indexResult = await databasePool.query<{ constraint_backed: boolean }>(
        `SELECT EXISTS (
           SELECT 1
           FROM pg_index index_relation
           JOIN pg_class table_class ON table_class.oid = index_relation.indrelid
           JOIN pg_namespace table_schema ON table_schema.oid = table_class.relnamespace
           JOIN pg_class index_class ON index_class.oid = index_relation.indexrelid
           JOIN pg_namespace index_schema ON index_schema.oid = index_class.relnamespace
           WHERE table_schema.nspname = $1
             AND table_class.relname = $2
             AND index_schema.nspname = $1
             AND index_class.relname = $3
             AND EXISTS (
               SELECT 1 FROM pg_constraint constraint_row
               WHERE constraint_row.conindid = index_relation.indexrelid
             )
         ) AS constraint_backed`,
        [schema, table, name],
      );
      if (indexResult.rows[0]?.constraint_backed) {
        return NextResponse.json({ success: false, error: "Remove the associated table constraint instead of its index." }, { status: 409 });
      }

      const ownedIndex = await databasePool.query(
        `SELECT 1
         FROM pg_index index_relation
         JOIN pg_class table_class ON table_class.oid = index_relation.indrelid
         JOIN pg_namespace table_schema ON table_schema.oid = table_class.relnamespace
         JOIN pg_class index_class ON index_class.oid = index_relation.indexrelid
         JOIN pg_namespace index_schema ON index_schema.oid = index_class.relnamespace
         WHERE table_schema.nspname = $1
           AND table_class.relname = $2
           AND index_schema.nspname = $1
           AND index_class.relname = $3`,
        [schema, table, name],
      );
      if (!ownedIndex.rowCount) {
        return NextResponse.json({ success: false, error: "Index not found for this table." }, { status: 404 });
      }

      await databasePool.query(
        `DROP INDEX ${quoteIdentifier(schema)}.${quoteIdentifier(name)}`,
      );
      return NextResponse.json({ success: true, message: `Index "${name}" removed.` });
    }

    if (body.action === "create-constraint") {
      const name = readName(body.constraintName, "constraint name");
      const kind = String(body.constraintKind ?? "");
      if (!CONSTRAINT_KINDS.includes(kind as (typeof CONSTRAINT_KINDS)[number])) {
        return NextResponse.json({ success: false, error: "Choose a supported constraint type." }, { status: 400 });
      }

      let definition: string;
      if (kind === "check") {
        definition = `CHECK (${readExpression(body.expression, "check")})`;
      } else {
        const columns = readNames(body.columns, "constraint columns");
        if (columns.some((column) => !existingColumns.has(column))) {
          return NextResponse.json({ success: false, error: "One or more constraint columns do not exist." }, { status: 400 });
        }
        const localColumns = columns.map(quoteIdentifier).join(", ");

        if (kind === "primary") {
          definition = `PRIMARY KEY (${localColumns})`;
        } else if (kind === "unique") {
          definition = `UNIQUE (${localColumns})`;
        } else {
          const targetSchema = readName(body.targetSchema, "referenced schema");
          const targetTable = readName(body.targetTable, "referenced table");
          const targetColumns = readNames(body.targetColumns, "referenced columns");
          if (targetColumns.length !== columns.length) {
            return NextResponse.json({ success: false, error: "Foreign key columns must match the referenced column count." }, { status: 400 });
          }
          if (!(await tableExists(databasePool, targetSchema, targetTable))) {
            return NextResponse.json({ success: false, error: "Referenced table not found." }, { status: 404 });
          }

          const targetResult = await databasePool.query<{ column_name: string }>(
            `SELECT column_name
             FROM information_schema.columns
             WHERE table_schema = $1 AND table_name = $2`,
            [targetSchema, targetTable],
          );
          const targetNames = new Set(targetResult.rows.map((column) => column.column_name));
          if (targetColumns.some((column) => !targetNames.has(column))) {
            return NextResponse.json({ success: false, error: "One or more referenced columns do not exist." }, { status: 400 });
          }

          const onDelete = String(body.onDelete ?? "NO ACTION").toUpperCase();
          const onUpdate = String(body.onUpdate ?? "NO ACTION").toUpperCase();
          if (
            !FOREIGN_KEY_ACTIONS.includes(onDelete as (typeof FOREIGN_KEY_ACTIONS)[number]) ||
            !FOREIGN_KEY_ACTIONS.includes(onUpdate as (typeof FOREIGN_KEY_ACTIONS)[number])
          ) {
            return NextResponse.json({ success: false, error: "Choose valid foreign key actions." }, { status: 400 });
          }
          definition = `FOREIGN KEY (${localColumns}) REFERENCES ${qualifiedName(targetSchema, targetTable)} (${targetColumns.map(quoteIdentifier).join(", ")}) ON DELETE ${onDelete} ON UPDATE ${onUpdate}`;
        }
      }

      await databasePool.query(
        `ALTER TABLE ${relation} ADD CONSTRAINT ${quoteIdentifier(name)} ${definition}`,
      );
      return NextResponse.json({ success: true, message: `Constraint "${name}" created.` });
    }

    if (body.action === "drop-constraint") {
      const name = readName(body.constraintName, "constraint name");
      if (body.confirmed !== true) {
        return NextResponse.json({ success: false, error: "Confirm the constraint removal." }, { status: 400 });
      }

      const constraint = await databasePool.query(
        `SELECT 1 FROM pg_constraint
         WHERE conrelid = (
           SELECT c.oid
           FROM pg_class c
           JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = $1 AND c.relname = $2
         )
           AND conname = $3`,
        [schema, table, name],
      );
      if (!constraint.rowCount) {
        return NextResponse.json({ success: false, error: "Constraint not found for this table." }, { status: 404 });
      }

      await databasePool.query(
        `ALTER TABLE ${relation} DROP CONSTRAINT ${quoteIdentifier(name)}`,
      );
      return NextResponse.json({ success: true, message: `Constraint "${name}" removed.` });
    }

    return NextResponse.json(
      { success: false, error: "Unknown table structure action." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Table structure update failed:", error);
    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not update table structure.") },
      { status: statusFor(error) },
    );
  } finally {
    if (databasePool) await databasePool.end();
  }
}
