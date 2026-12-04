import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

type EnvLine = {
  type: "blank" | "comment" | "entry" | "raw";
  raw?: string;
  key?: string;
  value?: string;
  sensitive?: boolean;
  masked?: boolean;
};

const SENSITIVE = /(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE|CREDENTIAL|DATABASE_URL)/i;
const ENTRY = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/;

function parseEnv(content: string, reveal: boolean): EnvLine[] {
  return content.split(/\r?\n/).map((line) => {
    if (!line.trim()) return { type: "blank" };

    const trimmed = line.trim();
    if (trimmed.startsWith("#")) {
      return { type: "comment", raw: line };
    }

    const match = line.match(ENTRY);
    if (!match) return { type: "raw", raw: line };

    const key = match[1];
    const rawValue = match[2];
    const sensitive = SENSITIVE.test(key);

    return {
      type: "entry",
      key,
      value: sensitive && !reveal ? "" : rawValue,
      sensitive,
      masked: sensitive && !reveal,
    };
  });
}

export async function GET(request: NextRequest) {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  const reveal = request.nextUrl.searchParams.get("reveal") === "1";
  const candidates = [".env.local", ".env"];

  for (const fileName of candidates) {
    const filePath = path.join(process.cwd(), fileName);

    try {
      const content = await readFile(filePath, "utf8");

      return NextResponse.json(
        {
          success: true,
          file: fileName,
          path: filePath,
          lines: parseEnv(content, reveal),
          revealed: reveal,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;

      if (code !== "ENOENT") {
        return NextResponse.json(
          { success: false, error: "Could not read the environment file." },
          { status: 500 },
        );
      }
    }
  }

  return NextResponse.json({
    success: true,
    file: null,
    path: null,
    lines: [],
    revealed: reveal,
  });
}
