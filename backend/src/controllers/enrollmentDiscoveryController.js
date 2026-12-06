const supabase = require("../config/supabase");

const MEMBER_ROLES = ["MEMBER", "INSTRUCTOR"];

function sendError(res, status, error) {
    return res.status(status).json({ error });
}

function pagination(req) {
    const page = req.query.page ?? "1";
    const pageSize = req.query.pageSize ?? "25";

    if (
        typeof page !== "string" ||
        typeof pageSize !== "string" ||
        !/^[0-9]+$/.test(page) ||
        !/^[0-9]+$/.test(pageSize)
    ) {
        return null;
    }

    const p = Number(page);
    const size = Number(pageSize);

    if (
        !Number.isSafeInteger(p) ||
        !Number.isSafeInteger(size) ||
        p < 1 ||
        p > 10000 ||
        size < 1 ||
        size > 100
    ) {
        return null;
    }

    return {
        page: p,
        pageSize: size,
        from: (p - 1) * size,
        to: p * size - 1
    };
}

function paginatedResponse(
    res, items, count, paging, metadata = {}
) {
    return res.json({
        items,
        page: paging.page,
        pageSize: paging.pageSize,
        total: count,
        totalPages: Math.ceil(count / paging.pageSize),
        ...metadata
    });
}

function groupRef(group) {
    return {
        id: group.id,
        name: group.name,
        location: group.location,
        discipline: group.disciplines,
        level: group.levels
    };
}

function personRef(person) {
    return {
        id: person.id,
        firstName: person.first_name,
        lastName: person.last_name
    };
}

function handleError(res, operation, error) {
    console.error(
        "Enrollment discovery failed:",
        operation,
        error.code || "unexpectedError"
    );

    return sendError(res, 500, "serverError");
}

// GET /api/member/available-groups
async function listAvailableGroups(req, res) {
    res.set("Cache-Control", "private, no-store");

    if (!MEMBER_ROLES.includes(req.user.role)) {
        return sendError(res, 403, "forbidden");
    }

    const paging = pagination(req);

    if (!paging) {
        return sendError(res, 422, "validation");
    }

    try {
        const actorId = req.user.id;
        const scope = req.query.scope ?? "all";

        if (!["all", "recommended", "other"].includes(scope)) {
            return sendError(res, 422, "validation");
        }

        // Read only the authenticated user's discipline interests.
        const {
            data: interestRows,
            error: interestsError
        } = await supabase
            .from("interests")
            .select("discipline_id")
            .eq("user_id", actorId);

        if (interestsError) throw interestsError;

        const interestIds = [
            ...new Set(
                (interestRows || [])
                    .map(item => item.discipline_id)
                    .filter(Boolean)
            )
        ];

        const interestSet = new Set(interestIds);

        let interests = [];

        if (interestIds.length > 0) {
            const {
                data: disciplines,
                error: disciplinesError
            } = await supabase
                .from("disciplines")
                .select("id, name")
                .in("id", interestIds)
                .order("name", { ascending: true });

            if (disciplinesError) throw disciplinesError;

            interests = disciplines || [];
        }

        const metadata = { scope, interests };

        if (scope === "recommended" && interestIds.length === 0) {
            return paginatedResponse(
                res, [], 0, paging, metadata
            );
        }

        let groupsQuery = supabase
            .from("class_groups")
            .select(`
                id,
                name,
                description,
                location,
                disciplines (id, name),
                levels (id, name),

                eligibleInstructors:group_instructors!inner (
                    profiles!group_instructors_instructor_id_fkey!inner (
                        id,
                        first_name,
                        last_name
                    )
                ),

                ownEnrollment:enrollments (
                    id
                ),

                ownTeaching:group_instructors (
                    id
                ),

                ownPending:enrollment_requests (
                    id,
                    requested_at
                )
            `, { count: "exact" })
            .eq("is_active", true)
            .eq("is_public", true)
            .eq("eligibleInstructors.profiles.role", "INSTRUCTOR")
            .eq("eligibleInstructors.profiles.status", "ACTIVE")
            .eq("ownEnrollment.member_id", actorId)
            .eq("ownTeaching.instructor_id", actorId)
            .eq("ownPending.member_id", actorId)
            .eq("ownPending.status", "PENDING");

        // Filter before pagination so recommendations
        // are never hidden on later discovery pages.
        if (scope === "recommended") {
            groupsQuery = groupsQuery.in(
                "discipline_id",
                interestIds
            );
        } else if (scope === "other" && interestIds.length > 0) {
            groupsQuery = groupsQuery.not(
                "discipline_id",
                "in",
                `(${interestIds.join(",")})`
            );
        }

        const { data, error, count } = await groupsQuery
            .order("name", { ascending: true })
            .order("id", { ascending: true })
            .range(paging.from, paging.to);

        if (error) throw error;

        const items = data.map(group => {
            const alreadyEnrolled =
                group.ownEnrollment.length > 0;

            const alreadyTeaching =
                group.ownTeaching.length > 0;

            const pending = group.ownPending[0] ?? null;

            let enrollmentStatus = "AVAILABLE";

            if (alreadyTeaching) {
                enrollmentStatus = "TEACHING";
            } else if (alreadyEnrolled) {
                enrollmentStatus = "ENROLLED";
            } else if (pending) {
                enrollmentStatus = "PENDING";
            }

            return {
                ...groupRef(group),
                matchesInterest: interestSet.has(
                    group.disciplines?.id
                ),
                description: group.description,

                instructors: group.eligibleInstructors
                    .filter(item => item.profiles)
                    .map(item => personRef(item.profiles))
                    .sort((a, b) =>
                        a.lastName.localeCompare(b.lastName, "fi") ||
                        a.firstName.localeCompare(b.firstName, "fi")
                    ),

                enrollmentStatus,
                alreadyEnrolled,
                alreadyTeaching,

                pendingRequest: pending
                    ? {
                        id: pending.id,
                        requestedAt: pending.requested_at
                    }
                    : null,

                canRequest: enrollmentStatus === "AVAILABLE"
            };
        });

        return paginatedResponse(
            res, items, count, paging, metadata
        );

    } catch (error) {
        return handleError(res, "listAvailableGroups", error);
    }
}

