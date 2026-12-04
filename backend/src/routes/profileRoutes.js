const express = require("express");
const requireUser = require("../middleware/requireUser");
const { getPerson } = require("../controllers/peopleController");
const {
    updateContact,
    updateInstructorProfile,
    changePassword
} = require("../controllers/profileController");

const { rateLimit } = require("express-rate-limit");
const profileAvatarUpload = require("../middleware/profileAvatarUpload");

const {
    getAvatar,
    uploadAvatar,
    deleteAvatar
} = require("../controllers/profileAvatarController");

const router = express.Router();

// Retrieve own profile.
router.get("/", requireUser, (req, res) => {
    req.params.id = req.user.id;
    return getPerson(req, res);
});

// Update own contact information.
router.patch("/contact", requireUser, updateContact);

// Update own instructor biography and publication consent.
router.patch("/instructor", requireUser, updateInstructorProfile);

// Change own password.
router.post("/password", requireUser, changePassword);

// Limit photograph uploads per authenticated account.
const avatarUploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    keyGenerator: (req) => req.user.id,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

// Retrieve own photograph.
router.get(
    "/avatar",
    requireUser,
    getAvatar
);

// Upload or replace own photograph.
router.post(
    "/avatar",
    requireUser,
    avatarUploadLimiter,
    profileAvatarUpload,
    uploadAvatar
);

// Remove own photograph.
router.delete(
    "/avatar",
    requireUser,
    deleteAvatar
);

module.exports = router;
