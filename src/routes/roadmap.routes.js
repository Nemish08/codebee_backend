const express = require('express');
const router = express.Router();
const clerkAuth = require('../middlewares/clerkAuth.middleware');
const {
  getAllRoadmaps,
  getRoadmapDetails,
  getDashboardData,
  getMyRoadmaps,
  getCustomRoadmapById,
  generateAiRoadmap,
  generateAiSubModules,
  generateAiSubModuleDetails,
  updateSubModuleCompletion,
  getUserProgress,
  startRoadmap
} = require('../controllers/roadmap.controller');

// --- Public & Official Roadmap Routes ---
router.get('/', getAllRoadmaps);
router.get('/dashboard', clerkAuth, getDashboardData);
router.get('/:roadmapId', getRoadmapDetails);
router.post('/start/:roadmapId', clerkAuth, startRoadmap);
router.get('/progress/list', clerkAuth, getUserProgress);

// --- Custom AI Roadmap Routes ---
router.get('/my-roadmaps/list', clerkAuth, getMyRoadmaps);
router.post('/generate-ai', clerkAuth, generateAiRoadmap);
router.get('/my-roadmaps/:customRoadmapId', clerkAuth, getCustomRoadmapById);
router.post('/my-roadmaps/:customRoadmapId/modules/:moduleId/generate-submodules', clerkAuth, generateAiSubModules);
router.post('/my-roadmaps/:customRoadmapId/submodules/:subModuleId/generate-details', clerkAuth, generateAiSubModuleDetails);
router.patch('/my-roadmaps/:customRoadmapId/submodules/:subModuleId/complete', clerkAuth, updateSubModuleCompletion);

module.exports = router;