const express = require("express");

const { listDisciplines } = require("../controllers/memberController");
const { createMessage } = require("../controllers/messagesController");

const router = express.Router();

// Public: the sign-up form needs it before anyone is logged in.
// (/api/disciplines is admin-only, so this uses a separate path.)
router.get("/public/disciplines", listDisciplines);

// Public: the Contact page form.
router.post("/messages", createMessage);

module.exports = router;