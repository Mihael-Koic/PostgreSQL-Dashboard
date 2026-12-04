import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  getDemoState,
  type DemoColumn,
  type DemoIdentityUser,
  type DemoPolicy,
  type DemoTable,
} from "@/lib/demo-store";
import { evaluateSecurityChecks } from "@/lib/security-checklist";

const errorResponse = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

function readObject(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

async function requestBody(request: NextRequest) {
  try {
    return readObject(await request.json());
  } catch {
    return null;
  }
}

function findTable(
  state: ReturnType<typeof getDemoState>,
  params: URLSearchParams,
) {
  const schema = params.get("schema") || "public";
  const name = params.get("table") || "";
  return state.tables.find((table) => table.schema === schema && table.name === name);
}

async function handleDemoIdentityUsers(
  request: NextRequest,
  state: ReturnType<typeof getDemoState>,
) {
  const headers = { "Cache-Control": "no-store" };

  if (request.method === "GET") {
    const search = request.nextUrl.searchParams.get("search")?.trim().toLowerCase() ?? "";
    const status = request.nextUrl.searchParams.get("status") ?? "all";
    const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? "1");
    if (!["all", "active", "disabled"].includes(status)) {
      return NextResponse.json({ success: false, error: "Unsupported user status filter." }, { status: 400, headers });
    }
    if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
      return NextResponse.json({ success: false, error: "Page must be a positive integer." }, { status: 400, headers });
    }
    const pageSize = 20;
    const matchingUsers = state.identityUsers.filter((user) => {
      const matchesSearch = `${user.email} ${user.displayName}`.toLowerCase().includes(search);
      const matchesStatus =
        status === "all" ||
        (status === "active" && !user.disabledAt) ||
        (status === "disabled" && Boolean(user.disabledAt));
      return matchesSearch && matchesStatus;
    });
    const page = Math.min(requestedPage, 1_000_000);
    const users = matchingUsers.slice((page - 1) * pageSize, page * pageSize);

    return NextResponse.json(
      {
        success: true,
        stats: {
          total: state.identityUsers.length,
          active: state.identityUsers.filter((user) => !user.disabledAt).length,
          disabled: state.identityUsers.filter((user) => Boolean(user.disabledAt)).length,
        },
        users,
        total: matchingUsers.length,
        page,
        pageSize,
        search,
        status,
      },
      { headers },
    );
  }

  const body = await requestBody(request);
  if (!body) return NextResponse.json({ success: false, error: "Invalid request body." }, { status: 400, headers });

  if (request.method === "POST") {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
    const password = body.password;

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: "Enter a valid email address." }, { status: 400, headers });
    }
    if (!displayName || displayName.length > 100) {
      return NextResponse.json({ success: false, error: "Display name must be between 1 and 100 characters." }, { status: 400, headers });
    }
    if (typeof password !== "string" || Buffer.byteLength(password, "utf8") < 12 || Buffer.byteLength(password, "utf8") > 1024) {
      return NextResponse.json({ success: false, error: "Password must be at least 12 characters and no more than 1024 bytes." }, { status: 400, headers });
    }
    if (state.identityUsers.some((user) => user.email === email)) {
      return NextResponse.json({ success: false, error: "A user with that email address already exists." }, { status: 409, headers });
    }

    const nextId = state.identityUsers.reduce((maximum, user) => Math.max(maximum, Number(user.id) || 0), 1000) + 1;
    const user: DemoIdentityUser = {
      id: String(nextId),
      email,
      displayName,
      disabledAt: null,
      createdAt: new Date().toISOString(),
      lastSignInAt: null,
      activeSessions: 0,
      roles: ["user"],
    };
    state.identityUsers.unshift(user);

    return NextResponse.json({ success: true, user }, { status: 201, headers });
  }

  const id = typeof body.id === "string" ? body.id : "";
  const user = state.identityUsers.find((item) => item.id === id);
  if (!user) {
    return NextResponse.json({ success: false, error: "User not found." }, { status: 404, headers });
  }

  if (request.method === "PATCH") {
    if (body.action === "set-status" && typeof body.disabled === "boolean") {
      user.disabledAt = body.disabled ? new Date().toISOString() : null;
      if (body.disabled) user.activeSessions = 0;
    } else if (body.action === "reset-password") {
      if (typeof body.password !== "string" || Buffer.byteLength(body.password, "utf8") < 12 || Buffer.byteLength(body.password, "utf8") > 1024) {
        return NextResponse.json({ success: false, error: "Password must be at least 12 characters and no more than 1024 bytes." }, { status: 400, headers });
      }
      user.activeSessions = 0;
    } else if (body.action === "revoke-sessions") {
      user.activeSessions = 0;
    } else if (body.action === "update-profile" && typeof body.displayName === "string") {
      const displayName = body.displayName.trim();
      if (!displayName || displayName.length > 100) {
        return NextResponse.json({ success: false, error: "Display name must be between 1 and 100 characters." }, { status: 400, headers });
      }
      user.displayName = displayName;
    } else {
      return NextResponse.json({ success: false, error: "Unsupported user action." }, { status: 400, headers });
    }

    return NextResponse.json({ success: true, affected: 1 }, { headers });
  }

  if (request.method === "DELETE") {
    if (body.confirmed !== true) {
      return NextResponse.json({ success: false, error: "Confirm user deletion first." }, { status: 400, headers });
    }
    state.identityUsers = state.identityUsers.filter((item) => item.id !== id);
    return NextResponse.json({ success: true }, { headers });
  }

  return NextResponse.json({ success: false, error: "Unsupported method." }, { status: 405, headers });
}

