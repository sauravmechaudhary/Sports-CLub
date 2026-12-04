const supabase = require("../config/supabase");
const {
    sendRecoveryEmail
} = require("./passwordRecoveryController");

function sendError(res, status, error) {
    return res.status(status).json({ error });
}

function compareText(a, b) {
    return a.localeCompare(b, "fi");
}

function comparePeople(a, b) {
    return (
        compareText(a.last_name, b.last_name) ||
        compareText(a.first_name, b.first_name)
    );
}

async function listPeople(req, res) {
    try {
        const {
            q = "",
            role,
            status,
            disciplineId,
            page = "1"
        } = req.query;

        const pageNumber = Number(page);

        if (
            !Number.isInteger(pageNumber) ||
            pageNumber < 1 ||
            (role && !["ADMIN", "INSTRUCTOR", "MEMBER"].includes(role)) ||
            (status && !["PENDING", "ACTIVE", "PAUSED", "REMOVED"].includes(status))
        ) {
            return sendError(res, 400, "validation");
        }

        const { data: profiles, error } = await supabase
            .from("profiles")
            .select("id, first_name, last_name, email, phone, role, status");

        if (error) throw error;

        let people = profiles || [];

        if (role) {
            people = people.filter(person => person.role === role);
        }

        people = people.filter(person =>
            status ? person.status === status : person.status !== "REMOVED"
        );

        const terms = String(q)
            .trim()
            .toLocaleLowerCase("fi")
            .split(/\s+/)
            .filter(Boolean);

        people = people.filter(person => {
            const fields = [
                person.first_name,
                person.last_name,
                person.email
            ].map(value => value.toLocaleLowerCase("fi"));

            return terms.every(term =>
                fields.some(field => field.includes(term))
            );
        });

        if (disciplineId) {
            const [
                interestsResult,
                enrollmentsResult,
                instructorsResult,
                groupsResult
            ] = await Promise.all([
                supabase
                    .from("interests")
                    .select("user_id")
                    .eq("discipline_id", disciplineId),

                supabase
                    .from("enrollments")
                    .select("member_id, class_group_id"),

                supabase
                    .from("group_instructors")
                    .select("instructor_id, class_group_id"),

                supabase
                    .from("class_groups")
                    .select("id")
                    .eq("discipline_id", disciplineId)
            ]);

            const results = [
                interestsResult,
                enrollmentsResult,
                instructorsResult,
                groupsResult
            ];

            const failed = results.find(result => result.error);

            if (failed) throw failed.error;

            const matchingGroupIds = new Set(
                groupsResult.data.map(group => group.id)
            );

            const matchingUserIds = new Set([
                ...interestsResult.data.map(item => item.user_id),

                ...enrollmentsResult.data
                    .filter(item => matchingGroupIds.has(item.class_group_id))
                    .map(item => item.member_id),

                ...instructorsResult.data
                    .filter(item => matchingGroupIds.has(item.class_group_id))
                    .map(item => item.instructor_id)
            ]);

            people = people.filter(person =>
                matchingUserIds.has(person.id)
            );
        }

        people.sort(comparePeople);

        const total = people.length;
        const pageSize = 20;
        const pageCount = Math.ceil(total / pageSize);

        const items = people.slice(
            (pageNumber - 1) * pageSize,
            pageNumber * pageSize
        ).map(person => ({
            id: person.id,
            firstName: person.first_name,
            lastName: person.last_name,
            email: person.email,
            phone: person.phone,
            role: person.role,
            status: person.status
        }));

        return res.json({
            items,
            total,
            page: pageNumber,
            pageCount
        });

    } catch (error) {
        console.error("List people error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function pendingCount(req, res) {
    try {
        const { count, error } = await supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("status", "PENDING");

        if (error) throw error;

        return res.json({ count: count || 0 });

    } catch (error) {
        console.error("Pending count error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function listInstructors(req, res) {
    try {
        const { data, error } = await supabase
            .from("profiles")
            .select("id, first_name, last_name")
            .eq("role", "INSTRUCTOR")
            .eq("status", "ACTIVE");

        if (error) throw error;

        const instructors = (data || [])
            .sort(comparePeople)
            .map(person => ({
                id: person.id,
                firstName: person.first_name,
                lastName: person.last_name
            }));

        return res.json(instructors);

    } catch (error) {
        console.error("List instructors error:", error.message);
        return sendError(res, 500, "serverError");
    }
}


async function getPerson(req, res) {
    try {
        const { id } = req.params;

        const { data: person, error } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        const [
            interestsResult,
            teachingResult,
            enrollmentsResult
        ] = await Promise.all([
            supabase
                .from("interests")
                .select("discipline_id")
                .eq("user_id", id),

            supabase
                .from("group_instructors")
                .select("class_group_id")
                .eq("instructor_id", id),

            supabase
                .from("enrollments")
                .select("class_group_id")
                .eq("member_id", id)
        ]);

        const results = [
            interestsResult,
            teachingResult,
            enrollmentsResult
        ];

        const failed = results.find(result => result.error);

        if (failed) throw failed.error;

        const disciplineIds = [
            ...new Set(
                interestsResult.data.map(
                    item => item.discipline_id
                )
            )
        ];

        const groupIds = [
            ...new Set([
                ...teachingResult.data.map(
                    item => item.class_group_id
                ),
                ...enrollmentsResult.data.map(
                    item => item.class_group_id
                )
            ])
        ];

        const [
            disciplinesResult,
            groupsResult
        ] = await Promise.all([
            disciplineIds.length
                ? supabase
                    .from("disciplines")
                    .select("id, name")
                    .in("id", disciplineIds)
                : Promise.resolve({
                    data: [],
                    error: null
                }),

            groupIds.length
                ? supabase
                    .from("class_groups")
                    .select(`
                        id,
                        name,
                        disciplines (id, name),
                        levels (id, name)
                    `)
                    .in("id", groupIds)
                : Promise.resolve({
                    data: [],
                    error: null
                })
        ]);

        if (disciplinesResult.error) {
            throw disciplinesResult.error;
        }

        if (groupsResult.error) {
            throw groupsResult.error;
        }

        const disciplines = disciplinesResult.data || [];
        const groups = groupsResult.data || [];

        const groupRef = group => ({
            id: group.id,
            name: group.name,
            discipline: group.disciplines
                ? {
                    id: group.disciplines.id,
                    name: group.disciplines.name
                }
                : null,
            level: group.levels
                ? {
                    id: group.levels.id,
                    name: group.levels.name
                }
                : null
        });

        const sortGroups = items =>
            items.sort(
                (a, b) => compareText(a.name, b.name)
            );

        const teachingGroups = sortGroups(
            groups
                .filter(group =>
                    teachingResult.data.some(
                        item =>
                            item.class_group_id === group.id
                    )
                )
                .map(groupRef)
        );

        const enrollments = sortGroups(
            groups
                .filter(group =>
                    enrollmentsResult.data.some(
                        item =>
                            item.class_group_id === group.id
                    )
                )
                .map(groupRef)
        );

        // Instructor profile information:
        // visible to the instructor and administrators only.
        const canViewInstructorProfile =
            person.role === "INSTRUCTOR" &&
            (
                req.user?.id === person.id ||
                req.user?.role === "ADMIN"
            );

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
            gdprConsentAt: person.gdpr_consent_at,
            approvedAt: person.approved_at,
            createdAt: person.created_at,

            ...(canViewInstructorProfile && {
                bioEn: person.bio_en || "",
                bioFi: person.bio_fi || "",
                publicProfileConsent:
                    person.public_profile_consent === true,
                isPublicInstructor:
                    person.is_public_instructor === true,
                avatarUpdatedAt:
                    person.avatar_updated_at || null
            }),

            interests: disciplines.map(item => ({
                id: item.id,
                name: item.name
            })),

            teachingGroups,
            enrollments
        });

    } catch (error) {
        console.error(
            "Get person error:",
            error.message
        );

        return sendError(res, 500, "serverError");
    }
}

async function updatePerson(req, res) {
    try {
        const { id } = req.params;

        const allowedFields = {
            firstName: "first_name",
            lastName: "last_name",
            email: "email",
            phone: "phone",
            dateOfBirth: "date_of_birth",
            emergencyContact: "emergency_contact"
        };

        const updates = {};
        const changedFields = [];

        for (const [field, column] of Object.entries(allowedFields)) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                let value = req.body[field];

                if (typeof value === "string") {
                    value = value.trim();
                }

                if (field === "email") {
                    value = String(value).toLowerCase();
                }

                updates[column] = value || null;
                changedFields.push(field);
            }
        }

        if (changedFields.length === 0) {
            return sendError(res, 400, "validation");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status, email")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.status === "REMOVED") {
            return sendError(res, 409, "isRemoved");
        }

        if (updates.email) {
            const { data: duplicate, error: duplicateError } = await supabase
                .from("profiles")
                .select("id")
                .ilike("email", updates.email)
                .neq("id", id)
                .maybeSingle();

            if (duplicateError) throw duplicateError;

            if (duplicate) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        email: ["emailTaken"]
                    }
                });
            }
        }

        const emailChanged =
    updates.email && updates.email !== person.email;

