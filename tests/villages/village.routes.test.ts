import test from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";

import { createVillageRouter } from "../../src/modules/villages/routes/village.routes";
import { authorization, userRepositoryFor } from "../helpers/auth-test";

test("Village route authentication, authorization, and trusted actor", async () => {
  const app = express();
  app.use(express.json());
  const receivedActors: number[] = [];
  let createCalls = 0;
  const prior = { node: process.env.NODE_ENV, deleteFlag: process.env.ENABLE_VILLAGE_DELETE_TEST };
  process.env.NODE_ENV = "development";
  process.env.ENABLE_VILLAGE_DELETE_TEST = "true";
  const create = async (input: { name_ar: string; governorate_id: number }, actorId: number) => {
    createCalls++;
    receivedActors.push(actorId);
    return { id: 1, ...input };
  };
  const list = async (query: { page: number; limit: number }) => ({ data: [], pagination: { ...query, total: 0, totalPages: 0 } });
  const router = createVillageRouter(
    userRepositoryFor(), create, list, async () => null,
    async (_id, _input, actorId) => { receivedActors.push(actorId); return { id: 1, name_ar: "Updated", governorate_id: 1 }; },
    async (_id, actorId) => { receivedActors.push(actorId); return "deleted"; },
  );
  if (prior.node === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prior.node;
  if (prior.deleteFlag === undefined) delete process.env.ENABLE_VILLAGE_DELETE_TEST; else process.env.ENABLE_VILLAGE_DELETE_TEST = prior.deleteFlag;
  app.use("/villages", router);

  const server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    listener.once("error", reject);
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/villages`;
  const body = JSON.stringify({ name_ar: "قرية", governorate_id: 1, actorId: 999 });
  const post = (headers: Record<string, string> = {}) => fetch(base, {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body,
  });
  try {
    assert.equal((await post()).status, 401);
    assert.equal((await post(authorization("viewer"))).status, 403);
    assert.equal((await post(authorization("editor"))).status, 403);
    const adminResponse = await post(authorization("admin"));
    assert.equal(adminResponse.status, 201);
    assert.deepEqual(receivedActors, [1]);
    assert.equal(createCalls, 1);

    assert.equal((await fetch(base, { headers: authorization("viewer") })).status, 200);
    assert.equal((await fetch(base)).status, 401);
    const patchFor = (role: "admin" | "editor" | "viewer") => fetch(`${base}/1`, {
      method: "PATCH", headers: { ...authorization(role), "Content-Type": "application/json" },
      body: JSON.stringify({ name_ar: "Updated" }),
    });
    assert.equal((await patchFor("viewer")).status, 403);
    assert.equal((await patchFor("editor")).status, 200);
    assert.equal((await patchFor("admin")).status, 200);
    const deleteFor = (role: "admin" | "editor" | "viewer") => fetch(`${base}/1`, {
      method: "DELETE", headers: authorization(role),
    });
    assert.equal((await deleteFor("viewer")).status, 403);
    assert.equal((await deleteFor("editor")).status, 403);
    assert.equal((await deleteFor("admin")).status, 204);
    assert.deepEqual(receivedActors, [1, 2, 1, 1]);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
