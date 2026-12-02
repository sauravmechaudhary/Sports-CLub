const express = require("express");
const requireAdmin = require("../middleware/requireAdmin");
const { getPerson } = require("../controllers/peopleController");
const {
    updateContact,
    changePassword
} = require("../controllers/profileController");

const router = express.Router();

// Retrieve own profile.
router.get("/", requireAdmin, (req, res) => {
    req.params.id = req.user.id;
    return getPerson(req, res);
});

// Update own contact information.
router.patch("/contact", requireAdmin, updateContact);

// Change own password.
router.post("/password", requireAdmin, changePassword);

module.exports = router;