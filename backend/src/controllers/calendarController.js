const supabase = require("../config/supabase");

async function listEvents(req, res) {
    try {
        const {
            start,
            end,
            disciplineId,
            levelId,
            instructorId
        } = req.query;

        const startTime = Date.parse(start);
        const endTime = Date.parse(end);

        // Validate the requested calendar date range.
        if (
            typeof start !== "string" ||
            typeof end !== "string" ||
            Number.isNaN(startTime) ||
            Number.isNaN(endTime) ||
            endTime <= startTime ||
            endTime - startTime > 100 * 86400000
        ) {
            return res.status(400).json({
                error: "validation"
            });
        }

        // Validate optional UUID filters.
        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        for (const filter of [
            disciplineId,
            levelId,
            instructorId
        ]) {
            if (
                filter !== undefined &&
                (
                    typeof filter !== "string" ||
                    !uuidPattern.test(filter)
                )
            ) {
                return res.status(400).json({
                    error: "validation"
                });
            }
        }

        const startIso = new Date(startTime).toISOString();
        const endIso = new Date(endTime).toISOString();


        // Determine the user's calendar access.
        const isAdmin = req.user.role === "ADMIN";
        const isInstructor = req.user.role === "INSTRUCTOR";
        const enrolledGroupIds = new Set();

        if (!isAdmin) {
            const enrollmentBatchSize = 500;

            for (
                let offset = 0;
                ;
                offset += enrollmentBatchSize
            ) {
                const { data, error } = await supabase
                    .from("enrollments")
                    .select("class_group_id")
                    .eq("member_id", req.user.id)
                    .order("class_group_id")
                    .range(
                        offset,
                        offset + enrollmentBatchSize - 1
                    );

                if (error) throw error;

                for (const enrollment of data) {
                    enrolledGroupIds.add(
                        enrollment.class_group_id
                    );
                }

                if (data.length < enrollmentBatchSize) break;
            }
        }

        // Members without enrollments have an empty calendar.
        if (
            !isAdmin &&
            !isInstructor &&
            enrolledGroupIds.size === 0
        ) {
            return res.json([]);
        }

        // Retrieve sessions and their related information.
        let query = supabase
            .from("class_sessions")
            .select(`
                id,
                starts_at,
                ends_at,
                status,
                note,
                instructor_id,
                class_groups!inner (
                    id,
                    name,
                    location,
                    discipline_id,
                    level_id,
                    disciplines (
                        id,
                        name
                    ),
                    levels (
                        id,
                        name
                    )
                ),
                profiles!class_sessions_instructor_id_fkey (
                    first_name,
                    last_name
                )
            `)
            .lt("starts_at", endIso)
            .gt("ends_at", startIso)
            .order("starts_at", { ascending: true })
            .order("id", { ascending: true });

        // Apply optional calendar filters.
        if (disciplineId) {
            query = query.eq(
                "class_groups.discipline_id",
                disciplineId
            );
        }

        if (levelId) {
            query = query.eq(
                "class_groups.level_id",
                levelId
            );
        }

        if (instructorId) {
            query = query.eq(
                "instructor_id",
                instructorId
            );
        }

        // Retrieve all matching sessions in batches.
        const sessions = [];
        const batchSize = 500;

        for (let offset = 0; ; offset += batchSize) {
            const { data, error } = await query.range(
                offset,
                offset + batchSize - 1
            );

            if (error) throw error;

            // Enforce access before returning any session.
            const visibleSessions = data.filter((session) =>
                isAdmin ||
                enrolledGroupIds.has(session.class_groups.id) ||
                (
                    isInstructor &&
                    session.instructor_id === req.user.id
                )
            );

            sessions.push(...visibleSessions);

            if (data.length < batchSize) break;
        }

        // Convert database records into FullCalendar events.
        const events = sessions.map((session) => {
            const group = session.class_groups;
            const instructor = session.profiles;

            return {
                id: session.id,
                title: group.name,
                start: new Date(session.starts_at).toISOString(),
                end: new Date(session.ends_at).toISOString(),
                extendedProps: {
                    classGroupId: group.id,
                    discipline: group.disciplines?.name ?? "",
                    level: group.levels?.name ?? "",
                    instructor: instructor
                        ? [
                            instructor.first_name,
                            instructor.last_name
                        ].filter(Boolean).join(" ")
                        : null,
                    location: group.location,
                    status: session.status,
                    note: session.note,
                    canViewParticipants:
                        isAdmin ||
                        (
                            isInstructor &&
                            session.instructor_id === req.user.id
                        )
                }
            };
        });

        return res.json(events);

    } catch (error) {
        console.error("Calendar events error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    listEvents
};