function maximumId(table: DemoTable) {
  return table.rows.reduce((max, row) => {
    const id = Number(row.id);
    return Number.isFinite(id) ? Math.max(max, id) : max;
  }, 0);
}

function databaseResponse(state: ReturnType<typeof getDemoState>) {
  return NextResponse.json({ success: true, databases: state.databases });
}

async function handleDatabaseRequest(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  if (request.method === "GET") return databaseResponse(state);

  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  const name = String(body.name ?? "").trim();

  if (!/^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/.test(name)) {
    return errorResponse("Enter a valid database name.");
  }

  if (request.method === "POST") {
    if (state.databases.some((database) => database.name === name)) {
      return errorResponse("A database with that name already exists.", 409);
    }
    state.databases.push({
      name,
      size_bytes: "0",
      size: "0 bytes",
      allow_connections: true,
    });
    return NextResponse.json({ success: true, message: `Demo database "${name}" created.` });
  }

  if (request.method === "DELETE") {
    if (["postgres", "template0", "template1"].includes(name)) {
      return errorResponse("This sample database cannot be deleted.", 400);
    }
    const index = state.databases.findIndex((database) => database.name === name);
    if (index < 0) return errorResponse("Database not found.", 404);
    state.databases.splice(index, 1);
    return NextResponse.json({ success: true, message: `Demo database "${name}" deleted.` });
  }

  return errorResponse("Method not supported.", 405);
}

async function handleTablesRequest(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const params = request.nextUrl.searchParams;
  if (request.method === "GET") {
    const schemas = [...new Set(state.tables.map((table) => table.schema))].sort();
    return NextResponse.json({
      success: true,
      database: params.get("database") || null,
      tables: state.tables.map(({ schema, name, type }) => ({ schema, name, type })),
      schemas,
    });
  }

  if (request.method === "DELETE") {
    const schema = params.get("schema") || "public";
    const name = params.get("table") || "";
    const index = state.tables.findIndex((table) => table.schema === schema && table.name === name);
    if (index < 0) return errorResponse("Table not found.", 404);
    state.tables.splice(index, 1);
    return NextResponse.json({ success: true, message: `Demo table "${schema}.${name}" dropped.` });
  }

  if (request.method !== "POST") return errorResponse("Method not supported.", 405);
  const body = await requestBody(request);
  if (!body || !Array.isArray(body.columns)) return errorResponse("Provide table columns.");

  const schema = String(body.schema || "public").trim();
  const name = String(body.name || "").trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(schema) || !/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name)) {
    return errorResponse("Enter a valid schema and table name.");
  }
  if (state.tables.some((table) => table.schema === schema && table.name === name)) {
    return errorResponse(`Table "${schema}.${name}" already exists.`, 409);
  }

  const seen = new Set<string>();
  const columns: DemoColumn[] = [];
  const primaryKey: string[] = [];
  for (const [index, rawColumn] of body.columns.entries()) {
    const definition = readObject(rawColumn);
    if (!definition) return errorResponse("Invalid column definition.");
    const columnName = String(definition.name || "").trim();
    const type = String(definition.type || "").trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(columnName) || !/^[a-zA-Z][a-zA-Z0-9_ ]{0,40}$/.test(type)) {
      return errorResponse("Enter valid column names and types.");
    }
    if (seen.has(columnName)) return errorResponse(`Duplicate column name: ${columnName}`);
    seen.add(columnName);
    if (definition.primaryKey === true) primaryKey.push(columnName);
    columns.push({
      name: columnName,
      type,
      nullable: definition.primaryKey === true ? false : definition.nullable !== false,
      default_value: typeof definition.defaultValue === "string" ? definition.defaultValue : null,
      position: index + 1,
      identity: "",
      generated: "",
    });
  }
  if (!columns.length) return errorResponse("A table needs at least one column.");

  const table: DemoTable = {
    schema,
    name,
    type: "BASE TABLE",
    columns,
    primaryKey,
    rows: [],
    rlsEnabled: false,
    forceRls: false,
    policies: [],
    indexes: [],
    constraints: primaryKey.length
      ? [{ name: `${name}_pkey`, kind: "primary", definition: `PRIMARY KEY (${primaryKey.join(", ")})` }]
      : [],
  };
  state.tables.push(table);
  return NextResponse.json({
    success: true,
    message: `Demo table "${schema}.${name}" created.`,
    table: { schema, name, type: "BASE TABLE" },
  });
}

