# Supabase Database Requirements

## Public training visibility

Required database columns:

- class_groups.is_public: BOOLEAN NOT NULL DEFAULT TRUE
- class_sessions.is_public: BOOLEAN NOT NULL DEFAULT TRUE

Public sessions must be scheduled and public,
and belong to active, public groups.

The next-training endpoint excludes past and started sessions.

The update_class_session RPC includes an optional
p_is_public BOOLEAN DEFAULT NULL parameter.

Existing RPC validation, permissions and audit logging
must be preserved.

## Instructor profiles

Required additional profiles columns:

- avatar_path: TEXT
- avatar_updated_at: TIMESTAMPTZ
- bio_en: TEXT
- bio_fi: TEXT
- public_profile_consent: BOOLEAN NOT NULL DEFAULT FALSE
- is_public_instructor: BOOLEAN NOT NULL DEFAULT FALSE

Biographies have a maximum length of 500 characters each.

Public instructor eligibility requires:

- Role INSTRUCTOR
- Status ACTIVE
- Publication consent
- Administrator publication approval

## Photograph storage

- Bucket: profile-avatars
- Visibility: Private
- Maximum file size: 5 MiB
- Formats: JPG, JPEG, PNG, WebP and GIF

Photographs are validated and processed by the backend.
Public photograph access requires publication eligibility.

Never expose the Supabase secret key to either frontend.

## Public API endpoints

- GET /api/public/next-training
- GET /api/public/instructors
- GET /api/public/instructors/:id/avatar

## Development ports

- Backend: 5000
- Public website: 5173
- Dashboard: 5174

## Deployment notes

Database and storage changes have already been applied
to the existing development Supabase project.

This document is a requirements reference, not a complete
database migration or fresh-install script.

A separate Supabase project requires the existing schema,
RPC definitions, permissions and RLS configuration.

## Remaining work

- Dynamic weekly schedule (assigned to another developer).
- Google authentication integration.
- Final production security and regression review.
- Remove temporary test accounts before deployment.
- Rotate exposed credentials for retained accounts.
- Review photograph cleanup during anonymization.
- Review profile update and audit logging atomicity.
- Review production rate limiting and proxy configuration.
