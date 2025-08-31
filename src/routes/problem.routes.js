// routes/problemRoutes.js
const express = require('express');
const { getProblems, getProblemById ,addProblems, getSmartDocs} = require('../controllers/problem.controller');
const router = express.Router();

router.route('/').get(getProblems);
router.route('/').post(addProblems);

router.route('/:id').get(getProblemById);
router.route('/:id/smart-docs').get(getSmartDocs);


module.exports = router;