function handleTableData(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const params = request.nextUrl.searchParams;
  const table = findTable(state, params);
  if (!table) return errorResponse("Table not found.", 404);
  const limitValue = Number(params.get("limit") || 50);
  const offsetValue = Number(params.get("offset") || 0);
  const limit = Math.min(Math.max(Number.isSafeInteger(limitValue) ? limitValue : 50, 1), 100);
  const offset = Math.max(Number.isSafeInteger(offsetValue) ? offsetValue : 0, 0);
  return NextResponse.json({
    success: true,
    database: params.get("database") || "postgres",
    schema: table.schema,
    table: table.name,
    columns: table.columns,
    primaryKey: table.primaryKey,
    editable: table.primaryKey.length > 0,
    rows: table.rows.slice(offset, offset + limit),
    total: table.rows.length,
    limit,
    offset,
  });
}

async function handleRows(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  const table = state.tables.find(
    (item) =>
      item.schema === String(body.schema || "") &&
      item.name === String(body.table || ""),
  );
  if (!table) return errorResponse("Table not found.", 404);
  const action = body.action;
  const columns = new Set(table.columns.map((item) => item.name));
  const values = readObject(body.values);
  const keys = readObject(body.keys);
  const assertColumns = (record: Record<string, unknown>) =>
    Object.keys(record).every((key) => columns.has(key));

  if (action === "insert") {
    if (!values || !assertColumns(values)) return errorResponse("Invalid or unknown column in row.");
    const row = Object.fromEntries(table.columns.map(({ name }) => [name, values[name] ?? null]));
    if (columns.has("id") && row.id === null) row.id = maximumId(table) + 1;
    table.rows.push(row);
    return NextResponse.json({ success: true, message: "Demo row inserted.", row });
  }

  if (!table.primaryKey.length) return errorResponse("This table has no primary key.");
  if (action === "update") {
    if (!values || !keys || !assertColumns(values) || !assertColumns(keys)) {
      return errorResponse("Invalid row values or keys.");
    }
    const row = table.rows.find((item) => table.primaryKey.every((key) => item[key] === keys[key]));
    if (!row) return errorResponse("Row was not found.", 404);
    Object.assign(row, values);
    return NextResponse.json({ success: true, message: "Demo row updated.", row });
  }

  if (action === "delete") {
    const rows = Array.isArray(body.rows) ? body.rows.map(readObject) : [];
    if (!rows.length || rows.some((row) => !row || !assertColumns(row))) {
      return errorResponse("Select valid rows to delete.");
    }
    const before = table.rows.length;
    table.rows = table.rows.filter(
      (item) => !rows.some((row) => table.primaryKey.every((key) => item[key] === row?.[key])),
    );
    const deleted = before - table.rows.length;
    return NextResponse.json({
      success: true,
      message: `${deleted} demo row${deleted === 1 ? "" : "s"} deleted.`,
      deleted,
    });
  }
  return errorResponse("Unknown row action.");
}

async function handleRls(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const params = request.nextUrl.searchParams;
  const table = request.method === "GET"
    ? findTable(state, params)
    : (() => null)();
  if (request.method === "GET") {
    if (!table) return errorResponse("Table not found.", 404);
    return NextResponse.json({
      success: true,
      enabled: table.rlsEnabled,
      force: table.forceRls,
      policies: table.policies,
      roles: ["PUBLIC", ...state.roles.map((role) => role.name)],
    });
  }

  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  const target = state.tables.find(
    (item) => item.schema === String(body.schema || "") && item.name === String(body.table || ""),
  );
  if (!target) return errorResponse("Table not found.", 404);

  if (body.action === "set-rls") {
    if (typeof body.enabled !== "boolean" || typeof body.force !== "boolean" || body.confirmed !== true) {
      return errorResponse("Confirm the RLS change and provide both RLS states.");
    }
    if (body.force && !body.enabled) return errorResponse("Force RLS requires RLS to be enabled.");
    target.rlsEnabled = body.enabled;
    target.forceRls = body.force;
    return NextResponse.json({ success: true, message: "Demo row-level security updated." });
  }

  if (body.action === "save-policy") {
    const policyBody = readObject(body.policy);
    if (!policyBody) return errorResponse("Policy details are required.");
    const name = String(policyBody.name || "").trim();
    const command = String(policyBody.command || "").toUpperCase();
    const roles = Array.isArray(policyBody.roles)
      ? policyBody.roles.filter((role): role is string => typeof role === "string")
      : [];
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name) || !["ALL", "SELECT", "INSERT", "UPDATE", "DELETE"].includes(command) || !roles.length) {
      return errorResponse("Enter a valid policy name, command, and role.");
    }
    const originalName = String(policyBody.originalName || "");
    target.policies = target.policies.filter((policy) => policy.name !== (originalName || name));
    target.policies.push({
      name,
      permissive: policyBody.permissive === false ? "RESTRICTIVE" : "PERMISSIVE",
      roles,
      command: command as DemoPolicy["command"],
      using_expression: typeof policyBody.usingExpression === "string" ? policyBody.usingExpression : null,
      with_check_expression: typeof policyBody.withCheckExpression === "string" ? policyBody.withCheckExpression : null,
    });
    return NextResponse.json({ success: true, message: "Demo policy saved." });
  }

  if (body.action === "delete-policy") {
    const name = String(body.policyName || "");
    const length = target.policies.length;
    target.policies = target.policies.filter((policy) => policy.name !== name);
    if (length === target.policies.length) return errorResponse("Policy not found.", 404);
    return NextResponse.json({ success: true, message: "Demo policy deleted." });
  }
  return errorResponse("Unknown table security action.");
}

