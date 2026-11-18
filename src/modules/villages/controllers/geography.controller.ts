import type { RequestHandler, ErrorRequestHandler } from 'express';
import { GeographyError } from '../validators/geography.validator';
export function geographyController(action: (req: Parameters<RequestHandler>[0]) => Promise<unknown>, status = 200): RequestHandler {
  return async (req, res, next) => { try { const result = await action(req); if (status === 204) res.status(204).end(); else res.status(status).json(result); } catch (error) { next(error); } };
}
export const geographyErrorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  let status = 500, code = 'INTERNAL_ERROR', message = 'An unexpected server error occurred.';
  if (error instanceof GeographyError) ({ status, code, message } = error);
  else if (error?.code === 'P2002') { status = 409; code = 'CONFLICT'; message = 'Record already exists.'; }
  else if (error?.code === 'P2003') { status = 409; code = 'INVALID_REFERENCE'; message = 'Referenced record is missing or still in use.'; }
  else if (error?.code === 'P2025') { status = 404; code = 'NOT_FOUND'; message = 'Record not found.'; }
  else if (error?.type === 'entity.parse.failed') { status = 400; code = 'VALIDATION_ERROR'; message = 'Invalid JSON body.'; }
  else if (error?.type === 'entity.too.large') { status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'JSON body exceeds the request size limit.'; }
  if (status === 500) console.error('Unexpected API error', error);
  res.status(status).json({ error: { code, message } });
};
