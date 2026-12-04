import { spawn, spawnSync } from "node:child_process";
import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionConnection, pool } from "@/lib/db";
import {
  backupDirectory,
  backupFileName,
  ensureBackupDirectory,
  isValidBackupFile,
  resolveBackupPath,
} from "@/lib/backups";
import {
  assertDatabaseExists,
  errorMessage,
  isValidDatabaseName,
  quoteIdentifier,
} from "@/lib/pg-utils";


const PG_DUMP = resolveBinary(process.env.PG_DUMP_PATH, "pg_dump");
const PSQL = resolveBinary(process.env.PSQL_PATH, "psql");

type CommandResult = {
  code: number;
  stdout: string;
  stderr: string;
};

function runCommand(
  command: string,
  args: string[],
  session: { password: string },
  timeoutMs = 10 * 60 * 1000,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: {
        ...process.env,
        PGPASSWORD: session.password,
      },
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error(`${command} timed out after ${timeoutMs / 1000}s.`));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });

    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });

    child.on("error", (error: NodeJS.ErrnoException) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (error.code === "ENOENT") {
        reject(
          new Error(
            `${command} was not found. Install PostgreSQL client tools or set ${
              command === PG_DUMP ? "PG_DUMP_PATH" : "PSQL_PATH"
            }.`,
          ),
        );
        return;
      }

      reject(error);
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: code ?? 1, stdout, stderr });
    });
  });
}

function binaryVersion(binary: string) {
  try {
    const result = spawnSync(binary, ["--version"], {
      encoding: "utf8",
      timeout: 5000,
    });

    if (result.status === 0) {
      return String(result.stdout || "").trim() || "available";
    }

    return null;
  } catch {
    return null;
  }
}

function resolveBinary(configuredPath: string | undefined, name: string) {
  if (configuredPath) return configuredPath;

  const candidates = [
    name,
    path.join(process.env.HOMEBREW_PREFIX || "/opt/homebrew", "opt", "libpq", "bin", name),
    path.join("/usr/local/opt/libpq/bin", name),
    path.join("/home/linuxbrew/.linuxbrew/opt/libpq/bin", name),
  ];

  return candidates.find((candidate) => binaryVersion(candidate) !== null) ?? name;
}

type BackupBody = {
  action?: "create" | "delete" | "restore";
  database?: string;
  file?: string;
  targetDatabase?: string;
};