async function handleStructure(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const params = request.nextUrl.searchParams;
  if (request.method === "GET") {
    const table = findTable(state, params);
    if (!table) return errorResponse("Table not found.", 404);
    return NextResponse.json({
      success: true,
      columns: table.columns,
      indexes: table.indexes,
      constraints: table.constraints,
    });
  }

  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  const table = state.tables.find(
    (item) => item.schema === String(body.schema || "") && item.name === String(body.table || ""),
  );
  if (!table) return errorResponse("Table not found.", 404);
  const name = String(body.name || "").trim();
  const columnIndex = (columnName: string) => table.columns.findIndex((column) => column.name === columnName);

  if (body.action === "add-column") {
    const type = String(body.type || "").trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(name) || !/^[a-zA-Z][a-zA-Z0-9_ ]{0,40}$/.test(type)) {
      return errorResponse("Enter a valid column name and type.");
    }
    if (columnIndex(name) >= 0) return errorResponse(`Column "${name}" already exists.`, 409);
    if (typeof body.nullable !== "boolean") return errorResponse("Choose whether the column allows NULL values.");
    table.columns.push({
      name,
      type,
      nullable: body.nullable,
      default_value: typeof body.defaultValue === "string" ? body.defaultValue : null,
      position: table.columns.length + 1,
      identity: "",
      generated: "",
    });
    table.rows.forEach((row) => { row[name] = null; });
    return NextResponse.json({ success: true, message: `Demo column "${name}" added.` });
  }

  if (body.action === "update-column") {
    const original = String(body.columnName || "");
    const index = columnIndex(original);
    if (index < 0) return errorResponse("Column not found.", 404);
    const column = table.columns[index];
    if (name && name !== original) {
      if (columnIndex(name) >= 0) return errorResponse(`Column "${name}" already exists.`, 409);
      column.name = name;
      table.rows.forEach((row) => { row[name] = row[original]; delete row[original]; });
      table.primaryKey = table.primaryKey.map((key) => key === original ? name : key);
    }
    if (typeof body.type === "string") column.type = body.type;
    if (typeof body.nullable === "boolean") column.nullable = body.nullable;
    if (typeof body.defaultValue === "string") column.default_value = body.defaultValue || null;
    return NextResponse.json({ success: true, message: `Demo column "${column.name}" updated.` });
  }

  if (body.action === "drop-column") {
    if (body.confirmed !== true) return errorResponse("Confirm the column removal.");
    const index = columnIndex(name);
    if (index < 0) return errorResponse("Column not found.", 404);
    table.columns.splice(index, 1);
    table.columns.forEach((column, position) => { column.position = position + 1; });
    table.rows.forEach((row) => { delete row[name]; });
    table.primaryKey = table.primaryKey.filter((key) => key !== name);
    table.indexes = table.indexes.filter((item) => !item.definition.includes(`(${name})`));
    return NextResponse.json({ success: true, message: `Demo column "${name}" removed.` });
  }

  if (body.action === "create-index") {
    const indexName = name;
    const columns = Array.isArray(body.columns) ? body.columns.filter((value): value is string => typeof value === "string") : [];
    if (!indexName || !columns.length || columns.some((value) => columnIndex(value) < 0)) {
      return errorResponse("Choose a valid index name and existing columns.");
    }
    if (table.indexes.some((item) => item.name === indexName)) return errorResponse("Index already exists.", 409);
    const method = String(body.method || "btree");
    const unique = body.unique === true;
    table.indexes.push({
      name: indexName,
      definition: `CREATE ${unique ? "UNIQUE " : ""}INDEX ${indexName} ON ${table.schema}.${table.name} USING ${method} (${columns.join(", ")})`,
      unique,
      constraint_backed: false,
    });
    return NextResponse.json({ success: true, message: `Demo index "${indexName}" created.` });
  }

  if (body.action === "drop-index") {
    const indexName = String(body.indexName || "");
    if (body.confirmed !== true) return errorResponse("Confirm the index removal.");
    const index = table.indexes.findIndex((item) => item.name === indexName && !item.constraint_backed);
    if (index < 0) return errorResponse("Index not found for this table.", 404);
    table.indexes.splice(index, 1);
    return NextResponse.json({ success: true, message: `Demo index "${indexName}" removed.` });
  }

  if (body.action === "create-constraint") {
    const constraintName = String(body.constraintName || "").trim();
    const kind = String(body.constraintKind || "");
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(constraintName) || !["primary", "unique", "check", "foreign-key"].includes(kind)) {
      return errorResponse("Choose a valid constraint name and type.");
    }
    if (table.constraints.some((item) => item.name === constraintName)) return errorResponse("Constraint already exists.", 409);
    const columns = Array.isArray(body.columns) ? body.columns.filter((value): value is string => typeof value === "string") : [];
    if (kind !== "check" && (!columns.length || columns.some((value) => columnIndex(value) < 0))) {
      return errorResponse("Choose existing columns for this constraint.");
    }
    const definition = kind === "check"
      ? `CHECK (${String(body.expression || "true")})`
      : `${kind === "foreign-key" ? "FOREIGN KEY" : kind.toUpperCase()} (${columns.join(", ")})`;
    table.constraints.push({ name: constraintName, kind, definition });
    if (kind === "primary") table.primaryKey = columns;
    return NextResponse.json({ success: true, message: `Demo constraint "${constraintName}" created.` });
  }

  if (body.action === "drop-constraint") {
    const constraintName = String(body.constraintName || "");
    if (body.confirmed !== true) return errorResponse("Confirm the constraint removal.");
    const index = table.constraints.findIndex((item) => item.name === constraintName);
    if (index < 0) return errorResponse("Constraint not found for this table.", 404);
    if (table.constraints[index].kind === "primary") table.primaryKey = [];
    table.constraints.splice(index, 1);
    return NextResponse.json({ success: true, message: `Demo constraint "${constraintName}" removed.` });
  }

  return errorResponse("Unknown table structure action.");
}

