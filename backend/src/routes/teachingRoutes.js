const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
    reviewEnrollment
} = require("../controllers/enrollmentRequestsController");
const {
    listTeachingEnrollmentRequests
} = require("../controllers/enrollmentDiscoveryController");

const {
    listAttendanceSessions,
    getSessionAttendance,
    saveSessionAttendance
} = require("../controllers/attendanceController");

const requireUser = require("../middleware/requireUser");

const {
    getTeachingOverview,
    getTeachingParticipants
} = require("../controllers/teachingController");

const router = express.Router();

// Instructor teaching overview.
router.get("/", requireUser, getTeachingOverview);

// Authorized group participant list.
router.get(
    "/groups/:id",
    requireUser,
    getTeachingParticipants
);


// Retrieve pending applications for assigned classes.
router.get(
    "/enrollment-requests",
    requireUser,
    listTeachingEnrollmentRequests
);

// Limit instructor enrollment decisions per account.
const enrollmentReviewLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

// Approve or reject an application.
router.post(
    "/enrollment-requests/:id/review",
    requireUser,
    enrollmentReviewLimiter,
    reviewEnrollment
);

// ---- Attendance ----

// Retrieve completed, non-cancelled training sessions.
router.get(
    "/groups/:id/attendance-sessions",
    requireUser,
    listAttendanceSessions
);

// Retrieve the attendance sheet for a completed session.
router.get(
    "/sessions/:id/attendance",
    requireUser,
    getSessionAttendance
);

// Limit attendance submissions per authenticated account.
const attendanceSaveLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

// Save attendance through the secure database RPC.
router.post(
    "/sessions/:id/attendance",
    requireUser,
    attendanceSaveLimiter,
    saveSessionAttendance
);

module.exports = router;
