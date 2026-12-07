
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
    getWeeklySchedule,
    getNextTraining,
    getPublicInstructors,
    getPublicInstructorAvatar
} = require("../controllers/publicController");

const router = express.Router();

const publicLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

// Public upcoming training sessions.
router.get(
    "/weekly-schedule",
    publicLimiter,
    getWeeklySchedule
);

// Next public training.
router.get(
    "/next-training",
    publicLimiter,
    getNextTraining
);

// Public instructor list.
router.get(
    "/instructors",
    publicLimiter,
    getPublicInstructors
);

// Public instructor photograph.
router.get(
    "/instructors/:id/avatar",
    publicLimiter,
    getPublicInstructorAvatar
);

module.exports = router;
