import "server-only";
import { mkdir } from "node:fs/promises";
import path from "node:path";

export const BACKUP_DIR =
  process.env.BACKUP_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "backups");

const BACKUP_FILE_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.sql$/;

export function backupDirectory(host: string, port: number) {
  const server = `${host}-${port}`
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 80);

  return path.join(BACKUP_DIR, server || "server");
}

export async function ensureBackupDirectory(directory: string) {
  await mkdir(directory, { recursive: true });
}

export function isValidBackupFile(name: unknown): name is string {
  return (
    typeof name === "string" &&
    BACKUP_FILE_PATTERN.test(name) &&
    path.basename(name) === name &&
    !name.includes("\0")
  );
}

export function resolveBackupPath(directory: string, name: string) {
  if (!isValidBackupFile(name)) {
    return null;
  }

  return path.join(directory, name);
}

export function backupFileName(database: string) {
  const timestamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\..+$/, "")
    .replace("T", "-");

  return `${database}-${timestamp}.sql`;
}
