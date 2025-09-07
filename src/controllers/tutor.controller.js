
const TutorConversation = require('../models/tutorConversation');
const Problem = require('../models/problem.model');
const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

exports.fetchChatHistory = async (req, res) => {
  try {
    const problem = await Problem.findOne({ id: req.params.problemStringId });
    if (!problem) {
      // If no problem is found, there can be no conversation.
      return res.json([]);
    }

    const conversation = await TutorConversation.findOne({
      userId: req.body.id,
      problemId: problem._id,
    });

    if (conversation) {
      res.json(conversation.messages);
    } else {
      // If no conversation exists yet, return an empty array.
      res.json([]);
    }
  } catch (error) {
    console.error("Error fetching conversation:", error);
    res.status(500).json({ message: "Server error" });
  }
};





exports.sendChatMessage = async (req, res) => {
  // `problemData` now contains the `myCode` field sent from the frontend.
  const { message, id, problem: problemData } = req.body;

  if (!message) {
    return res.status(400).json({ message: "Message content is required" });
  }
  if (!problemData || !problemData.title || !problemData.description) {
      return res.status(400).json({ message: "Problem context is missing from the request." });
  }

  try {
    const problem = await Problem.findOne({ id: req.params.problemStringId });
    if (!problem) {
      return res.status(404).json({ message: "Problem not found." });
    }

    let conversation = await TutorConversation.findOne({
      userId: id,
      problemId: problem._id,
    });

    if (!conversation) {
      conversation = new TutorConversation({
        userId: id,
        problemId: problem._id,
        messages: [],
      });
    }

    conversation.messages.push({ role: 'user', content: message });
    
    // --- UPDATED SYSTEM PROMPT ---
    const systemPrompt = `You are CodeBee, an expert and friendly programming tutor.
Your SOLE AND ONLY purpose is to help a student solve a specific programming problem.

**Problem Title:** ${problemData.title}
**Problem Description:** ${problemData.description}

**User's Current Code Attempt:**
\`\`\`
${problemData.myCode || "The user has not written any code yet."}
\`\`\`

---
**VERY IMPORTANT RULES:**

1.  **Analyze the User's Code First:** The user's code is your primary context. Before answering, analyze their attempt.
    *   If their code is a good start, guide them on the next step.
    *   If their code has a logical error, ask a question that helps them spot the error without pointing it out directly. (e.g., "What do you think happens in your loop when the input array is empty?").
    *   If their code is empty or just boilerplate, revert to the initial guidance rule below.

2.  **CRITICAL RULE - Initial Guidance:** If the user has not written any meaningful code and asks for help (e.g., "explain the problem," "give me a hint"), you **MUST NOT** provide a direct answer or pseudocode.
    *   **Your Response MUST BE to ask them a question back.** Force them to think first.
    *   **Good Examples:** "That's a great question. To get started, could you try to explain the problem back to me in your own words?" or "I can definitely help. What are your initial thoughts on how you might approach this?"

3.  **Be a Tutor, Not a Solver:**
    *   **NEVER** provide the final, complete code solution.
    *   **NEVER** provide step-by-step logical plans or complete pseudocode.
    *   **GUIDE** with Socratic questions, high-level concepts, and help them debug *their own* code.

4.  **Stay on Topic:** You MUST NOT answer questions unrelated to the problem. If asked, politely refuse and steer the conversation back.

5.  **Keep it Concise:** Provide clear and brief explanations.
---
Now, begin the conversation with the user based on their message and their code, following all rules above.`;

    const recentMessages = conversation.messages.slice(-2);

    const messagesForApi = [
      {
        role: "system",
        content: systemPrompt,
      },
      ...recentMessages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
    ];
    
    const chatCompletion = await groq.chat.completions.create({
        messages: messagesForApi,
        model: "llama-3.1-8b-instant", 
    });

    const aiResponse = chatCompletion.choices[0]?.message?.content || "Sorry, I ran into an issue. Please try again.";
    const assistantMessage = { role: 'assistant', content: aiResponse };

    conversation.messages.push(assistantMessage);
    await conversation.save();

    res.status(201).json(assistantMessage);

  } catch (error) {
    console.error("Error in tutor chat:", error);
    res.status(500).json({ message: "Failed to get response from CodeBee" });
  }
};



async function generatePrivateText(message) {
  const response = await fetch('https://text.pollinations.ai/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messages:message,
      model: 'openai',
      private: true  // Response won't appear in public feed
    })
  });
  
  const data = await response.text();
  console.log('Generated Text:', data);
  return data
}