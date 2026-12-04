import { NextRequest, NextResponse } from "next/server";
import type { Pool } from "pg";
import {
  assertDatabaseExists,
  createDatabasePool,
  errorMessage,
  isValidDatabaseName,
  isValidIdentifier,
  qualifiedName,
  quoteIdentifier,
  tableExists,
} from "@/lib/pg-utils";

type PolicyCommand = "ALL" | "SELECT" | "INSERT" | "UPDATE" | "DELETE";

type PolicyBody = {
  name?: unknown;
  originalName?: unknown;
  command?: unknown;
  roles?: unknown;
  permissive?: unknown;
  usingExpression?: unknown;
  withCheckExpression?: unknown;
};

type RequestBody = {
  database?: unknown;
  schema?: unknown;
  table?: unknown;
  action?: unknown;
  enabled?: unknown;
  force?: unknown;
  confirmed?: unknown;
  policy?: PolicyBody;
  policyName?: unknown;
};

const POLICY_COMMANDS: PolicyCommand[] = [
  "ALL",
  "SELECT",
  "INSERT",
  "UPDATE",
  "DELETE",
];

function normalizePolicyRoles(value: unknown): string[] {
  let roles: unknown;

  if (Array.isArray(value)) {
    roles = value;
  } else if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return [];

    if (raw.startsWith("[")) {
      roles = JSON.parse(raw) as unknown;
    } else if (raw.startsWith("{") && raw.endsWith("}")) {
      const entries: string[] = [];
      let entry = "";
      let quoted = false;
      let escaped = false;

      for (const character of raw.slice(1, -1)) {
        if (escaped) {
          entry += character;
          escaped = false;
        } else if (character === "\\" && quoted) {
          escaped = true;
        } else if (character === '"') {
          quoted = !quoted;
        } else if (character === "," && !quoted) {
          entries.push(entry);
          entry = "";
        } else {
          entry += character;
        }
      }

      if (entry || raw !== "{}") entries.push(entry);
      roles = entries;
    } else {
      roles = [raw];
    }
  } else {
    throw new Error("Database returned an invalid policy roles value.");
  }

  if (!Array.isArray(roles) || roles.some((role) => typeof role !== "string")) {
    throw new Error("Database returned an invalid policy roles value.");
  }

  return roles.map((role: string) =>
    role.toUpperCase() === "PUBLIC" ? "PUBLIC" : role,
  );
}

function readExpression(value: unknown) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") {
    throw new Error("Policy expressions must be text.");
  }

  const expression = value.trim();
  if (
    expression.length > 4000 ||
    expression.includes("\0") ||
    /;|--|\/\*/.test(expression)
  ) {
    throw new Error("Policy expressions must be a single expression without SQL comments.");
  }

  return expression;
}

function readPolicy(body: PolicyBody) {
  const name = String(body.name ?? "").trim();
  const originalName =
    body.originalName === undefined || body.originalName === null
      ? null
      : String(body.originalName).trim();
  const command = String(body.command ?? "").toUpperCase() as PolicyCommand;
  const roles = Array.isArray(body.roles)
    ? body.roles.map((role) => String(role).trim())
    : [];
  const usingExpression = readExpression(body.usingExpression);
  const withCheckExpression = readExpression(body.withCheckExpression);
  const permissive = body.permissive !== false;

  if (!isValidIdentifier(name) || (originalName && !isValidIdentifier(originalName))) {
    throw new Error("Enter a valid policy name.");
  }

  if (!POLICY_COMMANDS.includes(command)) {
    throw new Error("Choose a valid policy command.");
  }

  if (
    roles.length === 0 ||
    roles.some((role) => !isValidIdentifier(role)) ||
    new Set(roles.map((role) => role.toLowerCase())).size !== roles.length
  ) {
    throw new Error("Choose one or more valid database roles.");
  }

  if (command === "INSERT" && usingExpression) {
    throw new Error("INSERT policies use WITH CHECK, not USING.");
  }

  if ((command === "SELECT" || command === "DELETE") && withCheckExpression) {
    throw new Error(`${command} policies do not use WITH CHECK.`);
  }

  return {
    name,
    originalName,
    command,
    roles,
    permissive,
    usingExpression,
    withCheckExpression,
  };
}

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

