import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

import {
  validateCreateHistoricalEventRequest,
  validateUpdateHistoricalEventRequest,
  validateCreateHeritageItemRequest,
  validateUpdateHeritageItemRequest,
} from "../../src/modules/history-heritage/middleware/history-heritage-validation.middleware";

test("History and Heritage validation middleware HTTP tests", async (t) => {
  const app = express();

  app.use(express.json());

  app.post(
    "/test/historical-events",
    validateCreateHistoricalEventRequest,
    (_req, res) => {
      res.status(200).json({ message: "Validation passed" });
    },
  );

  app.patch(
    "/test/historical-events",
    validateUpdateHistoricalEventRequest,
    (_req, res) => {
      res.status(200).json({ message: "Validation passed" });
    },
  );
  app.post(
    "/test/heritage-items",
    validateCreateHeritageItemRequest,
    (_req, res) => {
      res.status(200).json({ message: "Validation passed" });
    },
  );

  app.patch(
    "/test/heritage-items",
    validateUpdateHeritageItemRequest,
    (_req, res) => {
      res.status(200).json({ message: "Validation passed" });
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
    const baseUrl = `http://127.0.0.1:${address.port}`;

    // HISTORICAL EVENT CREATE

    await t.test("rejects invalid historical event creation", async () => {
      const response = await fetch(`${baseUrl}/test/historical-events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village_id: 1,
          title: "",
          description: "Historical description",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.status, "error");
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.equal(body.error.message, "Validation failed");
      assert.ok(body.error.details.includes("title must be a non-empty string."));
    });

    await t.test("accepts valid historical event creation", async () => {
      const response = await fetch(`${baseUrl}/test/historical-events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village_id: 1,
          title: "Historical Event",
          description: "Historical event description",
          event_date: "1948-05-15",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.message, "Validation passed");
    });

    // HISTORICAL EVENT UPDATE

    await t.test("rejects invalid historical event update", async () => {
      const response = await fetch(`${baseUrl}/test/historical-events`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_date: "2025-02-30",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.status, "error");
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.ok(
        body.error.details.includes(
          "event_date must be a valid date in YYYY-MM-DD format.",
        ),
      );
    });

    await t.test("accepts valid historical event update", async () => {
      const response = await fetch(`${baseUrl}/test/historical-events`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_date: null,
          source_id: null,
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.message, "Validation passed");
    });

    // HERITAGE ITEM CREATE

    await t.test("rejects invalid heritage item creation", async () => {
      const response = await fetch(`${baseUrl}/test/heritage-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village_id: 1,
          name: "Traditional Embroidery",
          description: "Traditional Palestinian embroidery",
          category: "   ",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.status, "error");
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.ok(body.error.details.includes("category must be a non-empty string."));
    });

    await t.test("accepts valid heritage item creation", async () => {
      const response = await fetch(`${baseUrl}/test/heritage-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          village_id: 1,
          name: "Traditional Embroidery",
          description: "Traditional Palestinian embroidery",
          category: "Craft",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.message, "Validation passed");
    });

    // HERITAGE ITEM UPDATE

    await t.test("rejects invalid heritage item update", async () => {
      const response = await fetch(`${baseUrl}/test/heritage-items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "",
        }),
      });

      const body = await response.json();

      assert.equal(response.status, 400);
      assert.equal(body.status, "error");
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.ok(body.error.details.includes("name must be a non-empty string."));
    });

    await t.test("accepts valid heritage item update", async () => {
      const response = await fetch(`${baseUrl}/test/heritage-items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_id: null,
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
