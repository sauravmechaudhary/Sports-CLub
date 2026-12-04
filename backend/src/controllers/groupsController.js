const supabase = require("../config/supabase");

// Helper: validate UUID
function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Helper: format person reference
function personRef(person) {
    if (!person) return null;

    return {
        id: person.id,
        firstName: person.first_name,
        lastName: person.last_name
    };
}

// Helper: sort people
function comparePeople(a, b) {
    return (
        a.lastName.localeCompare(b.lastName, "fi") ||
        a.firstName.localeCompare(b.firstName, "fi")
    );
}

// GET /api/admin/groups
async function listGroups(req, res) {
    try {
        const { data, error } = await supabase
            .from("class_groups")
            .select(`
                id,
                name,
                is_active,
                is_public,
                disciplines (
                    id,
                    name
                ),
                levels (
                    id,
                    name
                ),
                enrollments (
                    count
                ),
                group_instructors (
                    profiles (
                        id,
                        first_name,
                        last_name
                    )
                ),
                weekly_schedule_rules (
                    id,
                    weekday,
                    start_time,
                    end_time
                )
            `)
            .order("is_active", { ascending: false })
            .order("name", { ascending: true });

        if (error) throw error;

        const groups = data.map((group) => ({
            id: group.id,
            name: group.name,
            isActive: group.is_active,
            isPublic: group.is_public,

            discipline: group.disciplines,
            level: group.levels,

            participantCount:
                group.enrollments?.[0]?.count ?? 0,

            instructors: (group.group_instructors ?? [])
                .filter((item) => item.profiles)
                .map((item) => personRef(item.profiles))
                .sort(comparePeople),

            schedule: (group.weekly_schedule_rules ?? [])
                .map((rule) => ({
                    id: rule.id,
                    weekday: rule.weekday,
                    startTime: rule.start_time.slice(0, 5),
                    endTime: rule.end_time.slice(0, 5)
                }))
                .sort((a, b) =>
                    a.weekday - b.weekday ||
                    a.startTime.localeCompare(b.startTime)
                )
        }));

        groups.sort((a, b) =>
            Number(b.isActive) - Number(a.isActive) ||
            a.name.localeCompare(b.name, "fi")
        );

        return res.json(groups);

    } catch (error) {
        console.error("List groups error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// GET /api/admin/groups/:id
async function getGroup(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Get basic group information
        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select(`
                    id,
                    name,
                    description,
                    location,
                    is_active,
                    is_public,
                    disciplines (
                        id,
                        name
                    ),
                    levels (
                        id,
                        name
                    )
                `)
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Fetch related information in parallel
        const [
            instructorsResult,
            participantsResult,
            scheduleResult,
            sessionsResult
        ] = await Promise.all([

            // Assigned instructors
            supabase
                .from("group_instructors")
                .select(`
                    profiles!group_instructors_instructor_id_fkey (
                        id,
                        first_name,
                        last_name
                    )
                `)
                .eq("class_group_id", id),

            // Enrolled participants
            supabase
                .from("enrollments")
                .select(`
                    profiles!enrollments_member_id_fkey (
                        id,
                        first_name,
                        last_name,
                        email,
                        role,
                        status
                    )
                `)
                .eq("class_group_id", id),

            // Weekly schedule rules
            supabase
                .from("weekly_schedule_rules")
                .select(`
                    id,
                    weekday,
                    start_time,
                    end_time,
                    valid_from,
                    valid_until,
                    profiles!weekly_schedule_rules_instructor_id_fkey (
                        id,
                        first_name,
                        last_name
                    )
                `)
                .eq("class_group_id", id)
                .order("weekday", { ascending: true })
                .order("start_time", { ascending: true }),

            // Next eight upcoming sessions
            supabase
                .from("class_sessions")
                .select(`
                    id,
                    starts_at,
                    ends_at,
                    status,
                    is_public,
                    profiles!class_sessions_instructor_id_fkey (
                        id,
                        first_name,
                        last_name
                    )
                `)
                .eq("class_group_id", id)
                .gte("starts_at", new Date().toISOString())
                .order("starts_at", { ascending: true })
                .order("id", { ascending: true })
                .limit(8)
        ]);

        // Check database errors
        for (const result of [
            instructorsResult,
            participantsResult,
            scheduleResult,
            sessionsResult
        ]) {
            if (result.error) throw result.error;
        }

        // Format instructors
        const instructors = instructorsResult.data
            .filter((item) => item.profiles)
            .map((item) => personRef(item.profiles))
            .sort(comparePeople);

        // Format participants
        const participants = participantsResult.data
            .filter((item) => item.profiles)
            .map((item) => ({
                id: item.profiles.id,
                firstName: item.profiles.first_name,
                lastName: item.profiles.last_name,
                email: item.profiles.email,
                role: item.profiles.role,
                status: item.profiles.status
            }))
            .sort(comparePeople);

        // Format weekly schedule
        const schedule = scheduleResult.data.map((rule) => ({
            id: rule.id,
            weekday: rule.weekday,
            startTime: rule.start_time.slice(0, 5),
            endTime: rule.end_time.slice(0, 5),
            validFrom: rule.valid_from,
            validUntil: rule.valid_until,
            instructor: personRef(rule.profiles)
        }));

        // Format upcoming sessions
        const upcomingSessions = sessionsResult.data.map((session) => ({
            id: session.id,
            startsAt: session.starts_at,
            endsAt: session.ends_at,
            status: session.status,
            isPublic: session.is_public,
            instructor: personRef(session.profiles)
        }));

        // Return complete group details
        return res.json({
            id: group.id,
            name: group.name,
            description: group.description,
            location: group.location,
            isActive: group.is_active,
            isPublic: group.is_public,
            discipline: group.disciplines,
            level: group.levels,
            instructors,
            participants,
            schedule,
            upcomingSessions
        });

    } catch (error) {
        console.error("Get group error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    listGroups,
    getGroup
};