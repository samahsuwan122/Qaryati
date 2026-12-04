import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Prisma } from "../src/generated/prisma/client";
import { prisma } from "../src/shared/database/prisma";
import { hashPassword } from "../src/modules/users-auth/services/password.service";
import { runAuthImportTransaction, type ImportedCredential } from "./auth-import-transaction";

type JsonRecord = Record<string, unknown>;
type UserRow = { id: number; name: string; email: string; is_active?: boolean; role?: string; role_name?: string; role_id?: number };
type RoleRow = { id: number; name: string };
type AuditRow = { id?: number; user_id: number; action: string; entity_type: string; entity_id: number; old_values?: unknown; new_values?: unknown; created_at: string };
type ImportData = { Users: UserRow[]; Audit_Logs: AuditRow[]; Roles?: RoleRow[] };
type AuthImportReport =
  | { mode: "dry-run"; usersToCreate: number; usersAlreadyPresent: number; auditLogsInExport: number; villageReferencesValidated: number }
  | { mode: "apply"; usersCreated: number; usersAlreadyPresent: number; auditLogsCreated: number; auditLogsSkipped: number };

const sourcePath = path.resolve("prisma/data/qaryati-auth-tables.json");
const credentialsPath = path.resolve("prisma/data/qaryati-auth-credentials.local.json");
const allowedRoles = new Set(["admin", "editor", "viewer"]);

function record(value: unknown, label: string): JsonRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object.`);
  return value as JsonRecord;
}

function positiveId(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) throw new Error(`${label} must be a positive integer.`);
  return value as number;
}

function text(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label} must be a non-empty string.`);
  return value;
}

function nullableJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
}

