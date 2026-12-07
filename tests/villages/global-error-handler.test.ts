import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import { z } from "zod";
import { AppError } from "../../src/shared/errors/AppError";
import { HttpError } from "../../src/shared/errors/http-error";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";
import { GeographyError } from "../../src/modules/villages/validators/geography.validator";
import { AuthenticationError } from "../../src/modules/users-auth/services/auth.service";
import { notFoundHandler } from "../../src/shared/middleware/errorHandler";

const expected = (code: string, message: string, details: unknown = null) => ({
  status: "error",
  error: { code, message, details },
});

test("global error handler returns the ADR-0103 envelope for application errors", async () => {
  const app = express();
  app.use(express.json({ limit: "16b" }));
  app.get("/app", () => { throw new AppError(422, "VALIDATION_ERROR", "Rejected", [{ field: "name", message: "Required" }]); });
  app.get("/unsafe-app", () => { throw new AppError(400, "BAD_REQUEST", "Rejected", { sql: "select secret" }); });
  app.get("/unsafe-validation", () => { throw new AppError(400, "VALIDATION_ERROR", "Rejected", [{ field: "password", message: "Invalid", sql: "select secret" }]); });
  app.get("/geography", () => { throw new GeographyError(409, "CONFLICT", "Duplicate relation"); });
  app.get("/legacy", () => { throw new HttpError(418, "Legacy failure"); });
  app.get("/missing-area", () => { throw new HttpError(400, "Administrative area does not exist."); });
  app.get("/auth", () => { throw new AuthenticationError(); });
  app.get("/users", () => { throw new AppError(409, "CONFLICT", "Email already exists"); });
  app.post("/parser", (_req, res) => { res.status(204).end(); });
  app.get("/prisma-p2002", () => { throw { code: "P2002", meta: { target: "secret_column" } }; });
  app.get("/prisma-p2003", () => { throw { code: "P2003", message: "database internals" }; });
  app.get("/prisma-p2025", () => { throw { code: "P2025", message: "database internals" }; });
  app.get("/zod", () => { z.object({ name: z.string() }).parse({ name: 3 }); });
  app.get("/zod-unknown", () => {
    z.strictObject({ name: z.string() }).parse({ name: "valid", "private-token-value": "secret" });
  });
  const parserCases = [
    ["charset.unsupported", 415, "UNSUPPORTED_CHARSET", "Request character set is not supported."],
    ["encoding.unsupported", 415, "UNSUPPORTED_CONTENT_ENCODING", "Request content encoding is not supported."],
    ["request.aborted", 400, "REQUEST_ABORTED", "Request body was not received completely."],
    ["request.size.invalid", 400, "INVALID_CONTENT_LENGTH", "Request body size does not match Content-Length."],
    ["entity.verify.failed", 403, "INVALID_BODY", "Request body verification failed."],
    ["parameters.too.many", 413, "TOO_MANY_PARAMETERS", "Request contains too many parameters."],
  ] as const;
  for (const [type] of parserCases) {
    app.get(`/parser-${type}`, () => {
      throw Object.assign(new Error("private parser detail"), { type, status: 599, body: "secret body" });
    });
  }
  app.get("/parser-unknown", () => {
    throw Object.assign(new Error("private parser detail"), { type: "unknown.parser.error", status: 418 });
  });
  app.get("/unexpected", () => { throw new Error("secret sql and stack detail"); });
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  const originalError = console.error;
  console.error = () => undefined;
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const check = async (path: string, status: number, body: unknown) => {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, status, path);
    assert.deepEqual(await response.json(), body, path);
  };

  try {
    await check("/app", 422, expected("VALIDATION_ERROR", "Rejected", [{ field: "name", message: "Required" }]));
    await check("/unsafe-app", 400, expected("BAD_REQUEST", "Rejected"));
    await check("/unsafe-validation", 400, expected("VALIDATION_ERROR", "Rejected", [{ field: "password", message: "Invalid" }]));
    await check("/geography", 409, expected("CONFLICT", "Duplicate relation"));
    await check("/legacy", 418, expected("HTTP_ERROR", "Legacy failure"));
    await check("/missing-area", 400, expected("HTTP_ERROR", "Administrative area does not exist."));
    await check("/auth", 401, expected("INVALID_CREDENTIALS", "Invalid email or password."));
    await check("/users", 409, expected("CONFLICT", "Email already exists"));
    await check("/prisma-p2002", 409, expected("CONFLICT", "Record already exists."));
    await check("/prisma-p2003", 409, expected("INVALID_REFERENCE", "Referenced record is missing or still in use."));
    await check("/prisma-p2025", 404, expected("NOT_FOUND", "Record not found."));
    const zodResponse = await fetch(`${base}/zod`);
    assert.equal(zodResponse.status, 400);
    assert.deepEqual(await zodResponse.json(), expected("VALIDATION_ERROR", "Invalid request data", [
      { field: "name", message: "Invalid input: expected string, received number" },
    ]));
    await check("/missing", 404, expected("ROUTE_NOT_FOUND", "Route GET /missing not found"));
    await check("/unexpected", 500, expected("INTERNAL_ERROR", "Internal server error."));
    await check("/zod-unknown", 400, expected("VALIDATION_ERROR", "Invalid request data", [
      { field: "body", message: "Request contains unsupported fields." },
    ]));
    for (const [type, status, code, message] of parserCases) {
      await check(`/parser-${type}`, status, expected(code, message));
    }
    await check("/parser-unknown", 500, expected("INTERNAL_ERROR", "Internal server error."));

    const malformed = await fetch(`${base}/parser`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid",
    });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await malformed.json(), expected("VALIDATION_ERROR", "Invalid JSON body."));
    const oversized = await fetch(`${base}/parser`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ exceeds: "the configured limit" }),
    });
    assert.equal(oversized.status, 413);
    assert.deepEqual(await oversized.json(), expected("PAYLOAD_TOO_LARGE", "JSON body exceeds the request size limit."));
  } finally {
    console.error = originalError;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("global error handler forwards errors after a response has started", () => {
  let forwarded: unknown;
  let sent = false;
  const response = {
    headersSent: true,
    status() { sent = true; return this; },
    json() { sent = true; return this; },
  };
  globalErrorHandler(new Error("late failure"), {} as never, response as never, (error) => { forwarded = error; });
  assert.equal(sent, false);
  assert.ok(forwarded instanceof Error);
});
