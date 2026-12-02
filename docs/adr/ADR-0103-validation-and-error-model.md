# ADR-0103: Zod validation and a single error model

Status: Accepted (pending team review)
Date: 2026-11-28
Owner: Zakiyya

## Context

The assignment asks for request validation with useful errors and a consistent structured error format across the API. Four people write modules in parallel, so validation and error handling must look the same everywhere.

## Decision

- Use Zod for params, query and body validation. Schemas live next to each module (`<module>.schema.ts`) and also provide the TypeScript input types.
- Use `strictObject` for bodies, so unknown fields are rejected.
- Throw `AppError(statusCode, code, message, details?)` from services. A single error middleware turns `ZodError`, `AppError`, malformed JSON and unexpected errors into the same JSON shape: `{ status: "error", error: { code, message, details } }`.
- Unexpected errors return a generic `INTERNAL_ERROR` and the details are only logged, never sent to the client.
- Controllers contain no business rules. Services contain no HTTP code.
- The shared pieces live in `src/shared` so all modules reuse them.

## Consequences

- Clients can rely on one error format and on stable error codes.
- Services can be unit tested without HTTP (repository mocked).
- Every module must register its router before the shared `notFoundHandler` and `errorHandler`.
- Adding Zod is one more dependency, accepted for its type inference and clear error messages.

## Alternatives considered

- Manual validation in controllers: more code, inconsistent messages.
- class-validator or Joi: viable, but Zod gives validation and types from one definition.
