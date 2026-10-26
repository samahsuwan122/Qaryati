
import type { UserRole } from "../types/auth.types";

export interface AuthUserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
}

export interface UserRepository {
  findByEmail(email: string): Promise<AuthUserRecord | null>;

  findById(id: number): Promise<AuthUserRecord | null>;
}
