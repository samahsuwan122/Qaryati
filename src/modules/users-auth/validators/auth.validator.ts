
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateRegisterRequest(body: unknown): string[] {
  const errors: string[] = [];

  if (!isObject(body)) {
    return ["Request body must be an object."];
  }

  if (typeof body.email !== "string" || !isValidEmail(body.email.trim())) {
    errors.push("A valid email is required.");
  }

  if (typeof body.password !== "string" || body.password.length < 8) {
    errors.push("Password must be at least 8 characters long.");
  }

  return errors;
}

export function validateLoginRequest(body: unknown): string[] {
  const errors: string[] = [];

  if (!isObject(body)) {
    return ["Request body must be an object."];
  }

  if (typeof body.email !== "string" || !isValidEmail(body.email.trim())) {
    errors.push("A valid email is required.");
  }

  if (typeof body.password !== "string" || body.password.length === 0) {
    errors.push("Password is required.");
  }

  return errors;
}