async function handleRoles(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  if (request.method === "GET") {
    return NextResponse.json({
      success: true,
      roles: state.roles,
      currentUser: "demo_user",
      isSuperuser: false,
    });
  }
  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  const name = String(body.name || "").trim();
  if (!/^[a-zA-Z_][a-zA-Z0-9_-]{0,62}$/.test(name) || /^pg_/i.test(name)) {
    return errorResponse("Enter a valid non-system role name.");
  }
  const existing = state.roles.find((role) => role.name === name);

  if (request.method === "POST") {
    if (existing) return errorResponse("A role with that name already exists.", 409);
    state.roles.push({
      name,
      superuser: body.superuser === true,
      inherit: true,
      create_role: body.createRole === true,
      create_db: body.createDb === true,
      can_login: body.canLogin !== false,
      replication: false,
      bypass_rls: false,
      connection_limit: Number.isInteger(body.connectionLimit) ? Number(body.connectionLimit) : -1,
      valid_until: null,
      member_of: [],
    });
    return NextResponse.json({ success: true, message: `Demo role "${name}" created.` });
  }

  if (!existing) return errorResponse("Role not found.", 404);
  if (request.method === "PATCH") {
    if (typeof body.canLogin === "boolean") existing.can_login = body.canLogin;
    if (Number.isInteger(body.connectionLimit)) existing.connection_limit = Number(body.connectionLimit);
    return NextResponse.json({ success: true, message: `Demo role "${name}" updated.` });
  }
  if (request.method === "DELETE") {
    if (name === "demo_user") return errorResponse("You cannot delete the demo session role.");
    state.roles = state.roles.filter((role) => role.name !== name);
    return NextResponse.json({ success: true, message: `Demo role "${name}" deleted.` });
  }
  return errorResponse("Method not supported.", 405);
}

function handleDashboard(state: ReturnType<typeof getDemoState>) {
  return NextResponse.json({
    success: true,
    mode: "demo",
    metrics: {
      databases: state.databases.length,
      storageBytes: state.databases.reduce((total, item) => total + Number(item.size_bytes), 0),
      tables: state.tables.length,
      connections: 8,
      activeConnections: 2,
      idleConnections: 6,
    },
    server: {
      host: "demo.local",
      port: 5432,
      database: "postgres",
      version: "PostgreSQL 16.4",
      maxConnections: 100,
      startedAt: "2025-02-20T08:00:00.000Z",
      serverTime: new Date().toISOString(),
      uptimeSeconds: 188400,
    },
    runtime: {
      application: {
        cpuPercent: 1.8,
        rssBytes: 146800640,
        heapUsedBytes: 75497472,
        heapTotalBytes: 100663296,
        externalBytes: 4194304,
        uptimeSeconds: 86400,
        nodeVersion: "v22.0.0",
        platform: "linux",
        architecture: "x64",
      },
      host: {
        cpuCount: 8,
        totalMemoryBytes: 17179869184,
        freeMemoryBytes: 8589934592,
        uptimeSeconds: 604800,
        operatingSystem: "Linux 6.8.0",
      },
    },
    largestTables: state.tables
      .map((table, index) => {
        const sizeBytes = 8192 + table.rows.length * 512;
        return {
          schema: table.schema,
          name: table.name,
          size_bytes: String(sizeBytes),
          size: `${Math.max(1, Math.round(sizeBytes / 1024))} kB`,
          rowCount: table.rows.length,
          order: index,
        };
      })
      .sort((a, b) => b.rowCount - a.rowCount)
      .slice(0, 5),
  });
}

