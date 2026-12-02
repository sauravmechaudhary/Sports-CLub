const express = require("express");
const requireUser = require("../middleware/requireUser");

const {
    listDisciplines,
    getProfile,
    updateContact
} = require("../controllers/memberController");

const router = express.Router();

// Public: sign-up form needs it before login.
// Different path, because /api/disciplines is already taken by the admin-only route.
router.get("/public/disciplines", listDisciplines);

// Any logged-in ACTIVE user (member, instructor, admin) - own data only
router.get("/profile", requireUser, getProfile);
router.patch("/profile/contact", requireUser, updateContact);

module.exports = router;