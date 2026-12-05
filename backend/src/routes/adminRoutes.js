const {
    getInstructorAvatarForAdmin
} = require("../controllers/profileAvatarController");

const { downloadExport } = require("../controllers/exportController");
const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");

const { listAuditLog } = require("../controllers/auditLogController");

const {
    listGroups,
    getGroup
} = require("../controllers/groupsController");

const {
    createGroup,
    updateGroup,
    deleteGroup,
    addInstructor,
    removeInstructor,
    addSchedule,
    removeSchedule
} = require("../controllers/groupManagementController");

const {
    listEnrollable,
    enrollMembers,
    unenrollMembers
} = require("../controllers/enrollmentsController");

const {
    createPerson,
    listPeople,
    pendingCount,
    listInstructors,
    getPerson,
    updatePerson,
    changePersonRole,
    approvePerson,
    setPublicInstructorApproval,
    pausePerson,
    reactivatePerson,
    removePerson,
    sendPasswordLink,
    anonymizePerson
} = require("../controllers/peopleController");

const {
    generateSessions
} = require("../controllers/sessionGenerationController");



const {
    listMessages,
    unreadCount,
    getMessage,
    markRead,
    resolveMessage,
    reopenMessage
} = require("../controllers/adminMessagesController");

const router = express.Router();

// Currently authenticated administrator
router.get("/me", requireAdmin, (req, res) => {
    res.json({
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        role: req.user.role
    });
});

// People management
router.get("/people/pending-count", requireAdmin, pendingCount);
router.get("/people", requireAdmin, listPeople);
router.get("/instructors", requireAdmin, listInstructors);
router.get("/people/:id", requireAdmin, getPerson);
router.get(
    "/people/:id/avatar",
    requireAdmin,
    getInstructorAvatarForAdmin
);
// Approve or revoke an instructor's public profile.
router.patch(
    "/people/:id/public-profile",
    requireAdmin,
    setPublicInstructorApproval
);
router.patch("/people/:id", requireAdmin, updatePerson);
router.patch("/people/:id/role", requireAdmin, changePersonRole);
router.post("/people/:id/approve", requireAdmin, approvePerson);
router.post("/people/:id/pause", requireAdmin, pausePerson);
router.post("/people/:id/reactivate", requireAdmin, reactivatePerson);
router.post("/people/:id/remove", requireAdmin, removePerson);
router.post("/people/:id/password-link", requireAdmin, sendPasswordLink);
router.post("/people/:id/anonymize", requireAdmin, anonymizePerson);
router.post("/people", requireAdmin, createPerson);


// Class groups management
router.get("/groups", requireAdmin, listGroups);
router.get("/groups/:id", requireAdmin, getGroup);
router.post("/groups", requireAdmin, createGroup);
router.patch("/groups/:id", requireAdmin, updateGroup);
router.delete("/groups/:id", requireAdmin, deleteGroup);



// Instructor management
router.post(
    "/groups/:id/instructors",
    requireAdmin,
    addInstructor
);

router.delete(
    "/groups/:id/instructors/:instructorId",
    requireAdmin,
    removeInstructor
);

// Weekly schedule management
router.post(
    "/groups/:id/schedule",
    requireAdmin,
    addSchedule
);

router.delete(
    "/groups/:id/schedule/:ruleId",
    requireAdmin,
    removeSchedule
);

// Session generation
router.post(
    "/groups/:id/sessions/generate",
    requireAdmin,
    generateSessions
);

// Participant management
router.get(
    "/groups/:id/enrollable",
    requireAdmin,
    listEnrollable
);

// Add participants
router.post(
    "/groups/:id/enrollments",
    requireAdmin,
    enrollMembers
);

// Remove participants
router.post(
    "/groups/:id/enrollments/remove",
    requireAdmin,
    unenrollMembers
);


const {
    listSessions,
    getSession,
    updateSession,
    cancelSession,
    restoreSession
} = require("../controllers/sessionsController");


router.get(
    "/sessions",
    requireAdmin,
    listSessions
);


router.get(
    "/sessions/:id",
    requireAdmin,
    getSession
);


router.patch(
    "/sessions/:id",
    requireAdmin,
    updateSession
);


router.post(
    "/sessions/:id/cancel",
    requireAdmin,
    cancelSession
);

router.post(
    "/sessions/:id/restore",
    requireAdmin,
    restoreSession
);


const {
    bulkAddSessions,
    bulkRemoveSessions
} = require("../controllers/bulkSessionsController");

router.post(
    "/sessions/bulk-add",
    requireAdmin,
    bulkAddSessions
);

// Bulk session removal
router.post(
    "/sessions/bulk-remove",
    requireAdmin,
    bulkRemoveSessions
);


// Contact messages (administrators only).
// Keep unread-count before :id to avoid route conflicts.
router.get("/messages/unread-count", requireAdmin, unreadCount);
router.get("/messages", requireAdmin, listMessages);
router.get("/messages/:id", requireAdmin, getMessage);
router.patch("/messages/:id/read", requireAdmin, markRead);
router.patch("/messages/:id/resolve", requireAdmin, resolveMessage);
router.patch("/messages/:id/reopen", requireAdmin, reopenMessage);

// Audit log (administrators only)
router.get(
    "/audit-log",
    requireAdmin,
    listAuditLog
);

router.get(
    "/export",
    requireAdmin,
    downloadExport
);

module.exports = router;