function handleHealth() {
  return NextResponse.json({
    success: true,
    healthy: true,
    issues: [],
    activity: {
      active: 2,
      longRunning: 0,
      blocked: 0,
      idleInTransaction: 0,
      connectionUsage: 8,
      connections: 8,
      maxConnections: 100,
      deadlocks: 0,
    },
    checkedAt: new Date().toISOString(),
  });
}

function handleSecurity(state: ReturnType<typeof getDemoState>) {
  const hbaRules = [
    { rule_number: 1, type: "local", database: ["all"], user_name: ["all"], address: null, auth_method: "scram-sha-256", error: null },
    { rule_number: 2, type: "host", database: ["all"], user_name: ["all"], address: "127.0.0.1/32", auth_method: "scram-sha-256", error: null },
  ];
  const tables = state.tables.map((table) => ({
    schema: table.schema,
    name: table.name,
    rls_enabled: table.rlsEnabled,
    force_rls: table.forceRls,
    policies: table.policies.length,
  }));
  const securityChecks = evaluateSecurityChecks({
    connectionSsl: true,
    passwordEncryption: "scram-sha-256",
    currentRole: { superuser: false, createRole: false, createDatabase: false, bypassRls: false },
    hbaRules,
    hbaReadable: true,
    tables,
    corsOrigin: "https://demo.example.com",
  });

  return NextResponse.json({
    success: true,
    settings: {
      database: "postgres",
      currentUser: "demo_user",
      version: "PostgreSQL 16.4 on x86_64-pc-linux-gnu",
      serverVersion: "16.4",
      ssl: "on",
      passwordEncryption: "scram-sha-256",
      maxConnections: 100,
      logConnections: "on",
      logDisconnections: "on",
      logStatement: "none",
      dataDirectory: "/var/lib/postgresql/data",
    },
    connection: { ssl: true, tlsVersion: "TLSv1.3", tlsCipher: "TLS_AES_256_GCM_SHA384", tlsBits: 256 },
    activity: { total: 8, active: 2, idle: 6, idle_in_transaction: 0 },
    roles: {
      total: state.roles.length,
      superusers: state.roles.filter((role) => role.superuser).length,
      login_roles: state.roles.filter((role) => role.can_login).length,
      create_role: state.roles.filter((role) => role.create_role).length,
      create_db: state.roles.filter((role) => role.create_db).length,
      bypass_rls: state.roles.filter((role) => role.bypass_rls).length,
    },
    tables,
    hbaRules,
    hbaError: null,
    securityChecks,
    app: { corsOrigin: "https://demo.example.com" },
    extensions: [{ name: "plpgsql", version: "1.0" }],
  });
}

function handleSettings() {
  return NextResponse.json({
    success: true,
    server: {
      database: "postgres",
      user: "demo_user",
      version: "PostgreSQL 16.4 on x86_64-pc-linux-gnu",
      serverVersion: "16.4",
      encoding: "UTF8",
      timezone: "UTC",
      maxConnections: 100,
      sharedBuffers: "128MB",
      workMem: "4MB",
      maintenanceWorkMem: "64MB",
      statementTimeout: "0",
      idleInTransactionTimeout: "0",
      transactionIsolation: "read committed",
      ssl: "on",
      databaseSize: "42 MB",
      startedAt: "2025-02-20T08:00:00.000Z",
      uptimeSeconds: 188400,
    },
    connection: {
      host: "demo.local",
      port: 5432,
      user: "demo_user",
      database: "postgres",
      passwordConfigured: false,
      sslMode: "require",
    },
    app: {
      nodeVersion: process.version,
      platform: process.platform,
      architecture: process.arch,
      environment: "demo",
      backupDirectory: "Demo sandbox (no files are written)",
    },
    pool: { total: 0, idle: 0, waiting: 0 },
  });
}

