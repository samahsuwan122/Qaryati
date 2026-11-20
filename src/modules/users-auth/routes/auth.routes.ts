import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { AuthService } from "../services/auth.service";
import type { UserRepository } from "../repositories/user.repository";
import { createAuthenticateToken } from "../middleware/auth.middleware";
import { loginRateLimiter } from "../middleware/login-rate-limit.middleware";

export function createAuthRoutes(
  userRepository: UserRepository,
): Router {
  const router = Router();

  const authService = new AuthService(userRepository);
  const authController = new AuthController(authService);
  const authenticateToken = createAuthenticateToken(userRepository);

  // Public route, protected against repeated login attempts.
  router.post("/login", loginRateLimiter, authController.login);

  // Protected route.
  router.get("/me", authenticateToken, (req, res) => {
    const user = req.user;

    if (!user) {
      res.status(401).json({
        status: "error",
        message: "Authentication is required.",
      });
      return;
    }

    res.status(200).json({
      status: "success",
      data: {
        id: user.id,
        role: user.role,
      },
    });
  });

  return router;
}