async function loadExport(): Promise<ImportData> {
  let raw: string;
  try { raw = await readFile(sourcePath, "utf8"); }
  catch { throw new Error(`Export file not found or unreadable: ${sourcePath}`); }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); }
  catch { throw new Error("Export file is not valid JSON."); }
  const root = record(parsed, "Export");
  const envelope = root.data === undefined ? root : record(root.data, "Export.data");
  const tables = envelope.tables === undefined
    ? envelope
    : record(envelope.tables, root.data === undefined ? "Export.tables" : "Export.data.tables");
  const users = tables.Users ?? tables.users;
  const logs = tables.Audit_Logs ?? tables.audit_logs;
  const roles = tables.Roles ?? tables.roles;
  if (!Array.isArray(users) || !Array.isArray(logs)) throw new Error("Export must contain Users and Audit_Logs arrays.");
  if (roles !== undefined && !Array.isArray(roles)) throw new Error("Roles must be an array when included.");

  const roleRows: RoleRow[] | undefined = roles?.map((item: unknown, index: number) => {
    const row = record(item, `Roles[${index}]`);
    return { id: positiveId(row.id, `Roles[${index}].id`), name: text(row.name, `Roles[${index}].name`) };
  });
  const roleNamesById = new Map(roleRows?.map(role => [role.id, role.name]));
  const userRows: UserRow[] = users.map((item: unknown, index: number) => {
    const row = record(item, `Users[${index}]`);
    const nestedRole = row.role && typeof row.role === "object" && !Array.isArray(row.role)
      ? (row.role as JsonRecord).name
      : row.role;
    const role = nestedRole ?? row.role_name ?? (typeof row.role_id === "number" ? roleNamesById.get(row.role_id) : undefined);
    if (row.is_active !== undefined && typeof row.is_active !== "boolean") throw new Error(`Users[${index}].is_active must be boolean.`);
    const name = text(row.name, `Users[${index}].name`).trim();
    const email = text(row.email, `Users[${index}].email`).trim().toLowerCase();
    if (name.length < 2 || name.length > 100) throw new Error(`Users[${index}].name must contain 2 to 100 characters.`);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Users[${index}].email must be valid.`);
    return {
      id: positiveId(row.id, `Users[${index}].id`), name, email,
      role: text(role, `Users[${index}].role (or a resolvable role_id and Roles array)`),
      is_active: row.is_active as boolean | undefined,
    };
  });
  const auditRows: AuditRow[] = logs.map((item: unknown, index: number) => {
    const row = record(item, `Audit_Logs[${index}]`);
    const createdAt = text(row.created_at, `Audit_Logs[${index}].created_at`);
    if (!Number.isFinite(Date.parse(createdAt))) throw new Error(`Audit_Logs[${index}].created_at must be a valid date.`);
    return {
      id: row.id === undefined ? undefined : positiveId(row.id, `Audit_Logs[${index}].id`),
      user_id: positiveId(row.user_id, `Audit_Logs[${index}].user_id`),
      action: text(row.action, `Audit_Logs[${index}].action`), entity_type: text(row.entity_type, `Audit_Logs[${index}].entity_type`),
      entity_id: positiveId(row.entity_id, `Audit_Logs[${index}].entity_id`), old_values: row.old_values,
      new_values: row.new_values, created_at: createdAt,
    };
  });
  if (userRows.length !== 11 || auditRows.length !== 6) throw new Error(`Expected exactly 11 users and 6 audit logs; found ${userRows.length} and ${auditRows.length}.`);
  if (new Set(userRows.map(user => user.id)).size !== userRows.length) throw new Error("Export contains duplicate user IDs.");
  if (new Set(userRows.map(user => user.email)).size !== userRows.length) throw new Error("Export contains duplicate user emails.");
  for (const user of userRows) if (!allowedRoles.has(user.role!)) throw new Error(`Unsupported role name for exported user ID ${user.id}.`);
  return { Users: userRows, Audit_Logs: auditRows, Roles: roleRows };
}

function secureTemporaryPassword(): string {
  // 32 random bytes provide 256 bits of entropy; base64url is accepted by the API password validator.
  return randomBytes(32).toString("base64url");
}

function jsonEqual(a: unknown, b: unknown): boolean {
  const canonical = (value: unknown): string => {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map(key => `${JSON.stringify(key)}:${canonical(object[key])}`).join(",")}}`;
  };
  return canonical(a ?? null) === canonical(b ?? null);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some(arg => arg !== "--apply" && arg !== "--dry-run")) throw new Error("Usage: npm run import:auth [-- --dry-run|--apply]. Default is dry-run.");
  const apply = args[0] === "--apply";
  const data = await loadExport();
  const roleNames = [...new Set(data.Users.map(user => user.role!))];

  try {
    const { report } = await runAuthImportTransaction<AuthImportReport>(
      () => prisma.$transaction(async tx => {
        if (!apply) await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
        const roleRows = await tx.role.findMany({ where: { name: { in: roleNames } }, select: { id: true, name: true } });
        const roleIds = new Map(roleRows.map(role => [role.name, role.id]));
        const missingRoles = roleNames.filter(name => !roleIds.has(name));
        if (missingRoles.length) throw new Error(`Required role names are missing in the database: ${missingRoles.join(", ")}.`);

        const dbUsers = await tx.user.findMany({ select: { id: true, email: true } });
        const dbByEmail = new Map<string, number>();
        for (const user of dbUsers) {
          const normalizedEmail = user.email.trim().toLowerCase();
          if (dbByEmail.has(normalizedEmail)) throw new Error("Database contains ambiguous case-insensitive email duplicates; refusing import.");
          dbByEmail.set(normalizedEmail, user.id);
        }
        const userIdMap = new Map<number, number>();
        const toCreate = data.Users.filter(user => !dbByEmail.has(user.email));
        const passwordBySourceId = new Map(toCreate.map(user => [user.id, secureTemporaryPassword()]));
        const plannedUserIds = new Set(data.Users.map(user => user.id));

        // Validate every actor and entity reference before creating anything.
        for (const log of data.Audit_Logs) if (!plannedUserIds.has(log.user_id)) throw new Error(`Audit log actor references missing exported user ID ${log.user_id}.`);
        for (const log of data.Audit_Logs) if (log.entity_type === "User" && !plannedUserIds.has(log.entity_id)) throw new Error(`User audit entity references missing exported user ID ${log.entity_id}.`);
        const villageIds = [...new Set(data.Audit_Logs.filter(log => log.entity_type === "Village").map(log => log.entity_id))];
        const villages = villageIds.length ? await tx.village.findMany({ where: { id: { in: villageIds } }, select: { id: true } }) : [];
        const existingVillageIds = new Set(villages.map(village => village.id));
        const missingVillageIds = villageIds.filter(id => !existingVillageIds.has(id));
        if (missingVillageIds.length) throw new Error(`Village audit references do not exist: ${missingVillageIds.join(", ")}.`);

        if (!apply) return {
          report: { mode: "dry-run", usersToCreate: toCreate.length, usersAlreadyPresent: data.Users.length - toCreate.length, auditLogsInExport: data.Audit_Logs.length, villageReferencesValidated: villageIds.length },
          credentials: [],
        };

        // Create users by role name and keep source-ID -> actual-ID mapping for audit import.
        for (const user of data.Users) {
          const currentId = dbByEmail.get(user.email);
          if (currentId !== undefined) userIdMap.set(user.id, currentId);
          else {
            const created = await tx.user.create({ data: {
              name: user.name, email: user.email, password_hash: await hashPassword(passwordBySourceId.get(user.id)!),
              role_id: roleIds.get(user.role!)!, is_active: user.is_active ?? true,
            }, select: { id: true } });
            userIdMap.set(user.id, created.id);
          }
        }

        let auditLogsCreated = 0;
        let auditLogsSkipped = 0;
        for (const log of data.Audit_Logs) {
          const mappedActorId = userIdMap.get(log.user_id)!;
          const mappedEntityId = log.entity_type === "User" ? userIdMap.get(log.entity_id) : log.entity_id;
          if (mappedEntityId === undefined) throw new Error(`User audit entity references missing exported user ID ${log.entity_id}.`);
          const createdAt = new Date(log.created_at);
          const candidate = await tx.auditLog.findFirst({ where: {
            user_id: mappedActorId, action: log.action, entity_type: log.entity_type, entity_id: mappedEntityId, created_at: createdAt,
          }, select: { id: true, old_values: true, new_values: true } });
          if (candidate) {
            if (!jsonEqual(candidate.old_values, log.old_values) || !jsonEqual(candidate.new_values, log.new_values)) throw new Error(`Existing audit record conflicts with exported record ${log.id ?? "without ID"}; refusing to duplicate or overwrite it.`);
            auditLogsSkipped++;
            continue;
          }
          await tx.auditLog.create({ data: {
            user_id: mappedActorId, action: log.action, entity_type: log.entity_type, entity_id: mappedEntityId,
            old_values: nullableJson(log.old_values), new_values: nullableJson(log.new_values), created_at: createdAt,
          } });
          auditLogsCreated++;
        }
        const credentials: ImportedCredential[] = data.Users
          .filter(user => passwordBySourceId.has(user.id))
          .map(user => ({
            exported_user_id: user.id,
            email: user.email,
            temporary_password: passwordBySourceId.get(user.id)!,
          }));
        return {
          report: { mode: "apply", usersCreated: toCreate.length, usersAlreadyPresent: data.Users.length - toCreate.length, auditLogsCreated, auditLogsSkipped },
          credentials,
        };
      }, { timeout: 60_000 }),
      async credentials => {
        try {
          await writeFile(credentialsPath, `${JSON.stringify(credentials, null, 2)}\n`, { encoding: "utf8", flag: "wx", mode: 0o600 });
        } catch {
          throw new Error(`Database transaction committed, but credentials file could not be safely created at ${credentialsPath}; reset the affected users' passwords before allowing access.`);
        }
      },
    );
    console.log(JSON.stringify(report, null, 2));
    if (report.mode === "dry-run") console.log("Dry-run is read-only; no users, audit logs, or credentials were written.");
    else if (report.usersCreated === 0) console.log("No new user credentials were needed.");
    else console.log(`Temporary credentials saved locally to ${credentialsPath}; do not share or commit this file.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  const message = error instanceof Error ? error.message : "Unexpected import failure.";
  // Never print raw database/driver errors or imported values.
  console.error(message.startsWith("Usage:") || message.startsWith("Export") || message.startsWith("Expected") || message.startsWith("Duplicate") || message.startsWith("Unsupported") || message.startsWith("Required") || message.startsWith("Audit") || message.startsWith("Village") || message.startsWith("Could not") || message.startsWith("Database transaction committed") ? message : "Auth import failed safely; no credentials or database details were printed.");
  process.exitCode = 1;
});
