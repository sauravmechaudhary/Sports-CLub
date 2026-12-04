const express = require("express");
const { rateLimit } = require("express-rate-limit");
const requireUser = require("../middleware/requireUser");

const {
    requestEnrollment,
    withdrawEnrollment
} = require("../controllers/enrollmentRequestsController");

const {
    listAvailableGroups,
    listOwnEnrollmentRequests
} = require("../controllers/enrollmentDiscoveryController");

const { listDisciplines } = require("../controllers/memberController");
const { createMessage } = require("../controllers/messagesController");

const router = express.Router();

// Public: the sign-up form needs it before anyone is logged in.
// (/api/disciplines is admin-only, so this uses a separate path.)
router.get("/public/disciplines", listDisciplines);

// Public: the Contact page form.
router.post("/messages", createMessage);


// Discover eligible public class groups.
router.get(
    "/member/available-groups",
    requireUser,
    listAvailableGroups
);

// Retrieve one's own enrollment application history.
router.get(
    "/member/enrollment-requests",
    requireUser,
    listOwnEnrollmentRequests
);

// Limit enrollment applications and withdrawals per account.
const enrollmentMutationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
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

// Request to join a class.
router.post(
    "/member/groups/:id/request",
    requireUser,
    enrollmentMutationLimiter,
    requestEnrollment
);

// Withdraw one's own pending application.
router.post(
    "/member/enrollment-requests/:id/withdraw",
    requireUser,
    enrollmentMutationLimiter,
    withdrawEnrollment
);

module.exports = router;
