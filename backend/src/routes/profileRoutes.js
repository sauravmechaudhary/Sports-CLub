const express = require("express");
const requireUser = require("../middleware/requireUser");
const { getPerson } = require("../controllers/peopleController");
const {
    updateContact,
    changePassword
} = require("../controllers/profileController");

const router = express.Router();

// Retrieve own profile.
router.get("/", requireUser, (req, res) => {
    req.params.id = req.user.id;
    return getPerson(req, res);
});

// Update own contact information.
router.patch("/contact", requireUser, updateContact);

// Change own password.
router.post("/password", requireUser, changePassword);

module.exports = router;
