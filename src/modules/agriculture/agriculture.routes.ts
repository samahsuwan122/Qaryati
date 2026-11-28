import { Router } from "express";
import { agricultureController as c } from "./agriculture.controller";

export const agricultureRouter = Router();

agricultureRouter.get("/villages/:villageId/agriculture", c.list);
agricultureRouter.post("/villages/:villageId/agriculture", c.create);
agricultureRouter.get("/agriculture/:id", c.getById);
agricultureRouter.patch("/agriculture/:id", c.update);
agricultureRouter.delete("/agriculture/:id", c.remove);
agricultureRouter.get("/villages/:villageId/agriculture/summary", c.summary);