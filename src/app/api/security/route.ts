import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { errorMessage } from "@/lib/pg-utils";
import { evaluateSecurityChecks } from "@/lib/security-checklist";

type HbaRule = {
  rule_number: number | null;
  type: string | null;
  database: string[] | string | null;
  user_name: string[] | string | null;
  address: string | null;
  auth_method: string | null;
  error: string | null;
};

export async function GET() {
  try {
    const [
      settingsResult,
      sslResult,
      currentRoleResult,
      activityResult,
      rolesResult,
      tablesResult,
      extensionsResult,
    ] = await Promise.all([
      pool.query(`
        SELECT
          current_database() AS database,
          current_user AS current_user,
          version() AS version,
          current_setting('server_version') AS server_version,
          current_setting('ssl', true) AS ssl,
          current_setting('password_encryption', true) AS password_encryption,
          current_setting('max_connections')::int AS max_connections,
          current_setting('log_connections', true) AS log_connections,
          current_setting('log_disconnections', true) AS log_disconnections,
          current_setting('log_statement', true) AS log_statement,
          current_setting('data_directory', true) AS data_directory
      `),
      pool.query(`
        SELECT
          COALESCE(s.ssl, false) AS ssl,
          s.version AS tls_version,
          s.cipher AS tls_cipher,
          s.bits AS tls_bits
        FROM pg_stat_ssl s
        WHERE s.pid = pg_backend_pid()
      `),
      pool.query(`
        SELECT
          rolsuper AS superuser,
          rolcreaterole AS create_role,
          rolcreatedb AS create_database,
          rolbypassrls AS bypass_rls
        FROM pg_roles
        WHERE rolname = current_user
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE state = 'active')::int AS active,
          COUNT(*) FILTER (WHERE state = 'idle')::int AS idle,
          COUNT(*) FILTER (WHERE state = 'idle in transaction')::int AS idle_in_transaction
        FROM pg_stat_activity
      `),
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE rolsuper)::int AS superusers,
          COUNT(*) FILTER (WHERE rolcanlogin)::int AS login_roles,
          COUNT(*) FILTER (WHERE rolcreaterole)::int AS create_role,
          COUNT(*) FILTER (WHERE rolcreatedb)::int AS create_db,
          COUNT(*) FILTER (WHERE rolbypassrls)::int AS bypass_rls
        FROM pg_roles
        WHERE rolname NOT LIKE 'pg\\_%'
      `),
      pool.query<{
        schema: string;
        name: string;
        rls_enabled: boolean;
        force_rls: boolean;
        policies: number;
      }>(`
        SELECT
          n.nspname AS schema,
          c.relname AS name,
          c.relrowsecurity AS rls_enabled,
          c.relforcerowsecurity AS force_rls,
          (
            SELECT COUNT(*)::int
            FROM pg_policy p
            WHERE p.polrelid = c.oid
          ) AS policies
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('r', 'p')
          AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pgm_auth', 'auth', 'storage', 'vault')
          AND n.nspname NOT LIKE 'pg\\_toast%'
        ORDER BY c.relrowsecurity ASC, n.nspname, c.relname
      `),
      pool.query(`
        SELECT extname AS name, extversion AS version
        FROM pg_extension
        ORDER BY extname
      `),
    ]);

    let hbaRules: HbaRule[] = [];
    let hbaError: string | null = null;

    try {
      const hbaResult = await pool.query<HbaRule>(`
        SELECT
          rule_number,
          type,
          database,
          user_name,
          address,
          auth_method,
          error
        FROM pg_hba_file_rules
        ORDER BY rule_number
      `);

      hbaRules = hbaResult.rows;
    } catch (error) {
      hbaError = errorMessage(
        error,
        "pg_hba.conf rules are available only to superusers.",
      );
    }

    const settings = settingsResult.rows[0] ?? {};
    const ssl = sslResult.rows[0] ?? {};
    const role = currentRoleResult.rows[0] ?? {
      superuser: true,
      create_role: true,
      create_database: true,
      bypass_rls: true,
    };

    const tables = tablesResult.rows.map((table) => ({
      ...table,
      policies: Number(table.policies),
    }));
    const corsOrigin = process.env.CORS_ORIGIN?.trim() || "*";
    const securityChecks = evaluateSecurityChecks({
      connectionSsl: Boolean(ssl.ssl),
      passwordEncryption: settings.password_encryption ?? null,
      currentRole: {
        superuser: Boolean(role.superuser),
        createRole: Boolean(role.create_role),
        createDatabase: Boolean(role.create_database),
        bypassRls: Boolean(role.bypass_rls),
      },
      hbaRules,
      hbaReadable: !hbaError,
      tables,
      corsOrigin,
    });

    return NextResponse.json({
      success: true,
      settings: {
        database: settings.database,
        currentUser: settings.current_user,
        version: settings.version,
        serverVersion: settings.server_version,
        ssl: settings.ssl,
        passwordEncryption: settings.password_encryption,
        maxConnections: settings.max_connections,
        logConnections: settings.log_connections,
        logDisconnections: settings.log_disconnections,
        logStatement: settings.log_statement,
        dataDirectory: settings.data_directory,
      },
      connection: {
        ssl: Boolean(ssl.ssl),
        tlsVersion: ssl.tls_version ?? null,
        tlsCipher: ssl.tls_cipher ?? null,
        tlsBits: ssl.tls_bits ?? null,
      },
      activity: activityResult.rows[0] ?? {
        total: 0,
        active: 0,
        idle: 0,
        idle_in_transaction: 0,
      },
      roles: rolesResult.rows[0] ?? {
        total: 0,
        superusers: 0,
        login_roles: 0,
        create_role: 0,
        create_db: 0,
        bypass_rls: 0,
      },
      tables,
      hbaRules,
      hbaError,
      securityChecks,
      app: { corsOrigin },
      extensions: extensionsResult.rows,
    });
  } catch (error) {
    console.error("Security overview failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: errorMessage(error, "Could not load security information."),
      },
      { status: 500 },
    );
  }
}
