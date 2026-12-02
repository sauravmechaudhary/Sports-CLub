const supabase = require("../config/supabase");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{6,20}$/;

function validateSignup(body) {
    const fieldErrors = {};
    const add = (field, code) => {
        fieldErrors[field] = [...(fieldErrors[field] || []), code];
    };

    const text = value => (typeof value === "string" ? value.trim() : "");

    const firstName = text(body.firstName);
    const lastName = text(body.lastName);
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!firstName) add("firstName", "required");
    else if (firstName.length > 100) add("firstName", "tooLong");

    if (!lastName) add("lastName", "required");
    else if (lastName.length > 100) add("lastName", "tooLong");

    if (!email) add("email", "required");
    else if (!EMAIL_PATTERN.test(email) || email.length > 254) add("email", "email");

    let phone = null;
    if (body.phone !== null && body.phone !== undefined) {
        phone = text(body.phone) || null;
        if (phone !== null && !PHONE_PATTERN.test(phone)) add("phone", "phone");
    }

    if (password.length < 8) add("password", "tooShort");
    else if (password.length > 128) add("password", "tooLong");

    let disciplineIds = [];
    if (body.disciplineIds !== undefined) {
        if (
            !Array.isArray(body.disciplineIds) ||
            body.disciplineIds.some(id => typeof id !== "string")
        ) {
            add("disciplineIds", "invalid");
        } else {
            disciplineIds = [...new Set(body.disciplineIds)];
        }
    }

    if (body.gdprConsent !== true) add("gdprConsent", "required");

    return {
        fieldErrors,
        values: { firstName, lastName, email, phone, password, disciplineIds }
    };
}

// POST /api/auth/signup  (public)
// Creates a MEMBER with status PENDING. They cannot use the app until an admin approves them.
async function signup(req, res) {
    let createdUserId = null;

    try {
        const { fieldErrors, values } = validateSignup(req.body || {});

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({ error: "validation", fieldErrors });
        }

        const { firstName, lastName, email, phone, password, disciplineIds } = values;

        // Every chosen discipline must exist.
        if (disciplineIds.length > 0) {
            const { data: found, error: disciplineError } = await supabase
                .from("disciplines")
                .select("id")
                .in("id", disciplineIds);

            if (disciplineError) throw disciplineError;

            if ((found || []).length !== disciplineIds.length) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: { disciplineIds: ["invalid"] }
                });
            }
        }

        // 1. Supabase Auth user. email_confirm: true means no confirmation email is
        //    needed - the real gate is the PENDING status that an admin must approve.
        const { data: created, error: createError } =
            await supabase.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { first_name: firstName, last_name: lastName }
            });

        if (createError) {
            const message = (createError.message || "").toLowerCase();
            const taken =
                createError.code === "email_exists" ||
                message.includes("already") ||
                message.includes("registered");

            if (taken) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: { email: ["emailTaken"] }
                });
            }

            throw createError;
        }

        createdUserId = created.user.id;

        // 2. Profile row (upsert: works even if a database trigger already made one).
        const { error: profileError } = await supabase
            .from("profiles")
            .upsert(
                {
                    id: createdUserId,
                    email,
                    first_name: firstName,
                    last_name: lastName,
                    phone,
                    role: "MEMBER",
                    status: "PENDING",
                    gdpr_consent_at: new Date().toISOString()
                },
                { onConflict: "id" }
            );

        if (profileError) throw profileError;

        // 3. Discipline interests.
        if (disciplineIds.length > 0) {
            const { error: interestsError } = await supabase
                .from("interests")
                .insert(
                    disciplineIds.map(disciplineId => ({
                        user_id: createdUserId,
                        discipline_id: disciplineId
                    }))
                );

            if (interestsError) throw interestsError;
        }

        // 4. Audit log - best effort, must never break a successful sign-up.
        const { error: auditError } = await supabase.from("audit_logs").insert({
            actor_id: createdUserId,
            action: "user.signup",
            entity_type: "User",
            entity_id: createdUserId,
            details: { disciplineCount: disciplineIds.length }
        });

        if (auditError) {
            console.error("Signup audit log failed:", auditError.message);
        }

        // TODO (contract): email the active admins that a new member is waiting.

        return res.status(201).json({ id: createdUserId });
    } catch (error) {
        console.error("Signup error:", error.message);

        // Roll back, so a failed sign-up does not leave a half-created account.
        if (createdUserId) {
            await supabase.from("interests").delete().eq("user_id", createdUserId);
            await supabase.from("profiles").delete().eq("id", createdUserId);
            await supabase.auth.admin.deleteUser(createdUserId);
        }

        return res.status(500).json({ error: "serverError" });
    }
}

module.exports = { signup };