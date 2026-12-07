import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  summaryByType: vi.fn(),
}));

vi.mock("../../src/modules/agriculture/agriculture.service", () => ({
  agricultureService: mocks,
}));

import { createAgricultureRouter } from "../../src/modules/agriculture/agriculture.routes";
import { userRepositoryFor, authorization } from "../helpers/auth-test";

const sample = {
  id: 1,
  village_id: 3,
  activity_name: "Olives",
  activity_type: "crop",
};

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(createAgricultureRouter(userRepositoryFor()));

  server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    listener.once("error", reject);
  });

  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});

beforeEach(() => {
  vi.resetAllMocks();

  mocks.list.mockResolvedValue({
    items: [sample],
    meta: { page: 1, limit: 10, total: 1, total_pages: 1 },
  });
  mocks.getById.mockResolvedValue(sample);
  mocks.create.mockResolvedValue(sample);
  mocks.update.mockResolvedValue({ ...sample, activity_name: "Updated" });
  mocks.remove.mockResolvedValue(undefined);
  mocks.summaryByType.mockResolvedValue([
    { activity_type: "crop", total: 1 },
  ]);
});

describe("Agriculture API routes", () => {
  it("requires authentication for all routes", async () => {
    const requests = [
      fetch(`${baseUrl}/villages/3/agriculture`),
      fetch(`${baseUrl}/agriculture/1`),
      fetch(`${baseUrl}/villages/3/agriculture/summary`),
      fetch(`${baseUrl}/villages/3/agriculture`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_name: "Olives",
          activity_type: "crop",
        }),
      }),
      fetch(`${baseUrl}/agriculture/1`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activity_name: "Updated" }),
      }),
      fetch(`${baseUrl}/agriculture/1`, { method: "DELETE" }),
    ];

    const responses = await Promise.all(requests);
    expect(responses.map(response => response.status)).toEqual([
      401, 401, 401, 401, 401, 401,
    ]);

    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.getById).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.summaryByType).not.toHaveBeenCalled();
  });

  it("allows authenticated users to read agriculture records", async () => {
    const listResponse = await fetch(
      `${baseUrl}/villages/3/agriculture`,
      { headers: authorization("viewer") },
    );
    expect(listResponse.status).toBe(200);
    expect(await listResponse.json()).toMatchObject({
      status: "success",
      data: [sample],
    });

    const itemResponse = await fetch(`${baseUrl}/agriculture/1`, {
      headers: authorization("editor"),
    });
    expect(itemResponse.status).toBe(200);
    expect(await itemResponse.json()).toMatchObject({
      status: "success",
      data: sample,
    });

    const summaryResponse = await fetch(
      `${baseUrl}/villages/3/agriculture/summary`,
      { headers: authorization("admin") },
    );
    expect(summaryResponse.status).toBe(200);
    expect(await summaryResponse.json()).toMatchObject({
      status: "success",
      data: [{ activity_type: "crop", total: 1 }],
    });

    expect(mocks.list).toHaveBeenCalledOnce();
    expect(mocks.getById).toHaveBeenCalledWith(1);
    expect(mocks.summaryByType).toHaveBeenCalledWith(3);
  });

  it("allows only admins to create agriculture records", async () => {
    const body = {
      activity_name: "Olives",
      activity_type: "crop",
    };

    for (const role of ["viewer", "editor"] as const) {
      const response = await fetch(`${baseUrl}/villages/3/agriculture`, {
        method: "POST",
        headers: {
          ...authorization(role),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      expect(response.status).toBe(403);
    }

    expect(mocks.create).not.toHaveBeenCalled();

    const response = await fetch(`${baseUrl}/villages/3/agriculture`, {
      method: "POST",
      headers: {
        ...authorization("admin"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      status: "success",
      data: sample,
    });
    expect(mocks.create).toHaveBeenCalledWith(3, body);
  });

  it("allows admins and editors to update, but rejects viewers", async () => {
    const body = { activity_name: "Updated" };

    const viewerResponse = await fetch(`${baseUrl}/agriculture/1`, {
      method: "PATCH",
      headers: {
        ...authorization("viewer"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    expect(viewerResponse.status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();

    for (const role of ["editor", "admin"] as const) {
      const response = await fetch(`${baseUrl}/agriculture/1`, {
        method: "PATCH",
        headers: {
          ...authorization(role),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        status: "success",
        data: { activity_name: "Updated" },
      });
    }

    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenCalledWith(1, body);
  });

  it("allows only admins to delete agriculture records", async () => {
    for (const role of ["viewer", "editor"] as const) {
      const response = await fetch(`${baseUrl}/agriculture/1`, {
        method: "DELETE",
        headers: authorization(role),
      });

      expect(response.status).toBe(403);
    }

    expect(mocks.remove).not.toHaveBeenCalled();

    const response = await fetch(`${baseUrl}/agriculture/1`, {
      method: "DELETE",
      headers: authorization("admin"),
    });

    expect(response.status).toBe(204);
    expect(mocks.remove).toHaveBeenCalledWith(1);
  });

  it("rejects invalid route parameters and request bodies", async () => {
    const invalidVillage = await fetch(
      `${baseUrl}/villages/0/agriculture`,
      { headers: authorization("viewer") },
    );
    expect(invalidVillage.status).toBe(500);

    const invalidId = await fetch(`${baseUrl}/agriculture/abc`, {
      headers: authorization("viewer"),
    });
    expect(invalidId.status).toBe(500);

    const invalidBody = await fetch(`${baseUrl}/villages/3/agriculture`, {
      method: "POST",
      headers: {
        ...authorization("admin"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        activity_name: "O",
        activity_type: "unknown",
      }),
    });
    expect(invalidBody.status).toBe(500);

    expect(mocks.create).not.toHaveBeenCalled();
  });
});

