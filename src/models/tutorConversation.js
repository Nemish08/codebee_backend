const mongoose = require('mongoose');

// Schema for a single message within a conversation
const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ['user', 'assistant'], 
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
}, { timestamps: true });


const tutorConversationSchema = new mongoose.Schema({
  userId: {
    type: String,
    ref: 'User', 
    required: true,
  },
  problemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Problem', 
    required: true,
  },
  messages: [messageSchema],
}, { timestamps: true });

// Create a compound index for efficient lookups
tutorConversationSchema.index({ userId: 1, problemId: 1 });

module.exports = mongoose.model('TutorConversation', tutorConversationSchema);