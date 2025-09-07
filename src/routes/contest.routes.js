const express = require('express');
const router = express.Router();
const clerkAuth = require('../middlewares/clerkAuth.middleware');
const {
  createContest,
  joinContest,
  getContestLobby,
  startContest,
  getPublicContests,
  disqualifyParticipant,
  getLeaderboard,
  getFinishedContests,
  analyzePlagiarism,
  submitContest,
  getUserContestHistory
} = require('../controllers/contest.controller');

// Add these new routes
router.get('/finished', clerkAuth, getFinishedContests);
router.get('/history', clerkAuth, getUserContestHistory);
router.get('/:contestId/leaderboard', clerkAuth, getLeaderboard);
router.post('/:contestId/disqualify', clerkAuth, disqualifyParticipant);
router.post('/:contestId/analyze-plagiarism', clerkAuth, analyzePlagiarism);
router.post('/:contestId/submit', clerkAuth, submitContest); // New route for contest submission

// Keep existing routes
router.get('/', getPublicContests);
router.post('/create', clerkAuth, createContest);
router.get('/:contestId', clerkAuth, getContestLobby);
router.post('/join/:contestId', clerkAuth, joinContest);
router.post('/start/:contestId', clerkAuth, startContest);

module.exports = router;