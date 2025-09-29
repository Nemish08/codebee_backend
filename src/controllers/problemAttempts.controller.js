const UserAttempts = require("../models/problemAttempts.model");
const Contest = require('../models/contest.model');
const Problem = require('../models/problem.model');
const User = require('../models/user.model');

exports.createSubmission = async (req, res) => {
    try {
        const { problemId, userId, code, language, isSolved, memory, runtime, status, contestId } = req.body;

        const newSubmission = {
            code,
            language,
            status,
            runtime: runtime || "0",
            memory: memory || "0",
            contestId: contestId || null,
            submittedAt: new Date()
        };

        // First, find the problem document to get its unique MongoDB _id
        const problem = await Problem.findOne({ id: problemId });
        if (!problem) {
            console.error(`Submission for unknown problem ID: ${problemId}`);
            return res.status(404).json({ message: "Problem not found" });
        }

        // --- CONTEST POINT CALCULATION ---
        if (contestId && isSolved && problem) {
            const contest = await Contest.findOne({ contestId, status: 'live' });
            if (contest) {
                const participant = contest.participants.find(p => p.userId === userId);
                const alreadySolved = participant && participant.problemsSolved.some(ps => 
                    ps.problemId && ps.problemId.toString() === problem._id.toString()
                );

                if (participant && !participant.isDisqualified && !alreadySolved) {
                    participant.score += 100;
                    participant.problemsSolved.push({ 
                        problemId: problem._id, 
                        points: 100,
                        solvedAt: new Date()
                    });
                    await contest.save();
                }
            }
        }

        // --- ROADMAP PROGRESS UPDATE LOGIC ---
        if (isSolved && problem) {
            try {
                // Find all roadmaps that contain this problem
                const Roadmap = require('../models/roadmap.model');
                const roadmapsWithProblem = await Roadmap.find({
                    'modules.problems': problem._id
                });
                
                // Find all users who might have this problem in their custom roadmaps
                const usersWithCustomRoadmaps = await User.find({
                    'customRoadmaps.modules.problems': problem._id
                });
                
                // Update progress for official roadmaps
                if (roadmapsWithProblem.length > 0) {
                    const roadmapIds = roadmapsWithProblem.map(r => r._id);
                    
                    await User.findOneAndUpdate(
                        {
                            clerkId: userId,
                            "roadmapsProgress.roadmap": { $in: roadmapIds },
                            "roadmapsProgress.isCustom": false
                        },
                        {
                            $addToSet: {
                                "roadmapsProgress.$.completedProblems": problem._id
                            }
                        }
                    );
                }
                
                // Update progress for custom roadmaps
                if (usersWithCustomRoadmaps.length > 0) {
                    await User.findOneAndUpdate(
                        {
                            clerkId: userId,
                            "roadmapsProgress.isCustom": true
                        },
                        {
                            $addToSet: {
                                "roadmapsProgress.$.completedProblems": problem._id
                            }
                        }
                    );
                }
            } catch (roadmapError) {
                console.error("Error updating roadmap progress:", roadmapError);
                // Don't fail the entire submission if roadmap update fails
            }
        }
        // --- END OF ROADMAP LOGIC ---

        let userAttempts = await UserAttempts.findOne({ userId });

        if (!userAttempts) {
            const newUserAttempts = new UserAttempts({
                userId,
                attemptedProblems: [{
                    problemId,
                    isSolved,
                    submissions: [newSubmission]
                }]
            });

            await newUserAttempts.save();
            return res.status(201).json({ message: "Submission recorded and user attempt log created." });
        }

        let problemSub = userAttempts.attemptedProblems.find(p => p.problemId === problemId);

        if (!problemSub) {
            userAttempts.attemptedProblems.push({
                problemId,
                isSolved,
                submissions: [newSubmission]
            });
        } else {
            problemSub.submissions.push(newSubmission);
            if (!problemSub.isSolved && isSolved) {
                problemSub.isSolved = true;
            }
        }

        await userAttempts.save();

        res.status(200).json({
            message: "Submission recorded successfully."
        });

    } catch (e) {
        console.error('Error in createSubmission controller:', e);
        res.status(500).json({ message: 'Server error while processing your submission.' });
    }
};

exports.getSubmissionsForProblem = async (req, res) => {
    try {
        const { problemId } = req.params;
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({ message: "User ID is required" });
        }

        const userAttempts = await UserAttempts.findOne({ userId });

        if (!userAttempts) {
            return res.status(200).json({ submissions: [], isSolved: false });
        }

        const problemAttempt = userAttempts.attemptedProblems.find(
            p => p.problemId === problemId
        );

        if (!problemAttempt) {
            return res.status(200).json({ submissions: [], isSolved: false });
        }

        // Sort submissions by date, newest first
        const sortedSubmissions = problemAttempt.submissions
            .slice()
            .sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));

        const submissionData = {
            submissions: sortedSubmissions,
            isSolved: problemAttempt.isSolved
        };

        res.status(200).json(submissionData);

    } catch (error) {
        console.error('Error fetching submissions for problem:', error);
        res.status(500).json({ message: 'Server error while fetching submissions.' });
    }
};

// New function to get user's solved problems for roadmap progress
exports.getUserSolvedProblems = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!userId) {
            return res.status(400).json({ message: "User ID is required" });
        }

        const userAttempts = await UserAttempts.findOne({ userId });

        if (!userAttempts) {
            return res.status(200).json({ solvedProblems: [] });
        }

        const solvedProblems = userAttempts.attemptedProblems
            .filter(p => p.isSolved)
            .map(p => p.problemId);

        res.status(200).json({ solvedProblems });

    } catch (error) {
        console.error('Error fetching user solved problems:', error);
        res.status(500).json({ message: 'Server error while fetching solved problems.' });
    }
};