
import type { Prisma } from "../../../generated/prisma/client";

type AuditTransaction = Prisma.TransactionClient;

export interface AuditLogInput {
  actorId: number;
  action: string;
  entityType: string;
  entityId: number;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
}

export async function createAuditLog(
  tx: AuditTransaction,
  input: AuditLogInput,
): Promise<void> {
  await tx.auditLog.create({
    data: {
      user_id: input.actorId,
      action: input.action,
      entity_type: input.entityType,
      entity_id: input.entityId,
      old_values: input.oldValues ?? undefined,
      new_values: input.newValues ?? undefined,
    },
  });
}

