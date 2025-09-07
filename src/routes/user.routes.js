const express = require("express");
const router = express.Router();
const { syncUser, getDashboardData, getSolvedProblems } = require("../controllers/user.controller");
const clerkAuth = require("../middlewares/clerkAuth.middleware");

router.post("/sync", clerkAuth, syncUser);
router.get("/dashboard", clerkAuth, getDashboardData);

// NEW: Route to get solved problem IDs
router.get("/solved-problems", clerkAuth, getSolvedProblems);

module.exports = router;