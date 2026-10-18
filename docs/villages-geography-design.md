# Village & Geography Module Design

## 1. Module Responsibility

Manage village identity and geographical information
for the Qaryati platform.

## 2. Initial Villages

- Beit Furik
- Jamma'in
- Immatin
- Huwara

## 3. Village Information

- Unique Village ID
- Arabic Name
- English Name (when available)
- Alternative and Historical Names
- Name Origin
- Governorate
- Local/Municipal Administration (when relevant)
- Structured Location Description
- Latitude
- Longitude
- Nearby Villages and Towns

## 4. Planned Functionalities

- Add village information
- Retrieve village information
- Update village information
- Delete village information (subject to an agreed deletion policy)
- Search villages
- Filter villages
- Sort villages
- Paginate results

## 5. Architecture

- Routes
- Controllers
- Services
- Repositories

## 6. Status

Initial design proposal.
Database schema and relationships are not finalized.

## 7. Proposed Database Design

### Villages Table

Purpose:
Store the basic identity and geographical
information of each village.

Fields:
- id: Integer, Primary Key
- name_ar: String, Required
- name_en: String, Optional
- name_origin: Text, Optional
- governorate_id: Integer, Foreign Key
- location_description: Text, Optional
- local_administration: String, Optional
- latitude: Decimal, Optional
- longitude: Decimal, Optional

Relationships:
- Each village belongs to one governorate.
- One governorate can contain multiple villages.
- Other modules will reference villages using village_id.

Status:
Proposed design, pending shared ERD review.

### Governorates Table

Purpose:
Store governorate information and link
villages to their governorates.

Fields:
- id: Integer, Primary Key
- name_ar: String, Required
- name_en: String, Required

Relationships:
- One governorate can have many villages.
- Each village belongs to one governorate.
- Villages.governorate_id references Governorates.id.

Relationship Type:
One-to-Many (1:N)

Status:
Proposed design, pending shared ERD review.

### VillageNames Table

Purpose:
Store alternative spellings, transliterations,
former names, and historical names associated
with villages.

Fields:
- id: Integer, Primary Key
- village_id: Integer, Foreign Key
- name: String, Required
- language: String, Required
- name_type: String, Required

Name Types (proposed categories):
- Historical
- Former
- Alternative
- AlternativeSpelling
- Transliteration

Relationships:
- One village can have multiple additional names.
- Each name record belongs to one village.
- VillageNames.village_id references Villages.id.

Relationship Type:
One-to-Many (1:N)

Notes:
- Current Arabic and English names belong in Villages.
- VillageNames stores additional names and spellings.
- Name categories and rules for duplicates require team review.

Status:
Proposed design, pending shared ERD review.

### VillageNeighbors Table

Purpose:
Store relationships between nearby villages
that are registered in the system.

Fields:
- id: Integer, Primary Key
- village_id: Integer, Foreign Key
- neighbor_village_id: Integer, Foreign Key
- distance_km: Decimal, Optional

Relationships:
- village_id references Villages.id.
- neighbor_village_id references Villages.id.
- A village can have multiple neighboring villages.
- A village can be a neighbor of multiple villages.

Relationship Type:
Many-to-Many (M:N) through VillageNeighbors.

Business Rules:
- A village cannot be its own neighbor.
- Duplicate neighbor relationships should be prevented.
- Distances must not be negative.
- Reverse duplicate relationships must be avoided.

Open Design Decisions:
- Nearby towns or cities not registered in Villages
  will require an agreed representation.
- The meaning and calculation method of distance_km
  (straight-line vs. road distance) must be documented.
- An approach to storing undirected pairs only once
  must be agreed on before implementation.

Status:
Proposed design, pending shared ERD review.

## 8. REST API Design

### Village Endpoints

- GET /api/v1/villages
  Retrieve villages with search, filtering,
  sorting, and pagination.

- GET /api/v1/villages/:id
  Retrieve a village by its ID.

- POST /api/v1/villages
  Create a new village.

- PATCH /api/v1/villages/:id
  Update village information.

- DELETE /api/v1/villages/:id
  Delete a village according to an agreed
  deletion policy.

### Governorate Endpoints

- GET /api/v1/governorates
  Retrieve the list of governorates.

### Query Parameters

- search: Search villages by name.
- governorate_id: Filter by governorate.
- sort: Select a supported sorting field.
- order: asc or desc.
- page: Page number.
- limit: Number of results per page.

### HTTP Status Codes

- 200: Successful retrieval or update.
- 201: Resource created successfully.
- 204: Successful deletion without response body.
- 400: Invalid request.
- 401: Authentication required.
- 403: Permission denied.
- 404: Resource not found.
- 409: Resource conflict.
- 500: Internal server error.

### Status

Initial REST API proposal.
Endpoint contracts, permissions, and
validation rules are not finalized.

## 9. Request, Response, and Validation Design

### Create Village Request

Endpoint:
POST /api/v1/villages

Example Request Body:

```json
{
  "name_ar": "بيت فوريك",
  "name_en": "Beit Furik",
  "governorate_id": 1
}
```

Note:
The governorate ID is illustrative and must
reference an existing governorate.
The name_en field is optional even though it appears
in this example.

### Successful Response

HTTP Status: 201 Created

Example Response Body:

```json
{
  "id": 1,
  "name_ar": "بيت فوريك",
  "name_en": "Beit Furik",
  "governorate_id": 1
}
```

### Validation Rules

- name_ar must be a non-empty string.
- name_en is optional; when provided, it must be a non-empty string.
- governorate_id must be a positive integer.
- The referenced governorate must exist.
- latitude must be between -90 and 90 when provided.
- longitude must be between -180 and 180 when provided.
- Coordinates are optional.
- name_origin is optional.
- location_description is optional; when provided, it must be a string.
- local_administration is optional; when provided, it must be a string.
- Invalid input must be rejected.
- PATCH requests may include only the fields
  that need to be updated.

### Layer Responsibilities

- Routes: Map HTTP endpoints to controllers.
- Controllers: Handle requests and responses.
- Services: Enforce village business rules.
- Repositories: Read and write village records.
- Database: Store records and enforce constraints.

### Status

Initial API contract proposal.
Authentication, permissions, and final response
formats require team agreement.

## 10. Search, Filter, Sort, and Pagination Design

### Search

Endpoint:
GET /api/v1/villages?search=Beit

Description:
Search villages by Arabic or English name.

### Filter

Endpoint:
GET /api/v1/villages?governorate_id=1

Description:
Filter villages by governorate.

Note:
Governorate ID is illustrative.

### Sort

Endpoint:
GET /api/v1/villages?sort=name_en&order=asc

Supported Sort Fields:
- id
- name_ar
- name_en

Supported Order Values:
- asc
- desc

Only approved sort fields should be accepted.

### Pagination

Endpoint:
GET /api/v1/villages?page=1&limit=10

Parameters:
- page: Positive integer, default 1.
- limit: Positive integer, default 10.
- Maximum limit: 100.

Example Response:

```json
{
  "data": [
    {
      "id": 1,
      "name_ar": "بيت فوريك",
      "name_en": "Beit Furik"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1
  }
}
```

Note:
This response is an illustrative example,
not actual database output.

### Validation Rules

- Reject invalid page and limit values.
- Reject unsupported sorting fields.
- Reject invalid sorting directions.
- Validate governorate_id when provided.
- Combine search, filtering, sorting,
  and pagination in one request.
- Use a stable secondary sort by ID
  when records have equal sort values.

### Status

Initial design proposal.
Implementation and testing are pending.
