import { Router } from "express";
import { integrationsController as c } from "./integrations.controller";

export const integrationsRouter = Router();

integrationsRouter.get("/geocoding/search", c.geocode);