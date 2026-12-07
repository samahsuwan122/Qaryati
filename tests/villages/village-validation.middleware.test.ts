import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

import { validateVillageCreateRequest } from "../../src/modules/villages/middleware/village-validation.middleware";

test("Village validation middleware HTTP tests", async (t) => {
  const app = express();

  app.use(express.json());

  // Temporary route used only for testing
  app.post("/test-villages", validateVillageCreateRequest, (_req, res) => {
    res.status(200).json({
      message: "Validation passed",
    });
  });
  app.use(globalErrorHandler);

  // Start an isolated test server
  const server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => {
      resolve(listener);
    });

    listener.once("error", reject);
  });

  try {
    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/test-villages`;

    // Test 1: Invalid request
    await t.test("rejects invalid village data", async () => {
      const response = await fetch(url, {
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
    });

    // Test 2: Valid request
    await t.test("accepts valid village data", async () => {
      const response = await fetch(url, {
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

      assert.equal(response.status, 200);
      assert.equal(body.message, "Validation passed");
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
