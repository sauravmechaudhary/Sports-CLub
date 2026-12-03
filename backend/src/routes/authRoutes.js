const express = require("express");
const { signup } = require("../controllers/authController");
const requireUser = require("../middleware/requireUser");

const router = express.Router();

// Public registration
router.post("/signup", signup);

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

module.exports = router;
