# Sports Club - Public Website API

This document describes the public website integration
with the Express backend.

Private member, instructor and administrator operations
belong to the separate Dashboard application.

## Base URL

Public requests use relative /api URLs.

During development, Vite forwards these requests
to http://localhost:5000.

Production hosting must provide equivalent API routing.

## Public endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/public/instructors | Public instructor profiles |
| GET | /api/public/instructors/:id/avatar | Instructor photograph |
| GET | /api/public/disciplines | Public discipline catalog |
| GET | /api/public/next-training | Next visible upcoming training |
| POST | /api/messages | Public contact message |

These endpoints do not require a logged-in visitor.

## Public instructors

Public instructor profiles require an active instructor
account, publication consent and administrator approval.

The website displays public names, biographies and
photographs where available.

Private contact details are not exposed.

Photographs are retrieved through the backend avatar
endpoint rather than directly from private storage.

## Public disciplines

The discipline catalog returns:

- id
- name
- description
- classGroupCount

The backend discipline catalog is separate from the
static martial arts galleries.

## Next public training

The endpoint returns the next eligible upcoming
training or JSON null when none is available.

Response fields:

- groupName
- discipline
- level
- location
- startsAt
- endsAt

Only eligible scheduled sessions belonging to visible,
active class groups are included.

The website currently displays the group name and
training date in the hero section.

The weekly training schedule is a separate feature.

## Contact messages

The contact form submits JSON to POST /api/messages.

The backend handles validation and message processing.

The frontend implementation is in src/pages/Contact.jsx.

Refer to the backend implementation for exact validation,
response fields and email delivery behavior.

## Public API client

The client is located at src/lib/publicApi.js.

Allowed requests:

- GET /public/instructors
- GET /public/disciplines
- GET /public/next-training
- POST /messages

The client automatically adds the /api prefix.

Requests omit credentials and disable caching.

JSON request bodies are used when supplied.

Instructor photographs are loaded as image resources
rather than through the JSON API client.

## Error handling

Unsuccessful responses use the backend error string
when available, otherwise server_error.

The JavaScript Error exposes the code property.

HTTP 204 responses return null.

JSON responses are parsed as JSON. Other successful
responses are returned as text.

The backend is responsible for validation, authorization
and rate limiting.

## Authentication

Authentication belongs to the separate Dashboard.

The public website does not maintain its own
authenticated user session.

Private API requests are not handled by the public
website API client.

## Discipline photographs

The seven martial arts galleries currently use bundled
drawings and photographs.

Administrator-managed discipline photographs are not
currently implemented.

Future integration should include:

- Supabase Storage.
- Administrator-authorized uploads and deletion.
- File type and size validation.
- Public gallery retrieval.
- Alternative text for accessibility.
- Storage cleanup and publication controls.
- Preservation of static fallback photographs.

These are future requirements, not implemented endpoints.

## Related implementation

- ../Dashboard/src/api/endpoints.js
- ../backend/src/routes/
- ../backend/src/controllers/
- [Database documentation](../backend/DATABASE.md)

The backend implementation is the authoritative source
for endpoint contracts and authorization rules.
