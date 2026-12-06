-- Phase 63: In-app notification center
-- Creates notification storage and security configuration.
-- Does not modify existing membership or enrollment workflows.

BEGIN;

CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    recipient_id UUID NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    type TEXT NOT NULL,

    event_key TEXT NOT NULL,

    data JSONB NOT NULL DEFAULT '{}'::jsonb,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    read_at TIMESTAMPTZ DEFAULT NULL,

    CONSTRAINT notifications_type_check
        CHECK (
            type IN (
                'ENROLLMENT_REQUESTED',
                'ENROLLMENT_APPROVED',
                'ENROLLMENT_REJECTED',
                'SESSION_CANCELLED',
                'SESSION_RESCHEDULED'
            )
        ),

    CONSTRAINT notifications_event_key_check
        CHECK (
            char_length(btrim(event_key))
                BETWEEN 1 AND 255
        ),

    CONSTRAINT notifications_data_check
        CHECK (
            jsonb_typeof(data) = 'object'
        ),

    CONSTRAINT notifications_recipient_event_key
        UNIQUE (recipient_id, event_key)
);

-- Efficient notification history queries.
CREATE INDEX notifications_recipient_created_idx
    ON public.notifications (
        recipient_id,
        created_at DESC,
        id DESC
    );

-- Efficient unread notification queries.
CREATE INDEX notifications_recipient_unread_idx
    ON public.notifications (
        recipient_id,
        created_at DESC,
        id DESC
    )
    WHERE read_at IS NULL;

-- Follow the existing backend-only access architecture.
ALTER TABLE public.notifications
    ENABLE ROW LEVEL SECURITY;

-- Remove inherited/default table grants.
REVOKE ALL PRIVILEGES
    ON TABLE public.notifications
    FROM PUBLIC, anon, authenticated, service_role;

-- Allow only the required backend operations.
GRANT SELECT, INSERT
    ON TABLE public.notifications
    TO service_role;

-- Only the read timestamp may be updated.
GRANT UPDATE (read_at)
    ON TABLE public.notifications
    TO service_role;

COMMENT ON TABLE public.notifications IS
    'Personal in-app notifications for class and training events.';

COMMENT ON COLUMN public.notifications.event_key IS
    'Stable event identifier used for recipient-level deduplication.';

COMMENT ON COLUMN public.notifications.data IS
    'Structured event data for localized messages and internal navigation.';

COMMENT ON COLUMN public.notifications.read_at IS
    'NULL indicates an unread notification.';

COMMIT;
