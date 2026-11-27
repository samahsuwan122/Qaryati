import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";

import { makeCreateVillageController } from "../../src/modules/villages/controllers/village.controller";

import { validateVillageCreateRequest } from "../../src/modules/villages/middleware/village-validation.middleware";

test("Village Controller HTTP tests", async (t) => {
  const app = express();

  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: "7", role: "admin" };
    next();
  });

  // Track how many times the mock service is called.
  let createCalls = 0;

  // Mock service: returns a fake village.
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

  // Route used only for testing.
  app.post(
    "/test-villages",
    validateVillageCreateRequest,
    makeCreateVillageController(mockCreateVillage),
  );

  // Mock service that simulates a failure.
  app.post(
    "/test-villages-error",
    validateVillageCreateRequest,
    makeCreateVillageController(async () => {
      throw new Error("Mock service failure");
    }),
  );

  // Temporary error handler for testing.
  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: error.message,
      },
    });
  });

  const server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => {
      resolve(listener);
    });

    listener.once("error", reject);
  });

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // Test 1: Valid village creation.
    await t.test("returns 201 for valid data", async () => {
      const response = await fetch(`${baseUrl}/test-villages`, {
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
      assert.equal(body.data.id, 1);
      assert.equal(body.data.name_ar, "بيت فوريك");
      assert.equal(createCalls, 1);
    });

    // Test 2: Invalid data must not reach the service.
    await t.test("returns 400 for invalid data", async () => {
      const response = await fetch(`${baseUrl}/test-villages`, {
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
      assert.equal(createCalls, 1);
    });

    // Test 3: Service errors are forwarded.
    await t.test("forwards service errors", async () => {
      const response = await fetch(`${baseUrl}/test-villages-error`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name_ar: "بيت فوريك",
          governorate_id: 1,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 500);
      assert.equal(body.error.code, "INTERNAL_ERROR");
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
