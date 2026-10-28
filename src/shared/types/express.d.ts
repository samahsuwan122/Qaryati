
import type { UserRole } from "../../modules/users-auth/types/auth.types";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: UserRole;
      };
    }
  }
}

export {};
