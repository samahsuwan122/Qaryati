
import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../services/token.service";
import type { UserRepository } from "../repositories/user.repository";
import type { UserRole } from "../types/auth.types";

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
      res.status(401).json({
        status: "error",
        message: "Authentication token is required.",
      });
      return;
    }

    const token = authorization.slice("Bearer ".length).trim();

    if (!token) {
      res.status(401).json({
        status: "error",
        message: "Authentication token is required.",
      });
      return;
    }

    let payload;

    try {
      payload = verifyAccessToken(token);
    } catch {
      res.status(401).json({
        status: "error",
        message: "Invalid or expired authentication token.",
      });
      return;
    }

    try {
      const userId = Number(payload.sub);

      if (!Number.isSafeInteger(userId) || userId <= 0) {
        res.status(401).json({
          status: "error",
          message: "Invalid authentication token.",
        });
        return;
      }

      const user = await userRepository.findById(userId);

      if (!user || !user.isActive) {
        res.status(401).json({
          status: "error",
          message: "Account is inactive or unavailable.",
        });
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
