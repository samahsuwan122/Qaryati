import { describe, expect, it, vi } from "vitest";

import { runAuthImportTransaction, type ImportedCredential } from "./auth-import-transaction";

const credentials: ImportedCredential[] = [{
  exported_user_id: 7,
  email: "test@example.invalid",
  temporary_password: "test-only-password",
}];

describe("runAuthImportTransaction", () => {
  it("writes credentials only after the transaction resolves successfully", async () => {
    const events: string[] = [];
    const transaction = vi.fn(async () => {
      events.push("committed");
      return { report: { usersCreated: 1 }, credentials };
    });
    const writeCredentials = vi.fn(async () => {
      events.push("credentials-written");
    });

    const result = await runAuthImportTransaction(transaction, writeCredentials);

    expect(result.report).toEqual({ usersCreated: 1 });
    expect(events).toEqual(["committed", "credentials-written"]);
    expect(writeCredentials).toHaveBeenCalledOnce();
    expect(writeCredentials).toHaveBeenCalledWith(credentials);
  });

  it("does not write credentials when the transaction rejects", async () => {
    const failure = new Error("synthetic transaction failure");
    const transaction = vi.fn(async () => {
      throw failure;
    });
    const writeCredentials = vi.fn(async () => {});

    await expect(runAuthImportTransaction(transaction, writeCredentials)).rejects.toBe(failure);
    expect(writeCredentials).not.toHaveBeenCalled();
  });

  it("does not create a credentials file when there are no new users", async () => {
    const transaction = vi.fn(async () => ({ report: { usersCreated: 0 }, credentials: [] }));
    const writeCredentials = vi.fn(async () => {});

    await runAuthImportTransaction(transaction, writeCredentials);

    expect(writeCredentials).not.toHaveBeenCalled();
  });
});
