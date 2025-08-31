// models/userAttemptsModel.js - (Updated)
const mongoose = require('mongoose');
const { Schema } = mongoose;

const singleSubmissionSchema = new Schema({
  code: { type: String, required: true },
  language: { type: String, required: true },
  status : { type: String, required: true },
  runtime: String,
  memory: String, 
  submittedAt: { type: Date, default: Date.now },
  contestId: { type: String, default: null, index: true }, // For plagiarism detection
});

const userAttemptsSchema = new Schema({
  userId: {
    type: String,
    required: true,
    unique: true
  },
  attemptedProblems: [{
    problemId: {
      type: String,
      required: true
    },
    isSolved: { type: Boolean, default: false },
    submissions: [singleSubmissionSchema]
  }]
}, { timestamps: true });




const UserAttempts = mongoose.model('UserAttempts', userAttemptsSchema);
module.exports = UserAttempts;