import { Router } from "express";
import type { UserRepository } from "../users-auth/repositories/user.repository";
import { createAuthenticateToken } from "../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../users-auth/middleware/authorize-roles.middleware";
import { agricultureController as c } from "./agriculture.controller";

export function createAgricultureRouter(userRepository: UserRepository): Router {
  const agricultureRouter = Router();
  agricultureRouter.use(createAuthenticateToken(userRepository));

  agricultureRouter.get("/villages/:villageId/agriculture", c.list);
  agricultureRouter.get("/agriculture/:id", c.getById);
  agricultureRouter.get("/villages/:villageId/agriculture/summary", c.summary);
  agricultureRouter.post("/villages/:villageId/agriculture", authorizeRoles("admin"), c.create);
  agricultureRouter.patch("/agriculture/:id", authorizeRoles("admin", "editor"), c.update);
  agricultureRouter.delete("/agriculture/:id", authorizeRoles("admin"), c.remove);

  return agricultureRouter;
}
