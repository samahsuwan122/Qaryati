import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";

const mocks = vi.hoisted(() => ({
  geocode: vi.fn(),
}));

vi.mock("../../src/modules/integrations/index", () => ({
  geocodingService: mocks,
}));

import { createIntegrationsRouter } from "../../src/modules/integrations/integrations.routes";
import { userRepositoryFor, authorization } from "../helpers/auth-test";

const sample = {
  latitude: 32.2211,
  longitude: 35.2544,
  displayName: "Nablus, West Bank",
};

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use(createIntegrationsRouter(userRepositoryFor()));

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
  mocks.geocode.mockResolvedValue(sample);
});

describe("Geocoding API routes", () => {
  it("requires authentication", async () => {
    const response = await fetch(
      `${baseUrl}/geocoding/search?q=Nablus`,
    );

    expect(response.status).toBe(401);
    expect(mocks.geocode).not.toHaveBeenCalled();
  });

  it("allows authenticated users to search for a location", async () => {
    const response = await fetch(
      `${baseUrl}/geocoding/search?q=Nablus`,
      { headers: authorization("viewer") },
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "success",
      data: sample,
    });
    expect(mocks.geocode).toHaveBeenCalledWith("Nablus");
  });

  it("trims the search query before calling the service", async () => {
    const response = await fetch(
      `${baseUrl}/geocoding/search?q=%20Nablus%20`,
      { headers: authorization("editor") },
    );

    expect(response.status).toBe(200);
    expect(mocks.geocode).toHaveBeenCalledWith("Nablus");
  });

  it("returns not found when no location matches", async () => {
    mocks.geocode.mockResolvedValue(null);

    const response = await fetch(
      `${baseUrl}/geocoding/search?q=UnknownPlace`,
      { headers: authorization("viewer") },
    );

    expect(response.status).toBe(404);
    expect(mocks.geocode).toHaveBeenCalledWith("UnknownPlace");
  });

  it("rejects a missing search query", async () => {
    const response = await fetch(
      `${baseUrl}/geocoding/search`,
      { headers: authorization("viewer") },
    );

    expect(response.status).toBe(500);
    expect(mocks.geocode).not.toHaveBeenCalled();
  });

  it("rejects a search query shorter than two characters", async () => {
    const response = await fetch(
      `${baseUrl}/geocoding/search?q=A`,
      { headers: authorization("viewer") },
    );

    expect(response.status).toBe(500);
    expect(mocks.geocode).not.toHaveBeenCalled();
  });
});
