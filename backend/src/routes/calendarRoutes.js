const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const { listEvents } = require("../controllers/calendarController");

const router = express.Router();

// Calendar events - administrator access only.
router.get("/events", requireAdmin, listEvents);

module.exports = router;
