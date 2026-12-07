# ADR-0103: Zod validation and a single error model

Status: Accepted (pending team review)
Date: 2026-11-28
Owner: Zakiyya

## Context

The assignment asks for request validation with useful errors and a consistent structured error format across the API. Four people write modules in parallel, so validation and error handling must look the same everywhere.

## Decision

- Use Zod for params, query and body validation. Schemas live next to each module (`<module>.schema.ts`) and also provide the TypeScript input types.
- Use `strictObject` for bodies, so unknown fields are rejected.
- Throw `AppError(statusCode, code, message, details?)` from services and forward other errors with `next(error)`. The global error middleware formats every error, including validation, authentication, authorization, parser, Prisma, legacy HTTP and not-found errors, as `{ status: "error", error: { code, message, details } }`. `details` is always present and is `null` when there are no safe client details.
- Validation details are public request-field issues only; database metadata, SQL, stack traces and other internal error details are logged but never sent to the client. Unexpected errors return `500 INTERNAL_ERROR` with a generic message.
- Body parser errors are mapped by recognized parser `type` to fixed status, code and message values; arbitrary `status` properties on unknown errors are not trusted. Supported types include malformed/oversized JSON, unsupported charset/content encoding, aborted or size-mismatched requests, verification failures, and excessive URL-encoded parameters.
- Parser status mapping: `entity.parse.failed` 400, `entity.too.large` 413, `charset.unsupported` 415, `encoding.unsupported` 415, `request.aborted` 400, `request.size.invalid` 400, `entity.verify.failed` 403, and `parameters.too.many` 413. Parser response details are `null`.
- The standardized envelope is a breaking error-payload change for existing API v1 consumers. Clients relying on prior top-level `message`/`errors` fields must update; external consumers are not verified by repository tests.
- Validation messages do not echo arbitrary unsupported field names or submitted geocoding queries.
- The formatter does not send a second response if headers have already been sent; it delegates that case to Express's final error handling.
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
