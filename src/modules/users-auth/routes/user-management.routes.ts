
import { Router } from "express";
import { UserManagementService } from "../services/user-management.service";
import { UserManagementController } from "../controllers/user-management.controller";
import { createAuthenticateToken } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/authorize-roles.middleware";
import type { UserRepository } from "../repositories/user.repository";

export function createUserManagementRoutes(
  userRepository: UserRepository
): Router {
  const router = Router();

  const service = new UserManagementService();
  const controller = new UserManagementController(service);

  router.use(createAuthenticateToken(userRepository));
  router.use(authorizeRoles("admin"));

  router.get("/", controller.getAllUsers);
  router.get("/:id", controller.getUserById);
  router.post("/", controller.createUser);

return router;

  
}

