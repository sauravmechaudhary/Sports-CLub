const supabase = require("../config/supabase");

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// GET /api/admin/groups/:id/enrollable
async function listEnrollable(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Verify that the class group exists
        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select("id")
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Fetch eligible people and existing assignments
        const [
            peopleResult,
            enrollmentsResult,
            instructorsResult
        ] = await Promise.all([
            supabase
                .from("profiles")
                .select("id, first_name, last_name, role")
                .eq("status", "ACTIVE")
                .in("role", ["MEMBER", "INSTRUCTOR"]),

            supabase
                .from("enrollments")
                .select("member_id")
                .eq("class_group_id", id),

            supabase
                .from("group_instructors")
                .select("instructor_id")
                .eq("class_group_id", id)
        ]);

        for (const result of [
            peopleResult,
            enrollmentsResult,
            instructorsResult
        ]) {
            if (result.error) throw result.error;
        }

        // Exclude existing participants and instructors
        const excludedIds = new Set([
            ...enrollmentsResult.data.map(
                (item) => item.member_id
            ),
            ...instructorsResult.data.map(
                (item) => item.instructor_id
            )
        ]);

        const people = peopleResult.data
            .filter((person) => !excludedIds.has(person.id))
            .map((person) => ({
                id: person.id,
                firstName: person.first_name,
                lastName: person.last_name,
                role: person.role
            }))
            .sort((a, b) =>
                a.lastName.localeCompare(b.lastName, "fi") ||
                a.firstName.localeCompare(b.firstName, "fi")
            );

        return res.json(people);

    } catch (error) {
        console.error(
            "List enrollable people error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Shared participant management handler
async function manageEnrollments(req, res, functionName) {
    try {
        const { id } = req.params;
        const { memberIds } = req.body || {};

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        if (!Array.isArray(memberIds)) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    memberIds: ["invalid"]
                }
            });
        }

        // Ignore invalid IDs and remove duplicates
        const validIds = [
            ...new Set(
                memberIds
                    .filter(isUuid)
                    .map((value) => value.toLowerCase())
            )
        ];

        // Execute the protected database function
        const { data, error } = await supabase.rpc(
            functionName,
            {
                p_group_id: id,
                p_member_ids: validIds,
                p_actor_id: req.user.id
            }
        );

        if (error) throw error;

        if (data?.error === "forbidden") {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (data?.error === "groupNotFound") {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        if (
            !Number.isInteger(data?.count) ||
            data.count < 0
        ) {
            throw new Error(
                "Invalid enrollment response"
            );
        }

        return res.status(200).json({
            count: data.count
        });

    } catch (error) {
        console.error(
            "Participant management error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// POST /api/admin/groups/:id/enrollments
async function enrollMembers(req, res) {
    return manageEnrollments(
        req,
        res,
        "enroll_group_members"
    );
}

// POST /api/admin/groups/:id/enrollments/remove
async function unenrollMembers(req, res) {
    return manageEnrollments(
        req,
        res,
        "unenroll_group_members"
    );
}

module.exports = {
    listEnrollable,
    enrollMembers,
    unenrollMembers
};
