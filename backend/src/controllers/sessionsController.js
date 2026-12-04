const supabase = require("../config/supabase");
const { DateTime } = require("luxon");

const CLUB_TIME_ZONE = "Europe/Helsinki";
const PAGE_SIZE = 25;

const SESSION_STATUSES = [
    "SCHEDULED",
    "CANCELLED"
];

function isUuid(value) {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    );
}

function parseClubDate(value) {
    if (
        typeof value !== "string" ||
        !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ||
        value.startsWith("0000")
    ) {
        return null;
    }

    const date = DateTime.fromISO(value, {
        zone: CLUB_TIME_ZONE
    });

    if (!date.isValid || date.toISODate() !== value) {
        return null;
    }

    return date.startOf("day");
}

function personRef(person) {
    if (!person) return null;

    return {
        id: person.id,
        firstName: person.first_name,
        lastName: person.last_name
    };
}

function nameRef(row) {
    if (!row) return null;

    return {
        id: row.id,
        name: row.name
    };
}

async function listSessions(req, res) {
    try {
        const {
            from,
            to,
            groupId,
            status,
            page
        } = req.query;

        const today = DateTime.now()
            .setZone(CLUB_TIME_ZONE)
            .startOf("day");

        const fromDate = from === undefined || from === ""
            ? today
            : parseClubDate(from);

        if (!fromDate) {
            return res.status(400).json({
                error: "validation"
            });
        }

        const toDate = to === undefined || to === ""
            ? fromDate.plus({ days: 27 })
            : parseClubDate(to);

        if (!toDate || toDate < fromDate) {
            return res.status(400).json({
                error: "validation"
            });
        }

        if (
            groupId !== undefined &&
            groupId !== "" &&
            !isUuid(groupId)
        ) {
            return res.status(400).json({
                error: "validation"
            });
        }

        if (
            status !== undefined &&
            status !== "" &&
            !SESSION_STATUSES.includes(status)
        ) {
            return res.status(400).json({
                error: "validation"
            });
        }

        const currentPage = Math.max(
            1,
            Number.parseInt(page, 10) || 1
        );

        const offset = (currentPage - 1) * PAGE_SIZE;

        if (
            !Number.isSafeInteger(offset) ||
            offset > 2147483647 - PAGE_SIZE
        ) {
            return res.status(400).json({
                error: "validation"
            });
        }

        // Inclusive Helsinki date range.
        const startIso = fromDate
            .toUTC()
            .toISO();

        const endIso = toDate
            .plus({ days: 1 })
            .startOf("day")
            .toUTC()
            .toISO();

        // Filter and paginate directly in Supabase.
        let query = supabase
            .from("class_sessions")
            .select(`
                id,
                starts_at,
                ends_at,
                status,
                is_public,
                class_groups!inner (
                    id,
                    name,
                    is_public
                ),
                profiles!class_sessions_instructor_id_fkey (
                    id,
                    first_name,
                    last_name
                )
            `, {
                count: "exact"
            })
            .gte("starts_at", startIso)
            .lt("starts_at", endIso);

        if (groupId) {
            query = query.eq(
                "class_group_id",
                groupId
            );
        }

        if (status) {
            query = query.eq("status", status);
        }

        // Count matching records before requesting a page.
        let countQuery = supabase
            .from("class_sessions")
            .select("id", {
                count: "exact",
                head: true
            })
            .gte("starts_at", startIso)
            .lt("starts_at", endIso);

        if (groupId) {
            countQuery = countQuery.eq(
                "class_group_id", groupId
            );
        }

        if (status) {
            countQuery = countQuery.eq(
                "status", status
            );
        }

        const {
            count: total,
            error: countError
        } = await countQuery;

        if (countError) throw countError;

        if (!Number.isInteger(total) || total < 0) {
            throw new Error("Invalid session count");
        }

        // Match the original mock pagination behavior.
        if (offset >= total) {
            return res.json({
                items: [],
                from: fromDate.toISODate(),
                to: toDate.toISODate(),
                total,
                page: currentPage,
                pageCount: Math.max(
                    1,
                    Math.ceil(total / PAGE_SIZE)
                )
            });
        }

        const { data, error } = await query
            .order("starts_at", {
                ascending: true
            })
            .order("id", {
                ascending: true
            })
            .range(
                offset,
                offset + PAGE_SIZE - 1
            );

        if (error) throw error;

        const items = (data ?? []).map(session => ({
            id: session.id,
            startsAt: new Date(
                session.starts_at
            ).toISOString(),
            endsAt: new Date(
                session.ends_at
            ).toISOString(),
            status: session.status,
            isPublic: session.is_public,
            classGroup: {
                ...nameRef(session.class_groups),
                isPublic: session.class_groups.is_public
            },
            instructor: personRef(
                session.profiles
            )
        }));

        return res.json({
            items,
            from: fromDate.toISODate(),
            to: toDate.toISODate(),
            total,
            page: currentPage,
            pageCount: Math.max(
                1,
                Math.ceil(total / PAGE_SIZE)
            )
        });

    } catch (error) {
        console.error(
            "List sessions error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function getSession(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        const { data: session, error } = await supabase
            .from("class_sessions")
            .select(`
                id,
                starts_at,
                ends_at,
                status,
                is_public,
                note,
                instructor_id,
                class_groups!inner (
                    id,
                    name,
                    location,
                    is_public,
                    disciplines (
                        id,
                        name
                    ),
                    levels (
                        id,
                        name
                    )
                ),
                instructor:profiles!class_sessions_instructor_id_fkey (
                    id,
                    first_name,
                    last_name
                ),
                weekly_schedule_rules!class_sessions_recurrence_rule_id_fkey (
                    id,
                    regular_instructor:profiles!weekly_schedule_rules_instructor_id_fkey (
                        id,
                        first_name,
                        last_name
                    )
                )
            `)
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!session) {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        const group = session.class_groups;
        const rule = session.weekly_schedule_rules;

        return res.json({
            id: session.id,
            startsAt: new Date(
                session.starts_at
            ).toISOString(),
            endsAt: new Date(
                session.ends_at
            ).toISOString(),
            status: session.status,
            isPublic: session.is_public,
            note: session.note,
            instructorId: session.instructor_id,
            instructor: personRef(
                session.instructor
            ),
            regularInstructor: personRef(
                rule?.regular_instructor
            ),
            classGroup: {
                id: group.id,
                name: group.name,
                isPublic: group.is_public,
                discipline: nameRef(
                    group.disciplines
                ),
                level: nameRef(
                    group.levels
                ),
                location: group.location
            }
        });

    } catch (error) {
        console.error(
            "Get session error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function updateSession(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        const {
            date,
            startTime,
            endTime,
            instructorId,
            note,
            isPublic
        } = req.body ?? {};

        const fieldErrors = {};

        // Validate optional public visibility.
        if (
            isPublic !== undefined &&
            typeof isPublic !== "boolean"
        ) {
            fieldErrors.isPublic = ["invalid"];
        }

        const validTime = (value) =>
            typeof value === "string" &&
            /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);

        // Validate the date.
        if (!parseClubDate(date)) {
            fieldErrors.date = ["date"];
        }

        // Validate start and end times.
        if (!validTime(startTime)) {
            fieldErrors.startTime = ["time"];
        }

        if (!validTime(endTime)) {
            fieldErrors.endTime = ["time"];
        }

        if (
            validTime(startTime) &&
            validTime(endTime) &&
            endTime <= startTime
        ) {
            fieldErrors.endTime = ["endAfterStart"];
        }

        // Normalize the optional instructor.
        const normalizedInstructorId =
            instructorId === undefined ||
            instructorId === null ||
            instructorId === ""
                ? null
                : instructorId;

        if (
            normalizedInstructorId !== null &&
            !isUuid(normalizedInstructorId)
        ) {
            fieldErrors.instructorId = ["notAnInstructor"];
        }

        // Validate and normalize the optional note.
        let normalizedNote = null;

        if (note !== undefined && note !== null) {
            if (typeof note !== "string") {
                fieldErrors.note = ["invalid"];
            } else {
                normalizedNote = note.trim() || null;

                if (
                    normalizedNote &&
                    normalizedNote.length > 500
                ) {
                    fieldErrors.note = ["tooLong"];
                }
            }
        }

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        // Update the session and audit log atomically.
        const { data, error } = await supabase.rpc(
            "update_class_session",
            {
                p_session_id: id,
                p_date: date,
                p_start_time: startTime,
                p_end_time: endTime,
                p_instructor_id: normalizedInstructorId,
                p_note: normalizedNote,
                p_actor_id: req.user.id,
                p_is_public: isPublic ?? null
            }
        );

        if (error) throw error;

        if (data?.error === "forbidden") {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (data?.error === "sessionNotFound") {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        if (data?.error === "notAnInstructor") {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    instructorId: ["notAnInstructor"]
                }
            });
        }

        if (data?.error === "endAfterStart") {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    endTime: ["endAfterStart"]
                }
            });
        }

        if (data?.error === "noteTooLong") {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    note: ["tooLong"]
                }
            });
        }

        if (data?.error === "validation") {
            return res.status(422).json({
                error: "validation"
            });
        }

        if (data?.success !== true) {
            throw new Error(
                "Unexpected session update result"
            );
        }

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Update session error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function changeSessionStatus(req, res, status) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        const { data, error } = await supabase.rpc(
            "set_class_session_status",
            {
                p_session_id: id,
                p_status: status,
                p_actor_id: req.user.id
            }
        );

        if (error) throw error;

        if (data?.error === "forbidden") {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (data?.error === "sessionNotFound") {
            return res.status(404).json({
                error: "sessionNotFound"
            });
        }

        if (data?.error === "validation") {
            return res.status(422).json({
                error: "validation"
            });
        }

        if (data?.success !== true) {
            throw new Error(
                "Unexpected session status result"
            );
        }

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Change session status error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function cancelSession(req, res) {
    return changeSessionStatus(
        req,
        res,
        "CANCELLED"
    );
}

async function restoreSession(req, res) {
    return changeSessionStatus(
        req,
        res,
        "SCHEDULED"
    );
}

module.exports = {
    listSessions,
    getSession,
    updateSession,
    cancelSession,
    restoreSession
};
