const { rateLimit } = require("express-rate-limit");
const {
    forgotPassword,
    resetPassword
} = require("../controllers/passwordRecoveryController");

const express = require("express");
const { signup } = require("../controllers/authController");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

// Public registration
router.post("/signup", signup);

const passwordRecoveryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

router.post(
    "/forgot-password",
    passwordRecoveryLimiter,
    forgotPassword
);


// Current authenticated user
router.get("/me", requireUser, (req, res) => {
    return res.json({
        id: req.user.id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        role: req.user.role
    });
});

// Limit password reset attempts independently of email requests.
const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => {
        res.setHeader("Cache-Control", "no-store");

        return res.status(429).json({
            error: "rateLimited"
        });
    }
});

// Complete password recovery using a verified single-use token.
router.post(
    "/reset-password",
    passwordResetLimiter,
    resetPassword
);

module.exports = router;
