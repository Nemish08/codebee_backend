const Contest = require('../models/contest.model');
const User = require('../models/user.model');
const UserAttempts = require('../models/problemAttempts.model');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- START: AI Plagiarism Detection Logic ---



exports.submitContest = async (req, res) => {
    try {
        const { contestId } = req.params;
        const userId = req.clerkUser.sub;

        const contest = await Contest.findOne({ contestId });
        if (!contest) {
            return res.status(404).json({ message: "Contest not found." });
        }

        if (contest.status !== 'live') {
            return res.status(400).json({ message: "Contest is not live." });
        }

        // Check if user is a participant
        const participant = contest.participants.find(p => p.userId === userId);
        if (!participant) {
            return res.status(403).json({ message: "You are not a participant in this contest." });
        }

        // Update participant's end time
        participant.endTime = new Date();
        
        await contest.save();
        res.status(200).json({ message: "Contest submitted successfully." });

    } catch (error) {
        console.error("Error submitting contest:", error);
        res.status(500).json({ message: "Server error while submitting contest." });
    }
};

// @desc    Get user's contest history
exports.getUserContestHistory = async (req, res) => {
    try {
        const userId = req.clerkUser.sub;
        
        const contests = await Contest.find({
            "participants.userId": userId
        }).sort({ createdAt: -1 });
        
        res.status(200).json(contests);
    } catch (error) {
        console.error("Error fetching user contest history:", error);
        res.status(500).json({ message: "Server error." });
    }
};

const analyzeCodeSimilarityAI = async (code1, code2, language) => {
    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

        const prompt = `
            You are an expert code plagiarism detector. Analyze the two following ${language} code submissions for structural and logical similarities.
            Ignore simple variable name changes and minor formatting differences. Focus on the underlying algorithm, logic flow, and code structure.

            **Submission 1:**
            \`\`\`${language}
            ${code1}
            \`\`\`

            **Submission 2:**
            \`\`\`${language}
            ${code2}
            \`\`\`

            Provide your response in a strict JSON format only. Do not include any other text or markdown.
            The JSON object should have two keys:
            1. "similarity": A number between 0 (no similarity) and 100 (identical logic).
            2. "report": A brief, one-paragraph explanation for your reasoning, highlighting the key logical similarities or differences.

            Example Response:
            {
              "similarity": 85,
              "report": "Both submissions use a similar two-pointer approach to solve the problem. The core logic of initializing pointers at the start and end and moving them inwards based on the sum is identical, despite different variable names."
            }
        `;
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const jsonString = response.text().replace(/```json/g, "").replace(/```/g, "").trim();
        return JSON.parse(jsonString);

    } catch (error) {
        console.error("AI Similarity Check Error:", error);
        return { similarity: 0, report: "Failed to analyze submissions due to an AI service error." };
    }
};
// --- END: AI Plagiarism Detection Logic ---

// @desc    Create a new private contest
exports.createContest = async (req, res) => {
  try {
    const { name, problemIds, duration } = req.body;
    const hostId = req.clerkUser.sub;

    if (!name || !problemIds || !duration) {
      return res.status(400).json({ message: 'Name, problem IDs, and duration are required.' });
    }

    const host = await User.findOne({ clerkId: hostId });
    if (!host) {
        return res.status(404).json({ message: "Host user not found." });
    }

    const newContest = new Contest({
      name,
      hostId,
      problems: problemIds,
      duration,
      startTime: new Date(Date.now() + 24 * 60 * 60 * 1000), 
      participants: [{userId: hostId,
        displayName: host.firstname || host.email,
      }],
    });

    await newContest.save();
    res.status(201).json(newContest);
  } catch (error) {
    console.error("Error creating contest:", error);
    res.status(500).json({ message: "Server error while creating contest." });
  }
};

// @desc    Join a private contest
exports.joinContest = async (req, res) => {
    try {
        const { contestId } = req.params;
        const userId = req.clerkUser.sub;
        
        const contest = await Contest.findOne({ contestId });
        if (!contest) {
            return res.status(404).json({ message: "Contest not found." });
        }

        if (contest.participants.some(p => p.userId === userId)) {
             return res.status(200).json({ message: "Already joined.", contest });
        }
        
        const user = await User.findOne({ clerkId: userId });
        if (!user) {
           return res.status(404).json({ message: "User not found." });
        }

        contest.participants.push({
            userId,
            displayName: user.firstname || user.email,
        });

        await contest.save();
        res.status(200).json({ message: "Successfully joined contest.", contest });

    } catch (error) {
        console.error("Error joining contest:", error);
        res.status(500).json({ message: "Server error while joining contest." });
    }
};

// @desc    Get contest details for the lobby
exports.getContestLobby = async (req, res) => {
    try {
        const contest = await Contest.findOne({ contestId: req.params.contestId })
            .populate('problems', 'id title difficulty');
        
        if (!contest) {
            return res.status(404).json({ message: "Contest not found." });
        }

        // Robustness fix: Check if a live contest's time has expired and update its status
        if (contest.status === 'live' && new Date() > new Date(contest.startTime)) {
            contest.status = 'finished';
            await contest.save();
        }

        res.status(200).json(contest);
    } catch (error) {
        console.error("Error fetching contest lobby:", error);
        res.status(500).json({ message: "Server error." });
    }
};

