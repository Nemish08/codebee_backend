// Filename: ./routes/tutor.routes.js

const express = require('express');
const router = express.Router();

// Import the controller functions
const { 
  fetchChatHistory, 
  sendChatMessage 
} = require('../controllers/tutor.controller');

// --- Tutor API Routes ---

// @route   POST /api/tutor/fetch/:problemStringId
// @desc    Fetches the chat history for a user and problem
// @access  Private (should be protected by auth middleware)
router.post('/fetch/:problemStringId', fetchChatHistory);

// @route   POST /api/tutor/send/:problemStringId
// @desc    Sends a user message to the AI tutor and gets a response
// @access  Private (should be protected by auth middleware)
router.post('/send/:problemStringId', sendChatMessage);

module.exports = router;