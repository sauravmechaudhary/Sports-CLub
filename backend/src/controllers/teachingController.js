const supabase = require("../config/supabase");

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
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

function comparePeople(a, b) {
    return (
        a.lastName.localeCompare(b.lastName, "fi") ||
        a.firstName.localeCompare(b.firstName, "fi")
    );
}

// GET /api/teaching
async function getTeachingOverview(req, res) {
    try {
        if (req.user.role !== "INSTRUCTOR") {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        const instructorId = req.user.id;
        const groups = [];
        const batchSize = 500;

        // Retrieve assigned class groups.
        for (let offset = 0; ; offset += batchSize) {
            const { data, error } = await supabase
                .from("group_instructors")
                .select(`
                    class_group_id,
                    class_groups (
                        id,
                        name,
                        location,
                        disciplines (id, name),
                        levels (id, name),
                        enrollments (count)
                    )
                `)
                .eq("instructor_id", instructorId)
                .order("class_group_id")
                .range(offset, offset + batchSize - 1);

            if (error) throw error;

            for (const item of data) {
                const group = item.class_groups;

                if (!group) continue;

                groups.push({
                    ...groupRef(group),
                    participantCount:
                        group.enrollments?.[0]?.count ?? 0
                });
            }

            if (data.length < batchSize) break;
        }

        groups.sort((a, b) =>
            a.name.localeCompare(b.name, "fi")
        );

        // Retrieve the next ten personally assigned sessions.
        const { data: sessions, error: sessionsError } =
            await supabase
                .from("class_sessions")
                .select(`
                    id,
                    starts_at,
                    ends_at,
                    status,
                    class_groups (
                        id,
                        name,
                        location
                    )
                `)
                .eq("instructor_id", instructorId)
                .gte("starts_at", new Date().toISOString())
                .order("starts_at", { ascending: true })
                .order("id", { ascending: true })
                .limit(10);

        if (sessionsError) throw sessionsError;

        const upcoming = sessions
            .filter(session => session.class_groups)
            .map(session => ({
                id: session.id,
                startsAt: session.starts_at,
                endsAt: session.ends_at,
                status: session.status,
                classGroup: session.class_groups
            }));

        return res.json({
            groups,
            upcoming
        });

    } catch (error) {
        console.error(
            "Teaching overview error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// GET /api/teaching/groups/:id
async function getTeachingParticipants(req, res) {
    res.set("Cache-Control", "private, no-store");

    try {
        const { id } = req.params;
        const { role, id: userId } = req.user;

        if (!["ADMIN", "INSTRUCTOR"].includes(role)) {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Instructors must teach the group or have
        // a personally assigned session in the group.
        if (role === "INSTRUCTOR") {
            const [assignment, session] = await Promise.all([
                supabase
                    .from("group_instructors")
                    .select("id")
                    .eq("class_group_id", id)
                    .eq("instructor_id", userId)
                    .limit(1),

                supabase
                    .from("class_sessions")
                    .select("id")
                    .eq("class_group_id", id)
                    .eq("instructor_id", userId)
                    .limit(1)
            ]);

            if (assignment.error) throw assignment.error;
            if (session.error) throw session.error;

            if (
                assignment.data.length === 0 &&
                session.data.length === 0
            ) {
                return res.status(403).json({
                    error: "forbidden"
                });
            }
        }

        // Retrieve group details only after authorization.
        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select(`
                    id,
                    name,
                    location,
                    disciplines (id, name),
                    levels (id, name)
                `)
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Retrieve attendance progression for this group.
        // The database view is the source of truth.
        const attendanceByEnrollment = new Map();
        const summaryBatchSize = 500;

        for (
            let offset = 0;
            ;
            offset += summaryBatchSize
        ) {
            const { data, error } = await supabase
                .from("enrollment_attendance_summary")
                .select(`
                    enrollment_id,
                    track_new_member,
                    attended_count,
                    is_new,
                    remaining_attendances
                `)
                .eq("class_group_id", id)
                .order("enrollment_id")
                .range(
                    offset,
                    offset + summaryBatchSize - 1
                );

            if (error) throw error;

            for (const summary of data) {
                attendanceByEnrollment.set(
                    summary.enrollment_id,
                    summary
                );
            }

            if (data.length < summaryBatchSize) break;
        }

        // Retrieve only active participants and
        // the contact fields required for training.
        const participants = [];
        const batchSize = 500;

        for (let offset = 0; ; offset += batchSize) {
            const { data, error } = await supabase
                .from("enrollments")
                .select(`
                    id,
                    profiles!enrollments_member_id_fkey!inner (
                        id,
                        first_name,
                        last_name,
                        email,
                        phone,
                        emergency_contact
                    )
                `)
                .eq("class_group_id", id)
                .eq("profiles.status", "ACTIVE")
                .order("id")
                .range(offset, offset + batchSize - 1);

            if (error) throw error;

            for (const item of data) {
                const person = item.profiles;

                if (!person) continue;

                const summary =
                    attendanceByEnrollment.get(item.id);

                if (!summary) {
                    throw new Error(
                        "Missing enrollment attendance summary"
                    );
                }

                participants.push({
                    id: person.id,
                    enrollmentId: item.id,
                    firstName: person.first_name,
                    lastName: person.last_name,
                    email: person.email,
                    phone: person.phone,
                    emergencyContact: person.emergency_contact,
                    trackNewMember: summary.track_new_member,
                    attendedCount: summary.attended_count,
                    isNew: summary.is_new,
                    remainingAttendances:
                        summary.remaining_attendances
                });
            }

            if (data.length < batchSize) break;
        }

        participants.sort(comparePeople);

        return res.json({
            ...groupRef(group),
            participants
        });

    } catch (error) {
        console.error(
            "Teaching participants error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    getTeachingOverview,
    getTeachingParticipants
};
