const supabase = require("../config/supabase");

// Lets any ACTIVE user through (MEMBER, INSTRUCTOR or ADMIN).
// Error format follows Dashboard/API.md: { error: "<code>" }.
async function requireUser(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({ error: "unauthorized" });
        }

        const token = authorization.substring(7);

        const {
            data: { user },
            error: authError
        } = await supabase.auth.getUser(token);

        if (authError || !user) {
            return res.status(401).json({ error: "unauthorized" });
        }

        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("id, email, first_name, last_name, role, status")
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) {
            console.error("User profile lookup failed:", profileError.message);
            return res.status(500).json({ error: "serverError" });
        }

        // Only ACTIVE users have a working token (PENDING, PAUSED, REMOVED do not).
        if (!profile || profile.status !== "ACTIVE") {
            return res.status(401).json({ error: "unauthorized" });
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
        return res.status(500).json({ error: "serverError" });
    }
}

module.exports = requireUser;