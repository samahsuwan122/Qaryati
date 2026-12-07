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
}));

vi.mock("../../src/modules/facilities/facilities.service", () => ({
  facilitiesService: mocks,
}));

import { createFacilitiesRouter } from "../../src/modules/facilities/facilities.routes";
import { userRepositoryFor, authorization } from "../helpers/auth-test";

const sample = {
  id: 1,
  village_id: 3,
  name: "Community School",
  facility_type: "school",
  latitude: 32.2,
  longitude: 35.3,
};

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(createFacilitiesRouter(userRepositoryFor()));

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
  mocks.update.mockResolvedValue({ ...sample, name: "Updated Facility" });
  mocks.remove.mockResolvedValue(undefined);
});

describe("Facilities API routes", () => {
  it("requires authentication for all routes", async () => {
    const requests = [
      fetch(`${baseUrl}/villages/3/facilities`),
      fetch(`${baseUrl}/facilities/1`),
      fetch(`${baseUrl}/villages/3/facilities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Community School",
          facility_type: "school",
        }),
      }),
      fetch(`${baseUrl}/facilities/1`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Updated Facility" }),
      }),
      fetch(`${baseUrl}/facilities/1`, { method: "DELETE" }),
    ];

    const responses = await Promise.all(requests);
    expect(responses.map(response => response.status)).toEqual([
      401, 401, 401, 401, 401,
    ]);

    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.getById).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("allows authenticated users to read facility records", async () => {
    const listResponse = await fetch(
      `${baseUrl}/villages/3/facilities`,
      { headers: authorization("viewer") },
    );

    expect(listResponse.status).toBe(200);
    expect(await listResponse.json()).toMatchObject({
      status: "success",
      data: [sample],
    });

    const itemResponse = await fetch(`${baseUrl}/facilities/1`, {
      headers: authorization("editor"),
    });

    expect(itemResponse.status).toBe(200);
    expect(await itemResponse.json()).toMatchObject({
      status: "success",
      data: sample,
    });

    expect(mocks.list).toHaveBeenCalledOnce();
    expect(mocks.getById).toHaveBeenCalledWith(1);
  });

  it("allows only admins to create facility records", async () => {
    const body = {
      name: "Community School",
      facility_type: "school",
      latitude: 32.2,
      longitude: 35.3,
    };

    for (const role of ["viewer", "editor"] as const) {
      const response = await fetch(`${baseUrl}/villages/3/facilities`, {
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

    const response = await fetch(`${baseUrl}/villages/3/facilities`, {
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
    const body = { name: "Updated Facility" };

    const viewerResponse = await fetch(`${baseUrl}/facilities/1`, {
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
      const response = await fetch(`${baseUrl}/facilities/1`, {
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
        data: { name: "Updated Facility" },
      });
    }

    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenCalledWith(1, body);
  });

  it("allows only admins to delete facility records", async () => {
    for (const role of ["viewer", "editor"] as const) {
      const response = await fetch(`${baseUrl}/facilities/1`, {
        method: "DELETE",
        headers: authorization(role),
      });

      expect(response.status).toBe(403);
    }

    expect(mocks.remove).not.toHaveBeenCalled();

    const response = await fetch(`${baseUrl}/facilities/1`, {
      method: "DELETE",
      headers: authorization("admin"),
    });

    expect(response.status).toBe(204);
    expect(mocks.remove).toHaveBeenCalledWith(1);
  });

  it("rejects invalid parameters and facility data", async () => {
    const invalidId = await fetch(`${baseUrl}/facilities/abc`, {
      headers: authorization("viewer"),
    });
    expect(invalidId.status).toBe(500);

    const invalidCoordinates = await fetch(`${baseUrl}/villages/3/facilities`, {
      method: "POST",
      headers: {
        ...authorization("admin"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "Community School",
        facility_type: "school",
        latitude: 32.2,
      }),
    });
    expect(invalidCoordinates.status).toBe(500);

    const emptyUpdate = await fetch(`${baseUrl}/facilities/1`, {
      method: "PATCH",
      headers: {
        ...authorization("admin"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    });
    expect(emptyUpdate.status).toBe(500);

    const incompleteUpdateCoordinates = await fetch(`${baseUrl}/facilities/1`, {
      method: "PATCH",
      headers: {
        ...authorization("admin"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ latitude: 32.2 }),
    });
    expect(incompleteUpdateCoordinates.status).toBe(500);

    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
