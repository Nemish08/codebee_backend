// models/problemModel.js
const mongoose = require('mongoose');

const problemSchema = new mongoose.Schema({
  uuid: { type: String, required: true, unique: true },
  id: { type: String, required: true, unique: true }, 
  title: { type: String, required: true },
  difficulty: {
    type: String,
    required: true,
    enum: ['Easy', 'Medium', 'Hard'],
  },
  tags: [String],
  description: { type: String, required: true },
  examples: [
    {
      input: { type: String },
      output: { type: String },
      explanation: { type: String },
    },
  ],
  testCases: [
    {
      input: { type: String, required: true },
      output: { type: String, required: true },
    }
  ],
  starterCode: { type: Object, required: true },
  smartDocs: { type: String }, // To store the generated AI study guide
}, {
  timestamps: true,
});

const Problem = mongoose.model('Problem', problemSchema);

module.exports = Problem;