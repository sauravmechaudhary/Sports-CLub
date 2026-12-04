const supabase = require("../config/supabase");

const BATCH_SIZE = 500;

const ATTENDANCE_STATUSES = new Set([
    "PRESENT",
    "ABSENT",
    "UNMARKED"
]);

const ERROR_STATUS = Object.freeze({
    forbidden: 403,
    groupNotFound: 404,
    sessionNotFound: 404,
    enrollmentNotFound: 404,
    sessionCancelled: 409,
    sessionNotEnded: 409,
    enrollmentAfterSession: 409,
    invalidAttendanceStatus: 422,
    duplicateAttendanceEntry: 422,
    validation: 422
});

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function sendError(res, status, error) {
    return res.status(status).json({ error });
}

function prepareResponse(req, res) {
    res.set("Cache-Control", "private, no-store");

    if (
        req.user?.role !== "INSTRUCTOR" ||
        req.user?.status !== "ACTIVE"
    ) {
        sendError(res, 403, "forbidden");
        return false;
    }

    return true;
}

function unexpectedError(res, operation, error) {
    console.error(
        "Attendance operation failed:",
        operation,
        error.code || "unexpectedError"
    );

    return sendError(res, 500, "serverError");
}

async function isAssignedInstructor(groupId, instructorId) {
    const { data, error } = await supabase
        .from("group_instructors")
        .select("id")
        .eq("class_group_id", groupId)
        .eq("instructor_id", instructorId)
        .limit(1);

    if (error) throw error;

    return data.length > 0;
}

function parsePagination(query) {
    const rawPage = query.page ?? "1";
    const rawPageSize = query.pageSize ?? "25";

    if (
        typeof rawPage !== "string" ||
        typeof rawPageSize !== "string" ||
        !/^[0-9]+$/.test(rawPage) ||
        !/^[0-9]+$/.test(rawPageSize)
    ) {
        return null;
    }

    const page = Number(rawPage);
    const pageSize = Number(rawPageSize);

    if (
        !Number.isSafeInteger(page) ||
        !Number.isSafeInteger(pageSize) ||
        page < 1 ||
        page > 10000 ||
        pageSize < 1 ||
        pageSize > 100
    ) {
        return null;
    }

    return {
        page,
        pageSize,
        from: (page - 1) * pageSize,
        to: page * pageSize - 1
    };
}

function sessionRef(session) {
    return {
        id: session.id,
        classGroupId: session.class_group_id,
        startsAt: session.starts_at,
        endsAt: session.ends_at,
        status: session.status
    };
}

async function getAuthorizedSession(req, res) {
    const { id } = req.params;

    if (!isUuid(id)) {
        sendError(res, 404, "sessionNotFound");
        return null;
    }

    const { data: session, error } = await supabase
        .from("class_sessions")
        .select(`
            id,
            class_group_id,
            starts_at,
            ends_at,
            status
        `)
        .eq("id", id)
        .maybeSingle();

    if (error) throw error;

    if (!session) {
        sendError(res, 404, "sessionNotFound");
        return null;
    }

    const assigned = await isAssignedInstructor(
        session.class_group_id,
        req.user.id
    );

    if (!assigned) {
        sendError(res, 403, "forbidden");
        return null;
    }

    if (session.status !== "SCHEDULED") {
        sendError(res, 409, "sessionCancelled");
        return null;
    }

    if (
        new Date(session.ends_at).getTime() >
        Date.now()
    ) {
        sendError(res, 409, "sessionNotEnded");
        return null;
    }

    return session;
}


// GET /api/teaching/groups/:id/attendance-sessions
async function listAttendanceSessions(req, res) {
    if (!prepareResponse(req, res)) return;

    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return sendError(
                res, 404, "groupNotFound"
            );
        }

        const pagination = parsePagination(req.query);

        if (!pagination) {
            return sendError(res, 422, "validation");
        }

        const assigned = await isAssignedInstructor(
            id,
            req.user.id
        );

        if (!assigned) {
            return sendError(res, 403, "forbidden");
        }

        const {
            page,
            pageSize,
            from,
            to
        } = pagination;

        const { data, error, count } = await supabase
            .from("class_sessions")
            .select(`
                id,
                class_group_id,
                starts_at,
                ends_at,
                status
            `, { count: "exact" })
            .eq("class_group_id", id)
            .eq("status", "SCHEDULED")
            .lte("ends_at", new Date().toISOString())
            .order("starts_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to);

        if (error) throw error;

        return res.json({
            items: data.map(sessionRef),
            page,
            pageSize,
            total: count,
            totalPages: Math.ceil(count / pageSize)
        });

    } catch (error) {
        return unexpectedError(
            res,
            "listAttendanceSessions",
            error
        );
    }
}


