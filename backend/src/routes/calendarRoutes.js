const express = require("express");
const requireUser = require("../middleware/requireUser");
const { listEvents } = require("../controllers/calendarController");

const router = express.Router();

// Calendar events - authenticated, role-scoped access.
router.get("/events", requireUser, listEvents);

module.exports = router;
