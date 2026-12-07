import { Router } from "express";
import type { UserRepository } from "../users-auth/repositories/user.repository";
import { createAuthenticateToken } from "../users-auth/middleware/auth.middleware";
import { authorizeRoles } from "../users-auth/middleware/authorize-roles.middleware";
import { facilitiesController as c } from "./facilities.controller";

export function createFacilitiesRouter(userRepository: UserRepository): Router {
  const facilitiesRouter = Router();
  facilitiesRouter.use(createAuthenticateToken(userRepository));

  facilitiesRouter.get("/villages/:villageId/facilities", c.list);
  facilitiesRouter.get("/facilities/:id", c.getById);
  facilitiesRouter.post("/villages/:villageId/facilities", authorizeRoles("admin"), c.create);
  facilitiesRouter.patch("/facilities/:id", authorizeRoles("admin", "editor"), c.update);
  facilitiesRouter.delete("/facilities/:id", authorizeRoles("admin"), c.remove);

  return facilitiesRouter;
}
