const User = require("../models/user.model");
const UserAttempts = require("../models/problemAttempts.model");
const Problem = require("../models/problem.model");


exports.syncUser = async (req, res) => {
  try {
    const { email, firstname, lastname, image} = req.body;
    const { sub } = req.clerkUser;
    if (!sub || !email) {
      return res.status(400).json({ message: "Missing Clerk ID or email" });
    }

    let user = await User.findOne({ clerkId: sub });

    if (!user) {
      user = await User.create({
        clerkId: sub,
        email,
        firstname,
        lastname,
        image,
      });
    }

    res.status(200).json({ message: "User synced", user });
  } catch (err) {
    console.error("❌ Backend sync error:", err);
    res.status(500).json({ message: "Internal error" });
  }
};



exports.getDashboardData = async (req, res) => {
  try {
    const userId = req.clerkUser.sub;
    const userAttempts = await UserAttempts.findOne({ userId });
    const totalProblemCount = await Problem.countDocuments();

    if (!userAttempts) {
      // Return a default dashboard state for new users
      return res.status(200).json({
        profile: { questionsSolved: 0, totalQuestions: totalProblemCount },
        stats: { totalRuns: 0, successRate: '0%', languagesUsed: 0, mostUsedLanguage: 'N/A' },
        activity: [],
        executions: [],
      });
    }

    let totalRuns = 0;
    let successfulRuns = 0;
    const languageCounts = {};
    const activity = {};
    const executions = [];

    userAttempts.attemptedProblems.forEach(problem => {
      problem.submissions.forEach(sub => {
        totalRuns++;
        if (sub.status === "true") { // Assuming "true" string means accepted
          successfulRuns++;
        }
        languageCounts[sub.language] = (languageCounts[sub.language] || 0) + 1;
        
        const date = sub.submittedAt.toISOString().split('T')[0];
        activity[date] = (activity[date] || 0) + 1;

        executions.push({
          _id: sub._id,
          status: sub.status === "true" ? 'success' : 'error', // Adapt status
          language: sub.language,
          createdAt: sub.submittedAt,
        });
      });
    });
    
    const questionsSolved = userAttempts.attemptedProblems.filter(p => p.isSolved).length;
    const mostUsedLanguage = Object.keys(languageCounts).reduce((a, b) => languageCounts[a] > languageCounts[b] ? a : b, 'N/A');
    
    const activityArray = Object.entries(activity).map(([date, count]) => ({ date, count }));
    const sortedExecutions = executions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

    res.status(200).json({
      profile: { questionsSolved, totalQuestions: totalProblemCount, streak: 0, rank: 0 }, // Mock streak/rank for now
      stats: {
        totalRuns,
        successRate: totalRuns > 0 ? `${((successfulRuns / totalRuns) * 100).toFixed(0)}%` : '0%',
        languagesUsed: Object.keys(languageCounts).length,
        mostUsedLanguage,
      },
      activity: activityArray,
      executions: sortedExecutions,
      playlists: [], // Mock playlists for now
    });

  } catch (err) {
    console.error("❌ Backend dashboard error:", err);
    res.status(500).json({ message: "Internal error while fetching dashboard data." });
  }
};

// NEW: Added function to get only solved problem IDs
exports.getSolvedProblems = async (req, res) => {
  try {
    const userId = req.clerkUser.sub;
    const userAttempts = await UserAttempts.findOne({ userId });

    if (!userAttempts) {
      return res.status(200).json({ solvedProblemIds: [] });
    }

    const solvedProblemIds = userAttempts.attemptedProblems
      .filter(p => p.isSolved)
      .map(p => p.problemId);
      
    res.status(200).json({ solvedProblemIds });

  } catch (err) {
    console.error("❌ Backend getSolvedProblems error:", err);
    res.status(500).json({ message: "Internal error while fetching solved problems." });
  }
};