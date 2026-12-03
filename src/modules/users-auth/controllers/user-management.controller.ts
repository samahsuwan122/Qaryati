
import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";

import {
  UserManagementService,
  UserManagementError,
} from "../services/user-management.service";

import { validateCreateUserRequest } from "../validators/user-management.validator";
import { AppError } from "../../../shared/errors/AppError";

export class UserManagementController {
  constructor(
    private readonly userManagementService: UserManagementService
  ) {}

  // GET /api/v1/users
  getAllUsers = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const users = await this.userManagementService.getAllUsers();

      res.status(200).json({
        status: "success",
        data: users,
      });
    } catch (error) {
      next(error);
    }
  };

  // GET /api/v1/users/:id
  getUserById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const rawId = req.params.id;

      if (
        typeof rawId !== "string" ||
        !/^[1-9]\d*$/.test(rawId)
      ) {
        next(new AppError(400, "INVALID_ID", "Invalid user ID."));
        return;
      }

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id > 2147483647) {
        next(new AppError(400, "INVALID_ID", "Invalid user ID."));
        return;
      }

      const user = await this.userManagementService.getUserById(id);

      if (!user) {
        next(new AppError(404, "NOT_FOUND", "User not found."));
        return;
      }

      res.status(200).json({
        status: "success",
        data: user,
      });
    } catch (error) {
      next(error);
    }
  };

  // POST /api/v1/users
  createUser = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const actorId = Number(req.user?.id);

    if (!Number.isSafeInteger(actorId) || actorId <= 0) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }

    const validation = validateCreateUserRequest(req.body);

    if (!validation.data) {
      next(new AppError(400, "VALIDATION_ERROR", "Invalid user data.", validation.errors));
      return;
    }

    try {
      const user = await this.userManagementService.createUser(
        validation.data,
        actorId
      );

      res.status(201).json({
        status: "success",
        message: "User created successfully.",
        data: user,
      });
    } catch (error) {
      if (error instanceof UserManagementError) {
        next(error);
        return;
      }

      next(error);
    }
  };
}
