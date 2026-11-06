
import type { UserRole } from "../types/auth.types";

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export function validateCreateUserRequest(
  body: unknown
): { data?: CreateUserInput; errors: string[] } {
  const errors: string[] = [];

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body)
  ) {
    return { errors: ["Request body must be an object."] };
  }

  const input = body as Record<string, unknown>;

  const name =
    typeof input.name === "string" ? input.name.trim() : "";

  const email =
    typeof input.email === "string"
      ? input.email.trim().toLowerCase()
      : "";

  const password = input.password;
  const role = input.role;

  if (name.length < 2 || name.length > 100) {
    errors.push("Name must contain 2 to 100 characters.");
  }

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.push("A valid email is required.");
  }

  if (
    typeof password !== "string" ||
    password.length < 12 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    errors.push(
      "Password must be at least 12 characters and at most 72 UTF-8 bytes."
    );
  }

  if (
    role !== "admin" &&
    role !== "editor" &&
    role !== "viewer"
  ) {
    errors.push("Role must be admin, editor, or viewer.");
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    errors: [],
    data: {
      name,
      email,
      password: password as string,
      role: role as UserRole,
    },
  };
}
