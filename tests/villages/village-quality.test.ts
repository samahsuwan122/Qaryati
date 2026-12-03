import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import { validateCreateVillage } from "../../src/modules/villages/validators/village.validator";
import { validateUpdateVillage } from "../../src/modules/villages/validators/village-update.validator";
import { createVillageRouter } from "../../src/modules/villages/routes/village.routes";
import { createGeographyRouter } from "../../src/modules/villages/routes/geography.routes";
import type { GeographyService } from "../../src/modules/villages/services/geography.service";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";
import { authorization, userRepositoryFor } from "../helpers/auth-test";

test("village input rejects unsupported fields, nulls and overflowing references", () => {
  const valid = { name_ar: "  قرية اختبار أ  ", governorate_id: 1 };
  for (const body of [
    null,
    [],
    {},
    { ...valid, source_id: 1 },
    { ...valid, administrative_area_id: 1 },
    { ...valid, governorate_id: 2147483648 },
    { ...valid, governorate_id: Number.MAX_SAFE_INTEGER + 1 },
    { ...valid, name_en: null },
    { ...valid, latitude: null },
  ]) {
    assert.equal(validateCreateVillage(body).valid, false);
  }
  assert.ok(
    validateCreateVillage({
      ...valid,
      latitude: 0,
      longitude: 0,
      elevation: -430,
      land_area: 0,
    }).valid,
  );
  assert.ok(
    validateCreateVillage({ ...valid, governorate_id: 2147483647 }).valid,
  );
  for (const body of [
    {},
    { governorate_id: 2147483648 },
    { id: 1 },
    { source_id: 1 },
    { name_ar: "\u00a0 " },
    { notes: "x" },
    { elevation: 2147483648 },
  ]) {
    assert.equal(validateUpdateVillage(body).valid, false);
  }
});

test("HTTP rejects overflowing IDs before services and preserves pagination contracts", async () => {
  const app = express();
  app.use(express.json());
  const calls: unknown[] = [];
  app.use(
    "/villages",
    createVillageRouter(
      userRepositoryFor(),
      async (input) => ({ id: 1, ...input }),
      async (query) => {
        calls.push(query);
        return {
          data: [],
          pagination: {
            page: query.page,
            limit: query.limit,
            total: 0,
            totalPages: 0,
          },
        };
      },
      async (id) => {
        calls.push(id);
        return null;
      },
      async (id) => {
        calls.push(id);
        return null;
      },
      async () => "not_found",
    ),
  );
  app.use(globalErrorHandler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/villages`;
  try {
    for (const id of [
      "2147483648",
      "9007199254740992",
      "0",
      "-1",
      "1.5",
      "x",
    ]) {
      assert.equal(
        (await fetch(`${base}/${id}`, { headers: authorization("viewer") }))
          .status,
        400,
      );
      assert.equal(
        (
          await fetch(`${base}/${id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...authorization("editor"),
            },
            body: '{"name_ar":"x"}',
          })
        ).status,
        400,
      );
    }
    for (const query of [
      "page=0",
      "page=01",
      "page=1.5",
      "limit=101",
      "page=2147483647&limit=100",
      "governorate_id=2147483648",
      "sort=source_id",
      "order=ASC",
      "search=a&search=b",
    ])
      assert.equal(
        (await fetch(`${base}?${query}`, { headers: authorization("viewer") }))
          .status,
        400,
      );
    assert.deepEqual(calls, []);
    const response = await fetch(`${base}?search=%20%20&page=2&limit=100`, {
      headers: authorization("viewer"),
    });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).pagination, {
      page: 2,
      limit: 100,
      total: 0,
      totalPages: 0,
    });
    assert.deepEqual(calls, [
      { sort: "id", order: "asc", page: 2, limit: 100 },
    ]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("all conditional write routes are absent in production even with test flags", async () => {
  const previous = {
    node: process.env.NODE_ENV,
    deletion: process.env.ENABLE_VILLAGE_DELETE_TEST,
  };
  const app = express();
  try {
    process.env.NODE_ENV = "production";
    process.env.ENABLE_VILLAGE_DELETE_TEST = "true";
    app.use(
      "/api/v1",
      createGeographyRouter(userRepositoryFor(), {} as GeographyService, true),
    );
    app.use(
      "/api/v1/villages",
      createVillageRouter(
        userRepositoryFor(),
        async (input) => ({ id: 1, ...input }),
        async (q) => ({
          data: [],
          pagination: { ...q, total: 0, totalPages: 0 },
        }),
        async () => null,
        async () => null,
        async () => "deleted",
      ),
    );
  } finally {
    if (previous.node === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous.node;
    if (previous.deletion === undefined)
      delete process.env.ENABLE_VILLAGE_DELETE_TEST;
    else process.env.ENABLE_VILLAGE_DELETE_TEST = previous.deletion;
  }
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/villages/1`;
  try {
    for (const collection of ["names", "neighbors"]) {
      assert.equal(
        (
          await fetch(`${base}/${collection}`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...authorization("admin"),
            },
          })
        ).status,
        404,
      );
      for (const method of ["PATCH", "DELETE"])
        assert.equal(
          (
            await fetch(`${base}/${collection}/1`, {
              method,
              headers: authorization("admin"),
            })
          ).status,
          404,
        );
    }
    assert.equal(
      (await fetch(base, { method: "DELETE", headers: authorization("admin") }))
        .status,
      404,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("malformed and oversized JSON produce safe structured client errors", async () => {
  const app = express();
  app.use(express.json());
  app.post("/input", (_req, res) => res.json({ ok: true }));
  app.use(globalErrorHandler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/input`;
  try {
    for (const [body, status, code] of [
      ["{", 400, "VALIDATION_ERROR"],
      [JSON.stringify({ value: "x".repeat(103000) }), 413, "PAYLOAD_TOO_LARGE"],
    ] as const) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      assert.equal(response.status, status);
      assert.equal((await response.json()).error.code, code);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("unexpected service failures are logged but never returned as database details", async (t) => {
  const diagnostic = new Error("Synthetic internal database diagnostic");
  const logged = t.mock.method(console, "error", () => {});
  const app = express();
  app.use(
    "/api/v1",
    createGeographyRouter(userRepositoryFor(), {
      governorates: async () => {
        throw diagnostic;
      },
    } as unknown as GeographyService),
  );
  app.use(globalErrorHandler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  try {
    const response = await fetch(
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/governorates`,
      { headers: authorization("viewer") },
    );
    assert.equal(response.status, 500);
    const body = await response.json();
    assert.deepEqual(body, {
      status: "error",
      error: {
        code: "INTERNAL_ERROR",
        message: "Internal server error.",
        details: null,
      },
    });
    assert.equal(logged.mock.calls.length, 1);
    assert.equal(logged.mock.calls[0].arguments[1].error, diagnostic);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
