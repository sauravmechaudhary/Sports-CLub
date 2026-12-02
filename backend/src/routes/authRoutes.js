const express = require("express");
const { signup } = require("../controllers/authController");

const router = express.Router();

// Public
router.post("/signup", signup);

module.exports = router;