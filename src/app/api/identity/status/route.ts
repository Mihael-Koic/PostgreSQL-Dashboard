import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import {
  getIdentityPool,
  IDENTITY_NO_STORE_HEADERS,
  identityConfiguration,
  IdentityServiceError,
} from "@/lib/identity-auth";
import type { PoolClient } from "pg";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  const configuration = identityConfiguration();

  if (!configuration.databaseConfigured || !configuration.secretConfigured) {
    return NextResponse.json({
      success: true,
      ...configuration,
      databaseConnected: false,
      schemaReady: false,
      resetEmailEnabled: false,
      oidcEnabled: false,
    }, { headers: IDENTITY_NO_STORE_HEADERS });
  }

  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const result = await client.query<{
      database: string;
      schema_ready: boolean;
    }>(
      `SELECT
         current_database() AS database,
         to_regclass('pgm_auth.users') IS NOT NULL
           AND to_regclass('pgm_auth.roles') IS NOT NULL
           AND to_regclass('pgm_auth.user_roles') IS NOT NULL
           AND to_regclass('pgm_auth.sessions') IS NOT NULL
           AND to_regclass('pgm_auth.auth_attempts') IS NOT NULL AS schema_ready`,
    );

    return NextResponse.json({
      success: true,
      ...configuration,
      databaseConnected: true,
      database: result.rows[0]?.database ?? null,
      schemaReady: Boolean(result.rows[0]?.schema_ready),
      resetEmailEnabled: false,
      oidcEnabled: false,
    }, { headers: IDENTITY_NO_STORE_HEADERS });
  } catch (error) {
    const message =
      error instanceof IdentityServiceError
        ? error.message
        : "Could not connect to AUTH_DATABASE_URL. Check the URL and database permissions.";

    return NextResponse.json(
      {
        success: false,
        ...configuration,
        databaseConnected: false,
        schemaReady: false,
        resetEmailEnabled: false,
        oidcEnabled: false,
        error: message,
      },
      {
        status: error instanceof IdentityServiceError ? error.status : 503,
        headers: IDENTITY_NO_STORE_HEADERS,
      },
    );
  } finally {
    client?.release();
  }
}
