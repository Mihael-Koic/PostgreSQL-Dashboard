import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import {
  getIdentityPool,
  hashSessionToken,
  IDENTITY_NO_STORE_HEADERS,
  IdentityServiceError,
  readBearerToken,
  serviceError,
} from "@/lib/identity-auth";

export async function POST(request: NextRequest) {
  const token = readBearerToken(request);

  if (!token) {
    return NextResponse.json(
      { success: false, error: "Send an Auth API Bearer token." },
      { status: 401, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const result = await client.query(
      `UPDATE pgm_auth.sessions
       SET revoked_at = now()
       WHERE token_hash = $1
         AND revoked_at IS NULL`,
      [hashSessionToken(token)],
    );

    return NextResponse.json({
      success: true,
      revoked: (result.rowCount ?? 0) > 0,
    }, { headers: IDENTITY_NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof IdentityServiceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status, headers: IDENTITY_NO_STORE_HEADERS },
      );
    }

    const failure = serviceError(error);
    return NextResponse.json(
      { success: false, error: failure.message },
      { status: failure.status, headers: IDENTITY_NO_STORE_HEADERS },
    );
  } finally {
    client?.release();
  }
}
