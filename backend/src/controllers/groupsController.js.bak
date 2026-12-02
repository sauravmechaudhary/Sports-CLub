const supabase = require("../config/supabase");

// GET /api/admin/groups
async function listGroups(req, res) {
    try {
        const { data, error } = await supabase
            .from("class_groups")
            .select(`
                id,
                name,
                is_active,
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

            discipline: group.disciplines,
            level: group.levels,

            participantCount:
                group.enrollments?.[0]?.count ?? 0,

            instructors: (group.group_instructors ?? [])
                .filter((item) => item.profiles)
                .map((item) => ({
                    id: item.profiles.id,
                    firstName: item.profiles.first_name,
                    lastName: item.profiles.last_name
                }))
                .sort((a, b) =>
                    a.lastName.localeCompare(b.lastName, "fi") ||
                    a.firstName.localeCompare(b.firstName, "fi")
                ),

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

module.exports = {
    listGroups
};
