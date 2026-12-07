
import "dotenv/config";

import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";

import { prisma } from "../../src/shared/database/prisma";
import { UserManagementService } from "../../src/modules/users-auth/services/user-management.service";

const runDatabaseTests = process.env.RUN_AUTH_DB_TESTS === "1";

test(
  "Audit Log: create user and rollback on audit failure",
  { skip: !runDatabaseTests },
  async () => {
    const service = new UserManagementService();

    const role = await prisma.role.upsert({
      where: { name: "viewer" },
      update: {},
      create: { name: "viewer", description: "Audit integration fixture" },
    });

    const adminRole = await prisma.role.upsert({
      where: { name: "admin" },
      update: {},
      create: { name: "admin", description: "Audit integration fixture" },
    });

    const admin = await prisma.user.create({
      data: {
        name: "Audit Integration Admin",
        email: `audit-admin-${randomUUID()}@example.test`,
        password_hash: "unused",
        role_id: adminRole.id,
      },
    });

    const testPassword = "AuditTestPassword123!";
    const email = `audit-${randomUUID()}@example.test`;
    const rollbackEmail = `rollback-${randomUUID()}@example.test`;

    let createdUserId: number | undefined;

    try {
      // Test 1: User creation also creates an Audit Log.
      const user = await service.createUser(
        {
          name: "Audit Integration Test",
          email,
          password: testPassword,
          role: "viewer",
        },
        admin.id
      );

      createdUserId = user.id;

      const audit = await prisma.auditLog.findFirst({
        where: {
          entity_type: "User",
          entity_id: user.id,
          action: "CREATE",
        },
      });

      assert.ok(audit, "Audit Log must exist.");
      assert.equal(audit.user_id, admin.id);

      const values = JSON.stringify(audit.new_values);

      assert.ok(values.includes(email));
      assert.ok(!values.includes(testPassword));
      assert.ok(!values.includes("password_hash"));
      assert.ok(!values.includes("passwordHash"));

      // Test 2: An invalid actor causes the
      // transaction to roll back.
      const invalidActorId = 2147483647;

      const invalidActor = await prisma.user.findUnique({
        where: { id: invalidActorId },
      });

      assert.equal(
        invalidActor,
        null,
        "Test actor ID must not exist."
      );

      await assert.rejects(
        service.createUser(
          {
            name: "Rollback Test User",
            email: rollbackEmail,
            password: testPassword,
            role: "viewer",
          },
          invalidActorId
        )
      );

      const rolledBackUser = await prisma.user.findUnique({
        where: { email: rollbackEmail },
      });

      assert.equal(
        rolledBackUser,
        null,
        "User must not persist after audit failure."
      );
    } finally {
      // Clean up only users created by this test.
      const testUsers = await prisma.user.findMany({
        where: {
          email: { in: [email, rollbackEmail] },
        },
        select: { id: true },
      });

      const ids = testUsers.map((user) => user.id);

      if (ids.length > 0) {
        await prisma.auditLog.deleteMany({
          where: {
            entity_type: "User",
            entity_id: { in: ids },
          },
        });

        await prisma.user.deleteMany({
          where: { id: { in: ids } },
        });
      }
      await prisma.auditLog.deleteMany({ where: { user_id: admin.id } });
      await prisma.user.delete({ where: { id: admin.id } });
    }
  }
);
