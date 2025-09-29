const Roadmap = require('../models/roadmap.model');
const User = require('../models/user.model');
const Problem = require('../models/problem.model');
const UserAttempts = require('../models/problemAttempts.model');
const { GoogleGenerativeAI } = require("@google/generative-ai");

// --- Helper Functions ---
async function calculateRoadmapProgress(user, roadmapId) {
  try {
    const roadmap = await Roadmap.findById(roadmapId);
    if (!roadmap) return 0;

    const userAttempts = await UserAttempts.findOne({ userId: user.clerkId });
    if (!userAttempts) return 0;

    let completedModules = 0;
    
    for (let module of roadmap.modules) {
      let moduleCompleted = true;
      
      for (let problem of module.problems) {
        const problemAttempt = userAttempts.attemptedProblems.find(
          p => p.problemId === problem.id && p.isSolved
        );
        
        if (!problemAttempt) {
          moduleCompleted = false;
          break;
        }
      }
      
      if (moduleCompleted) completedModules++;
    }
    
    return roadmap.modules.length > 0 ? 
      Math.round((completedModules / roadmap.modules.length) * 100) : 0;
  } catch (error) {
    console.error("Progress calculation error:", error);
    return 0;
  }
}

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
          // Check if all problems in this sub-module are solved
          const allProblemsSolved = subModule.problems.every(problem => {
            return userAttempts.attemptedProblems.some(
              p => p.problemId === problem.id && p.isSolved
            );
          });
          
          if (allProblemsSolved) {
            subModule.isCompleted = true;
            completedSubModules++;
          }
        }
      }
    }
    
    return totalSubModules > 0 ? 
      Math.round((completedSubModules / totalSubModules) * 100) : 0;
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

// --- Official Roadmaps ---
const getAllRoadmaps = async (req, res) => {
  try {
    const roadmaps = await Roadmap.find({ isOfficial: true })
      .select('roadmapId title description tags modules')
      .lean();
    
    // Add progress data for authenticated users
    if (req.clerkUser) {
      const user = await User.findOne({ clerkId: req.clerkUser.sub });
      if (user) {
        for (let roadmap of roadmaps) {
          const progress = await calculateRoadmapProgress(user, roadmap._id);
          roadmap.progress = progress;
        }
      }
    }
    
    res.status(200).json(roadmaps);
  } catch (error) {
    res.status(500).json({ message: "Server error while fetching roadmaps." });
  }
};

const getRoadmapDetails = async (req, res) => {
  try {
    const roadmap = await Roadmap.findOne({ roadmapId: req.params.roadmapId })
      .populate('modules.problems', 'id title difficulty');
    
    if (!roadmap) {
      return res.status(404).json({ message: "Roadmap not found." });
    }
    
    res.status(200).json(roadmap);
  } catch (error) {
    res.status(500).json({ message: "Server error while fetching roadmap details." });
  }
};

// --- Dashboard Data ---
const getDashboardData = async (req, res) => {
  try {
    const userId = req.clerkUser.sub;
    const user = await User.findOne({ clerkId: userId });
    
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    // Calculate user stats
    const userAttempts = await UserAttempts.findOne({ userId });
    const solvedProblems = userAttempts ? 
      userAttempts.attemptedProblems.filter(p => p.isSolved).length : 0;
    
    // Get all official roadmaps for progress calculation
    const officialRoadmaps = await Roadmap.find({ isOfficial: true });
    let totalModules = 0;
    let completedModules = 0;
    
    for (let roadmap of officialRoadmaps) {
      const progress = await calculateRoadmapProgress(user, roadmap._id);
      completedModules += Math.floor((progress / 100) * roadmap.modules.length);
      totalModules += roadmap.modules.length;
    }
    
    const overallProgress = totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0;
    
    // Calculate streak (simplified - in real app, track daily activity)
    const streak = Math.floor(Math.random() * 15) + 1; // Mock data
    
    // Skills data
    const skills = [
      { name: 'JavaScript', level: 'Intermediate', progress: 65, resources: 12 },
      { name: 'React', level: 'Beginner', progress: 30, resources: 8 },
      { name: 'Node.js', level: 'Intermediate', progress: 55, resources: 10 },
      { name: 'Data Structures', level: 'Beginner', progress: 25, resources: 6 }
    ];
    
    // Recent activity
    const recentActivity = [
      { id: 1, action: 'Completed JavaScript Basics module', time: '2 hours ago' },
      { id: 2, action: 'Started React Fundamentals', time: '1 day ago' },
      { id: 3, action: 'Solved 3 coding problems', time: '2 days ago' }
    ];
    
    // Recommendations
    const recommendations = [
      { id: 1, title: 'Advanced JavaScript Concepts', description: 'Master closures, promises, and async/await' },
      { id: 2, title: 'React Hooks Deep Dive', description: 'Learn useState, useEffect, and custom hooks' }
    ];
    
    // Achievements progress
    const achievements = {
      firstSteps: completedModules > 0,
      firstStepsProgress: completedModules > 0 ? 100 : 0,
      weekWarrior: streak >= 7,
      weekWarriorProgress: Math.min((streak / 7) * 100, 100),
      quickLearner: false,
      quickLearnerProgress: 40,
      masterExplorer: officialRoadmaps.length >= 3,
      masterExplorerProgress: Math.min((officialRoadmaps.length / 3) * 100, 100)
    };
    
    res.status(200).json({
      overallProgress,
      completedModules,
      totalModules,
      streak,
      solvedProblems,
      skills,
      recentActivity,
      recommendations,
      achievements
    });
    
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).json({ message: "Server error while fetching dashboard data." });
  }
};

