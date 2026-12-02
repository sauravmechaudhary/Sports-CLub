const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const { listGroups } = require("../controllers/groupsController");

const {
    createPerson,
    listPeople,
    pendingCount,
    listInstructors,
    getPerson,
    updatePerson,
    changePersonRole,
    approvePerson,
    pausePerson,
    reactivatePerson,
    removePerson,
    sendPasswordLink,
    anonymizePerson
} = require("../controllers/peopleController");

const router = express.Router();

// Protected admin test endpoint
// Return the currently authenticated administrator.
router.get("/me", requireAdmin, (req, res) => {
    res.json({
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        role: req.user.role
    });
});

// People management - read-only endpoints
router.get("/people/pending-count", requireAdmin, pendingCount);
router.get("/people", requireAdmin, listPeople);
router.get("/instructors", requireAdmin, listInstructors);
router.get("/people/:id", requireAdmin, getPerson);
router.patch("/people/:id", requireAdmin, updatePerson);
router.patch("/people/:id/role", requireAdmin, changePersonRole);
router.post("/people/:id/approve", requireAdmin, approvePerson);
router.post("/people/:id/pause", requireAdmin, pausePerson);
router.post("/people/:id/reactivate", requireAdmin, reactivatePerson);
router.post("/people/:id/remove", requireAdmin, removePerson);
router.post("/people/:id/anonymize", requireAdmin, anonymizePerson);
router.post("/people/:id/password-link", requireAdmin, sendPasswordLink);
router.post("/people", requireAdmin, createPerson);
// Class groups management
router.get("/groups", requireAdmin, listGroups);

module.exports = router;