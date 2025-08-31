// routes/infraction.routes.js
const express = require('express');
const router = express.Router();
const clerkAuth = require('../middlewares/clerkAuth.middleware');
const { logInfraction, logWebcamSnapshot } = require('../controllers/infraction.controller');

// @route   POST /api/infractions/log
// @desc    Logs a proctoring infraction for a user
// @access  Private
router.post('/log', clerkAuth, logInfraction);

// @route   POST /api/infractions/log/snapshot
// @desc    Logs a webcam snapshot during a contest
// @access  Private
router.post('/log/snapshot', clerkAuth, logWebcamSnapshot);


module.exports = router;