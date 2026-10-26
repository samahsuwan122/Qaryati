
import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { AuthService } from "../services/auth.service";
import type { UserRepository } from "../repositories/user.repository";

export function createAuthRoutes(
  userRepository: UserRepository,
): Router {
  const router = Router();

  const authService = new AuthService(userRepository);
  const authController = new AuthController(authService);

  router.post("/login", authController.login);

  return router;
}
