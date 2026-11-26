const supabase = require("../config/supabase");

async function requireAdmin(req, res, next) {
    try {
        const authorization = req.headers.authorization;

        if (!authorization || !authorization.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const token = authorization.substring(7);

        // Verify the Supabase access token.
        const {
            data: { user },
            error: authError
        } = await supabase.auth.getUser(token);

        if (authError || !user) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired access token."
            });
        }

        // Retrieve the user's profile.
        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("id, email, first_name, last_name, role, status")
            .eq("id", user.id)
            .maybeSingle();

        if (profileError) {
            console.error("Admin profile lookup failed:", profileError.message);

            return res.status(500).json({
                success: false,
                message: "Unable to verify user permissions."
            });
        }

        if (!profile || profile.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Your account is not active."
            });
        }

        if (profile.role !== "ADMIN") {
            return res.status(403).json({
                success: false,
                message: "Administrator access required."
            });
        }

        req.user = {
            id: user.id,
            email: profile.email,
            firstName: profile.first_name,
            lastName: profile.last_name,
            role: profile.role,
            status: profile.status
        };

        next();
    } catch (error) {
        console.error("Authentication middleware error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Authentication failed."
        });
    }
}

module.exports = requireAdmin;
