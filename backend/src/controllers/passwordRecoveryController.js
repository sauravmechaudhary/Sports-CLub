const { createClient } = require("@supabase/supabase-js");
const supabase = require("../config/supabase");

function createRecoveryClient() {
    return createClient(
        process.env.SUPABASE_URL,
        process.env.SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        }
    );
}

function getRecoveryRedirect() {
    const dashboardUrl = new URL(
        process.env.DASHBOARD_URL
    );

    if (
        dashboardUrl.protocol !== "https:" &&
        !(
            dashboardUrl.protocol === "http:" &&
            ["localhost", "127.0.0.1"].includes(
                dashboardUrl.hostname
            )
        )
    ) {
        throw new Error("Invalid recovery destination");
    }

    const redirectTo = new URL(
        "/reset-password",
        dashboardUrl
    ).toString();

    return redirectTo;
}

async function sendRecoveryEmail(email) {
    const redirectTo = getRecoveryRedirect();
    const recoveryClient = createRecoveryClient();

    return recoveryClient.auth.resetPasswordForEmail(
        email,
        { redirectTo }
    );
}

async function forgotPassword(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const rawEmail = req.body?.email;

    if (typeof rawEmail !== "string") {
        return res.status(422).json({
            error: "validation",
            fieldErrors: {
                email: "invalidEmail"
            }
        });
    }

    const email = rawEmail.trim().toLowerCase();

    if (
        !email ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        return res.status(422).json({
            error: "validation",
            fieldErrors: {
                email: "invalidEmail"
            }
        });
    }

    try {
        getRecoveryRedirect();

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("id, email, status")
                .eq("email", email)
                .maybeSingle();

        if (profileError) {
            console.error(
                "Password recovery profile lookup failed:",
                profileError.code || "unknown"
            );

            return res.status(204).end();
        }

        if (!profile || profile.status !== "ACTIVE") {
            return res.status(204).end();
        }

        const { error } =
            await sendRecoveryEmail(profile.email);

        if (error) {
            console.error(
                "Password recovery request failed:",
                error.code || "unknown"
            );
        }

        return res.status(204).end();

    } catch (error) {
        console.error(
            "Password recovery operation failed:",
            error.name || "Error"
        );

        return res.status(204).end();
    }
}

async function resetPassword(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const { token, password } = req.body || {};
    const fieldErrors = {};

    if (
        typeof token !== "string" ||
        token.length === 0 ||
        token.length > 512 ||
        /\s/.test(token)
    ) {
        fieldErrors.token = "invalidToken";
    }

    if (
        typeof password !== "string" ||
        password.length < 8
    ) {
        fieldErrors.password = "passwordTooShort";
    } else if (password.length > 128) {
        fieldErrors.password = "tooLong";
    }

    if (Object.keys(fieldErrors).length > 0) {
        return res.status(422).json({
            error: "validation",
            fieldErrors
        });
    }

    let recoveryClient;
    let recoverySession;

    try {
        recoveryClient = createRecoveryClient();

        const { data, error: verifyError } =
            await recoveryClient.auth.verifyOtp({
                token_hash: token,
                type: "recovery"
            });

        if (
            verifyError ||
            !data?.user?.id ||
            !data?.session?.access_token
        ) {
            return res.status(400).json({
                error: "invalidToken"
            });
        }

        recoverySession = data.session;

        const userId = data.user.id;

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select("id, status")
                .eq("id", userId)
                .maybeSingle();

        if (profileError) throw profileError;

        if (!profile || profile.status !== "ACTIVE") {
            return res.status(400).json({
                error: "invalidToken"
            });
        }

        const { data: invalidated, error: invalidateError } =
            await supabase
                .from("profiles")
                .update({
                    sessions_valid_after:
                        new Date().toISOString()
                })
                .eq("id", userId)
                .eq("status", "ACTIVE")
                .select("id")
                .maybeSingle();

        if (invalidateError) throw invalidateError;

        if (!invalidated) {
            return res.status(400).json({
                error: "invalidToken"
            });
        }

        const { error: passwordError } =
            await recoveryClient.auth.updateUser({
                password
            });

        if (passwordError) throw passwordError;

        const { error: revokeError } =
            await supabase.auth.admin.signOut(
                recoverySession.access_token,
                "global"
            );

        const { error: auditError } =
            await supabase
                .from("audit_logs")
                .insert({
                    actor_id: userId,
                    action: "profile.resetPassword",
                    entity_type: "User",
                    entity_id: userId,
                    details: {}
                });

        if (revokeError || auditError) {
            console.error(
                "Password reset follow-up failed:",
                revokeError?.code || "none",
                auditError?.code || "none"
            );

            return res.status(500).json({
                error: "serverError"
            });
        }

        return res.status(204).end();

    } catch (error) {
        console.error(
            "Password reset operation failed:",
            error.code || error.name || "Error"
        );

        return res.status(500).json({
            error: "serverError"
        });

    } finally {
        if (recoveryClient && recoverySession) {
            try {
                await recoveryClient.auth.signOut({
                    scope: "local"
                });
            } catch {
                // Temporary client is not persisted.
            }
        }
    }
}

module.exports = {
    forgotPassword,
    resetPassword,
    sendRecoveryEmail
};
