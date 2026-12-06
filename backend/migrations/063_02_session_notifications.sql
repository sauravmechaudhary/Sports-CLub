-- Phase 63: session notifications; apply after enrollment migration.
BEGIN;
DO $$
BEGIN
    IF md5(pg_get_functiondef('public.bulk_remove_group_sessions(uuid,integer[],time without time zone,time without time zone,date,date,text,boolean,boolean,uuid)'::regprocedure)) IS DISTINCT FROM 'fbf4955e8b31ea893f06434ff2659f88' THEN
        RAISE EXCEPTION 'STOP: bulk_remove_group_sessions changed';
    END IF;
    IF md5(pg_get_functiondef('public.set_class_session_status(uuid,text,uuid)'::regprocedure)) IS DISTINCT FROM '5ba1ce1cf22866581b71afa405d1b246' THEN
        RAISE EXCEPTION 'STOP: set_class_session_status changed';
    END IF;
    IF md5(pg_get_functiondef('public.update_class_session(uuid,date,time without time zone,time without time zone,uuid,text,uuid,boolean)'::regprocedure)) IS DISTINCT FROM '8aa3f15706afa92cd1696617dddea4c8' THEN
        RAISE EXCEPTION 'STOP: update_class_session changed';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.class_sessions'::regclass AND NOT tgisinternal) THEN
        RAISE EXCEPTION 'STOP: Unexpected session trigger';
    END IF;
END;
$$;

CREATE FUNCTION public.emit_session_notification(
    p_old public.class_sessions, p_new public.class_sessions, p_type text
) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
    v_group_name text;
    v_data jsonb;
    v_key text;
    v_start timestamptz;
    v_end timestamptz;
