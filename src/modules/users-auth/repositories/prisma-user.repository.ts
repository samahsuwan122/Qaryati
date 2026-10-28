
import { prisma } from "../../../shared/database/prisma";

import type {
  AuthUserRecord,
  UserRepository,
} from "./user.repository";

import type { UserRole } from "../types/auth.types";

export class PrismaUserRepository implements UserRepository {
  async findByEmail(
    email: string,
  ): Promise<AuthUserRecord | null> {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user) {
      return null;
    }

    return this.toAuthUserRecord(user);
  }

  async findById(
    id: number,
  ): Promise<AuthUserRecord | null> {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });

    if (!user) {
      return null;
    }

    return this.toAuthUserRecord(user);
  }

  private toAuthUserRecord(user: {
    id: number;
    name: string;
    email: string;
    password_hash: string;
    is_active: boolean;
    role: { name: string };
  }): AuthUserRecord {
    const role = user.role.name;

    if (!this.isUserRole(role)) {
      throw new Error("Unsupported user role.");
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      passwordHash: user.password_hash,
      role,
      isActive: user.is_active,
    };
  }

  private isUserRole(role: string): role is UserRole {
    return (
      role === "admin" ||
      role === "editor" ||
      role === "viewer"
    );
  }
}