// GET /api/member/enrollment-requests
async function listOwnEnrollmentRequests(req, res) {
    res.set("Cache-Control", "private, no-store");

    if (!MEMBER_ROLES.includes(req.user.role)) {
        return sendError(res, 403, "forbidden");
    }

    const paging = pagination(req);

    if (!paging) {
        return sendError(res, 422, "validation");
    }

    const status = req.query.status;

    if (
        status !== undefined &&
        !["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"]
            .includes(status)
    ) {
        return sendError(res, 422, "validation");
    }

    try {
        let request = supabase
            .from("enrollment_requests")
            .select(`
                id,
                status,
                requested_at,
                resolved_at,
                rejection_reason,

                class_groups (
                    id,
                    name,
                    location,
                    disciplines (id, name),
                    levels (id, name)
                )
            `, { count: "exact" })
            .eq("member_id", req.user.id);

        if (status !== undefined) {
            request = request.eq("status", status);
        }

        const { data, error, count } = await request
            .order("requested_at", { ascending: false })
            .order("id", { ascending: false })
            .range(paging.from, paging.to);

        if (error) throw error;

        const items = data.map(row => ({
            id: row.id,
            status: row.status,
            requestedAt: row.requested_at,
            resolvedAt: row.resolved_at,
            rejectionReason: row.rejection_reason,
            classGroup: groupRef(row.class_groups),
            canWithdraw: row.status === "PENDING"
        }));

        return paginatedResponse(res, items, count, paging);

    } catch (error) {
        return handleError(
            res,
            "listOwnEnrollmentRequests",
            error
        );
    }
}

// GET /api/teaching/enrollment-requests
async function listTeachingEnrollmentRequests(req, res) {
    res.set("Cache-Control", "private, no-store");

    if (req.user.role !== "INSTRUCTOR") {
        return sendError(res, 403, "forbidden");
    }

    const paging = pagination(req);

    if (!paging) {
        return sendError(res, 422, "validation");
    }

    try {
        const { data, error, count } = await supabase
            .from("enrollment_requests")
            .select(`
                id,
                status,
                requested_at,

                applicant:profiles!enrollment_requests_member_id_fkey!inner (
                    id,
                    first_name,
                    last_name
                ),

                class_groups!inner (
                    id,
                    name,
                    location,
                    is_active,
                    is_public,
                    disciplines (id, name),
                    levels (id, name),

                    assignedInstructor:group_instructors!inner (
                        id
                    )
                )
            `, { count: "exact" })
            .eq("status", "PENDING")
            .neq("member_id", req.user.id)
            .eq("applicant.status", "ACTIVE")
            .in("applicant.role", MEMBER_ROLES)
            .eq(
                "class_groups.assignedInstructor.instructor_id",
                req.user.id
            )
            .order("requested_at", { ascending: true })
            .order("id", { ascending: true })
            .range(paging.from, paging.to);

        if (error) throw error;

        const items = data.map(row => ({
            id: row.id,
            status: row.status,
            requestedAt: row.requested_at,

            applicant: personRef(row.applicant),

            classGroup: {
                ...groupRef(row.class_groups),
                isActive: row.class_groups.is_active,
                isPublic: row.class_groups.is_public
            }
        }));

        return paginatedResponse(res, items, count, paging);

    } catch (error) {
        return handleError(
            res,
            "listTeachingEnrollmentRequests",
            error
        );
    }
}

module.exports = {
    listAvailableGroups,
    listOwnEnrollmentRequests,
    listTeachingEnrollmentRequests
};
