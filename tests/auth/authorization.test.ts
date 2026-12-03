import assert from "node:assert/strict";
import { test } from "node:test";
import type { Response, NextFunction } from "express";
import { authorizeRoles } from "../../src/modules/users-auth/middleware/authorize-roles.middleware";
import type { AuthenticatedRequest } from "../../src/modules/users-auth/middleware/auth.middleware";
import type { UserRole } from "../../src/modules/users-auth/types/auth.types";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

function runAuthorization(
  role: UserRole | undefined,
  allowedRoles: UserRole[],
) {
  let statusCode: number | undefined;
  let responseBody: unknown;
  let nextCalled = false;

  const req = {
    ...(role ? { user: { id: "1", role } } : {}),
  } as AuthenticatedRequest;

  const res = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(body: unknown) {
      responseBody = body;
      return this;
    },
  } as Response;

  const next: NextFunction = (error) => {
    if (error) {
      globalErrorHandler(error, req, res, () => undefined);
      return;
    }
    nextCalled = true;
  };

  authorizeRoles(...allowedRoles)(req, res, next);

  return { statusCode, responseBody, nextCalled };
}

test("unauthenticated user receives 401", () => {
  const result = runAuthorization(undefined, ["admin"]);

  assert.equal(result.statusCode, 401);
  assert.deepEqual(result.responseBody, {
    status: "error",
    error: { code: "UNAUTHENTICATED", message: "Authentication is required.", details: null },
  });
  assert.equal(result.nextCalled, false);
});

test("viewer cannot access admin-only route", () => {
  const result = runAuthorization("viewer", ["admin"]);

  assert.equal(result.statusCode, 403);
  assert.equal((result.responseBody as { error: { code: string } }).error.code, "FORBIDDEN");
  assert.equal(result.nextCalled, false);
});

test("editor cannot access admin-only route", () => {
  const result = runAuthorization("editor", ["admin"]);

  assert.equal(result.statusCode, 403);
  assert.equal(result.nextCalled, false);
});

test("admin can access admin-only route", () => {
  const result = runAuthorization("admin", ["admin"]);

  assert.equal(result.statusCode, undefined);
  assert.equal(result.nextCalled, true);
});

test("editor can access editor route", () => {
  const result = runAuthorization("editor", ["editor"]);

  assert.equal(result.statusCode, undefined);
  assert.equal(result.nextCalled, true);
});
