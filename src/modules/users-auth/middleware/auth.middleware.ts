
import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../services/token.service";
import type { UserRepository } from "../repositories/user.repository";
import type { UserRole } from "../types/auth.types";
import { AppError } from "../../../shared/errors/AppError";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    role: UserRole;
  };
}

export function authenticatedActorId(
  req: Pick<AuthenticatedRequest, "user">,
): number | null {
  const id = Number(req.user?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function createAuthenticateToken(
  userRepository: UserRepository,
) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication token is required."));
      return;
    }

    const token = authorization.slice("Bearer ".length).trim();

    if (!token) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication token is required."));
      return;
    }

    let payload;

    try {
      payload = verifyAccessToken(token);
    } catch {
      next(new AppError(401, "UNAUTHENTICATED", "Invalid or expired authentication token."));
      return;
    }

    try {
      const userId = Number(payload.sub);

      if (!Number.isSafeInteger(userId) || userId <= 0) {
        next(new AppError(401, "UNAUTHENTICATED", "Invalid authentication token."));
        return;
      }

      const user = await userRepository.findById(userId);

      if (!user || !user.isActive) {
        next(new AppError(401, "UNAUTHENTICATED", "Account is inactive or unavailable."));
        return;
      }

      req.user = {
        id: String(user.id),
        role: user.role,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}
