
import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "./auth.middleware";
import type { UserRole } from "../types/auth.types";

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): void => {
    if (!req.user) {
      res.status(401).json({
        status: "error",
        message: "Authentication is required.",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        status: "error",
        message: "You do not have permission to perform this action.",
      });
      return;
    }

    next();
  };
}
