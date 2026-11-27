import { Router, type RequestHandler } from 'express';
import type { GeographyService } from '../services/geography.service';
import { geographyController as controller, geographyErrorHandler } from '../controllers/geography.controller';
import { GeographyError, geographyInput, positiveId, type NameInput, type NeighborInput } from '../validators/geography.validator';
import type { UserRepository } from '../../users-auth/repositories/user.repository';
import { authenticatedActorId, createAuthenticateToken } from '../../users-auth/middleware/auth.middleware';
import { authorizeRoles } from '../../users-auth/middleware/authorize-roles.middleware';

export function createGeographyRouter(userRepository: UserRepository, service: GeographyService, localWrites = false) {
  const router = Router();
  const authenticate = createAuthenticateToken(userRepository);
  router.get('/governorates', authenticate, controller(() => service.governorates()));
  router.get('/villages/:villageId/geography', authenticate, controller(req => service.geography(positiveId(req.params.villageId))));
  router.get('/villages/:villageId/names', authenticate, controller(req => service.names(positiveId(req.params.villageId))));
  router.get('/villages/:villageId/neighbors', authenticate, controller(req => service.neighbors(positiveId(req.params.villageId))));
  if (localWrites && process.env.NODE_ENV === 'development') {
    const localOnly: RequestHandler = (req, res, next) => {
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) { res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Local requests only.' } }); return; }
      next();
    };
    const actorId = (req: Parameters<RequestHandler>[0]) => {
      const id = authenticatedActorId(req);
      if (id === null) throw new GeographyError(401, 'UNAUTHENTICATED', 'Authentication is required.');
      return id;
    };
    const requestData = (body: unknown) => {
      if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
      const { actorId: _untrustedActorId, ...data } = body as Record<string, unknown>;
      return data;
    };
    router.post('/villages/:villageId/names', authenticate, authorizeRoles('admin'), localOnly, controller(req => service.saveName(positiveId(req.params.villageId), geographyInput(requestData(req.body), 'names') as unknown as NameInput, actorId(req)), 201));
    router.patch('/villages/:villageId/names/:nameId', authenticate, authorizeRoles('admin', 'editor'), localOnly, controller(req => service.saveName(positiveId(req.params.villageId), geographyInput(requestData(req.body), 'names', true), actorId(req), positiveId(req.params.nameId))));
    router.delete('/villages/:villageId/names/:nameId', authenticate, authorizeRoles('admin'), localOnly, controller(req => service.deleteName(positiveId(req.params.villageId), positiveId(req.params.nameId), actorId(req)), 204));
    router.post('/villages/:villageId/neighbors', authenticate, authorizeRoles('admin'), localOnly, controller(req => service.createNeighbor(positiveId(req.params.villageId), geographyInput(requestData(req.body), 'neighbors') as unknown as NeighborInput, actorId(req)), 201));
    router.patch('/villages/:villageId/neighbors/:relationId', authenticate, authorizeRoles('admin', 'editor'), localOnly, controller(req => service.changeNeighbor(positiveId(req.params.villageId), positiveId(req.params.relationId), actorId(req), geographyInput(requestData(req.body), 'neighbors', true))));
    router.delete('/villages/:villageId/neighbors/:relationId', authenticate, authorizeRoles('admin'), localOnly, controller(req => service.changeNeighbor(positiveId(req.params.villageId), positiveId(req.params.relationId), actorId(req)), 204));
  }
  router.use(geographyErrorHandler);
  return router;
}
