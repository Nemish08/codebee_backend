const mongoose = require('mongoose');
const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 8);



const problemSolvedSchema = new mongoose.Schema({
  problemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem' },
  solvedAt: { type: Date, default: Date.now },
  points: { type: Number, default: 100 } // Example points per problem
});

const participantSchema = new mongoose.Schema({
  userId: { type: String, ref: 'User', required: true },
  displayName: { type: String },
  score: { type: Number, default: 0 },
  problemsSolved: [problemSolvedSchema],
  isDisqualified: { type: Boolean, default: false },
  joinedAt: { type: Date, default: Date.now },
  endTime: { type: Date } // Track when user submitted the contest
});

const plagiarismMatchSchema = new mongoose.Schema({
    users: [{ userId: String, displayName: String }],
    similarity: Number,
    report: String,
});

const plagiarismResultSchema = new mongoose.Schema({
    problemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem' },
    matches: [plagiarismMatchSchema],
});

const contestSchema = new mongoose.Schema({
  contestId: {
    type: String,
    required: true,
    default: () => nanoid(),
    unique: true,
    index: true,
  },
  name: { type: String, required: true, trim: true },
  hostId: { type: String, required: true, ref: 'User' },
  problems: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Problem' }],
  participants: [participantSchema],
  startTime: { type: Date, required: true },
  actualStartTime: { type: Date }, 
  duration: { type: Number, required: true }, // in minutes
  status: {
    type: String,
    enum: ['upcoming', 'live', 'finished'],
    default: 'upcoming',
  },
  visibility: {
    type: String,
    enum: ['public', 'private'],
    default: 'private',
  },
  plagiarismReport: {
      status: { type: String, enum: ['none', 'pending', 'completed', 'error'], default: 'none' },
      results: [plagiarismResultSchema],
  },
}, { timestamps: true });

module.exports = mongoose.model('Contest', contestSchema);