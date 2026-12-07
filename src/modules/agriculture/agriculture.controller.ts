import { Request, Response } from "express";
import { agricultureService as service } from "./agriculture.service";
import {
  createAgricultureSchema,
  idParamSchema,
  listAgricultureQuerySchema,
  updateAgricultureSchema,
  villageIdParamSchema,
} from "./agriculture.schema";

export const agricultureController = {
  async list(req: Request, res: Response) {
    const { villageId } = villageIdParamSchema.parse(req.params);
    const query = listAgricultureQuerySchema.parse(req.query);
    const result = await service.list(villageId, query);
    res.status(200).json({ status: "success", data: result.items, meta: result.meta });
  },

  async getById(req: Request, res: Response) {
    const { id } = idParamSchema.parse(req.params);
    res.status(200).json({ status: "success", data: await service.getById(id) });
  },

  async create(req: Request, res: Response) {
    const { villageId } = villageIdParamSchema.parse(req.params);
    const body = createAgricultureSchema.parse(req.body);
    res.status(201).json({ status: "success", data: await service.create(villageId, body) });
  },

  async update(req: Request, res: Response) {
    const { id } = idParamSchema.parse(req.params);
    const body = updateAgricultureSchema.parse(req.body);
    res.status(200).json({ status: "success", data: await service.update(id, body) });
  },

  async remove(req: Request, res: Response) {
    const { id } = idParamSchema.parse(req.params);
    await service.remove(id);
    res.status(204).send();
  },

    async summary(req: Request, res: Response) {
    const { villageId } = villageIdParamSchema.parse(req.params);
    res.status(200).json({ status: "success", data: await service.summaryByType(villageId) });
  },
};