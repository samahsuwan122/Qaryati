
# Qaryati – Users & Authentication API

## 1. Overview

The Users & Authentication module provides secure authentication,
role-based access control, and administrative user management.

Technology:
- Node.js, Express.js, TypeScript
- PostgreSQL and Prisma ORM
- JWT for authentication
- bcrypt for password hashing
- express-rate-limit for login protection

Base URL: `/api/v1`

## 2. User Roles

The system supports three roles:

- admin: Can access user management endpoints.
- editor: Can access endpoints explicitly allowing editors.
- viewer: Can access endpoints explicitly allowing viewers.

Protected endpoints verify the JWT and retrieve the user's
current role and active status from the database.

## 3. Authentication Endpoints

### POST /api/v1/auth/login

Public endpoint used to authenticate an existing user.

Request:

```json
{
  "email": "user@example.test",
  "password": "example-password"
}
```

Successful response: HTTP 200

Returns:
- accessToken
- tokenType: Bearer
- expiresIn: 900 seconds
- user: id, name, email, role

Possible errors:
- 400: Invalid request data
- 401: Invalid email or password
- 429: Too many login attempts

Rate limiting:
- 5 requests per 15 minutes per IP.
- In-memory rate-limit store.

### GET /api/v1/auth/me

Requires:

Authorization: Bearer ACCESS_TOKEN

Successful response: HTTP 200

Returns authenticated user's ID and current role.

Possible errors:
- 401: Missing, invalid, or expired token
- 401: Inactive or unavailable account

## 4. User Management Endpoints

All listed user management endpoints require an active
authenticated user with the admin role.

### GET /api/v1/users

Returns the list of application users.

Successful response: HTTP 200

Passwords and password hashes are excluded.

### GET /api/v1/users/:id

Returns a single user by numeric ID.

Possible responses:
- 200: User found
- 400: Invalid user ID
- 404: User not found

### POST /api/v1/users

Creates a user with a selected role.

Request:

```json
{
  "name": "Example User",
  "email": "example@example.test",
  "password": "ExamplePassword123!",
  "role": "viewer"
}
```

Successful response: HTTP 201

Validation:
- Name: 2–100 characters
- Email: valid format, maximum 254 characters
- Password: minimum 12 characters, maximum 72 UTF-8 bytes
- Role: admin, editor, or viewer

Possible errors:
- 400: Invalid user data or unsupported role
- 401: Authentication required
- 403: Insufficient permissions
- 409: Email already exists

## 5. Security Decisions

### Password Storage

Passwords are hashed using bcrypt with a cost factor of 12.
Plaintext passwords are not stored in the database.

### JWT Authentication

Access tokens expire after 15 minutes.

JWT_SECRET is loaded from environment configuration and
must contain at least 32 characters.

The authentication middleware checks:
- Bearer token presence
- Token validity
- User existence
- Current account active status
- Current role from PostgreSQL

### Authorization

Role-based access control is implemented using middleware.

Unauthorized requests return HTTP 401.
Authenticated users lacking permission receive HTTP 403.

### Rate Limiting

The login route allows 5 requests per 15 minutes per IP.

Excessive requests return HTTP 429.

This configuration is intended for the current single-instance
development setup. A distributed deployment would require
a shared rate-limit store.

## 6. Audit Logging

User creation generates an AuditLog record containing:
- Actor (admin user ID)
- Action: CREATE
- Entity type: User
- Entity ID
- Safe new user values
- Creation timestamp

Passwords and password hashes are excluded from audit values.

User creation and audit logging use one Prisma transaction.
If audit insertion fails, user creation is rolled back.

Audit logging for other domain changes requires integration
with the relevant modules.

## 7. Error responses

All API errors use the ADR-0103 envelope, including validation, authentication, authorization, not-found, conflict, rate-limit, parser, and unexpected errors:

```json
{
  "status": "error",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data.",
    "details": ["A valid email is required.", "Password is required."]
  }
}
```

`details` is always present and is `null` when no safe client details apply. Internal exception details are logged and are not included in responses.

JSON parser failures use HTTP 400 for malformed, aborted, or size-mismatched bodies; 403 for body verification failure; 413 for oversized bodies; and 415 for unsupported charsets or content encodings. Their error codes and fixed messages are defined in ADR-0103.

This standardization changes the error payload contract for existing API v1 clients. Clients that read the former top-level `message` or `errors` fields must update their error parsing. No frontend or API client consuming these responses was found in this repository; compatibility with external consumers has not been verified.

## 8. Testing

Test framework: Node.js built-in test runner with tsx.

Commands:

```bash
npm run typecheck
npx tsx --test tests/auth/*.test.ts
```

Database integration test:

```bash
RUN_AUTH_DB_TESTS=1 npx tsx --test tests/auth/audit-log.integration.test.ts
```

The database integration test requires a configured
development/test PostgreSQL database and an active admin user.

Verified results:
- TypeScript typecheck: passed
- Authentication/authorization tests: passed
- Login rate limiting test: passed
- Audit Log creation and rollback test: passed separately
  against a local development database

## 9. Current Limitations

- No public self-registration endpoint is exposed.
- User update/deactivation APIs are not implemented.
- Login rate limiting uses an in-memory store.
- Audit logging of village content changes requires
  coordination with other modules.
- Error codes and safe validation details are defined centrally by the global error handler.
