const User = require('../models/user.model');
const Problem = require('../models/problem.model');
const UserAttempts = require('../models/problemAttempts.model');
const Groq = require("groq-sdk");

async function calculateCustomRoadmapProgress(roadmap, userId) {
  try {
    const userAttempts = await UserAttempts.findOne({ userId });
    if (!userAttempts) return 0;

    let totalSubModules = 0;
    let completedSubModules = 0;

    for (let module of roadmap.modules) {
      for (let subModule of module.subModules) {
        totalSubModules++;

        if (subModule.isCompleted) {
          completedSubModules++;
        } else if (subModule.problems && subModule.problems.length > 0) {
          const allProblemsSolved = subModule.problems.every(problem => {
            return userAttempts.attemptedProblems.some(
              p => p.problemId === problem.id && p.isSolved
            );
          });

          if (allProblemsSolved) {
            completedSubModules++;
          }
        }
      }
    }

    return totalSubModules > 0
      ? Math.round((completedSubModules / totalSubModules) * 100)
      : 0;
  } catch (error) {
    console.error("Custom roadmap progress calculation error:", error);
    return 0;
  }
}

async function populateRoadmapProblems(roadmap) {
  const populatedRoadmap = roadmap.toObject();

  for (let module of populatedRoadmap.modules) {
    for (let subModule of module.subModules) {
      if (subModule.problems && subModule.problems.length > 0) {
        const problemIds = subModule.problems.map(p => p._id);
        const problems = await Problem.find({ _id: { $in: problemIds } })
          .select('id title difficulty tags');
        subModule.problems = problems;
      }
    }
  }

  return populatedRoadmap;
}

const getMyRoadmaps = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub }).select('customRoadmaps');
    if (!user) return res.status(404).json({ message: "User not found." });

    const roadmapsWithProgress = await Promise.all(
      user.customRoadmaps.map(async (roadmap) => {
        const progress = await calculateCustomRoadmapProgress(roadmap, req.clerkUser.sub);
        return {
          ...roadmap.toObject(),
          progress
        };
      })
    );

    res.status(200).json(roadmapsWithProgress);
  } catch (error) {
    res.status(500).json({ message: "Server error while fetching custom roadmaps." });
  }
};

const getCustomRoadmapById = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    if (!user) return res.status(404).json({ message: "User not found." });

    const roadmap = user.customRoadmaps.id(req.params.customRoadmapId);
    if (!roadmap) return res.status(404).json({ message: "Custom roadmap not found." });

    const populatedRoadmap = await populateRoadmapProblems(roadmap);
    res.status(200).json(populatedRoadmap);
  } catch (error) {
    res.status(500).json({ message: "Server error fetching custom roadmap." });
  }
};

// PHASE 1: Generate high-level roadmap structure using Groq
const generateAiRoadmap = async (req, res) => {
  const { goal, experience, timeCommitment, focusArea } = req.body;
  if (!goal) return res.status(400).json({ message: 'A learning goal is required.' });

  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ message: "AI service is currently unavailable." });
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const prompt = `
      Create a learning roadmap structure for: "${goal}"
      Experience Level: ${experience}
      Focus Area: ${focusArea}
      Time Commitment: ${timeCommitment} hours per week

      Generate ONLY the structure with:
      1. A compelling title
      2. A motivating description
      3. Relevant tags
      4. 4-6 high-level modules
      5. For each module, 3-5 sub-module titles ONLY (no content yet)

      Respond with ONLY valid JSON in this exact format:
      {
        "title": "Roadmap Title",
        "description": "Description",
        "tags": ["tag1", "tag2"],
        "modules": [
          {
            "title": "Module 1",
            "description": "Module description",
            "subModules": [
              {"title": "Sub-module 1 Title"},
              {"title": "Sub-module 2 Title"}
            ]
          }
        ]
      }`;

    const chatCompletion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4
    });

    const text = chatCompletion.choices[0].message.content.trim();

    let jsonString = text.replace(/```json/g, "").replace(/```/g, "").trim();
    const jsonMatch = jsonString.match(/\{[\s\S]*\}/);
    if (jsonMatch) jsonString = jsonMatch[0];

    const aiResponse = JSON.parse(jsonString);

    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    if (!user) return res.status(404).json({ message: "User not found." });

    const newRoadmap = {
      title: aiResponse.title || `${goal} - Learning Path`,
      description: aiResponse.description || `A personalized learning path for ${goal}`,
      tags: aiResponse.tags || [focusArea, experience, `weekly-${timeCommitment}h`],
      modules: (aiResponse.modules || []).map((module, moduleIndex) => ({
        title: module.title || `Module ${moduleIndex + 1}`,
        description: module.description || "",
        order: moduleIndex,
        subModules: (module.subModules || []).map((subModule, subIndex) => ({
          title: subModule.title || `Topic ${subIndex + 1}`,
          learningContent: "",
          order: subIndex,
          problems: [],
          isCompleted: false
        }))
      }))
    };

    user.customRoadmaps.push(newRoadmap);
    await user.save();

    const savedRoadmap = user.customRoadmaps[user.customRoadmaps.length - 1];
    res.status(201).json(savedRoadmap);
  } catch (error) {
    console.error("AI Roadmap Generation Error:", error);

    try {
      const user = await User.findOne({ clerkId: req.clerkUser.sub });
      if (!user) return res.status(404).json({ message: "User not found." });

      const fallbackRoadmap = {
        title: `${goal} - Learning Path`,
        description: `A personalized learning path for ${goal} at ${experience} level`,
        tags: [focusArea, experience, `weekly-${timeCommitment}h`],
        modules: [
          {
            title: "Foundation Concepts",
            description: "Build fundamental knowledge",
            subModules: [
              { title: "Basic Concepts", learningContent: "", problems: [], isCompleted: false },
              { title: "Core Principles", learningContent: "", problems: [], isCompleted: false }
            ]
          },
          {
            title: "Intermediate Skills",
            description: "Develop essential skills",
            subModules: [
              { title: "Key Techniques", learningContent: "", problems: [], isCompleted: false },
              { title: "Practical Applications", learningContent: "", problems: [], isCompleted: false }
            ]
          }
        ]
      };

      user.customRoadmaps.push(fallbackRoadmap);
      await user.save();

      const savedRoadmap = user.customRoadmaps[user.customRoadmaps.length - 1];
      res.status(201).json(savedRoadmap);
    } catch (fallbackError) {
      console.error("Fallback roadmap creation error:", fallbackError);
      res.status(500).json({ message: "Failed to generate roadmap. Please try again." });
    }
  }
};

