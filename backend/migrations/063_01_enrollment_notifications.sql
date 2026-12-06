-- Phase 63: Enrollment notification integration
-- Preserves existing enrollment RPC functions.
-- Does not modify membership functionality.

BEGIN;

-- Verify the existing enrollment functions have not changed
-- since the Phase 63 inspection.

DO $$
BEGIN
    IF md5(pg_get_functiondef(
        'public.request_group_enrollment(uuid,uuid)'::regprocedure
    )) IS DISTINCT FROM
        '22526eb66d21a3a2a863f41f07a63baf'
    THEN
        RAISE EXCEPTION
            'STOP: request_group_enrollment has changed.';
    END IF;

    IF md5(pg_get_functiondef(
        'public.review_enrollment_request(uuid,uuid,text,text)'::regprocedure
    )) IS DISTINCT FROM
        'eaca5b7c6384b94392e64cf30e0e8e3d'
    THEN
        RAISE EXCEPTION
            'STOP: review_enrollment_request has changed.';
    END IF;

    IF md5(pg_get_functiondef(
        'public.withdraw_enrollment_request(uuid,uuid)'::regprocedure
    )) IS DISTINCT FROM
        '49d0a5b0657d8e1dbf369701e9fda259'
    THEN
        RAISE EXCEPTION
            'STOP: withdraw_enrollment_request has changed.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgrelid =
            'public.enrollment_requests'::regclass
          AND NOT tgisinternal
    ) THEN
        RAISE EXCEPTION
            'STOP: Unexpected enrollment request trigger.';
    END IF;
END;
$$;

-- Generate personal notifications from successful
-- enrollment request creation and decision events.

CREATE FUNCTION public.notify_enrollment_request_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
    v_group_name TEXT;
    v_type TEXT;
    v_event_key TEXT;
    v_data JSONB;
BEGIN

    -- Only newly inserted pending requests are supported.
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'PENDING' THEN
            RETURN NEW;
        END IF;

        v_type := 'ENROLLMENT_REQUESTED';
        v_event_key :=
            'enrollment.requested:' || NEW.id::TEXT;

    -- Only pending-to-approved or pending-to-rejected
    -- transitions generate decision notifications.
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status <> 'PENDING'
           OR NEW.status NOT IN ('APPROVED', 'REJECTED')
        THEN
            RETURN NEW;
        END IF;

        IF NEW.status = 'APPROVED' THEN
            v_type := 'ENROLLMENT_APPROVED';
            v_event_key :=
                'enrollment.approved:' || NEW.id::TEXT;
        ELSE
            v_type := 'ENROLLMENT_REJECTED';
            v_event_key :=
                'enrollment.rejected:' || NEW.id::TEXT;
        END IF;

    ELSE
        RETURN NEW;
    END IF;

    SELECT name
    INTO STRICT v_group_name
    FROM public.class_groups
    WHERE id = NEW.class_group_id;

    -- Structured data supports localized messages
    -- and predefined internal Dashboard navigation.
    -- Do not copy rejection reasons or contact details.

    v_data := jsonb_build_object(
        'requestId', NEW.id,
        'classGroupId', NEW.class_group_id,
        'classGroupName', v_group_name
    );

    IF v_type = 'ENROLLMENT_REQUESTED' THEN

        -- Notify only active instructors assigned
        -- to the requested class.

        INSERT INTO public.notifications (
            recipient_id,
            type,
            event_key,
            data
        )
        SELECT
            p.id,
            v_type,
            v_event_key,
            v_data
        FROM public.group_instructors gi
        JOIN public.profiles p
            ON p.id = gi.instructor_id
        WHERE gi.class_group_id = NEW.class_group_id
          AND p.role = 'INSTRUCTOR'
          AND p.status = 'ACTIVE'
          AND p.id <> NEW.member_id
        ON CONFLICT (recipient_id, event_key)
        DO NOTHING;

    ELSE

        -- Notify the applicant of the decision.
        -- Preserve the existing rejection workflow,
        -- including decisions for inactive applicants.

        INSERT INTO public.notifications (
            recipient_id,
            type,
            event_key,
            data
        )
        VALUES (
            NEW.member_id,
            v_type,
            v_event_key,
            v_data
        )
        ON CONFLICT (recipient_id, event_key)
        DO NOTHING;

    END IF;

    RETURN NEW;
END;
$function$;

-- Prevent direct execution by public client roles.

REVOKE ALL PRIVILEGES
ON FUNCTION public.notify_enrollment_request_event()
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE
ON FUNCTION public.notify_enrollment_request_event()
TO service_role;

-- Generate notifications only for newly created
-- pending enrollment requests.

CREATE TRIGGER enrollment_request_notification_insert
AFTER INSERT
ON public.enrollment_requests
FOR EACH ROW
WHEN (NEW.status = 'PENDING')
EXECUTE FUNCTION public.notify_enrollment_request_event();

-- Generate notifications only for actual decisions.
-- Withdrawals and unchanged statuses are excluded.

CREATE TRIGGER enrollment_request_notification_decision
AFTER UPDATE OF status
ON public.enrollment_requests
FOR EACH ROW
WHEN (
    OLD.status = 'PENDING'
    AND NEW.status IN ('APPROVED', 'REJECTED')
)
EXECUTE FUNCTION public.notify_enrollment_request_event();

COMMENT ON FUNCTION public.notify_enrollment_request_event()
IS 'Creates deduplicated personal enrollment notifications within the original business transaction.';

COMMIT;
