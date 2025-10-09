const express = require('express');
const router = express.Router();
const clerkAuth = require('../middlewares/clerkAuth.middleware');
const {
  getMyRoadmaps,
  getCustomRoadmapById,
  generateAiRoadmap,
  generateSubModuleContent,
  updateSubModuleCompletion
} = require('../controllers/roadmap.controller');


router.get('/my-roadmaps/list', clerkAuth, getMyRoadmaps);
router.post('/generate-ai', clerkAuth, generateAiRoadmap);
router.get('/my-roadmaps/:customRoadmapId', clerkAuth, getCustomRoadmapById);
router.post('/my-roadmaps/:customRoadmapId/submodules/:subModuleId/generate-content', clerkAuth, generateSubModuleContent);
router.patch('/my-roadmaps/:customRoadmapId/submodules/:subModuleId/complete', clerkAuth, updateSubModuleCompletion);

module.exports = router;