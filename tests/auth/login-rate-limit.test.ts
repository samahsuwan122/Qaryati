
import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import type { AddressInfo } from "node:net";

import { loginRateLimiter } from "../../src/modules/users-auth/middleware/login-rate-limit.middleware";
import { globalErrorHandler } from "../../src/shared/errors/global-error-handler";

test("Login rate limiting blocks excessive requests", async () => {
  const app = express();

  app.post("/login", loginRateLimiter, (_req, res) => {
    res.status(200).json({ status: "success" });
  });
  app.use(globalErrorHandler);

  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise<void>((resolve, reject) => {
      if (server.listening) {
        resolve();
        return;
      }

      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address() as AddressInfo;
    const url = `http://127.0.0.1:${address.port}/login`;

    for (let attempt = 1; attempt <= 5; attempt++) {
      const response = await fetch(url, { method: "POST" });

      assert.equal(
        response.status,
        200,
        `Attempt ${attempt} should be allowed.`
      );
    }

    const blockedResponse = await fetch(url, { method: "POST" });

    assert.equal(blockedResponse.status, 429);

    const body = await blockedResponse.json() as { status: string; error: { code: string; details: unknown } };
    assert.equal(body.status, "error");
    assert.equal(body.error.code, "RATE_LIMITED");
    assert.equal(body.error.details, null);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});