async function handleSql(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  const body = await requestBody(request);
  const sql = typeof body?.sql === "string" ? body.sql.trim() : "";
  const database = typeof body?.database === "string" ? body.database : "postgres";
  if (!sql) return errorResponse("SQL query cannot be empty.");

  if (!/^SELECT\b/i.test(sql)) {
    return errorResponse("SQL mutations are disabled in demo mode. Use the Table Editor to change sample data.");
  }

  let result: {
    command: string;
    rowCount: number;
    columns: { name: string; dataTypeID: number }[];
    rows: Record<string, unknown>[];
    truncated: boolean;
  };
  if (/^\s*SELECT\s+version\s*\(\s*\)/i.test(sql)) {
    result = {
      command: "SELECT",
      rowCount: 1,
      columns: [{ name: "version", dataTypeID: 25 }],
      rows: [{ version: "PostgreSQL 16.4 (demo sample)" }],
      truncated: false,
    };
  } else if (/information_schema\.tables/i.test(sql)) {
    const rows = state.tables.map((table) => ({
      table_schema: table.schema,
      table_name: table.name,
      table_type: table.type,
    }));
    result = {
      command: "SELECT",
      rowCount: rows.length,
      columns: [
        { name: "table_schema", dataTypeID: 25 },
        { name: "table_name", dataTypeID: 25 },
        { name: "table_type", dataTypeID: 25 },
      ],
      rows,
      truncated: false,
    };
  } else {
    const countMatch = sql.match(
      /^\s*SELECT\s+COUNT\s*\(\s*\*\s*\)(?:\s+AS\s+("?[\w]+"?))?\s+FROM\s+(?:(\w+)\.)?("?[\w]+"?)\s*;?$/i,
    );
    if (countMatch) {
      const schema = (countMatch[2] || "public").replaceAll('"', "");
      const tableName = countMatch[3].replaceAll('"', "");
      const table = state.tables.find((item) => item.schema === schema && item.name === tableName);
      if (!table) return errorResponse(`Demo table "${schema}.${tableName}" was not found.`, 404);
      const column = countMatch[1]?.replaceAll('"', "") || "count";
      result = {
        command: "SELECT",
        rowCount: 1,
        columns: [{ name: column, dataTypeID: 20 }],
        rows: [{ [column]: table.rows.length }],
        truncated: false,
      };
    } else {
      const match = sql.match(
        /^\s*SELECT\s+\*\s+FROM\s+(?:(\w+)\.)?("?[\w]+"?)(?:\s+LIMIT\s+(\d+))?\s*;?$/i,
      );
      if (!match) {
        return errorResponse("Demo SQL supports SELECT version(), table listings, COUNT(*), and SELECT * from sample tables.");
      }
      const schema = (match[1] || "public").replaceAll('"', "");
      const tableName = match[2].replaceAll('"', "");
      const table = state.tables.find((item) => item.schema === schema && item.name === tableName);
      if (!table) return errorResponse(`Demo table "${schema}.${tableName}" was not found.`, 404);
      const rows = table.rows.slice(0, match[3] ? Number(match[3]) : undefined);
      result = {
        command: "SELECT",
        rowCount: rows.length,
        columns: table.columns.map((column) => ({ name: column.name, dataTypeID: column.type === "integer" ? 23 : column.type === "numeric" ? 1700 : 25 })),
        rows,
        truncated: false,
      };
    }
  }

  return NextResponse.json({
    success: true,
    database,
    results: [result],
    executionTime: 3,
  });
}

async function handleBackups(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  if (request.method === "GET") {
    return NextResponse.json({
      success: true,
      directory: "Demo sandbox",
      files: state.backups,
      totalSize: state.backups.reduce((total, file) => total + file.size, 0),
      binaries: { pgDump: "simulated in demo", psql: "simulated in demo" },
    });
  }

  const body = await requestBody(request);
  if (!body) return errorResponse("Invalid request body.");
  if (body.action === "create") {
    const now = new Date();
    const timestamp = now.toISOString().replace(/[-:]/g, "").slice(0, 15).replace("T", "_");
    const file = {
      name: `demo_${String(body.database || "postgres")}_${timestamp}.sql`,
      size: 16384,
      createdAt: now.toISOString(),
      modifiedAt: now.toISOString(),
    };
    state.backups.unshift(file);
    return NextResponse.json({ success: true, message: "Demo backup created (sample only)." });
  }
  if (body.action === "delete") {
    const name = String(body.file || "");
    const index = state.backups.findIndex((file) => file.name === name);
    if (index < 0) return errorResponse("Backup not found.", 404);
    state.backups.splice(index, 1);
    return NextResponse.json({ success: true, message: "Demo backup deleted." });
  }
  if (body.action === "restore") {
    const name = String(body.file || "");
    if (!state.backups.some((file) => file.name === name)) return errorResponse("Backup not found.", 404);
    return NextResponse.json({ success: true, message: "Demo backup restored to sample data." });
  }
  return errorResponse("Unknown backup action.");
}