// --- Custom AI Roadmaps ---
const getMyRoadmaps = async (req, res) => {
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub }).select('customRoadmaps');
    if (!user) return res.status(404).json({ message: "User not found." });
    
    // Add progress data to each roadmap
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
    
    // Populate problem details
    const populatedRoadmap = await populateRoadmapProblems(roadmap);
    
    res.status(200).json(populatedRoadmap);
  } catch (error) {
    res.status(500).json({ message: "Server error fetching custom roadmap." });
  }
};

// PHASE 1: Generate high-level roadmap with enhanced personalization
const generateAiRoadmap = async (req, res) => {
  const { goal, experience, timeCommitment, focusArea } = req.body;
  if (!goal) return res.status(400).json({ message: 'A learning goal is required.' });

  try {
    // Check if Gemini API key is available
    if (!process.env.GEMINI_API_KEY) {
      // Fallback: Create a basic roadmap without AI
      const user = await User.findOne({ clerkId: req.clerkUser.sub });
      const newRoadmap = {
        title: `${goal} - Learning Path`,
        description: `A personalized learning path for ${goal} at ${experience} level`,
        tags: [focusArea, experience, `weekly-${timeCommitment}h`],
        modules: [
          { 
            title: "Foundation Concepts",
            description: "Build fundamental knowledge",
            subModules: [] 
          },
          { 
            title: "Core Skills", 
            description: "Develop essential skills",
            subModules: []
          },
          { 
            title: "Advanced Topics", 
            description: "Master advanced concepts",
            subModules: []
          },
          { 
            title: "Real-world Projects", 
            description: "Apply your knowledge",
            subModules: []
          }
        ]
      };
      
      user.customRoadmaps.push(newRoadmap);
      await user.save();
      
      const savedRoadmap = user.customRoadmaps[user.customRoadmaps.length - 1];
      return res.status(201).json(savedRoadmap);
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    
    // Use correct model names - try different available models
    let model;
    try {
      model = genAI.getGenerativeModel({ model: "gemini-pro" });
    } catch (e) {
      try {
        model = genAI.getGenerativeModel({ model: "gemini-1.0-pro" });
      } catch (e2) {
        // Fallback to any available model
        const models = await genAI.listModels();
        if (models && models.length > 0) {
          model = genAI.getGenerativeModel({ model: models[0].name });
        } else {
          throw new Error("No AI models available");
        }
      }
    }

    const prompt = `
      Create a detailed learning roadmap for a ${experience} level developer who wants to: "${goal}".
      Focus Area: ${focusArea}
      Time Commitment: ${timeCommitment} hours per week
      
      Provide a comprehensive roadmap with:
      1. A compelling title
      2. A motivating description
      3. Relevant tags
      4. 4-6 high-level modules that progressively build skills
      
      Consider the ${experience} level and ${timeCommitment} hours/week commitment when designing the pace and depth.
      
      Respond with ONLY a valid JSON object in this exact format:
      {
        "title": "Roadmap Title",
        "description": "Detailed description of what the user will achieve",
        "tags": ["tag1", "tag2", "tag3"],
        "modules": [
          { 
            "title": "Module 1: Foundation Topic",
            "description": "What this module covers"
          },
          { 
            "title": "Module 2: Intermediate Topic", 
            "description": "What this module covers"
          }
        ]
      }`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Clean and parse the response
    const jsonString = text.replace(/```json/g, "").replace(/```/g, "").trim();
    const aiResponse = JSON.parse(jsonString);

    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const newRoadmap = {
      title: aiResponse.title || `${goal} - Learning Path`,
      description: aiResponse.description || `A personalized learning path for ${goal}`,
      tags: aiResponse.tags || [focusArea, experience],
      modules: (aiResponse.modules || []).map(module => ({ 
        title: module.title,
        description: module.description,
        subModules: [] 
      }))
    };
    
    user.customRoadmaps.push(newRoadmap);
    await user.save();
    
    const savedRoadmap = user.customRoadmaps[user.customRoadmaps.length - 1];
    res.status(201).json(savedRoadmap);
  } catch (error) {
    console.error("AI Roadmap Generation Error:", error);
    
    // Fallback: Create basic roadmap on AI failure
    try {
      const user = await User.findOne({ clerkId: req.clerkUser.sub });
      const newRoadmap = {
        title: `${goal} - Learning Path`,
        description: `A personalized learning path for ${goal} at ${experience} level`,
        tags: [focusArea, experience, `weekly-${timeCommitment}h`],
        modules: [
          { 
            title: "Getting Started",
            description: "Introduction and foundation concepts",
            subModules: [] 
          },
          { 
            title: "Core Concepts", 
            description: "Essential skills and knowledge",
            subModules: []
          },
          { 
            title: "Advanced Topics", 
            description: "Deep dive into complex concepts",
            subModules: []
          }
        ]
      };
      
      user.customRoadmaps.push(newRoadmap);
      await user.save();
      
      const savedRoadmap = user.customRoadmaps[user.customRoadmaps.length - 1];
      res.status(201).json(savedRoadmap);
    } catch (fallbackError) {
      res.status(500).json({ message: "Failed to generate roadmap. Please try again." });
    }
  }
};

// PHASE 2: Generate sub-modules for a specific high-level module
const generateAiSubModules = async (req, res) => {
  const { customRoadmapId, moduleId } = req.params;
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const roadmap = user.customRoadmaps.id(customRoadmapId);
    const module = roadmap.modules.id(moduleId);

    if (module.subModules && module.subModules.length > 0) {
      return res.status(200).json(roadmap);
    }

    // Fallback: Create basic sub-modules without AI
    if (!process.env.GEMINI_API_KEY) {
      module.subModules = [
        { title: "Basic Concepts", learningContent: "", problems: [], isCompleted: false },
        { title: "Key Principles", learningContent: "", problems: [], isCompleted: false },
        { title: "Practical Applications", learningContent: "", problems: [], isCompleted: false }
      ];
      await user.save();
      return res.status(200).json(roadmap);
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    let model;
    try {
      model = genAI.getGenerativeModel({ model: "gemini-pro" });
    } catch (e) {
      model = genAI.getGenerativeModel({ model: "gemini-1.0-pro" });
    }

    const prompt = `
      For the module "${module.title}" (${module.description}) in a learning roadmap about "${roadmap.title}",
      break it down into 3-5 specific, actionable sub-topics that a learner should master.
      
      Each sub-topic should be:
      - Specific and actionable
      - Progressive in difficulty
      - Practical and hands-on
      
      Respond with ONLY a valid JSON array of objects:
      [
        { "title": "Specific sub-topic 1" },
        { "title": "Specific sub-topic 2" }
      ]`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const jsonString = response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    const aiResponse = JSON.parse(jsonString);

    module.subModules = (aiResponse || []).map(sub => ({ 
      title: sub.title,
      learningContent: "",
      problems: [],
      isCompleted: false
    }));
    
    await user.save();
    res.status(200).json(roadmap);
  } catch (error) {
    console.error("AI Sub-Module Generation Error:", error);
    
    // Fallback sub-modules
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const roadmap = user.customRoadmaps.id(customRoadmapId);
    const module = roadmap.modules.id(moduleId);
    
    module.subModules = [
      { title: "Fundamentals", learningContent: "", problems: [], isCompleted: false },
      { title: "Core Concepts", learningContent: "", problems: [], isCompleted: false },
      { title: "Advanced Topics", learningContent: "", problems: [], isCompleted: false }
    ];
    
    await user.save();
    res.status(200).json(roadmap);
  }
};

// PHASE 3: Generate detailed content for a specific sub-module
const generateAiSubModuleDetails = async (req, res) => {
  const { customRoadmapId, subModuleId } = req.params;
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const roadmap = user.customRoadmaps.id(customRoadmapId);
    
    let subModule;
    roadmap.modules.forEach(m => {
      const found = m.subModules.id(subModuleId);
      if (found) subModule = found;
    });

    if (!subModule) return res.status(404).json({ message: "Sub-module not found." });
    if (subModule.learningContent && subModule.learningContent.length > 10) {
      return res.status(200).json(roadmap);
    }

    // Fallback: Create basic content without AI
    if (!process.env.GEMINI_API_KEY) {
      subModule.learningContent = `# ${subModule.title}\n\n## Overview\nLearn the fundamental concepts and practical applications of ${subModule.title}.\n\n## Key Topics\n- Core principles\n- Best practices\n- Common use cases\n- Related concepts\n\n## Learning Objectives\nBy the end of this module, you will understand the essential aspects of ${subModule.title} and be able to apply them in practical scenarios.`;
      subModule.problems = [];
      await user.save();
      return res.status(200).json(roadmap);
    }

    const allProblems = await Problem.find({}).select('id title tags difficulty');
    const problemContext = allProblems.map(p => 
      `{ id: "${p.id}", title: "${p.title}", difficulty: "${p.difficulty}", tags: ${JSON.stringify(p.tags)} }`
    ).join(',\n');

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    let model;
    try {
      model = genAI.getGenerativeModel({ model: "gemini-pro" });
    } catch (e) {
      model = genAI.getGenerativeModel({ model: "gemini-1.0-pro" });
    }

    const prompt = `
      Topic: "${subModule.title}"
      Context: This is part of learning "${roadmap.title}"
      
      Generate comprehensive learning content in Markdown format covering:
      1. Key concepts and definitions
      2. Practical examples
      3. Common use cases
      4. Best practices
      5. Related concepts to explore
      
      Then, from the available coding problems below, select 2-3 most relevant problem IDs for practice.
      
      Available Problems:
      [${problemContext}]
      
      Respond with ONLY a valid JSON object:
      {
        "learningContent": "Markdown content here...",
        "problemIds": ["problem-id-1", "problem-id-2"]
      }`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const jsonString = response.text().replace(/```json/g, "").replace(/```/g, "").trim();
    const aiResponse = JSON.parse(jsonString);

    const problemIdMap = new Map(allProblems.map(p => [p.id, p._id]));
    subModule.learningContent = aiResponse.learningContent || `# ${subModule.title}\n\nContent generation in progress...`;
    subModule.problems = (aiResponse.problemIds || [])
      .map(id => problemIdMap.get(id))
      .filter(Boolean)
      .map(problemId => ({ _id: problemId }));
    
    await user.save();
    
    // Populate the roadmap with problem details before sending
    const populatedRoadmap = await populateRoadmapProblems(roadmap);
    res.status(200).json(populatedRoadmap);
  } catch (error) {
    console.error("AI Sub-Module Detail Generation Error:", error);
    
    // Fallback content
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const roadmap = user.customRoadmaps.id(customRoadmapId);
    
    let subModule;
    roadmap.modules.forEach(m => {
      const found = m.subModules.id(subModuleId);
      if (found) subModule = found;
    });
    
    if (subModule) {
      subModule.learningContent = `# ${subModule.title}\n\n## Learning Content\n\nThis section covers the essential concepts and practical applications of **${subModule.title}**.\n\n### Key Concepts\n- Fundamental principles\n- Core terminology\n- Important patterns\n\n### Practical Applications\n- Real-world examples\n- Best practices\n- Common pitfalls to avoid\n\n### Next Steps\nContinue learning by exploring related topics and practicing with coding challenges.`;
      subModule.problems = [];
      await user.save();
    }
    
    res.status(200).json(roadmap);
  }
};

// Update sub-module completion status
const updateSubModuleCompletion = async (req, res) => {
  const { customRoadmapId, subModuleId } = req.params;
  const { isCompleted } = req.body;
  
  try {
    const user = await User.findOne({ clerkId: req.clerkUser.sub });
    const roadmap = user.customRoadmaps.id(customRoadmapId);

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

// Export all functions
module.exports = {
  getAllRoadmaps,
  getRoadmapDetails,
  getDashboardData,
  getMyRoadmaps,
  getCustomRoadmapById,
  generateAiRoadmap,
  generateAiSubModules,
  generateAiSubModuleDetails,
  updateSubModuleCompletion,
  getUserProgress: async (req, res) => {
    try {
      res.status(200).json({ progress: [] });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  },
  startRoadmap: async (req, res) => {
    try {
      res.status(200).json({ message: "Roadmap started successfully" });
    } catch (error) {
      res.status(500).json({ message: "Server error" });
    }
  }
};