let previousAuthEmail = null;

if (emailChanged) {
    const { data: authData, error: authLookupError } =
        await supabase.auth.admin.getUserById(id);

    if (authLookupError) throw authLookupError;

    previousAuthEmail = authData.user?.email;

    if (!previousAuthEmail) {
        return sendError(res, 500, "serverError");
    }

    const { error: authUpdateError } =
        await supabase.auth.admin.updateUserById(id, {
            email: updates.email
        });

    if (authUpdateError) {
        if (
            authUpdateError.code === "email_exists" ||
            authUpdateError.code === "user_already_exists"
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    email: ["emailTaken"]
                }
            });
        }

        throw authUpdateError;
    }
}

const { error: updateError } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", id);

if (updateError && emailChanged) {
    const { error: rollbackError } =
        await supabase.auth.admin.updateUserById(id, {
            email: previousAuthEmail
        });

    if (rollbackError) {
        console.error(
            "Email rollback failed for user:",
            id,
            rollbackError.message
        );

        return sendError(res, 500, "serverError");
    }
}

        if (updateError) {
            if (updateError.code === "23505") {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        email: ["emailTaken"]
                    }
                });
            }

            throw updateError;
        }

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.update",
                entity_type: "User",
                entity_id: id,
                details: {
                    fields: changedFields
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Update person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function changePersonRole(req, res) {
    try {
        const { id } = req.params;
        const { role } = req.body;

        const allowedRoles = ["ADMIN", "INSTRUCTOR", "MEMBER"];

        if (!allowedRoles.includes(role)) {
            return sendError(res, 400, "validation");
        }

        if (id === req.user.id) {
            return sendError(res, 409, "notYourself");
        }

        const { data: person, error: personError } = await supabase
            .from("profiles")
            .select("id, role")
            .eq("id", id)
            .maybeSingle();

        if (personError) throw personError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.role === role) {
            return res.status(204).send();
        }

        if (person.role === "INSTRUCTOR") {
            const { count, error: teachingError } = await supabase
                .from("group_instructors")
                .select("class_group_id", {
                    count: "exact",
                    head: true
                })
                .eq("instructor_id", id);

            if (teachingError) throw teachingError;

            if (count > 0) {
                return res.status(409).json({
                    error: "stillTeaching",
                    params: { count }
                });
            }
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update({ role })
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.changeRole",
                entity_type: "User",
                entity_id: id,
                details: {
                    from: person.role,
                    to: role
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Change person role error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function approvePerson(req, res) {
    try {
        const { id } = req.params;

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status, approved_at, email")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.status !== "PENDING") {
            return sendError(res, 409, "invalidStatusChange");
        }

        const approvedAt = person.approved_at || new Date().toISOString();

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
                status: "ACTIVE",
                approved_at: approvedAt
            })
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.approve",
                entity_type: "User",
                entity_id: id,
                details: {
                    from: "PENDING",
                    to: "ACTIVE"
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Approve person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

// Administrator approval of an instructor's public profile.
async function setPublicInstructorApproval(req, res) {
    try {
        const { id } = req.params;
        const { approved } = req.body || {};

        if (typeof approved !== "boolean") {
            return sendError(res, 422, "validation");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, role, status, public_profile_consent, is_public_instructor")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.role !== "INSTRUCTOR") {
            return sendError(res, 409, "invalidRole");
        }

        if (approved) {
            if (person.status !== "ACTIVE") {
                return sendError(res, 409, "notActive");
            }

            if (person.public_profile_consent !== true) {
                return sendError(res, 409, "publicationConsentRequired");
            }
        }

        if (person.is_public_instructor === approved) {
            return res.status(204).send();
        }

        let query = supabase
            .from("profiles")
            .update({
                is_public_instructor: approved
            })
            .eq("id", id)
            .eq("role", "INSTRUCTOR");

        if (approved) {
            query = query
                .eq("status", "ACTIVE")
                .eq("public_profile_consent", true);
        }

        const { data, error: updateError } = await query
            .select("id")
            .maybeSingle();

        if (updateError) throw updateError;

        if (!data) {
            return sendError(res, 409, "publicationConsentRequired");
        }

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: approved
                    ? "instructor.publicProfileApproved"
                    : "instructor.publicProfileRevoked",
                entity_type: "User",
                entity_id: id,
                details: {
                    approved,
                    consent: person.public_profile_consent
                }
            });

        if (auditError) throw auditError;

        res.setHeader("Cache-Control", "no-store");
        return res.status(204).send();

    } catch (error) {
        console.error(
            "Public instructor approval error:",
            error.message
        );

        return sendError(res, 500, "serverError");
    }
}

async function pausePerson(req, res) {
    try {
        const { id } = req.params;

        if (id === req.user.id) {
            return sendError(res, 409, "notYourself");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.status !== "ACTIVE") {
            return sendError(res, 409, "invalidStatusChange");
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
    status: "PAUSED",
    sessions_valid_after: new Date().toISOString()
})
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.pause",
                entity_type: "User",
                entity_id: id,
                details: {
                    from: "ACTIVE",
                    to: "PAUSED"
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Pause person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function reactivatePerson(req, res) {
    try {
        const { id } = req.params;

        if (id === req.user.id) {
            return sendError(res, 409, "notYourself");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status, approved_at")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (!["PAUSED", "REMOVED"].includes(person.status)) {
            return sendError(res, 409, "invalidStatusChange");
        }
        if (
    person.email === `removed-${id}@anonymized.invalid`
) {
    return sendError(res, 409, "isAnonymized");
}

        const approvedAt = person.approved_at || new Date().toISOString();

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
    status: "ACTIVE",
    approved_at: approvedAt,
    sessions_valid_after: new Date().toISOString()
})
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.reactivate",
                entity_type: "User",
                entity_id: id,
                details: {
                    from: person.status,
                    to: "ACTIVE"
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Reactivate person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function removePerson(req, res) {
    try {
        const { id } = req.params;

        if (id === req.user.id) {
            return sendError(res, 409, "notYourself");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (!["PENDING", "ACTIVE", "PAUSED"].includes(person.status)) {
            return sendError(res, 409, "invalidStatusChange");
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
    status: "REMOVED",
    sessions_valid_after: new Date().toISOString()
})
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.remove",
                entity_type: "User",
                entity_id: id,
                details: {
                    from: person.status,
                    to: "REMOVED"
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Remove person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}

async function anonymizePerson(req, res) {
    try {
        const { id } = req.params;

        if (id === req.user.id) {
            return sendError(res, 409, "notYourself");
        }

        const { data: person, error: lookupError } = await supabase
            .from("profiles")
            .select("id, status")
            .eq("id", id)
            .maybeSingle();

        if (lookupError) throw lookupError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.status !== "REMOVED") {
            return sendError(res, 409, "invalidStatusChange");
        }

        const anonymousEmail = `removed-${id}@anonymized.invalid`;

        const { error: authError } = await supabase.auth.admin.updateUserById(
    id,
    {
        email: anonymousEmail,
        email_confirm: true,
        ban_duration: "876000h"
    }
);

        // Remove personal relationships.
        const { error: interestsError } = await supabase
            .from("interests")
            .delete()
            .eq("user_id", id);

        if (interestsError) throw interestsError;

        const { error: enrollmentsError } = await supabase
            .from("enrollments")
            .delete()
            .eq("member_id", id);

        if (enrollmentsError) throw enrollmentsError;

        const { error: instructorsError } = await supabase
            .from("group_instructors")
            .delete()
            .eq("instructor_id", id);

        if (instructorsError) throw instructorsError;

        // Replace identifying profile information.
        const { error: updateError } = await supabase
            .from("profiles")
            .update({
                first_name: "Removed",
                last_name: "person",
                email: anonymousEmail,
                phone: null,
                date_of_birth: null,
                emergency_contact: null
            })
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.anonymize",
                entity_type: "User",
                entity_id: id,
                details: {
                    status: "REMOVED"
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Anonymize person error:", error.message);
        return sendError(res, 500, "serverError");
    }
}



async function createPerson(req, res) {
    let createdUserId = null;
    let profileCreated = false;

    try {
        const {
            firstName,
            lastName,
            email,
            phone,
            dateOfBirth,
            emergencyContact,
            role
        } = req.body;

        // Only allow this temporary-password approach outside production.
        if (process.env.NODE_ENV === "production") {
            return sendError(res, 503, "notAvailable");
        }

        const demoPassword = process.env.DEMO_DEFAULT_PASSWORD;

        if (!demoPassword || demoPassword.length < 12) {
            throw new Error(
                "DEMO_DEFAULT_PASSWORD must be configured and at least 12 characters."
            );
        }

        // Normalize submitted values.
        const cleanFirstName =
            typeof firstName === "string" ? firstName.trim() : "";

        const cleanLastName =
            typeof lastName === "string" ? lastName.trim() : "";

        const cleanEmail =
            typeof email === "string"
                ? email.trim().toLowerCase()
                : "";

        const cleanPhone =
            typeof phone === "string" ? phone.trim() : "";

        const cleanDate =
            typeof dateOfBirth === "string"
                ? dateOfBirth.trim()
                : "";

        const cleanEmergencyContact =
            typeof emergencyContact === "string"
                ? emergencyContact.trim()
                : "";

        // Validate submitted fields.
        const errors = {};

        if (!cleanFirstName || cleanFirstName.length > 100) {
            errors.firstName = ["required"];
        }

        if (!cleanLastName || cleanLastName.length > 100) {
            errors.lastName = ["required"];
        }

        if (
            !cleanEmail ||
            cleanEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            errors.email = ["email"];
        }

        if (
            cleanPhone &&
            !/^\+?[0-9 ()-]{6,30}$/.test(cleanPhone)
        ) {
            errors.phone = ["phone"];
        }

        if (
            cleanDate &&
            (
                !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) ||
                Number.isNaN(Date.parse(cleanDate)) ||
                new Date(cleanDate).toISOString().slice(0, 10) !== cleanDate
            )
        ) {
            errors.dateOfBirth = ["date"];
        }

        if (cleanEmergencyContact.length > 300) {
            errors.emergencyContact = ["tooLong"];
        }

        if (!["ADMIN", "INSTRUCTOR", "MEMBER"].includes(role)) {
            errors.role = ["required"];
        }

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        // Check for an existing profile with this email.
        const { data: existingPerson, error: lookupError } =
            await supabase
                .from("profiles")
                .select("id")
                .ilike("email", cleanEmail)
                .maybeSingle();

        if (lookupError) throw lookupError;

        if (existingPerson) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    email: ["emailTaken"]
                }
            });
        }

        // Create the Supabase Auth account without sending an email.
        const { data: userData, error: createUserError } =
            await supabase.auth.admin.createUser({
                email: cleanEmail,
                password: demoPassword,
                email_confirm: true,
                user_metadata: {
                    first_name: cleanFirstName,
                    last_name: cleanLastName,
                    role
                }
            });

        if (createUserError) {
            if (
                createUserError.code === "email_exists" ||
                createUserError.message?.toLowerCase().includes("already")
            ) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        email: ["emailTaken"]
                    }
                });
            }

            throw createUserError;
        }

        const newUser = userData.user;

        if (!newUser) {
            throw new Error("Supabase did not return the created user.");
        }

        createdUserId = newUser.id;

        // Create the matching Sports Club profile.
        const now = new Date().toISOString();

        const { error: profileError } = await supabase
            .from("profiles")
            .insert({
                id: newUser.id,
                first_name: cleanFirstName,
                last_name: cleanLastName,
                email: cleanEmail,
                phone: cleanPhone || null,
                date_of_birth: cleanDate || null,
                emergency_contact: cleanEmergencyContact || null,
                role,
                status: "ACTIVE",
                gdpr_consent_at: null,
                approved_at: now
            });

        if (profileError) throw profileError;

        profileCreated = true;

        // Record the administrator action.
        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.create",
                entity_type: "User",
                entity_id: newUser.id,
                details: {
                    role,
                    method: "demo"
                }
            });

        if (auditError) throw auditError;

        return res.status(201).json({
            id: newUser.id
        });

    } catch (error) {
        console.error("Create person error:", error.message);

        // Clean up the Auth user if profile creation failed.
        if (createdUserId && !profileCreated) {
            try {
                const { error: deleteError } =
                    await supabase.auth.admin.deleteUser(createdUserId);

                if (deleteError) {
                    console.error(
                        "Auth user cleanup failed:",
                        deleteError.message
                    );
                }
            } catch (cleanupError) {
                console.error(
                    "Auth user cleanup failed:",
                    cleanupError.message
                );
            }
        }

        return sendError(res, 500, "serverError");
    }
}




async function sendPasswordLink(req, res) {
    try {
        const { id } = req.params;

        const { data: person, error: personError } = await supabase
            .from("profiles")
            .select("id, email, status")
            .eq("id", id)
            .maybeSingle();

        if (personError) throw personError;

        if (!person) {
            return sendError(res, 404, "personNotFound");
        }

        if (person.status !== "ACTIVE") {
            return sendError(res, 409, "notActive");
        }

        const { error: emailError } =
            await sendRecoveryEmail(person.email);

        if (emailError) throw emailError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "user.passwordLink",
                entity_type: "User",
                entity_id: id,
                details: {}
            });

        if (auditError) throw auditError;

        return res.status(204).send();
    } catch (error) {
        console.error("Send password link error:", error.message);
        return sendError(res, 500, "serverError");
    }
}


module.exports = {
     createPerson,
    listPeople,
    pendingCount,
    listInstructors,
    getPerson,
    updatePerson,
    changePersonRole,
    approvePerson,
    setPublicInstructorApproval,
    pausePerson,
    reactivatePerson,
    removePerson,
    sendPasswordLink,
    anonymizePerson
};