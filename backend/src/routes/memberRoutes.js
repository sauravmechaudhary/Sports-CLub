const express = require("express");

const { listDisciplines } = require("../controllers/memberController");

const router = express.Router();

// Public: the sign-up form needs it before anyone is logged in.
// (/api/disciplines is admin-only, so this uses a separate path.)
router.get("/public/disciplines", listDisciplines);

module.exports = router;