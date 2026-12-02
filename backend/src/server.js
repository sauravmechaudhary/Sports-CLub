require("dotenv").config();


const express = require("express");
const cors = require("cors");
const supabase = require("./config/supabase");
const adminRoutes = require("./routes/adminRoutes");
const calendarRoutes = require("./routes/calendarRoutes");
const catalogRoutes = require("./routes/catalogRoutes");
const profileRoutes = require("./routes/profileRoutes");
const memberRoutes = require("./routes/memberRoutes");
const authRoutes = require("./routes/authRoutes");
const app = express();

app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:5174"]
}));

app.use(express.json());
app.use("/api/admin", adminRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api", catalogRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api", memberRoutes);
app.use("/api/auth", authRoutes);

// Basic backend health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Sports Club Backend is running!"
    });
});

// Temporary database connectivity test.
// This endpoint only reads a table name and ID.
// It does not expose member or admin information.
app.get("/api/test-supabase", async (req, res) => {
    try {
        const { data, error } = await supabase
            .from("disciplines")
            .select("id")
            .limit(1);

        if (error) {
            console.error("Supabase query error:", {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint
});

            return res.status(500).json({
                success: false,
                message: "Supabase database query failed."
            });
        }

        return res.json({
            success: true,
            message: "Supabase database connection successful!",
            rowsFound: data.length
        });
    } catch (error) {
        console.error("Backend error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Backend database connection failed."
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Sports Club Backend running on port ${PORT}`);
});