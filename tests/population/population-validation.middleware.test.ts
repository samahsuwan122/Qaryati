import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

import {
  validatePopulationCreateRequest,
  validatePopulationUpdateRequest,
} from "../../src/modules/population/middleware/population-validation.middleware";

test("Population validation middleware HTTP tests", async (t) => {
  const app = express();

  app.use(express.json());

  app.post("/test-population", validatePopulationCreateRequest, (_req, res) => {
    res.status(200).json({
      message: "Validation passed",
    });
  });

  app.patch(
    "/test-population",
    validatePopulationUpdateRequest,
    (_req, res) => {
      res.status(200).json({
        message: "Validation passed",
      });
    },
  );
  app.use(globalErrorHandler);

  const server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => {
      resolve(listener);
    });

    listener.once("error", reject);
  });

  try {
    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/test-population`;

    // CREATE TESTS

    await t.test("rejects invalid population data", async () => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          village_id: 1,
          population_count: -10,
          reference_date: 2025,
          source_id: 1,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.equal(body.error.message, "Invalid population data");
      assert.ok(
        body.error.details.includes(
          "population_count must be a non-negative integer.",
        ),
      );
    });

    await t.test("accepts valid population data", async () => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          village_id: 1,
          population_count: 5000,
          reference_date: 2025,
          source_id: 1,
          notes: "Population statistics",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.message, "Validation passed");
    });

    // UPDATE TESTS

    await t.test("rejects invalid population update", async () => {
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          population_count: -5,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.ok(
        body.error.details.includes(
          "population_count must be a non-negative integer.",
        ),
      );
    });

    await t.test("rejects an empty population update", async () => {
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.ok(
        body.error.details.includes("At least one field must be provided."),
      );
    });

    await t.test("accepts a valid population update", async () => {
      const response = await fetch(url, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          population_count: 6000,
          reference_date: 2025,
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
