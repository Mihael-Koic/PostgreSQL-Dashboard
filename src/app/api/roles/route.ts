import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import {
  errorMessage,
  quoteIdentifier,
  quoteLiteral,
} from "@/lib/pg-utils";

const ROLE_NAME_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/;
const SYSTEM_ROLE_PATTERN = /^pg_/i;

type RoleBody = {
  name?: string;
  password?: string;
  canLogin?: boolean;
  superuser?: boolean;
  createDb?: boolean;
  createRole?: boolean;
  connectionLimit?: number;
};

export async function GET() {
  try {
    const [rolesResult, currentResult] = await Promise.all([
      pool.query(`
        SELECT
          r.rolname AS name,
          r.rolsuper AS superuser,
          r.rolinherit AS inherit,
          r.rolcreaterole AS create_role,
          r.rolcreatedb AS create_db,
          r.rolcanlogin AS can_login,
          r.rolreplication AS replication,
          r.rolbypassrls AS bypass_rls,
          r.rolconnlimit AS connection_limit,
          r.rolvaliduntil AS valid_until,
          COALESCE(
            (
              SELECT array_agg(g.rolname::text ORDER BY g.rolname)
              FROM pg_auth_members m
              JOIN pg_roles g ON g.oid = m.roleid
              WHERE m.member = r.oid
            ),
            ARRAY[]::text[]
          ) AS member_of
        FROM pg_roles r
        ORDER BY r.rolname
      `),
      pool.query(`
        SELECT
          current_user AS current_user,
          (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser
      `),
    ]);

    return NextResponse.json({
      success: true,
      roles: rolesResult.rows,
      currentUser: currentResult.rows[0]?.current_user ?? null,
      isSuperuser: Boolean(currentResult.rows[0]?.is_superuser),
    });
  } catch (error) {
    console.error("Roles listing failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not load roles.") },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as RoleBody;
    const name = String(body.name ?? "").trim();
    const password = String(body.password ?? "");

    if (!ROLE_NAME_PATTERN.test(name)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Role name must start with a letter or underscore and contain only letters, numbers, _ or - (max 63 characters).",
        },
        { status: 400 },
      );
    }

    if (SYSTEM_ROLE_PATTERN.test(name)) {
      return NextResponse.json(
        { success: false, error: "Roles starting with pg_ are reserved." },
        { status: 400 },
      );
    }

    const existing = await pool.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [name],
    );

    if (existing.rowCount) {
      return NextResponse.json(
        { success: false, error: "A role with that name already exists." },
        { status: 409 },
      );
    }

    const connectionLimit = Number.isInteger(body.connectionLimit)
      ? Math.max(-1, Math.min(Number(body.connectionLimit), 10000))
      : -1;

    if (password.length > 1024) {
      return NextResponse.json(
        { success: false, error: "Password is too long." },
        { status: 400 },
      );
    }

    const attributes = [
      body.canLogin === false ? "NOLOGIN" : "LOGIN",
      body.superuser ? "SUPERUSER" : "NOSUPERUSER",
      body.createDb ? "CREATEDB" : "NOCREATEDB",
      body.createRole ? "CREATEROLE" : "NOCREATEROLE",
      "NOREPLICATION",
      "NOBYPASSRLS",
      `CONNECTION LIMIT ${connectionLimit}`,
    ];

    if (password) {
      attributes.push(`PASSWORD ${quoteLiteral(password)}`);
    }

    await pool.query(
      `CREATE ROLE ${quoteIdentifier(name)} WITH ${attributes.join(" ")}`,
    );

    return NextResponse.json({
      success: true,
      message: `Role "${name}" created.`,
    });
  } catch (error) {
    console.error("Role creation failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not create role.") },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json()) as RoleBody;
    const name = String(body.name ?? "").trim();

    if (!ROLE_NAME_PATTERN.test(name)) {
      return NextResponse.json(
        { success: false, error: "Invalid role name." },
        { status: 400 },
      );
    }

    if (SYSTEM_ROLE_PATTERN.test(name)) {
      return NextResponse.json(
        { success: false, error: "System roles cannot be modified." },
        { status: 400 },
      );
    }

    const existing = await pool.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [name],
    );

    if (!existing.rowCount) {
      return NextResponse.json(
        { success: false, error: "Role not found." },
        { status: 404 },
      );
    }

    const attributes: string[] = [];

    if (typeof body.canLogin === "boolean") {
      attributes.push(body.canLogin ? "LOGIN" : "NOLOGIN");
    }

    if (typeof body.password === "string" && body.password.length) {
      if (body.password.length > 1024) {
        return NextResponse.json(
          { success: false, error: "Password is too long." },
          { status: 400 },
        );
      }

      attributes.push(`PASSWORD ${quoteLiteral(body.password)}`);
    }

    if (Number.isInteger(body.connectionLimit)) {
      attributes.push(
        `CONNECTION LIMIT ${Math.max(
          -1,
          Math.min(Number(body.connectionLimit), 10000),
        )}`,
      );
    }

    if (!attributes.length) {
      return NextResponse.json(
        { success: false, error: "No changes requested." },
        { status: 400 },
      );
    }

    await pool.query(
      `ALTER ROLE ${quoteIdentifier(name)} WITH ${attributes.join(" ")}`,
    );

    return NextResponse.json({
      success: true,
      message: `Role "${name}" updated.`,
    });
  } catch (error) {
    console.error("Role update failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not update role.") },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = (await request.json()) as RoleBody;
    const name = String(body.name ?? "").trim();

    if (!ROLE_NAME_PATTERN.test(name)) {
      return NextResponse.json(
        { success: false, error: "Invalid role name." },
        { status: 400 },
      );
    }

    if (SYSTEM_ROLE_PATTERN.test(name)) {
      return NextResponse.json(
        { success: false, error: "System roles cannot be deleted." },
        { status: 400 },
      );
    }

    const current = await pool.query<{ current_user: string }>(
      "SELECT current_user",
    );

    if (current.rows[0]?.current_user === name) {
      return NextResponse.json(
        {
          success: false,
          error: "You cannot delete the role that the dashboard is using.",
        },
        { status: 400 },
      );
    }

    const existing = await pool.query(
      "SELECT 1 FROM pg_roles WHERE rolname = $1",
      [name],
    );

    if (!existing.rowCount) {
      return NextResponse.json(
        { success: false, error: "Role not found." },
        { status: 404 },
      );
    }

    await pool.query(`DROP ROLE ${quoteIdentifier(name)}`);

    return NextResponse.json({
      success: true,
      message: `Role "${name}" deleted.`,
    });
  } catch (error) {
    console.error("Role deletion failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not delete role.") },
      { status: 500 },
    );
  }
}
