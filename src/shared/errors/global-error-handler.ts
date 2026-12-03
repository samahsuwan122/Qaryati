import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { GeographyError } from "../../modules/villages/validators/geography.validator";
import { AppError } from "./AppError";
import { HttpError } from "./http-error";

type ErrorEnvelope = {
  status: "error";
  error: {
    code: string;
    message: string;
    details: unknown;
  };
};

function envelope(code: string, message: string, details: unknown = null): ErrorEnvelope {
  return { status: "error", error: { code, message, details } };
}

function safeValidationDetails(details: unknown): unknown[] | null {
  if (!Array.isArray(details)) return null;
  const safe: unknown[] = [];
  for (const item of details) {
    if (typeof item === "string") {
      safe.push(item);
      continue;
    }
    if (typeof item !== "object" || item === null) continue;
    const detail = item as Record<string, unknown>;
    if (typeof detail.field !== "string" || typeof detail.message !== "string") continue;
    safe.push({ field: detail.field, message: detail.message });
  }
  return safe;
}

const parserErrors: Record<string, { status: number; code: string; message: string }> = {
  "entity.parse.failed": { status: 400, code: "VALIDATION_ERROR", message: "Invalid JSON body." },
  "entity.too.large": { status: 413, code: "PAYLOAD_TOO_LARGE", message: "JSON body exceeds the request size limit." },
  "charset.unsupported": { status: 415, code: "UNSUPPORTED_CHARSET", message: "Request character set is not supported." },
  "encoding.unsupported": { status: 415, code: "UNSUPPORTED_CONTENT_ENCODING", message: "Request content encoding is not supported." },
  "request.aborted": { status: 400, code: "REQUEST_ABORTED", message: "Request body was not received completely." },
  "request.size.invalid": { status: 400, code: "INVALID_CONTENT_LENGTH", message: "Request body size does not match Content-Length." },
  "entity.verify.failed": { status: 403, code: "INVALID_BODY", message: "Request body verification failed." },
  "parameters.too.many": { status: 413, code: "TOO_MANY_PARAMETERS", message: "Request contains too many parameters." },
};

function getErrorProperty(error: unknown, property: "code" | "type" | "status"): unknown {
  if (typeof error !== "object" || error === null || !(property in error)) return undefined;
  return (error as Record<string, unknown>)[property];
}

export const globalErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json(envelope("VALIDATION_ERROR", "Invalid request data", error.issues.map((issue) => {
      if (issue.code === "unrecognized_keys") {
        return { field: "body", message: "Request contains unsupported fields." };
      }
      return { field: issue.path.join("."), message: issue.message };
    })));
    return;
  }

  if (error instanceof AppError) {
    const details = error.code === "VALIDATION_ERROR" ? safeValidationDetails(error.details) : null;
    res.status(error.statusCode).json(envelope(error.code, error.message, details));
    return;
  }

  if (error instanceof GeographyError) {
    res.status(error.status).json(envelope(error.code, error.message));
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.statusCode).json(envelope("HTTP_ERROR", error.message));
    return;
  }

  const prismaCode = getErrorProperty(error, "code");
  if (prismaCode === "P2002") {
    res.status(409).json(envelope("CONFLICT", "Record already exists."));
    return;
  }
  if (prismaCode === "P2003") {
    res.status(409).json(envelope("INVALID_REFERENCE", "Referenced record is missing or still in use."));
    return;
  }
  if (prismaCode === "P2025") {
    res.status(404).json(envelope("NOT_FOUND", "Record not found."));
    return;
  }

  const parserErrorType = getErrorProperty(error, "type");
  if (typeof parserErrorType === "string" && Object.hasOwn(parserErrors, parserErrorType)) {
    const parserError = parserErrors[parserErrorType];
    res.status(parserError.status).json(envelope(parserError.code, parserError.message));
    return;
  }

  console.error("Unhandled server error:", { method: req.method, path: req.path, error });
  res.status(500).json(envelope("INTERNAL_ERROR", "Internal server error."));
};
