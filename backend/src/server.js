require("dotenv").config();


const express = require("express");
const cors = require("cors");
const adminRoutes = require("./routes/adminRoutes");
const calendarRoutes = require("./routes/calendarRoutes");
const catalogRoutes = require("./routes/catalogRoutes");
const profileRoutes = require("./routes/profileRoutes");
const memberRoutes = require("./routes/memberRoutes");
const authRoutes = require("./routes/authRoutes");
const teachingRoutes = require("./routes/teachingRoutes");
const publicRoutes = require("./routes/publicRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const app = express();

app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:5174"],
    exposedHeaders: ["Content-Disposition"]
}));

app.use(express.json());
app.use("/api/admin", adminRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api", catalogRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api", memberRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/teaching", teachingRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/notifications", notificationRoutes);

// Basic backend health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Sports Club Backend is running!"
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Sports Club Backend running on port ${PORT}`);
});