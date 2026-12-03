const express = require("express");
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

module.exports = router;
