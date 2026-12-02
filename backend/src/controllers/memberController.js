const supabase = require("../config/supabase");

function sendError(res, status, error) {
    return res.status(status).json({ error });
}

function compareText(a, b) {
    return a.localeCompare(b, "fi");
}

// GET /api/disciplines  (public - the sign-up form uses it)
async function listDisciplines(req, res) {
    try {
        const [disciplinesResult, groupsResult] = await Promise.all([
            supabase.from("disciplines").select("id, name, description"),
            supabase.from("class_groups").select("discipline_id")
        ]);

        if (disciplinesResult.error) throw disciplinesResult.error;
        if (groupsResult.error) throw groupsResult.error;

        const counts = new Map();
        for (const group of groupsResult.data || []) {
            counts.set(
                group.discipline_id,
                (counts.get(group.discipline_id) || 0) + 1
            );
        }

        const items = (disciplinesResult.data || [])
            .sort((a, b) => compareText(a.name, b.name))
            .map(discipline => ({
                id: discipline.id,
                name: discipline.name,
                description: discipline.description ?? null,
                classGroupCount: counts.get(discipline.id) || 0
            }));

        return res.json(items);
    } catch (error) {
        console.error("List disciplines error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

// GET /api/profile  (own profile)
async function getProfile(req, res) {
    try {
        const id = req.user.id;

        const { data: person, error } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;
        if (!person) return sendError(res, 404, "notFound");

        const [teachingResult, enrollmentsResult] = await Promise.all([
            supabase
                .from("group_instructors")
                .select("class_group_id")
                .eq("instructor_id", id),
            supabase
                .from("enrollments")
                .select("class_group_id")
                .eq("member_id", id)
        ]);

        if (teachingResult.error) throw teachingResult.error;
        if (enrollmentsResult.error) throw enrollmentsResult.error;

        const teachingIds = new Set(
            teachingResult.data.map(item => item.class_group_id)
        );
        const enrolledIds = new Set(
            enrollmentsResult.data.map(item => item.class_group_id)
        );
        const groupIds = [...new Set([...teachingIds, ...enrolledIds])];

        let groups = [];
        if (groupIds.length) {
            const { data, error: groupsError } = await supabase
                .from("class_groups")
                .select(`
                    id,
                    name,
                    disciplines (id, name),
                    levels (id, name)
                `)
                .in("id", groupIds);

            if (groupsError) throw groupsError;
            groups = data || [];
        }

        const groupRef = group => ({
            id: group.id,
            name: group.name,
            discipline: group.disciplines
                ? { id: group.disciplines.id, name: group.disciplines.name }
                : null,
            level: group.levels
                ? { id: group.levels.id, name: group.levels.name }
                : null
        });

        const pick = ids =>
            groups
                .filter(group => ids.has(group.id))
                .map(groupRef)
                .sort((a, b) => compareText(a.name, b.name));

        return res.json({
            id: person.id,
            firstName: person.first_name,
            lastName: person.last_name,
            email: person.email,
            phone: person.phone,
            role: person.role,
            status: person.status,
            dateOfBirth: person.date_of_birth,
            emergencyContact: person.emergency_contact,
            createdAt: person.created_at,
            enrollments: pick(enrolledIds),
            teachingGroups: pick(teachingIds)
        });
    } catch (error) {
        console.error("Get profile error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

// PATCH /api/profile/contact  - people may only change phone + emergency contact
async function updateContact(req, res) {
    try {
        const body = req.body || {};
        const fieldErrors = {};
        const updates = {};
        const changedFields = [];

        for (const field of ["phone", "emergencyContact"]) {
            if (!Object.prototype.hasOwnProperty.call(body, field)) continue;

            let value = body[field];

            if (value !== null && typeof value !== "string") {
                fieldErrors[field] = ["invalid"];
                continue;
            }

            value = value === null ? null : value.trim() || null;

            if (field === "phone" && value !== null) {
                if (!/^\+?[0-9 ()-]{6,20}$/.test(value)) {
                    fieldErrors.phone = ["phone"];
                    continue;
                }
            }

            if (value !== null && value.length > 200) {
                fieldErrors[field] = ["tooLong"];
                continue;
            }

            updates[field === "phone" ? "phone" : "emergency_contact"] = value;
            changedFields.push(field);
        }

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({ error: "validation", fieldErrors });
        }

        if (changedFields.length === 0) {
            return sendError(res, 400, "validation");
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update(updates)
            .eq("id", req.user.id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.updateContact",
                entity_type: "User",
                entity_id: req.user.id,
                // Only the names of changed fields, never the personal data.
                details: { fields: changedFields }
            });

        if (auditError) throw auditError;

        return res.status(204).send();
    } catch (error) {
        console.error("Update contact error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

module.exports = { listDisciplines, getProfile, updateContact };