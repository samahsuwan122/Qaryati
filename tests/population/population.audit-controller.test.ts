import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Response } from "express";

import {
  makeCreatePopulationRecordController,
  makeUpdatePopulationRecordController,
} from "../../src/modules/population/controllers/population.controller";
import type { AuthenticatedRequest } from "../../src/modules/users-auth/middleware/auth.middleware";
import type { PopulationRecordResponseDto } from "../../src/modules/population/dto/population.dto";

const responseRecord: PopulationRecordResponseDto = {
  id: 8,
  village_id: 3,
  population_count: 1200,
  reference_date: 2024,
  source_id: 4,
};

function createResponseCapture() {
  const capture: { status?: number; body?: unknown } = {};
  const response = {
    status(status: number) {
      capture.status = status;
      return response;
    },
    json(body: unknown) {
      capture.body = body;
      return response;
    },
  } as unknown as Response;

  return { capture, response };
}

function createRequest(
  body: Record<string, unknown>,
  id?: string,
  user?: AuthenticatedRequest["user"],
): AuthenticatedRequest {
  return {
    body,
    params: id === undefined ? {} : { id },
    user,
  } as AuthenticatedRequest;
}

test("population CREATE uses the authenticated actor instead of request metadata", async () => {
  let receivedActorId: number | undefined;
  const controller = makeCreatePopulationRecordController(async (_input, actorId) => {
    receivedActorId = actorId;
    return responseRecord;
  });
  const { capture, response } = createResponseCapture();
  const errors: unknown[] = [];
  const next: NextFunction = (error) => {
    if (error !== undefined) errors.push(error);
  };

  await controller(
    createRequest(
      {
        village_id: 3,
        population_count: 1200,
        reference_date: 2024,
        source_id: 4,
        actorId: 999,
      },
      undefined,
      { id: "42", role: "admin" },
    ),
    response,
    next,
  );

  assert.equal(receivedActorId, 42);
  assert.equal(capture.status, 201);
  assert.deepEqual(capture.body, responseRecord);
  assert.deepEqual(errors, []);
});

test("population UPDATE uses the authenticated actor and rejects missing context", async () => {
  let receivedActorId: number | undefined;
  let calls = 0;
  const controller = makeUpdatePopulationRecordController(async (_id, _input, actorId) => {
    calls += 1;
    receivedActorId = actorId;
    return responseRecord;
  });
  const { capture, response } = createResponseCapture();
  const errors: unknown[] = [];
  const next: NextFunction = (error) => {
    if (error !== undefined) errors.push(error);
  };

  await controller(
    createRequest(
      { population_count: 1500, actorId: 999 },
      "8",
      { id: "42", role: "editor" },
    ),
    response,
    next,
  );

  assert.equal(receivedActorId, 42);
  assert.equal(capture.status, 200);
  assert.deepEqual(capture.body, responseRecord);
  assert.deepEqual(errors, []);

  const missingActorResponse = createResponseCapture();
  await controller(
    createRequest({ population_count: 1600 }, "8"),
    missingActorResponse.response,
    next,
  );

  assert.equal(calls, 1);
  assert.equal(errors.length, 1);
  assert.equal((errors[0] as { statusCode?: number }).statusCode, 401);
});
