import { readFile, stat } from "node:fs/promises";
import { NextRequest, NextResponse } from "next/server";
import { backupDirectory, isValidBackupFile, resolveBackupPath } from "@/lib/backups";
import { getSessionConnection } from "@/lib/db";


export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;

  if (!isValidBackupFile(file)) {
    return NextResponse.json(
      { success: false, error: "Invalid backup file name." },
      { status: 400 },
    );
  }

  const session = await getSessionConnection();
  const filePath = resolveBackupPath(
    backupDirectory(session.host, session.port),
    file,
  )!;

  try {
    const fileStat = await stat(filePath);

    if (!fileStat.isFile()) {
      return NextResponse.json(
        { success: false, error: "Backup not found." },
        { status: 404 },
      );
    }

    const contents = await readFile(filePath);

    return new NextResponse(new Uint8Array(contents), {
      status: 200,
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Length": String(contents.byteLength),
        "Content-Disposition": `attachment; filename="${file}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;

    if (code === "ENOENT") {
      return NextResponse.json(
        { success: false, error: "Backup not found." },
        { status: 404 },
      );
    }

    console.error("Backup download failed:", error);

    return NextResponse.json(
      { success: false, error: "Could not download backup." },
      { status: 500 },
    );
  }
}
