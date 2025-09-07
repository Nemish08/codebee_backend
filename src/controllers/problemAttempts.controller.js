const UserAttempts = require("../models/problemAttempts.model");
const Contest = require('../models/contest.model');
// NEW: Import the Problem model to look up problems by their string ID
const Problem = require('../models/problem.model');


exports.createSubmission = async(req,res) =>{ 
    try{
        const {problemId,userId,code,language,isSolved,memory,runtime,status,contestId}= req.body;

        const newSubmission = {
            code,
            language,
            status,
            runtime,
            memory,
            contestId, // Important for plagiarism check
        }

        // --- START OF UPDATED LOGIC FOR CONTEST POINT CALCULATION ---
        if (contestId && isSolved) {
          const contest = await Contest.findOne({ contestId, status: 'live' });
          
          // FIX: Find the problem document by its string 'id' to get its unique '_id'
          const problem = await Problem.findOne({ id: problemId });

          if (contest && problem) {
              const participant = contest.participants.find(p => p.userId === userId);
              
              /*
              // OLD BUGGY CODE: This compared a string 'problemId' with an array of ObjectIds, so it never found a match.
              const alreadySolved = participant && participant.problemsSolved.some(ps => ps.problemId.toString() === problemId);
              */
              
              // FIX: Correctly check if the problem's ObjectId is already in the solved list using the .equals() method.
              const alreadySolved = participant && participant.problemsSolved.some(ps => ps.problemId.equals(problem._id));

              if (participant && !participant.isDisqualified && !alreadySolved) {
                  participant.score += 100; // Award 100 points
                  
                  /*
                  // OLD BUGGY CODE: This tried to push a string slug where an ObjectId was required.
                  participant.problemsSolved.push({ problemId: problemId, points: 100 });
                  */

                  // FIX: Push the correct problem._id (which is an ObjectId) into the array.
                  participant.problemsSolved.push({ problemId: problem._id, points: 100 });
                  await contest.save();
              }
          }
        }
        // --- END OF UPDATED LOGIC ---


        let userAttempts = await UserAttempts.findOne({
            userId
        })
        
        if(!userAttempts){
            const newUserAttempts = new UserAttempts({
                userId,
                attemptedProblems:[{ 
                    problemId, // This model correctly uses the string ID, so this is fine.
                    isSolved,
                    submissions : [newSubmission]
                }]
            });

            await newUserAttempts.save();
            return res.status(201).json({message:"Submission recorded and user attempt log created."});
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
            problemSub.submissions.push(newSubmission);
            // Only update the problem's overall solved status if it wasn't already solved.
            if(!problemSub.isSolved && isSolved){
                problemSub.isSolved = true;
            }
        }
        await userAttempts.save()

        res.status(200).json({
            message : "Submission recorded successfully."
        })
    } catch(e) {
        console.error('Error in createSubmission controller:', e);
        res.status(500).json({ message: 'Server error while processing your submission.' });
    }
}



exports.getSubmissionsForProblem = async (req, res) => {
  try {
    const { problemId } = req.params;
    const userId = req.body.userId; 
    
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