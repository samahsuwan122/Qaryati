import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";

import { createVillageRouter } from "../../src/modules/villages/routes/village.routes";

test("Village Routes HTTP tests", async (t) => {
  const app = express();

  app.use(express.json());

  let createCalls = 0;

  // Mock service used only for testing.
  const mockCreateVillage = async (input: {
    name_ar: string;
    name_en?: string;
    governorate_id: number;
  }) => {
    createCalls++;

    return {
      id: 1,
      ...input,
    };
  };

  // Mount the router at its real API path.
  app.use("/api/v1/villages", createVillageRouter(mockCreateVillage,
    async q => ({ data: [], pagination: { page: q.page, limit: q.limit, total: 0, totalPages: 0 } }),
    async () => null, async () => null, async () => 'not_found'));

  // Start a temporary test server.
  const server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));

    listener.once("error", reject);
  });

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}/api/v1/villages`;

    // Test 1: Valid POST request.
    await t.test("creates a village using the mock", async () => {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name_ar: "بيت فوريك",
          name_en: "Beit Furik",
          governorate_id: 1,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 201);
      assert.equal(body.id, 1);
      assert.equal(body.name_ar, "بيت فوريك");
      assert.equal(createCalls, 1);
    });

    // Test 2: Invalid POST request.
    await t.test("rejects invalid village data", async () => {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name_ar: "",
          governorate_id: 1,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, "VALIDATION_ERROR");

      // The service must not be called again.
      assert.equal(createCalls, 1);
    });

    // Test 3: Existing GET remains available.
    await t.test("returns paginated 200 for GET", async () => {
      const response = await fetch(baseUrl, {
        method: "GET",
      });

      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).data, []);
    });
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});
