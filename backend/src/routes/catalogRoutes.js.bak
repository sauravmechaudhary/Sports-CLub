const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");

const {
    listDisciplines,
    listLevels
} = require("../controllers/catalogController");

const router = express.Router();

// Catalog endpoints - administrator access only.
router.get("/disciplines", requireAdmin, listDisciplines);
router.get("/levels", requireAdmin, listLevels);

module.exports = router;