// @desc    Start the contest (host only)
exports.startContest = async (req, res) => {
    try {
        const contest = await Contest.findOne({ contestId: req.params.contestId });
        if (!contest) {
            return res.status(404).json({ message: "Contest not found." });
        }
        if (contest.hostId !== req.clerkUser.sub) {
            return res.status(403).json({ message: "Only the host can start the contest." });
        }

        contest.status = 'live';
        contest.actualStartTime = new Date();
        // NOTE: 'startTime' is used as the END time for live contests.
        contest.startTime = new Date(contest.actualStartTime.getTime() + contest.duration * 60000);

        await contest.save();
        res.status(200).json({ message: "Contest started!", contest });
    } catch (error) {
        res.status(500).json({ message: "Server error." });
    }
};

// @desc    Get a list of all public/official contests
exports.getPublicContests = async (req, res) => {
    try {
        const contests = await Contest.find({ visibility: 'public', status: 'upcoming' })
                                        .sort({ startTime: 1 });
        res.status(200).json(contests);
    } catch (error) {
        res.status(500).json({ message: "Server error." });
    }
};

exports.disqualifyParticipant = async (req, res) => {
    try {
        const { contestId } = req.params;
        const userIdToDisqualify = req.clerkUser.sub; // User disqualifies themselves

        const contest = await Contest.findOneAndUpdate({ contestId, "participants.userId": userIdToDisqualify },
            { $set: { "participants.$.isDisqualified": true } },
            { new: true }
        );

        if (!contest) {
            return res.status(404).json({ message: "Contest or participant not found." });
        }
        res.status(200).json({ message: "Participant disqualified." });
    } catch (error) {
        console.error("Error disqualifying participant:", error);
        res.status(500).json({ message: "Server error." });
    }
};

// @desc    Get live leaderboard for a contest
exports.getLeaderboard = async (req, res) => {
    try {
        const contest = await Contest.findOne({ contestId: req.params.contestId }).select('participants');
        if (!contest) {
            return res.status(404).json({ message: "Contest not found." });
        }
        const leaderboard = contest.participants.sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return 0; // In a real scenario, you might sort by time here
        });
        res.status(200).json(leaderboard);
    } catch (error) {
        res.status(500).json({ message: "Server error." });
    }
};

// @desc    Get all finished contests for the logged-in user
exports.getFinishedContests = async (req, res) => {
    try {
        const userId = req.clerkUser.sub;
        const contests = await Contest.find({
            "participants.userId": userId,
            status: 'finished'
        }).sort({ createdAt: -1 });
        res.status(200).json(contests);
    } catch (error) {
        console.error("Error fetching finished contests:", error);
        res.status(500).json({ message: "Server error." });
    }
};

// @desc    Run AI Plagiarism check on a finished contest
exports.analyzePlagiarism = async (req, res) => {
    const { contestId } = req.params;
    const SIMILARITY_THRESHOLD = 75; // Flag submissions with > 75% similarity

    try {
        const contest = await Contest.findOne({ contestId }).populate('participants', 'userId displayName');
        if (!contest) return res.status(404).json({ message: "Contest not found" });

        contest.plagiarismReport = { status: 'pending', results: [] };
        await contest.save();

        // 1. Fetch all submissions for this contest
        const attempts = await UserAttempts.find({ "attemptedProblems.submissions.contestId": contestId });
        
        let contestSubmissions = {};
        attempts.forEach(userAttempt => {
            userAttempt.attemptedProblems.forEach(problem => {
                problem.submissions.forEach(sub => {
                    if (sub.contestId === contestId && sub.status === "true") { // Only check correct submissions
                         if (!contestSubmissions[problem.problemId]) {
                            contestSubmissions[problem.problemId] = [];
                        }
                        const participant = contest.participants.find(p => p.userId === userAttempt.userId);
                        contestSubmissions[problem.problemId].push({
                            userId: userAttempt.userId,
                            displayName: participant ? participant.displayName : 'Unknown',
                            code: sub.code,
                            language: sub.language,
                        });
                    }
                });
            });
        });

        const plagiarismResults = [];

        // 2. Compare submissions for each problem
        for (const problemId of Object.keys(contestSubmissions)) {
            const submissions = contestSubmissions[problemId];
            const problemResult = { problemId, matches: [] };

            for (let i = 0; i < submissions.length; i++) {
                for (let j = i + 1; j < submissions.length; j++) {
                    const sub1 = submissions[i];
                    const sub2 = submissions[j];

                    if (sub1.userId === sub2.userId) continue;

                    const { similarity, report } = await analyzeCodeSimilarityAI(sub1.code, sub2.code, sub1.language);

                    if (similarity >= SIMILARITY_THRESHOLD) {
                        problemResult.matches.push({
                            users: [{ userId: sub1.userId, displayName: sub1.displayName }, { userId: sub2.userId, displayName: sub2.displayName }],
                            similarity,
                            report,
                        });
                    }
                }
            }
            if (problemResult.matches.length > 0) {
                plagiarismResults.push(problemResult);
            }
        }

        contest.plagiarismReport.status = 'completed';
        contest.plagiarismReport.results = plagiarismResults;
        await contest.save();
        
        res.status(200).json(contest.plagiarismReport);

    } catch (error) {
        await Contest.findOneAndUpdate({ contestId }, { $set: { "plagiarismReport.status": "error" } });
        console.error("Plagiarism analysis failed:", error);
        res.status(500).json({ message: "Server error during plagiarism analysis" });
    }
};