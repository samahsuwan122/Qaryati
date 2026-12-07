export type ImportedCredential = {
  exported_user_id: number;
  email: string;
  temporary_password: string;
};

export type AuthImportTransactionResult<T> = {
  report: T;
  credentials: ImportedCredential[];
};

export async function runAuthImportTransaction<T>(
  transaction: () => Promise<AuthImportTransactionResult<T>>,
  writeCredentials: (credentials: ImportedCredential[]) => Promise<void>,
): Promise<AuthImportTransactionResult<T>> {
  const committed = await transaction();
  if (committed.credentials.length > 0) await writeCredentials(committed.credentials);
  return committed;
}
