
import type { Request, Response, NextFunction } from "express";
import {
  AuthService,
  AuthenticationError,
} from "../services/auth.service";
import { validateLoginRequest } from "../validators/auth.validator";
import { AppError } from "../../../shared/errors/AppError";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const errors = validateLoginRequest(req.body);

    if (errors.length > 0) {
      next(new AppError(400, "VALIDATION_ERROR", "Invalid request data.", errors));
      return;
    }

    try {
      const result = await this.authService.login(
        req.body.email.trim(),
        req.body.password,
      );

      res.status(200).json({
        status: "success",
        data: result,
      });
    } catch (error) {
      if (error instanceof AuthenticationError) {
        next(error);
        return;
      }

      next(error);
    }
  };
}
