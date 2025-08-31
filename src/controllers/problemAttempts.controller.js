const UserAttempts = require("../models/problemAttempts.model");
const Contest = require('../models/contest.model');


exports.createSubmission = async(req,res) =>{ 
    try{
        const {problemId,userId,code,language,isSolved,memory,runtime,status,contestId}= req.body;

        
        // if(!problemId || !userId || !code || !language || !isSolved || !memory || !runtime) return res.status(400).json({message : "Request is missing required submission fields."})
      
        const newSubmission = {
            code,
          language,
          status,
            runtime,
            memory,
            contestId, // Important for plagiarism check
        }

        if (contestId && isSolved) {
          const contest = await Contest.findOne({ contestId, status: 'live' });
          
          if (contest) {
              const participant = contest.participants.find(p => p.userId === userId);
              
              // Ensure the problem hasn't already been solved by this user in this contest
              const alreadySolved = participant && participant.problemsSolved.some(ps => ps.problemId.toString() === problemId);

              if (participant && !participant.isDisqualified && !alreadySolved) {
                  participant.score += 100; // Award 100 points
                  participant.problemsSolved.push({ problemId: problemId, points: 100 });
                  await contest.save();
              }
          }
      }


        let userAttempts = await UserAttempts.findOne({
            userId
        })
        
        if(!userAttempts){
            const newUserAttempts = new UserAttempts({
                userId,
                attemptedProblems:[{ problemId,
                    isSolved,
                    submissions : [newSubmission]
                }]
            });

            await newUserAttempts.save();
            return res.status(201).json({message:"done"});

        }

        let problemSub = userAttempts.attemptedProblems.find(p => p.problemId === problemId);

        if(!problemSub){
            userAttempts.attemptedProblems.push({
                problemId,
            isSolved,
            submissions: [newSubmission]
            })
        }

        else {
          const problemStatus = problemSub.isSolved;
            problemSub.submissions.push(newSubmission);
        
        if(!problemStatus && isSolved){
            problemSub.isSolved = true;
        }
    }
    const savdDoc = await userAttempts.save()

    res.status(200).json({
        message : "done"
    })
}catch(e){
    console.error('Error in addOrUpdateAttempt controller:', e);
    res.status(500).json({ message: 'Server error while processing your submission.' });
  }
}



exports.getSubmissionsForProblem = async (req, res) => {
  try {
    // 1. Get problemId from URL parameters and userId from authenticated session
    const { problemId } = req.params;
    const userId = req.body.userId; // Assumes your auth middleware provides this
    
    console.log("userID: ",userId);
    // 2. Find the single document for the user
    const userAttempts = await UserAttempts.findOne({ userId });

    // If the user has never submitted anything, there's nothing to return
    if (!userAttempts) {
      return res.status(200).json([]);
    }

    // 3. Find the specific problem within the user's attemptedProblems array
    const problemAttempt = userAttempts.attemptedProblems.find(
      p => p.problemId === problemId
    );

    // If the user has submitted before, but not for this specific problem
    if (!problemAttempt) {
      return res.status(200).json([]);
    }

    // 4. Return the submissions array, sorted with the most recent first
    const sortedSubmissions = problemAttempt.submissions.slice().reverse();
     
    const submissionData = {
        submissions : sortedSubmissions,
        isSolved : problemAttempt.isSolved
    }
    res.status(200).json(submissionData);

  } catch (error) {
    console.error('Error fetching submissions for problem:', error);
    res.status(500).json({ message: 'Server error while fetching submissions.' });
  }
};