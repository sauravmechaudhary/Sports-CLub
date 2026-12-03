const supabase = require("../config/supabase");

async function requireUser(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        const token = authorization.substring(7);

        const {
            data: { user },
            error: authError
        } = await supabase.auth.getUser(token);

        if (authError || !user) {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select(
                    "id, email, first_name, last_name, role, status, sessions_valid_after"
                )
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error(
                "User profile lookup failed:",
                profileError.message
            );

            return res.status(500).json({
                error: "serverError"
            });
        }

        if (!profile) {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        if (profile.status === "PENDING") {
            return res.status(403).json({
                error: "accountPending"
            });
        }

        if (profile.status === "PAUSED") {
            return res.status(403).json({
                error: "accountPaused"
            });
        }

        if (profile.status !== "ACTIVE") {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        if (!["ADMIN", "INSTRUCTOR", "MEMBER"].includes(profile.role)) {
            return res.status(403).json({
                error: "unauthorized"
            });
        }

        // Decode claims only after verifying the token.
        const claims = JSON.parse(
            Buffer.from(
                token.split(".")[1],
                "base64url"
            ).toString("utf8")
        );

        if (!claims.session_id) {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        const {
            data: sessionCreatedAt,
            error: sessionError
        } = await supabase.rpc("get_session_created_at", {
            p_session_id: claims.session_id,
            p_user_id: user.id
        });

        if (sessionError) {
            console.error(
                "Session verification failed:",
                sessionError.message
            );

            return res.status(500).json({
                error: "serverError"
            });
        }

        if (
            !sessionCreatedAt ||
            (
                profile.sessions_valid_after &&
                new Date(sessionCreatedAt).getTime() <=
                new Date(profile.sessions_valid_after).getTime()
            )
        ) {
            return res.status(401).json({
                error: "unauthorized"
            });
        }

        req.user = {
            id: profile.id,
            email: profile.email,
            firstName: profile.first_name,
            lastName: profile.last_name,
            role: profile.role,
            status: profile.status
        };

        next();

    } catch (error) {
        console.error("requireUser error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = requireUser;
