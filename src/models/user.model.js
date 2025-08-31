const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  clerkId: { type: String, required: true, unique: true },
  email: String,
  firstname: String,
  lastname:String,
  image:String,
  activeSession: {
    ipAddress: String,
    userAgent: String,
    loginAt: Date,
    expiresAt: Date,
  }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
