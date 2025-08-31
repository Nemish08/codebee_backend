const express = require("express");
const router = express.Router();
const { syncUser,getDashboardData } = require("../controllers/user.controller");
const clerkAuth = require("../middlewares/clerkAuth.middleware");

router.post("/sync", clerkAuth, syncUser);
router.get("/dashboard", clerkAuth, getDashboardData);
module.exports = router;
