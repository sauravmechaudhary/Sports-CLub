const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");

const {
    listDisciplines,
    listLevels,
    createDiscipline,
    updateDiscipline,
    deleteDiscipline,
    createLevel,
    updateLevel,
    deleteLevel
} = require("../controllers/catalogController");

const router = express.Router();

// Catalog read endpoints.
router.get("/disciplines", requireAdmin, listDisciplines);
router.get("/levels", requireAdmin, listLevels);

// Discipline management.
router.post("/admin/disciplines", requireAdmin, createDiscipline);
router.patch("/admin/disciplines/:id", requireAdmin, updateDiscipline);
router.delete("/admin/disciplines/:id", requireAdmin, deleteDiscipline);

// Level management.
router.post("/admin/levels", requireAdmin, createLevel);
router.patch("/admin/levels/:id", requireAdmin, updateLevel);
router.delete("/admin/levels/:id", requireAdmin, deleteLevel);

module.exports = router;