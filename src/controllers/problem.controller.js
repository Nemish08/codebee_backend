
const Problem = require('../models/problem.model');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// AI Smart Docs Generation Logic
const generateSmartDocsAI = async (problem) => {
    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });

        const prompt = `
            You are an expert programming tutor creating a "Smart Docs" study guide for the following problem.
            Your response must be in Markdown format.

            **Problem Title:** ${problem.title}
            **Problem Description:**
            ${problem.description}

            Generate a study guide covering these sections:
            1.  **### Key Idea**: A high-level, one-paragraph explanation of the core concept needed to solve the problem.
            2.  **### Approach Breakdown**: A step-by-step logical breakdown of how to approach the problem. Use a numbered list.
            3.  **### Required Concepts**: A bulleted list of key algorithms, data structures, or programming concepts needed (e.g., Hash Maps, Two Pointers, Recursion).
            4.  **### Common Pitfalls & Edge Cases**: A bulleted list of common mistakes or special cases to watch out for (e.g., empty arrays, negative numbers, constraints).

            **CRITICAL RULE:** DO NOT provide any code, pseudocode, or the final answer. The goal is to guide the user's thinking, not to solve it for them.
        `;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("Error generating Smart Docs with AI:", error);
        throw new Error("Failed to generate study guide from AI.");
    }
};


const getProblems = async (req, res) => {
  try {
    // Select only the fields needed for the list view for efficiency
    const problems = await Problem.find({}).select('id title difficulty tags uuid');
    res.json(problems);
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};


const getProblemById = async (req, res) => {
  try {
    // Find by the custom 'id' field, not the default '_id'
    const problem = await Problem.findOne({ id: req.params.id });
    if (problem) {
      res.json(problem);
    } else {
      res.status(404).json({ message: 'Problem not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server Error' });
  }
};



const addProblems = async (req, res) => {
  try {
    console.log("Hii")
    const problems = req.body;

    // Basic validation: ensure the body is a non-empty array
    if (!Array.isArray(problems) || problems.length === 0) {
      return res.status(400).json({ message: 'Request body must be a non-empty array of problems.' });
    }
   
    const createdProblems = await Problem.insertMany(problems, { ordered: false });

    res.status(201).json({ message: `${createdProblems.length} problems added successfully.`, data: createdProblems });

  } catch (error) {
    console.error('Error adding problems:', error);
    // Provide a more helpful error message for duplicate key errors
    if (error.code === 11000) {
        return res.status(409).json({ message: 'Conflict: One or more problems already exist in the database.', details: error.message });
    }
    res.status(500).json({ message: 'Server Error while adding problems.' });
  }
};

// @desc    Get or generate AI Smart Docs for a problem
const getSmartDocs = async (req, res) => {
    try {
        const problem = await Problem.findOne({ id: req.params.id });
        if (!problem) {
            return res.status(404).json({ message: 'Problem not found' });
        }

        if (problem.smartDocs) {
            return res.status(200).json({ smartDocs: problem.smartDocs });
        }

        const generatedDocs = await generateSmartDocsAI(problem);

        problem.smartDocs = generatedDocs;
        await problem.save();

        res.status(200).json({ smartDocs: generatedDocs });

    } catch (error) {
        res.status(500).json({ message: 'Server error while generating Smart Docs.' });
    }
};

module.exports = { getProblems, getProblemById, addProblems, getSmartDocs };