function statusFor(error: unknown) {
  const message = errorMessage(error, "");
  if (/valid|choose|enter|policy expressions|INSERT policies|policies do not/i.test(message)) {
    return 400;
  }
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

    const [tableResult, policiesResult, rolesResult] = await Promise.all([
      databasePool.query(
        `SELECT c.relrowsecurity AS enabled, c.relforcerowsecurity AS force
         FROM pg_class c
         JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = $1 AND c.relname = $2`,
        [schema, table],
      ),
      databasePool.query(
        `SELECT
           policyname AS name,
           permissive,
           array_to_json(roles) AS roles,
           cmd AS command,
           qual AS using_expression,
           with_check AS with_check_expression
         FROM pg_policies
         WHERE schemaname = $1 AND tablename = $2
         ORDER BY policyname`,
        [schema, table],
      ),
      databasePool.query<{ rolname: string }>(
        `SELECT rolname
         FROM pg_roles
         WHERE rolname NOT LIKE 'pg\\_%'
         ORDER BY rolname`,
      ),
    ]);

    return NextResponse.json({
      success: true,
      enabled: Boolean(tableResult.rows[0]?.enabled),
      force: Boolean(tableResult.rows[0]?.force),
      policies: policiesResult.rows.map((policy) => ({
        ...policy,
        roles: normalizePolicyRoles(policy.roles),
      })),
      roles: rolesResult.rows.map((role) => role.rolname),
    });
  } catch (error) {
    console.error("Table RLS metadata load failed:", error);
    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not load table policies.") },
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

    if (body.action === "set-rls") {
      if (
        typeof body.enabled !== "boolean" ||
        typeof body.force !== "boolean" ||
        body.confirmed !== true
      ) {
        return NextResponse.json(
          { success: false, error: "Confirm the RLS change and provide both RLS states." },
          { status: 400 },
        );
      }

      if (body.force && !body.enabled) {
        return NextResponse.json(
          { success: false, error: "Force RLS requires RLS to be enabled." },
          { status: 400 },
        );
      }

      const client = await databasePool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `ALTER TABLE ${relation} ${body.enabled ? "ENABLE" : "DISABLE"} ROW LEVEL SECURITY`,
        );
        await client.query(
          `ALTER TABLE ${relation} ${body.force ? "FORCE" : "NO FORCE"} ROW LEVEL SECURITY`,
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }

      return NextResponse.json({ success: true, message: "Row-level security updated." });
    }

    if (body.action === "save-policy") {
      if (!body.policy || typeof body.policy !== "object") {
        return NextResponse.json(
          { success: false, error: "Policy details are required." },
          { status: 400 },
        );
      }

      const policy = readPolicy(body.policy);
      const databaseRoles = policy.roles.filter(
        (role) => role.toUpperCase() !== "PUBLIC",
      );

      if (databaseRoles.length) {
        const foundRoles = await databasePool.query<{ rolname: string }>(
          "SELECT rolname FROM pg_roles WHERE rolname = ANY($1::text[])",
          [databaseRoles],
        );
        if (foundRoles.rowCount !== databaseRoles.length) {
          return NextResponse.json(
            { success: false, error: "One or more selected roles do not exist." },
            { status: 400 },
          );
        }
      }

      const rolesSql = policy.roles
        .map((role) =>
          role.toUpperCase() === "PUBLIC" ? "PUBLIC" : quoteIdentifier(role),
        )
        .join(", ");
      const createPolicy = `CREATE POLICY ${quoteIdentifier(policy.name)}
        ON ${relation}
        AS ${policy.permissive ? "PERMISSIVE" : "RESTRICTIVE"}
        FOR ${policy.command}
        TO ${rolesSql}
        ${policy.usingExpression ? `USING (${policy.usingExpression})` : ""}
        ${policy.withCheckExpression ? `WITH CHECK (${policy.withCheckExpression})` : ""}`;

      const client = await databasePool.connect();
      try {
        await client.query("BEGIN");
        if (policy.originalName) {
          await client.query(
            `DROP POLICY ${quoteIdentifier(policy.originalName)} ON ${relation}`,
          );
        }
        await client.query(createPolicy);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }

      return NextResponse.json({ success: true, message: "Policy saved." });
    }

    if (body.action === "delete-policy") {
      const policyName = String(body.policyName ?? "").trim();
      if (!isValidIdentifier(policyName)) {
        return NextResponse.json(
          { success: false, error: "Enter a valid policy name." },
          { status: 400 },
        );
      }

      const existingPolicy = await databasePool.query(
        `SELECT 1 FROM pg_policies
         WHERE schemaname = $1 AND tablename = $2 AND policyname = $3`,
        [schema, table, policyName],
      );
      if (!existingPolicy.rowCount) {
        return NextResponse.json(
          { success: false, error: "Policy not found for this table." },
          { status: 404 },
        );
      }

      await databasePool.query(
        `DROP POLICY ${quoteIdentifier(policyName)} ON ${relation}`,
      );
      return NextResponse.json({ success: true, message: "Policy deleted." });
    }

    return NextResponse.json(
      { success: false, error: "Unknown table security action." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Table RLS update failed:", error);
    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not update table security.") },
      { status: statusFor(error) },
    );
  } finally {
    if (databasePool) await databasePool.end();
  }
}
