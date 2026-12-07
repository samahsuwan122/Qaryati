import { createAccessToken } from "../../src/modules/users-auth/services/token.service";
import type { UserRepository } from "../../src/modules/users-auth/repositories/user.repository";
import type { UserRole } from "../../src/modules/users-auth/types/auth.types";

process.env.JWT_SECRET ??= "qaryati-test-secret-that-is-at-least-32-characters";

export function tokenFor(id: number, role: UserRole): string {
  return createAccessToken(String(id), role);
}

export function userRepositoryFor(roles: Record<number, UserRole> = { 1: "admin", 2: "editor", 3: "viewer" }): UserRepository {
  return {
    async findById(id) {
      const role = roles[id];
      if (!role) return null;
      return {
        id,
        name: `Test ${role}`,
        email: `${role}-${id}@example.test`,
        passwordHash: "unused",
        role,
        isActive: true,
      };
    },
    async findByEmail() { return null; },
  };
}

export function authorization(role: UserRole, id = role === "admin" ? 1 : role === "editor" ? 2 : 3) {
  return { Authorization: `Bearer ${tokenFor(id, role)}` };
}