export async function GET() {
  try {
    const session = await getSessionConnection();
    const directory = backupDirectory(session.host, session.port);
    await ensureBackupDirectory(directory);

    const entries = await readdir(directory, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      if (!entry.isFile() || !isValidBackupFile(entry.name)) continue;

      const fileStat = await stat(resolveBackupPath(directory, entry.name)!);

      files.push({
        name: entry.name,
        size: fileStat.size,
        createdAt: fileStat.birthtime.toISOString(),
        modifiedAt: fileStat.mtime.toISOString(),
      });
    }

    files.sort(
      (first, second) =>
        new Date(second.modifiedAt).getTime() -
        new Date(first.modifiedAt).getTime(),
    );

    return NextResponse.json({
      success: true,
      directory,
      files,
      totalSize: files.reduce((total, file) => total + file.size, 0),
      binaries: {
        pgDump: binaryVersion(PG_DUMP),
        psql: binaryVersion(PSQL),
      },
    });
  } catch (error) {
    console.error("Backup listing failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Could not list backups.") },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionConnection();
    const directory = backupDirectory(session.host, session.port);
    const body = (await request.json()) as BackupBody;
    const action = body.action;

    if (action === "create") {
      const database = String(body.database || "").trim();

      if (!isValidDatabaseName(database)) {
        return NextResponse.json(
          { success: false, error: "Invalid database name." },
          { status: 400 },
        );
      }

      if (!(await assertDatabaseExists(database))) {
        return NextResponse.json(
          { success: false, error: "Database not found." },
          { status: 404 },
        );
      }

      await ensureBackupDirectory(directory);

      const fileName = backupFileName(database);
      const filePath = resolveBackupPath(directory, fileName)!;

      const args = [
        "--format=plain",
        "--no-owner",
        "--no-privileges",
        "--encoding=UTF8",
        `--file=${filePath}`,
        `--host=${session.host}`,
        `--port=${session.port}`,
        `--username=${session.user}`,
        database,
      ];

      let result: CommandResult;

      try {
        result = await runCommand(PG_DUMP, args, session);
      } catch (error) {
        await unlink(filePath).catch(() => undefined);
        return NextResponse.json(
          { success: false, error: errorMessage(error, "pg_dump failed.") },
          { status: 501 },
        );
      }

      if (result.code !== 0) {
        await unlink(filePath).catch(() => undefined);

        return NextResponse.json(
          {
            success: false,
            error:
              result.stderr.trim().slice(-2000) ||
              `pg_dump exited with code ${result.code}.`,
          },
          { status: 500 },
        );
      }

      const fileStat = await stat(filePath);

      return NextResponse.json({
        success: true,
        message: `Backup of "${database}" created.`,
        file: {
          name: fileName,
          size: fileStat.size,
          createdAt: fileStat.birthtime.toISOString(),
          modifiedAt: fileStat.mtime.toISOString(),
        },
      });
    }

    if (action === "delete") {
      const file = String(body.file || "");

      if (!isValidBackupFile(file)) {
        return NextResponse.json(
          { success: false, error: "Invalid backup file name." },
          { status: 400 },
        );
      }

      await unlink(resolveBackupPath(directory, file)!).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") {
          throw new Error("Backup file not found.");
        }

        throw error;
      });

      return NextResponse.json({
        success: true,
        message: `Backup "${file}" deleted.`,
      });
    }

    if (action === "restore") {
      const file = String(body.file || "");
      const targetDatabase = String(body.targetDatabase || "").trim();

      if (!isValidBackupFile(file)) {
        return NextResponse.json(
          { success: false, error: "Invalid backup file name." },
          { status: 400 },
        );
      }

      if (!isValidDatabaseName(targetDatabase)) {
        return NextResponse.json(
          { success: false, error: "Invalid target database name." },
          { status: 400 },
        );
      }

      const filePath = resolveBackupPath(directory, file)!;

      if (!(await stat(filePath).catch(() => null))) {
        return NextResponse.json(
          { success: false, error: "Backup file not found." },
          { status: 404 },
        );
      }

      const existing = await pool.query(
        "SELECT 1 FROM pg_database WHERE datname = $1",
        [targetDatabase],
      );

      if (existing.rowCount) {
        return NextResponse.json(
          {
            success: false,
            error: "Target database already exists. Choose a new name.",
          },
          { status: 409 },
        );
      }

      await pool.query(`CREATE DATABASE ${quoteIdentifier(targetDatabase)}`);

      const args = [
        "--set=ON_ERROR_STOP=1",
        "--quiet",
        `--file=${filePath}`,
        `--host=${session.host}`,
        `--port=${session.port}`,
        `--username=${session.user}`,
        targetDatabase,
      ];

      let result: CommandResult;

      try {
        result = await runCommand(PSQL, args, session);
      } catch (error) {
        await pool
          .query(
            `DROP DATABASE IF EXISTS ${quoteIdentifier(targetDatabase)} WITH (FORCE)`,
          )
          .catch(() => undefined);

        return NextResponse.json(
          { success: false, error: errorMessage(error, "psql failed.") },
          { status: 501 },
        );
      }

      if (result.code !== 0) {
        await pool
          .query(
            `DROP DATABASE IF EXISTS ${quoteIdentifier(targetDatabase)} WITH (FORCE)`,
          )
          .catch(() => undefined);

        return NextResponse.json(
          {
            success: false,
            error:
              result.stderr.trim().slice(-2000) ||
              `psql exited with code ${result.code}.`,
          },
          { status: 500 },
        );
      }

      return NextResponse.json({
        success: true,
        message: `Backup restored into new database "${targetDatabase}".`,
        database: targetDatabase,
      });
    }

    return NextResponse.json(
      { success: false, error: "Unknown backup action." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Backup action failed:", error);

    return NextResponse.json(
      { success: false, error: errorMessage(error, "Backup action failed.") },
      { status: 500 },
    );
  }
}
