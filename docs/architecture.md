
# Qaryati - Backend Architecture

## Architecture Style
Modular Monolith with Layered Architecture.

## Technology Stack
- Node.js
- Express.js
- TypeScript
- PostgreSQL (planned)
- Prisma ORM (planned)

## Modules
- villages: Village identity and geography
- population: Population records
- history-heritage: History and cultural heritage
- users-auth: Users, authentication, and authorization
- agriculture: Agriculture and local economy
- facilities: Public facilities
- integrations: External API integration

## Internal Layers
- Routes: Define API endpoints.
- Controllers: Handle HTTP requests and responses.
- Services: Implement business logic.
- Repositories: Handle database operations.

## Architecture Rationale
The modular monolith keeps the backend in one
application while separating features into
independent modules.

Layered architecture separates responsibilities,
improves maintainability and testability,
and helps team members work on different modules.

## Status
Initial architecture proposal.
Subject to team review and refinement.

## Dependency Rules

- Routes define endpoints and forward requests to Controllers.
- Controllers handle HTTP requests and responses.
- Services contain business rules and application logic.
- Repositories handle database access through the ORM.
- Controllers should not access the database directly.
- Modules should communicate through clearly defined interfaces.
- Modules should avoid direct access to other modules' repositories.
- Shared code should contain reusable utilities and common components.

## Module Relationships

- Villages is the core module for village identity and geography.
- Population records are associated with villages.
- History and heritage information is associated with villages.
- Agriculture and facilities information is associated with villages.
- Users and Auth control access to protected operations.
- External integrations provide information through isolated services.

## Architecture Decisions

This design is an initial proposal and will be reviewed
by the team before implementation.
