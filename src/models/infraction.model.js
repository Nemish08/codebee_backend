// models/infraction.model.js
const mongoose = require('mongoose');

const infractionSchema = new mongoose.Schema({
  userId: { type: String, required: true, ref: 'User' },
  problemId: { type: String, required: true },
  contestId: { type: String, default: null },
  type: {
    type: String,
    required: true,
    enum: ['tab_switch', 'exit_fullscreen', 'paste_attempt', 'webcam_snapshot'],
  },
  details: {
    pastedContentLength: { type: Number },
  },
  imageUrl: { type: String }, // To store the URL of the captured webcam image
  userAgent: { type: String },
  ipAddress: { type: String },
}, { timestamps: true });

const Infraction = mongoose.model('Infraction', infractionSchema);
module.exports = Infraction;