// GET /api/teaching/sessions/:id/attendance
async function getSessionAttendance(req, res) {
    if (!prepareResponse(req, res)) return;

    try {
        const session = await getAuthorizedSession(
            req,
            res
        );

        if (!session) return;

        const participants = [];
        const attendanceByEnrollment = new Map();

        // Retrieve previously recorded attendance.
        for (
            let offset = 0;
            ;
            offset += BATCH_SIZE
        ) {
            const { data, error } = await supabase
                .from("session_attendance")
                .select("enrollment_id, status")
                .eq("session_id", session.id)
                .eq(
                    "class_group_id",
                    session.class_group_id
                )
                .order("enrollment_id")
                .range(
                    offset,
                    offset + BATCH_SIZE - 1
                );

            if (error) throw error;

            for (const row of data) {
                attendanceByEnrollment.set(
                    row.enrollment_id,
                    row.status
                );
            }

            if (data.length < BATCH_SIZE) break;
        }

        // Include only enrollments that existed
        // when this training session started.
        for (
            let offset = 0;
            ;
            offset += BATCH_SIZE
        ) {
            const { data, error } = await supabase
                .from("enrollments")
                .select(`
                    id,
                    member_id,
                    enrolled_at,
                    profiles!enrollments_member_id_fkey!inner (
                        id,
                        first_name,
                        last_name,
                        status
                    )
                `)
                .eq(
                    "class_group_id",
                    session.class_group_id
                )
                .lte(
                    "enrolled_at",
                    session.starts_at
                )
                .in(
                    "profiles.status",
                    ["ACTIVE", "PAUSED"]
                )
                .order("id")
                .range(
                    offset,
                    offset + BATCH_SIZE - 1
                );

            if (error) throw error;

            for (const row of data) {
                const person = row.profiles;

                if (!person) continue;

                participants.push({
                    enrollmentId: row.id,
                    memberId: row.member_id,
                    firstName: person.first_name,
                    lastName: person.last_name,
                    enrolledAt: row.enrolled_at,
                    status:
                        attendanceByEnrollment.get(row.id)
                        ?? "UNMARKED"
                });
            }

            if (data.length < BATCH_SIZE) break;
        }

        participants.sort((a, b) =>
            a.lastName.localeCompare(b.lastName, "fi") ||
            a.firstName.localeCompare(b.firstName, "fi") ||
            a.enrollmentId.localeCompare(b.enrollmentId)
        );

        const totals = {
            present: 0,
            absent: 0,
            unmarked: 0
        };

        for (const participant of participants) {
            totals[
                participant.status.toLowerCase()
            ] += 1;
        }

        // Recheck assignment before returning personal data.
        if (!await isAssignedInstructor(
            session.class_group_id,
            req.user.id
        )) {
            return sendError(res, 403, "forbidden");
        }

        return res.json({
            session: sessionRef(session),
            participants,
            totals
        });

    } catch (error) {
        return unexpectedError(
            res,
            "getSessionAttendance",
            error
        );
    }
}


// POST /api/teaching/sessions/:id/attendance
async function saveSessionAttendance(req, res) {
    if (!prepareResponse(req, res)) return;

    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return sendError(
                res, 404, "sessionNotFound"
            );
        }

        const entries = req.body?.entries;

        if (
            !Array.isArray(entries) ||
            entries.length < 1 ||
            entries.length > 500
        ) {
            return sendError(res, 422, "validation");
        }

        const seen = new Set();
        const validatedEntries = [];

        for (const entry of entries) {
            if (
                !entry ||
                typeof entry !== "object" ||
                Array.isArray(entry) ||
                !isUuid(entry.enrollmentId)
            ) {
                return sendError(
                    res, 422, "validation"
                );
            }

            if (!ATTENDANCE_STATUSES.has(
                entry.status
            )) {
                return sendError(
                    res,
                    422,
                    "invalidAttendanceStatus"
                );
            }

            const enrollmentId =
                entry.enrollmentId.toLowerCase();

            if (seen.has(enrollmentId)) {
                return sendError(
                    res,
                    422,
                    "duplicateAttendanceEntry"
                );
            }

            seen.add(enrollmentId);

            validatedEntries.push({
                enrollmentId,
                status: entry.status
            });
        }

        // Authorization and session eligibility are
        // enforced again inside the atomic database RPC.
        const { data, error } = await supabase.rpc(
            "save_session_attendance",
            {
                p_session_id: id,
                p_actor_id: req.user.id,
                p_entries: validatedEntries
            }
        );

        if (error) throw error;

        if (
            typeof data?.error === "string" &&
            Object.hasOwn(ERROR_STATUS, data.error)
        ) {
            return sendError(
                res,
                ERROR_STATUS[data.error],
                data.error
            );
        }

        if (
            data?.success !== true ||
            !isUuid(data.sessionId) ||
            data.sessionId.toLowerCase() !==
                id.toLowerCase() ||
            !Number.isInteger(data.changed) ||
            !Number.isInteger(data.unchanged) ||
            data.changed < 0 ||
            data.unchanged < 0 ||
            data.changed + data.unchanged !==
                validatedEntries.length
        ) {
            throw new Error(
                "Invalid attendance RPC response"
            );
        }

        return res.json({
            success: true,
            sessionId: data.sessionId,
            changed: data.changed,
            unchanged: data.unchanged
        });

    } catch (error) {
        return unexpectedError(
            res,
            "saveSessionAttendance",
            error
        );
    }
}

module.exports = {
    listAttendanceSessions,
    getSessionAttendance,
    saveSessionAttendance
};
