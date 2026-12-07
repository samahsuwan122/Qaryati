
import { rateLimit } from "express-rate-limit";
import { AppError } from "../../../shared/errors/AppError";

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, "RATE_LIMITED", "Too many login attempts. Please try again later."));
  },
});
