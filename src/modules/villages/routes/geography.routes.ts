import { Router } from 'express';
import type { GeographyService } from '../services/geography.service';
import { geographyController as controller } from '../controllers/geography.controller';
import { geographyInput, positiveId, type NameInput, type NeighborInput } from '../validators/geography.validator';
export function createGeographyRouter(service: GeographyService, localWrites = false) {
  const router = Router();
  router.get('/governorates', controller(() => service.governorates()));
  router.get('/villages/:villageId/geography', controller(req => service.geography(positiveId(req.params.villageId))));
  router.get('/villages/:villageId/names', controller(req => service.names(positiveId(req.params.villageId))));
  router.get('/villages/:villageId/neighbors', controller(req => service.neighbors(positiveId(req.params.villageId))));
  if (localWrites && process.env.NODE_ENV === 'development') {
    router.use((req, res, next) => {
      if (['POST', 'PATCH', 'DELETE'].includes(req.method) && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) { res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Local requests only.' } }); return; }
      next();
    });
    router.post('/villages/:villageId/names', controller(req => service.saveName(positiveId(req.params.villageId), geographyInput(req.body, 'names') as unknown as NameInput), 201));
    router.patch('/villages/:villageId/names/:nameId', controller(req => service.saveName(positiveId(req.params.villageId), geographyInput(req.body, 'names', true), positiveId(req.params.nameId))));
    router.delete('/villages/:villageId/names/:nameId', controller(req => service.deleteName(positiveId(req.params.villageId), positiveId(req.params.nameId)), 204));
    router.post('/villages/:villageId/neighbors', controller(req => service.createNeighbor(positiveId(req.params.villageId), geographyInput(req.body, 'neighbors') as unknown as NeighborInput), 201));
    router.patch('/villages/:villageId/neighbors/:relationId', controller(req => service.changeNeighbor(positiveId(req.params.villageId), positiveId(req.params.relationId), geographyInput(req.body, 'neighbors', true))));
    router.delete('/villages/:villageId/neighbors/:relationId', controller(req => service.changeNeighbor(positiveId(req.params.villageId), positiveId(req.params.relationId)), 204));
  }
  return router;
}