async function handleLogs(request: NextRequest, state: ReturnType<typeof getDemoState>) {
  if (request.method === "DELETE") {
    state.logs = [];
    return NextResponse.json({ success: true, message: "Demo logs cleared." });
  }
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") || 100), 1), 500);
  return NextResponse.json({
    success: true,
    entries: state.logs.slice(0, limit),
    activity: [
      { pid: 4812, user_name: "demo_user", database_name: "postgres", state: "active", query: "SELECT * FROM public.products", duration_seconds: 1, wait_event: null, blocked_by: [], is_long_running: false },
      { pid: 4814, user_name: "app_readonly", database_name: "postgres", state: "active", query: "SELECT count(*) FROM public.orders", duration_seconds: 0, wait_event: null, blocked_by: [], is_long_running: false },
    ],
    stats: {
      active_connections: 2,
      max_connections: 100,
      deadlocks: 0,
      temp_bytes: "0 bytes",
      blks_read: "1524",
      blks_hit: "18820",
      cache_hit_percent: 92.5,
      database_size: "18 MB",
      stats_reset: "2025-02-20T08:00:00.000Z",
      server_version: "16.4",
      server_started_at: "2025-02-20T08:00:00.000Z",
    },
    runtime: {
      application: { cpuPercent: 1.8, rssBytes: 146800640, heapUsedBytes: 75497472 },
      host: { totalMemoryBytes: 17179869184, freeMemoryBytes: 8589934592, operatingSystem: "Linux 6.8.0" },
    },
    fetchedAt: new Date().toISOString(),
  });
}

function handleEnv() {
  return NextResponse.json({
    success: true,
    file: null,
    path: null,
    lines: [
      { type: "comment", raw: "# Demo mode never reads local environment files." },
      { type: "entry", key: "PGHOST", value: "demo.local", sensitive: false, masked: false },
      { type: "entry", key: "PGDATABASE", value: "postgres", sensitive: false, masked: false },
      { type: "entry", key: "PGPASSWORD", value: "", sensitive: true, masked: true },
    ],
    revealed: false,
  });
}

async function handleDemoRequest(request: NextRequest, path: string) {
  const session = await getSession();
  if (session?.mode !== "demo" || !session.demoId) {
    return errorResponse("Demo session required.", 401);
  }

  const state = getDemoState(session.demoId);
  const method = request.method;

  if (path === "dashboard" && method === "GET") return handleDashboard(state);
  if (path === "health" && method === "GET") return handleHealth();
  if (path === "auth/session" && method === "GET") {
    return NextResponse.json({
      success: true,
      session: {
        host: "demo.local",
        port: 5432,
        database: "postgres",
        user: "demo_user",
        ssl: "require",
        iat: session.iat,
        mode: "demo",
        hasPassword: false,
        writable: true,
      },
      role: { name: "demo_user", superuser: false, canCreateDatabase: true },
      server: { version: "PostgreSQL 16.4", databaseSize: "42 MB" },
    });
  }
  if (path === "databases") return handleDatabaseRequest(request, state);
  if (path === "tables") return handleTablesRequest(request, state);
  if (path === "table-data" && method === "GET") return handleTableData(request, state);
  if (path === "table-rows" && method === "POST") return handleRows(request, state);
  if (path === "table-admin/rls") return handleRls(request, state);
  if (path === "table-admin/structure") return handleStructure(request, state);
  if (path === "roles") return handleRoles(request, state);
  if (path === "security" && method === "GET") return handleSecurity(state);
  if (path === "settings" && method === "GET") return handleSettings();
  if (path === "settings/env" && method === "GET") return handleEnv();
  if (path === "identity/status" && method === "GET") {
    return NextResponse.json({
      success: true,
      databaseConfigured: false,
      secretConfigured: false,
      signupsEnabled: false,
      databaseConnected: false,
      schemaReady: false,
      resetEmailEnabled: false,
      oidcEnabled: false,
      demo: true,
    });
  }
  if (path === "identity/admin/users") {
    return handleDemoIdentityUsers(request, state);
  }
  if (path === "connection/test" && method === "POST") {
    return NextResponse.json({
      success: true,
      ok: true,
      latency: 3,
      message: "Demo connection simulated successfully.",
      server: { host: "demo.local", port: 5432, database: "postgres", user: "demo_user", version: "PostgreSQL 16.4", ssl: true, serverTime: new Date().toISOString() },
    });
  }
  if (path === "sql" && method === "POST") return handleSql(request, state);
  if (path === "backups") return handleBackups(request, state);
  if (path === "logs") return handleLogs(request, state);
  if (path.startsWith("backups/") && method === "GET") {
    const fileName = decodeURIComponent(path.slice("backups/".length));
    const file = state.backups.find((item) => item.name === fileName);
    if (!file) return errorResponse("Backup not found.", 404);
    return new Response(
      `-- Demo-only PostgreSQL backup sample\n-- File: ${file.name}\n-- No live database was accessed.\n`,
      {
        headers: {
          "Content-Type": "application/sql; charset=utf-8",
          "Content-Disposition": `attachment; filename="${file.name}"`,
        },
      },
    );
  }

  return errorResponse("This endpoint is not available in the demo sandbox.", 404);
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleDemoRoute(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleDemoRoute(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleDemoRoute(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleDemoRoute(request, context);
}

type RouteContext = { params: Promise<{ path: string[] }> };

async function handleDemoRoute(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  return handleDemoRequest(request, path.join("/"));
}
