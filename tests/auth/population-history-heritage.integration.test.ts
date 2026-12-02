import "dotenv/config";

import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";

import { createPopulationRouter } from "../../src/modules/population/routes/population.routes";
import { createHistoryHeritageRouter } from "../../src/modules/history-heritage/routes/history-heritage.routes";
import { createAccessToken } from "../../src/modules/users-auth/services/token.service";
import type { UserRepository } from "../../src/modules/users-auth/repositories/user.repository";
import type { UserRole } from "../../src/modules/users-auth/types/auth.types";

process.env.JWT_SECRET ??= "qaryati-test-secret-that-is-at-least-32-characters";

test("Population and History & Heritage routers enforce authentication and role permissions", async () => {
  let currentRole: UserRole = "viewer";

  const userRepository = {
    async findByEmail() {
      return null;
    },

    async findById(id: number) {
      if (id !== 1) return null;

      return {
        id: 1,
        name: "Test User",
        email: "test@example.test",
        passwordHash: "not-used",
        role: currentRole,
        isActive: true,
      };
    },
  } as UserRepository;

  const populationRecord = {
    id: 1,
    village_id: 1,
    population_count: 100,
    reference_date: 2025,
    source_id: 1,
  };

  const historicalEvent = {
    id: 1,
    village_id: 1,
    title: "Test event",
    description: "Test description",
    event_date: "2025-01-01",
    source_id: 1,
  };

  const heritageItem = {
    id: 1,
    village_id: 1,
    name: "Test heritage",
    description: "Test description",
    category: "craft",
    source_id: 1,
  };

  const app = express();
  app.use(express.json());

  app.use(
    "/api/v1/population",
    createPopulationRouter(
      userRepository,
      async () => populationRecord,
      async () => [populationRecord],
      async () => populationRecord,
      async (_id, input) => ({ ...populationRecord, ...input }),
    ),
  );

  app.use(
    "/api/v1/history-heritage",
    createHistoryHeritageRouter(
      userRepository,
      async () => historicalEvent,
      async () => [historicalEvent],
      async () => historicalEvent,
      async (_id, input) => ({ ...historicalEvent, ...input }),
      async () => heritageItem,
      async () => [heritageItem],
      async () => heritageItem,
      async (_id, input) => ({ ...heritageItem, ...input }),
    ),
  );

  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      if (server.listening) {
        resolve();
        return;
      }

      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    async function request(
      path: string,
      role?: UserRole,
      method: "GET" | "POST" | "PATCH" = "GET",
      body?: unknown,
    ) {
      const headers: Record<string, string> = {};

      if (role) {
        currentRole = role;
        headers.Authorization = `Bearer ${createAccessToken("1", role)}`;
      }

      if (body !== undefined) {
        headers["Content-Type"] = "application/json";
      }

      return fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    }

    const getRoutes = [
      "/api/v1/population/village/1/history",
      "/api/v1/population/1",
      "/api/v1/history-heritage/villages/1/historical-events",
      "/api/v1/history-heritage/historical-events/1",
      "/api/v1/history-heritage/villages/1/heritage-items",
      "/api/v1/history-heritage/heritage-items/1",
    ];

    const writeRoutes: Array<{
      method: "POST" | "PATCH";
      path: string;
      body: unknown;
    }> = [
      {
        method: "POST",
        path: "/api/v1/population/",
        body: {
          village_id: 1,
          population_count: 100,
          reference_date: 2025,
          source_id: 1,
        },
      },
      {
        method: "PATCH",
        path: "/api/v1/population/1",
        body: { population_count: 101 },
      },
      {
        method: "POST",
        path: "/api/v1/history-heritage/historical-events",
        body: {
          village_id: 1,
          title: "Test event",
          description: "Test description",
          event_date: "2025-01-01",
          source_id: 1,
        },
      },
      {
        method: "PATCH",
        path: "/api/v1/history-heritage/historical-events/1",
        body: { title: "Updated event" },
      },
      {
        method: "POST",
        path: "/api/v1/history-heritage/heritage-items",
        body: {
          village_id: 1,
          name: "Test heritage",
          description: "Test description",
          category: "craft",
          source_id: 1,
        },
      },
      {
        method: "PATCH",
        path: "/api/v1/history-heritage/heritage-items/1",
        body: { name: "Updated heritage" },
      },
    ];

    // Unauthenticated users must receive 401 on every GET route.
    for (const path of getRoutes) {
      const response = await request(path);
      assert.equal(response.status, 401, `Unauthenticated GET ${path}`);
    }

    // Unauthenticated users must receive 401 on every write route.
    for (const route of writeRoutes) {
      const response = await request(
        route.path,
        undefined,
        route.method,
        route.body,
      );

      assert.equal(
        response.status,
        401,
        `Unauthenticated ${route.method} ${route.path}`,
      );
    }

    // Every authenticated role can read all module endpoints.
    for (const role of ["viewer", "editor", "admin"] as const) {
      for (const path of getRoutes) {
        const response = await request(path, role);
        assert.equal(response.status, 200, `${role} GET ${path}`);
      }
    }

    // Viewer cannot POST or PATCH.
    for (const route of writeRoutes) {
      const response = await request(
        route.path,
        "viewer",
        route.method,
        route.body,
      );

      assert.equal(
        response.status,
        403,
        `Viewer ${route.method} ${route.path}`,
      );
    }

    // Editor cannot POST, but can PATCH.
    for (const route of writeRoutes) {
      const response = await request(
        route.path,
        "editor",
        route.method,
        route.body,
      );

      assert.equal(
        response.status,
        route.method === "POST" ? 403 : 200,
        `Editor ${route.method} ${route.path}`,
      );
    }

    // Admin can POST and PATCH.
    for (const route of writeRoutes) {
      const response = await request(
        route.path,
        "admin",
        route.method,
        route.body,
      );

      assert.equal(
        response.status,
        route.method === "POST" ? 201 : 200,
        `Admin ${route.method} ${route.path}`,
      );
    }
  } finally {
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
