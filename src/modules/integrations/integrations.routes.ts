import { Router } from "express";
import type { UserRepository } from "../users-auth/repositories/user.repository";
import { createAuthenticateToken } from "../users-auth/middleware/auth.middleware";
import { integrationsController as c } from "./integrations.controller";

export function createIntegrationsRouter(userRepository: UserRepository): Router {
  const integrationsRouter = Router();
  integrationsRouter.use(createAuthenticateToken(userRepository));

  integrationsRouter.get("/geocoding/search", c.geocode);
  return integrationsRouter;
}
