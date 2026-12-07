
import "dotenv/config";

import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";

import { createAuthenticateToken } from "../../src/modules/users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../../src/modules/users-auth/middleware/authorize-roles.middleware";
import { createAccessToken } from "../../src/modules/users-auth/services/token.service";
import type { UserRepository } from "../../src/modules/users-auth/repositories/user.repository";
import type { UserRole } from "../../src/modules/users-auth/types/auth.types";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

process.env.JWT_SECRET ??= "qaryati-test-secret-that-is-at-least-32-characters";

test("HTTP authentication and authorization integration", async () => {
  let currentRole: UserRole = "viewer";
  let isActive = true;
  let userExists = true;

  // Fake repository: no database changes
  const repository = {
    async findById(id: number) {
      if (id !== 1 || !userExists) {
        return null;
      }

      return {
        id: 1,
        email: "integration@example.test",
        passwordHash: "not-used",
        role: currentRole,
        isActive,
      };
    },
  } as UserRepository;

  const app = express();

  app.get(
    "/admin",
    createAuthenticateToken(repository),
    authorizeRoles("admin"),
    (_req, res) => {
      res.status(200).json({ success: true });
    },
  );
  app.use(globalErrorHandler);

  // Start a temporary HTTP server
  const server = app.listen(0, "127.0.0.1");

  try {
    // Wait until the server is ready
    await new Promise<void>((resolve, reject) => {
      if (server.listening) {
        resolve();
        return;
      }

      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/admin`;

    async function request(token?: string) {
      return fetch(url, {
        headers: token
          ? { Authorization: `Bearer ${token}` }
          : {},
      });
    }

    // Test 1: No token -> 401
    const noToken = await request();
    assert.equal(noToken.status, 401);
    assert.deepEqual(await noToken.json(), { status: "error", error: { code: "UNAUTHENTICATED", message: "Authentication token is required.", details: null } });

    // Test 2: Invalid token -> 401
    const invalidToken = await request("invalid-token");
    assert.equal(invalidToken.status, 401);

    // Create a viewer token
    const viewerToken = createAccessToken("1", "viewer");

    // Test 3: Viewer cannot access admin route -> 403
    const viewerResponse = await request(viewerToken);
    assert.equal(viewerResponse.status, 403);
    assert.equal((await viewerResponse.json() as { error: { code: string } }).error.code, "FORBIDDEN");

    // Test 4: Role changed to admin -> 200
    currentRole = "admin";

    const promotedResponse = await request(viewerToken);
    assert.equal(promotedResponse.status, 200);

    // Test 5: Inactive account -> 401
    isActive = false;

    const inactiveResponse = await request(viewerToken);
    assert.equal(inactiveResponse.status, 401);

    // Test 6: Deleted account -> 401
    isActive = true;
    userExists = false;

    const deletedResponse = await request(viewerToken);
    assert.equal(deletedResponse.status, 401);

  } finally {
    // Close only if the server is running
    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }
  }
});
