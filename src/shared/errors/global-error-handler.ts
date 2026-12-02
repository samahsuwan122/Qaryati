import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { GeographyError } from "../../modules/villages/validators/geography.validator";
import { AppError } from "./AppError";
import { HttpError } from "./http-error";

function getErrorProperty(error: unknown, property: "code" | "type"): unknown {
  if (
    typeof error !== "object" ||
    error === null ||
    !(property in error)
  ) {
    return undefined;
  }

  return (error as Record<string, unknown>)[property];
}

export const globalErrorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  if (error instanceof ZodError) {
    res.status(400).json({
      status: "error",
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      status: "error",
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  if (error instanceof GeographyError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message },
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.statusCode).json({
      status: "error",
      message: error.message,
    });
    return;
  }

  const prismaCode = getErrorProperty(error, "code");

  if (prismaCode === "P2002") {
    res.status(409).json({
      error: { code: "CONFLICT", message: "Record already exists." },
    });
    return;
  }

  if (prismaCode === "P2003") {
    res.status(409).json({
      error: {
        code: "INVALID_REFERENCE",
        message: "Referenced record is missing or still in use.",
      },
    });
    return;
  }

  if (prismaCode === "P2025") {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Record not found." },
    });
    return;
  }

  const parserErrorType = getErrorProperty(error, "type");

  if (parserErrorType === "entity.parse.failed") {
    res.status(400).json({
      error: { code: "VALIDATION_ERROR", message: "Invalid JSON body." },
    });
    return;
  }

  if (parserErrorType === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "JSON body exceeds the request size limit.",
      },
    });
    return;
  }

  console.error("Unhandled server error:", error);
  res.status(500).json({
    status: "error",
    message: "Internal server error.",
  });
};
