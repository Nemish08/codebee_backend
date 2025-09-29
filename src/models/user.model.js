// models/user.model.js
const mongoose = require("mongoose");
const { Schema } = mongoose;

// Enhanced sub-module schema
const subModuleSchema = new Schema({
  title: { type: String, required: true },
  learningContent: { type: String, default: '' },
  problems: [{ 
    _id: { type: Schema.Types.ObjectId, ref: 'Problem' },
    id: String,
    title: String,
    difficulty: String
  }],
  isCompleted: { type: Boolean, default: false },
  order: { type: Number, default: 0 }
});

// Enhanced module schema
const customModuleSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  subModules: [subModuleSchema],
  order: { type: Number, default: 0 }
});

// Enhanced custom roadmap schema
const customRoadmapSchema = new Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    modules: [customModuleSchema],
    createdAt: { type: Date, default: Date.now },
    tags: [String],
    difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    estimatedHours: { type: Number, default: 0 }
});

const roadmapProgressSchema = new Schema({
  roadmap: { 
    type: Schema.Types.ObjectId, 
    ref: 'Roadmap', 
    required: function() { return !this.isCustom; }
  },
  completedProblems: [{ type: Schema.Types.ObjectId, ref: 'Problem' }],
  startedAt: { type: Date, default: Date.now },
  isCustom: { type: Boolean, default: false },
  customRoadmapId: { 
    type: Schema.Types.ObjectId, 
    required: function() { return this.isCustom; }
  },
  lastActivity: { type: Date, default: Date.now },
  progress: { type: Number, default: 0 }
});

const userSchema = new mongoose.Schema({
  clerkId: { type: String, required: true, unique: true },
  email: String,
  firstname: String,
  lastname: String,
  image: String,
  roadmapsProgress: [roadmapProgressSchema],
  customRoadmaps: [customRoadmapSchema],
  learningPreferences: {
    experienceLevel: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
    weeklyHours: { type: Number, default: 5 },
    focusAreas: [String],
    learningStyle: { type: String, enum: ['visual', 'practical', 'theoretical'], default: 'practical' }
  },
  achievements: {
    firstSteps: { type: Boolean, default: false },
    weekWarrior: { type: Boolean, default: false },
    quickLearner: { type: Boolean, default: false },
    masterExplorer: { type: Boolean, default: false },
    completedDate: { type: Date }
  },
  activeSession: {
    ipAddress: String,
    userAgent: String,
    loginAt: Date,
    expiresAt: Date,
  },
  streak: {
    current: { type: Number, default: 0 },
    longest: { type: Number, default: 0 },
    lastActivity: { type: Date, default: Date.now }
  }
}, { timestamps: true });

userSchema.index({ "roadmapsProgress.roadmap": 1 });
userSchema.index({ "customRoadmaps.createdAt": -1 });
userSchema.index({ "streak.lastActivity": 1 });

module.exports = mongoose.model("User", userSchema);