import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client";
import { createAccessToken } from "../../src/modules/users-auth/services/token.service";

process.env.JWT_SECRET ??= "qaryati-isolated-integration-secret-at-least-32-chars";

export async function createIntegrationAdmin(prisma: PrismaClient) {
  const role = await prisma.role.upsert({
    where: { name: "admin" },
    update: {},
    create: { name: "admin", description: "Isolated integration test role" },
  });
  const user = await prisma.user.create({
    data: {
      name: "Isolated Integration Admin",
      email: `integration-${randomUUID()}@example.test`,
      password_hash: "unused",
      role_id: role.id,
    },
  });
  return { user, headers: { Authorization: `Bearer ${createAccessToken(String(user.id), "admin")}` } };
}
