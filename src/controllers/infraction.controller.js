// controllers/infraction.controller.js
const Infraction = require('../models/infraction.model');

exports.logInfraction = async (req, res) => {
  try {
    const { problemId, contestId, type, details } = req.body;
    const userId = req.clerkUser.sub; // From clerkAuthMiddleware

    if (!problemId || !type) {
      return res.status(400).json({ message: 'Problem ID and infraction type are required.' });
    }

    const newInfraction = new Infraction({
      userId,
      problemId,
      contestId,
      type,
      details,
      userAgent: req.headers.userAgent,
      ipAddress: req.headers.ipAddress,
    });

    await newInfraction.save();
    res.status(201).json({ message: 'Infraction logged successfully.' });

  } catch (error) {
    console.error('Error logging infraction:', error);
    res.status(500).json({ message: 'Server error while logging infraction.' });
  }
};

// @desc    Log a webcam snapshot during a proctored contest
exports.logWebcamSnapshot = async (req, res) => {
    try {
        const { problemId, contestId, imageUrl } = req.body;
        const userId = req.clerkUser.sub;

        if (!problemId || !contestId || !imageUrl) {
            return res.status(400).json({ message: 'Problem ID, Contest ID, and Image URL are required.' });
        }

        // Here you would typically upload the image to a cloud service (S3, Cloudinary)
        // For this example, we assume the client sends a data URL and we'll save it directly
        // In a real app, you'd get back a URL from your cloud service.

        const newSnapshot = new Infraction({
            userId,
            problemId,
            contestId,
            type: 'webcam_snapshot',
            imageUrl, // This would be the URL from your cloud storage
            userAgent: req.headers.userAgent,
            ipAddress: req.headers.ipAddress,
        });

        await newSnapshot.save();
        res.status(201).json({ message: 'Snapshot logged successfully.' });

    } catch (error) {
        console.error('Error logging webcam snapshot:', error);
        res.status(500).json({ message: 'Server error while logging snapshot.' });
    }
};