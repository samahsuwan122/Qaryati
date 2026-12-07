import "dotenv/config";

import jwt, { type JwtPayload as JwtLibraryPayload } from "jsonwebtoken";
import type { UserRole } from "../types/auth.types";

const ACCESS_TOKEN_EXPIRES_IN = "15m";

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters.");
  }

  return secret;
}

function isUserRole(value: unknown): value is UserRole {
  return value === "admin" || value === "editor" || value === "viewer";
}

export function createAccessToken(userId: string, role: UserRole): string {
  return jwt.sign(
    { sub: userId, role },
    getJwtSecret(),
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN },
  );
}

export function verifyAccessToken(token: string): {
  sub: string;
  role: UserRole;
} {
  const decoded: string | JwtLibraryPayload = jwt.verify(token, getJwtSecret());

  if (
    typeof decoded === "string" ||
    typeof decoded.sub !== "string" ||
    !isUserRole(decoded.role)
  ) {
    throw new Error("Invalid token payload.");
  }

  return {
    sub: decoded.sub,
    role: decoded.role,
  };
}