BEGIN
    IF p_old.status <> 'SCHEDULED' OR p_old.starts_at <= statement_timestamp() THEN
        RETURN;
    END IF;
    IF p_type = 'SESSION_RESCHEDULED' THEN
        v_start := p_new.starts_at;
        v_end := p_new.ends_at;
    ELSIF p_type = 'SESSION_CANCELLED' THEN
        v_start := p_old.starts_at;
        v_end := p_old.ends_at;
    ELSE
        RAISE EXCEPTION 'Unsupported session notification type';
    END IF;
    SELECT name INTO STRICT v_group_name FROM public.class_groups WHERE id = p_old.class_group_id;
    v_key := 'session:' || p_old.id::text || ':' || gen_random_uuid()::text;
    v_data := jsonb_build_object(
        'sessionId', p_old.id, 'classGroupId', p_old.class_group_id,
        'classGroupName', v_group_name, 'startsAt', v_start, 'endsAt', v_end,
        'calendarDate', (v_start AT TIME ZONE 'Europe/Helsinki')::date
    );
    IF p_type = 'SESSION_RESCHEDULED' THEN
        v_data := v_data || jsonb_build_object('previousStartsAt', p_old.starts_at, 'previousEndsAt', p_old.ends_at);
    END IF;
    INSERT INTO public.notifications (recipient_id, type, event_key, data)
    SELECT p.id, p_type, v_key, v_data
    FROM public.profiles p
    WHERE p.status = 'ACTIVE' AND p.role IN ('MEMBER','INSTRUCTOR')
      AND (EXISTS (SELECT 1 FROM public.enrollments e WHERE e.class_group_id = p_old.class_group_id AND e.member_id = p.id)
           OR (p.role = 'INSTRUCTOR' AND (p.id = p_old.instructor_id OR (p_type = 'SESSION_RESCHEDULED' AND p.id = p_new.instructor_id))))
    ON CONFLICT (recipient_id, event_key) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.emit_session_notification(public.class_sessions,public.class_sessions,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.emit_session_notification(public.class_sessions,public.class_sessions,text) TO service_role;

CREATE FUNCTION public.notify_session_update() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
    IF OLD.status = 'SCHEDULED' AND NEW.status = 'CANCELLED' THEN
        PERFORM public.emit_session_notification(OLD, NEW, 'SESSION_CANCELLED');
    ELSIF OLD.status = 'SCHEDULED' AND NEW.status = 'SCHEDULED'
        AND (OLD.starts_at IS DISTINCT FROM NEW.starts_at OR OLD.ends_at IS DISTINCT FROM NEW.ends_at) THEN
        PERFORM public.emit_session_notification(OLD, NEW, 'SESSION_RESCHEDULED');
    END IF;
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_session_update() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_session_update() TO service_role;
CREATE TRIGGER session_notification_update AFTER UPDATE OF status, starts_at, ends_at ON public.class_sessions
FOR EACH ROW EXECUTE FUNCTION public.notify_session_update();

-- Preserve the existing RPC except for capturing actually deleted rows.
CREATE OR REPLACE FUNCTION public.bulk_remove_group_sessions(p_group_id uuid, p_weekdays integer[], p_start_time time without time zone, p_end_time time without time zone, p_from date, p_to date, p_mode text, p_end_schedule boolean, p_dry_run boolean, p_actor_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
    v_weekdays INTEGER[];
    v_sessions INTEGER := 0;
    v_rules INTEGER := 0;
    v_session_ids UUID[];
    v_rule_ids UUID[];
    v_rule RECORD;
    v_deleted_session public.class_sessions%ROWTYPE;
    v_after_id UUID;
    v_keep_before BOOLEAN;
    v_keep_after BOOLEAN;
BEGIN
    -- 1. Verify administrator access.

    IF NOT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = p_actor_id
          AND role = 'ADMIN'
          AND status = 'ACTIVE'
    ) THEN
        RETURN jsonb_build_object(
            'error', 'forbidden'
        );
    END IF;

    -- 2. Validate weekdays.

    IF p_weekdays IS NULL
       OR cardinality(p_weekdays) = 0 THEN
        RETURN jsonb_build_object(
            'error', 'weekdayRequired'
        );
    END IF;

    IF EXISTS (
        SELECT 1
        FROM unnest(p_weekdays) AS w(day)
        WHERE w.day IS NULL
           OR w.day NOT BETWEEN 1 AND 7
    ) THEN
        RETURN jsonb_build_object(
            'error', 'invalidWeekdays'
        );
    END IF;

    SELECT array_agg(DISTINCT w.day ORDER BY w.day)
    INTO v_weekdays
    FROM unnest(p_weekdays) AS w(day);

    -- 3. Validate removal mode and flags.

    IF p_mode IS NULL
       OR p_mode NOT IN ('delete', 'cancel') THEN
        RETURN jsonb_build_object(
            'error', 'invalidMode'
        );
    END IF;

    IF p_end_schedule IS NULL
       OR p_dry_run IS NULL THEN
        RETURN jsonb_build_object(
            'error', 'validation'
        );
    END IF;

    -- 4. Validate dates.

    IF p_from IS NULL
       OR NOT isfinite(p_from)
       OR (
           p_to IS NOT NULL
           AND (
               NOT isfinite(p_to)
               OR p_to < p_from
           )
       ) THEN
        RETURN jsonb_build_object(
            'error', 'dateRange'
        );
    END IF;

    -- 5. Validate optional times.

    IF p_start_time >= TIME '24:00'
       OR p_end_time >= TIME '24:00' THEN
        RETURN jsonb_build_object(
            'error', 'validation'
        );
    END IF;

    IF p_start_time IS NOT NULL
       AND p_end_time IS NOT NULL
       AND p_end_time <= p_start_time THEN
        RETURN jsonb_build_object(
            'error', 'endAfterStart'
        );
    END IF;

    -- 6. Lock affected class groups.
    -- Consistent ordering reduces deadlock risk.

    PERFORM id
    FROM public.class_groups
    WHERE p_group_id IS NULL
       OR id = p_group_id
    ORDER BY id
    FOR UPDATE;

    IF p_group_id IS NOT NULL
       AND NOT FOUND THEN
        RETURN jsonb_build_object(
            'error', 'groupNotFound'
        );
    END IF;

    -- 7. Identify matching sessions.
    -- Dates and weekdays use Helsinki local time.

    SELECT COALESCE(
        array_agg(s.id),
        ARRAY[]::UUID[]
    )
    INTO v_session_ids
    FROM public.class_sessions s
    WHERE (
        p_group_id IS NULL
        OR s.class_group_id = p_group_id
    )
    AND (
        s.starts_at AT TIME ZONE 'Europe/Helsinki'
    )::DATE >= p_from
    AND (
        p_to IS NULL
        OR (
            s.starts_at AT TIME ZONE 'Europe/Helsinki'
        )::DATE <= p_to
    )
    AND EXTRACT(
        ISODOW FROM (
            s.starts_at AT TIME ZONE 'Europe/Helsinki'
        )
    )::INTEGER = ANY(v_weekdays)
    AND (
        p_start_time IS NULL
        OR (
            s.starts_at AT TIME ZONE 'Europe/Helsinki'
        )::TIME >= p_start_time
    )
    AND (
        p_end_time IS NULL
        OR (
            s.ends_at AT TIME ZONE 'Europe/Helsinki'
        )::TIME <= p_end_time
    )
    AND (
        p_mode = 'delete'
        OR s.status = 'SCHEDULED'
    );

    v_sessions := cardinality(v_session_ids);

    -- 8. Identify matching weekly rules.

    v_rule_ids := ARRAY[]::UUID[];

    IF p_end_schedule THEN
        SELECT COALESCE(
            array_agg(r.id),
            ARRAY[]::UUID[]
        )
        INTO v_rule_ids
        FROM public.weekly_schedule_rules r
        WHERE (
            p_group_id IS NULL
            OR r.class_group_id = p_group_id
        )
        AND r.weekday = ANY(v_weekdays)
        AND (
            p_start_time IS NULL
            OR r.start_time >= p_start_time
        )
        AND (
            p_end_time IS NULL
            OR r.end_time <= p_end_time
        )
        AND (
            r.valid_until IS NULL
            OR r.valid_until >= p_from
        )
        AND (
            p_to IS NULL
            OR r.valid_from <= p_to
        );
    END IF;

    v_rules := cardinality(v_rule_ids);

    -- 9. Dry run: return counts without writes.

    IF p_dry_run THEN
        RETURN jsonb_build_object(
            'sessions', v_sessions,
            'rules', v_rules
        );
    END IF;

    -- 10. Delete or cancel matching sessions.

    IF p_mode = 'delete' THEN

        v_sessions := 0;
        FOR v_deleted_session IN
            DELETE FROM public.class_sessions
            WHERE id = ANY(v_session_ids)
            RETURNING *
        LOOP
            v_sessions := v_sessions + 1;
            PERFORM public.emit_session_notification(
                v_deleted_session, NULL::public.class_sessions, 'SESSION_CANCELLED'
            );
        END LOOP;

    ELSE

        UPDATE public.class_sessions
        SET status = 'CANCELLED'
        WHERE id = ANY(v_session_ids)
          AND status = 'SCHEDULED';

        GET DIAGNOSTICS v_sessions = ROW_COUNT;

    END IF;

    -- 11. Modify matching weekly rules.

    v_rules := 0;

    FOR v_rule IN
        SELECT *
        FROM public.weekly_schedule_rules
        WHERE id = ANY(v_rule_ids)
        ORDER BY id
        FOR UPDATE
    LOOP
        v_keep_before :=
            v_rule.valid_from < p_from;

        v_keep_after :=
            p_to IS NOT NULL
            AND (
                v_rule.valid_until IS NULL
                OR v_rule.valid_until > p_to
            );

        IF v_keep_before AND v_keep_after THEN

            -- Split into before and after rules.

            INSERT INTO public.weekly_schedule_rules (
                class_group_id,
                weekday,
                start_time,
                end_time,
                valid_from,
                valid_until,
                instructor_id
            )
            VALUES (
                v_rule.class_group_id,
                v_rule.weekday,
                v_rule.start_time,
                v_rule.end_time,
                p_to + 1,
                v_rule.valid_until,
                v_rule.instructor_id
            )
            RETURNING id INTO v_after_id;

            -- Preserve recurring occurrence identities.

            UPDATE public.class_sessions
            SET recurrence_rule_id = v_after_id
            WHERE recurrence_rule_id = v_rule.id
              AND occurrence_date > p_to;

            UPDATE public.weekly_schedule_rules
            SET valid_until = p_from - 1
            WHERE id = v_rule.id;

        ELSIF v_keep_before THEN

            -- Shorten the end of the rule.

            UPDATE public.weekly_schedule_rules
            SET valid_until = p_from - 1
            WHERE id = v_rule.id;

        ELSIF v_keep_after THEN

            -- Shorten the beginning of the rule.

            UPDATE public.weekly_schedule_rules
            SET valid_from = p_to + 1
            WHERE id = v_rule.id;

        ELSE

            -- Remove the entire rule.
            -- Remaining sessions are preserved by
            -- the ON DELETE SET NULL foreign key.

            DELETE FROM public.weekly_schedule_rules
            WHERE id = v_rule.id;

        END IF;

        v_rules := v_rules + 1;

    END LOOP;

    -- 12. Record the administrator action.

    INSERT INTO public.audit_logs (
        actor_id,
        action,
        entity_type,
        entity_id,
        details
    )
    VALUES (
        p_actor_id,
        'session.bulkRemove',
        CASE
            WHEN p_group_id IS NULL
                THEN 'ClassSession'
            ELSE 'ClassGroup'
        END,
        p_group_id::TEXT,
        jsonb_build_object(
            'weekdays', v_weekdays,
            'startTime', to_char(p_start_time, 'HH24:MI'),
            'endTime', to_char(p_end_time, 'HH24:MI'),
            'from', p_from,
            'to', p_to,
            'mode', p_mode,
            'endSchedule', p_end_schedule,
            'sessions', v_sessions,
            'rules', v_rules
        )
    );

    -- 13. Return actual affected counts.

    RETURN jsonb_build_object(
        'sessions', v_sessions,
        'rules', v_rules
    );

EXCEPTION
    WHEN unique_violation THEN

        -- Roll back all changes in this function
        -- rather than silently merging conflicting rules.

        RETURN jsonb_build_object(
            'error', 'scheduleConflict'
        );

END;
$function$;
COMMIT;