// PHASE 2: Generate detailed content for a specific sub-module using Groq
const generateSubModuleContent = async (req, res) => {
  const { customRoadmapId, subModuleId } = req.params;

  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({ message: "AI service is currently unavailable." });
    }

    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    if (!user) return res.status(404).json({ message: "User not found." });

    const roadmap = user.customRoadmaps.id(customRoadmapId);
    if (!roadmap) return res.status(404).json({ message: "Custom roadmap not found." });

    let targetSubModule;
    let moduleTitle = "";
    let roadmapTitle = roadmap.title;

    for (let module of roadmap.modules) {
      const subModule = module.subModules.id(subModuleId);
      if (subModule) {
        targetSubModule = subModule;
        moduleTitle = module.title;
        break;
      }
    }

    if (!targetSubModule) {
      return res.status(404).json({ message: "Sub-module not found." });
    }

    if (targetSubModule.learningContent && targetSubModule.learningContent.length > 10) {
      const populatedRoadmap = await populateRoadmapProblems(roadmap);
      return res.status(200).json(populatedRoadmap);
    }

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    const prompt = `
      Generate comprehensive learning content for the sub-topic: "${targetSubModule.title}"

      Context:
      - Roadmap: "${roadmapTitle}"
      - Module: "${moduleTitle}"
      - Sub-topic: "${targetSubModule.title}"

      Create detailed educational content in Markdown format covering:
      1. Core concepts and definitions
      2. Practical examples and use cases
      3. Best practices and patterns
      4. Common pitfalls to avoid
      5. Real-world applications

      Make the content engaging, practical, and suitable for self-paced learning.
      Focus on clarity and actionable knowledge.
      Respond with ONLY the Markdown content (no JSON, no code blocks):`;

    const chatCompletion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.5
    });

    const content = chatCompletion.choices[0].message.content.trim();

    const allProblems = await Problem.find({}).select('id title difficulty tags');
    const relevantProblems = allProblems
      .filter(problem =>
        problem.tags.some(tag =>
          targetSubModule.title.toLowerCase().includes(tag.toLowerCase()) ||
          tag.toLowerCase().includes(targetSubModule.title.toLowerCase().split(' ')[0])
        )
      )
      .slice(0, 3)
      .map(p => ({ _id: p._id }));

    targetSubModule.learningContent = content;
    targetSubModule.problems = relevantProblems;

    await user.save();

    const populatedRoadmap = await populateRoadmapProblems(roadmap);
    res.status(200).json(populatedRoadmap);
  } catch (error) {
    console.error("AI Content Generation Error:", error);

    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    if (!user) return res.status(404).json({ message: "User not found." });

    const roadmap = user.customRoadmaps.id(customRoadmapId);
    if (!roadmap) return res.status(404).json({ message: "Custom roadmap not found." });

    let targetSubModule;
    for (let module of roadmap.modules) {
      const subModule = module.subModules.id(subModuleId);
      if (subModule) {
        targetSubModule = subModule;
        break;
      }
    }

    if (targetSubModule) {
      targetSubModule.learningContent = `# ${targetSubModule.title}\n\n## Overview\nLearn the fundamental concepts and practical applications of ${targetSubModule.title}.\n\n## Key Concepts\n- Core principles and definitions\n- Important patterns and techniques\n- Best practices to follow\n\n## Learning Objectives\nBy the end of this module, you will understand the essential aspects of ${targetSubModule.title} and be able to apply them in practical scenarios.`;
      await user.save();
    }

    const populatedRoadmap = await populateRoadmapProblems(roadmap);
    res.status(200).json(populatedRoadmap);
  }
};

// Update sub-module completion status
const updateSubModuleCompletion = async (req, res) => {
  const { customRoadmapId, subModuleId } = req.params;
  const { isCompleted } = req.body;

  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    if (!user) return res.status(404).json({ message: "User not found." });

    const roadmap = user.customRoadmaps.id(customRoadmapId);
    if (!roadmap) return res.status(404).json({ message: "Custom roadmap not found." });

    let subModule;
    roadmap.modules.forEach(m => {
      const found = m.subModules.id(subModuleId);
      if (found) subModule = found;
    });

    if (!subModule) return res.status(404).json({ message: "Sub-module not found." });

    subModule.isCompleted = isCompleted;
    await user.save();

    res.status(200).json({ message: "Progress updated successfully." });
  } catch (error) {
    console.error("Error updating sub-module completion:", error);
    res.status(500).json({ message: "Server error while updating progress." });
  }
};

module.exports = {
  getMyRoadmaps,
  getCustomRoadmapById,
  generateAiRoadmap,
  generateSubModuleContent,
  updateSubModuleCompletion
};
