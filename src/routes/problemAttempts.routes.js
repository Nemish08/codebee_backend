const express = require("express");
const router = express.Router();
const userAttemptsController = require("../controllers/problemAttempts.controller")


router.post('/submit',userAttemptsController.createSubmission);
router.post("/:problemId",userAttemptsController.getSubmissionsForProblem);
module.exports = router;
