import type { RequestHandler } from "express";

export function geographyController(
  action: (req: Parameters<RequestHandler>[0]) => Promise<unknown>,
  status = 200,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const result = await action(req);

      if (status === 204) {
        res.status(204).end();
      } else {
        res.status(status).json(result);
      }
    } catch (error) {
      next(error);
    }
  };
}
