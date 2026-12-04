const supabase = require("../config/supabase");
const { createClient } = require("@supabase/supabase-js");

// Update own contact information.
async function updateContact(req, res) {
    try {
        const id = req.user.id;
        const { phone, emergencyContact } = req.body;

        const cleanPhone =
            typeof phone === "string" ? phone.trim() : "";

        const cleanEmergencyContact =
            typeof emergencyContact === "string"
                ? emergencyContact.trim()
                : "";

        const errors = {};

        if (
            phone !== null &&
            typeof phone !== "string"
        ) {
            errors.phone = ["phone"];
        }

        if (
            cleanPhone &&
            !/^\+?[0-9 ()-]{6,30}$/.test(cleanPhone)
        ) {
            errors.phone = ["phone"];
        }

        if (
            emergencyContact !== null &&
            typeof emergencyContact !== "string"
        ) {
            errors.emergencyContact = ["validation"];
        }

        if (cleanEmergencyContact.length > 300) {
            errors.emergencyContact = ["tooLong"];
        }

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
                phone: cleanPhone || null,
                emergency_contact: cleanEmergencyContact || null
            })
            .eq("id", id);

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: id,
                action: "profile.updateContact",
                entity_type: "User",
                entity_id: id,
                details: {
                    fields: ["phone", "emergencyContact"]
                }
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Update contact error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}


// Update an instructor's public biography and publication consent.
async function updateInstructorProfile(req, res) {
    try {
        const id = req.user.id;

        if (req.user.role !== "INSTRUCTOR") {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        const {
            bioEn,
            bioFi,
            publicProfileConsent
        } = req.body || {};

        const errors = {};

        if (typeof bioEn !== "string") {
            errors.bioEn = ["validation"];
        } else if (bioEn.trim().length > 500) {
            errors.bioEn = ["tooLong"];
        }

        if (typeof bioFi !== "string") {
            errors.bioFi = ["validation"];
        } else if (bioFi.trim().length > 500) {
            errors.bioFi = ["tooLong"];
        }

        if (typeof publicProfileConsent !== "boolean") {
            errors.publicProfileConsent = ["validation"];
        }

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        const { error: updateError } = await supabase
            .from("profiles")
            .update({
                bio_en: bioEn.trim() || null,
                bio_fi: bioFi.trim() || null,
                public_profile_consent: publicProfileConsent
            })
            .eq("id", id)
            .eq("role", "INSTRUCTOR");

        if (updateError) throw updateError;

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: id,
                action: "profile.updateInstructorProfile",
                entity_type: "User",
                entity_id: id,
                details: {
                    fields: [
                        "bio_en",
                        "bio_fi",
                        "public_profile_consent"
                    ]
                }
            });

        if (auditError) throw auditError;

        res.setHeader("Cache-Control", "private, no-store");
        return res.status(204).send();

    } catch (error) {
        console.error(
            "Update instructor profile error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Change own password.
async function changePassword(req, res) {
    let verificationClient;

    try {
        const id = req.user.id;
        const { currentPassword, newPassword } = req.body || {};

        const errors = {};

        // Validate current password.
        if (
            typeof currentPassword !== "string" ||
            !currentPassword
        ) {
            errors.currentPassword = ["required"];
        }

        // Validate new password.
        if (typeof newPassword !== "string") {
            errors.newPassword = ["required"];
        } else if (newPassword.length < 8) {
            errors.newPassword = ["passwordTooShort"];
        } else if (newPassword.length > 128) {
            errors.newPassword = ["tooLong"];
        }

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        // Retrieve the Supabase authentication account.
        const { data: authData, error: lookupError } =
            await supabase.auth.admin.getUserById(id);

        if (lookupError) throw lookupError;

        const email = authData.user?.email;

        if (!email) {
            return res.status(500).json({
                error: "serverError"
            });
        }

        // Create a separate client for password verification.
        verificationClient = createClient(
            process.env.SUPABASE_URL,
            process.env.SUPABASE_PUBLISHABLE_KEY,
            {
                auth: {
                    autoRefreshToken: false,
                    persistSession: false,
                    detectSessionInUrl: false
                }
            }
        );

        // Verify the current password.
        const { data: verification, error: verifyError } =
            await verificationClient.auth.signInWithPassword({
                email,
                password: currentPassword
            });

        if (verifyError) {
            if (verifyError.code === "invalid_credentials") {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        currentPassword: ["wrongPassword"]
                    }
                });
            }

            throw verifyError;
        }

        if (
            verification.user?.id !== id ||
            !verification.session?.access_token
        ) {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        // Invalidate existing Dashboard sessions.
        const { error: cutoffError } = await supabase
            .from("profiles")
            .update({
                sessions_valid_after: new Date().toISOString()
            })
            .eq("id", id);

        if (cutoffError) throw cutoffError;

        // Update the password in Supabase Authentication.
        const { error: passwordError } =
            await supabase.auth.admin.updateUserById(id, {
                password: newPassword
            });

        if (passwordError) throw passwordError;

        // Revoke refresh sessions across devices.
const { error: signOutError } =
    await supabase.auth.admin.signOut(
        verification.session.access_token,
        "global"
    );

if (signOutError) {
    if (signOutError.name === "AuthSessionMissingError") {
        console.warn(
            "Password changed: verification session no longer exists."
        );
    } else {
        throw signOutError;
    }
}

        // Record the action without storing passwords.
        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: id,
                action: "profile.changePassword",
                entity_type: "User",
                entity_id: id,
                details: {}
            });

        if (auditError) throw auditError;

        return res.status(204).send();

    } catch (error) {
        console.error("Change password failed:", {
    name: error.name,
    code: error.code,
    status: error.status,
    message: error.message
});

        return res.status(500).json({
            error: "serverError"
        });

    } finally {
        if (verificationClient) {
            try {
                await verificationClient.auth.signOut({
                    scope: "local"
                });
            } catch {
                // Best-effort cleanup.
            }
        }
    }
}

module.exports = {
    updateContact,
    updateInstructorProfile,
    changePassword
};