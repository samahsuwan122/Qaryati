import { Router } from "express";
import { facilitiesController as c } from "./facilities.controller";

export const facilitiesRouter = Router();

facilitiesRouter.get("/villages/:villageId/facilities", c.list);
facilitiesRouter.post("/villages/:villageId/facilities", c.create);
facilitiesRouter.get("/facilities/:id", c.getById);
facilitiesRouter.patch("/facilities/:id", c.update);
facilitiesRouter.delete("/facilities/:id", c.remove);