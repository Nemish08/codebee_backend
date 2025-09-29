const mongoose = require('mongoose');
const { Schema } = mongoose;

const problemSchema = new Schema({
  _id: { type: Schema.Types.ObjectId, ref: 'Problem' },
  id: String,
  title: String,
  difficulty: String
});

const subModuleSchema = new Schema({
  title: { type: String, required: true },
  learningContent: { type: String, default: '' },
  problems: [problemSchema],
  isCompleted: { type: Boolean, default: false },
  order: { type: Number, default: 0 }
});

const moduleSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  subModules: [subModuleSchema],
  order: { type: Number, default: 0 }
});

const roadmapSchema = new Schema({
  roadmapId: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  tags: [String],
  modules: [moduleSchema],
  isOfficial: { type: Boolean, default: true },
  difficulty: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
  estimatedHours: { type: Number, default: 0 },
  prerequisites: [String]
}, { 
  timestamps: true 
});

// Add index for better performance
roadmapSchema.index({ isOfficial: 1, difficulty: 1 });
roadmapSchema.index({ tags: 1 });

module.exports = mongoose.model('Roadmap', roadmapSchema);