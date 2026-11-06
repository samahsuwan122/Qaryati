
import { Router } from "express";
import { VillageRepository } from "../repositories/village.repository";
import { VillageService } from "../services/village.service";
import { VillageController } from "../controllers/village.controller";
import { createAuthenticateToken } from "../../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../../users-auth/middleware/authorize-roles.middleware";
import type { UserRepository } from "../../users-auth/repositories/user.repository";

export function createVillageRoutes(
  userRepository: UserRepository
): Router {
  const router = Router();

  const villageRepository = new VillageRepository();
  const villageService = new VillageService(villageRepository);
  const villageController = new VillageController(villageService);

  // All village routes require authentication
  router.use(createAuthenticateToken(userRepository));

  // All authenticated users can view villages
  router.get("/", villageController.getAllVillages);

  // All authenticated users can view a village by ID
  router.get("/:id", villageController.getVillageById);

  // Only admins can create villages
  router.post(
    "/",
    authorizeRoles("admin"),
    villageController.createVillage
  );

  // Admins and editors can update villages
  router.patch(
    "/:id",
    authorizeRoles("admin", "editor"),
    villageController.updateVillage
  );

  return router;
}
