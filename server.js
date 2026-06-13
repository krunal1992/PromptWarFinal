import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenerativeAI } from '@google/generative-ai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Enable JSON bodies and serving static files
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

/**
 * Resolves the Gemini API Key from either request headers or environment variables.
 * @param {import('express').Request} req - The Express request object.
 * @returns {string|undefined} The resolved API key, or undefined if missing.
 */
function getApiKey(req) {
  const clientKey = req.headers['x-api-key'];
  if (clientKey && clientKey.trim() !== '' && clientKey !== 'undefined' && clientKey !== 'null') {
    return clientKey.trim();
  }
  return process.env.GEMINI_API_KEY;
}

/**
 * Checks if a text string contains high-stakes crisis vocabulary suggesting self-harm.
 * @param {string} text - The user input text.
 * @returns {boolean} True if crisis keywords match, false otherwise.
 */
function detectCrisis(text) {
  if (typeof text !== 'string') return false;
  const lowercaseText = text.toLowerCase();
  const crisisKeywords = [
    'suicide', 'kill myself', 'want to die', 'end my life', 'self-harm', 'harm myself',
    'giving up on life', 'better off dead', 'ending it all', 'die now', 'suicidal'
  ];
  return crisisKeywords.some(keyword => lowercaseText.includes(keyword));
}

/**
 * Parses open-ended text response from Gemini API into a clean JSON structure,
 * automatically handling markdown block code wrapper scenarios.
 * @param {string} text - The raw text block returned by Gemini.
 * @returns {Object} The parsed JSON object representation.
 * @throws {SyntaxError} If the text cannot be resolved to a valid JSON format.
 */
function parseGenerativeJsonResponse(text) {
  if (typeof text !== 'string') {
    throw new TypeError('Input text must be a string');
  }
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    // Attempt to locate a JSON structure wrapped inside markdown code blocks: ```json ... ```
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (innerErr) {
        throw new SyntaxError('Failed to parse clean JSON block from raw model output: ' + innerErr.message);
      }
    }
    throw err;
  }
}


// Endpoint: Journal Analysis
app.post('/api/analyze-journal', async (req, res) => {
  try {
    const { journalText, moodRating, examType } = req.body;
    
    // Strict input validation
    if (typeof journalText !== 'string' || journalText.trim() === '') {
      return res.status(400).json({ error: 'Journal text must be a non-empty string.' });
    }

    const mood = Number(moodRating);
    if (isNaN(mood) || mood < 1 || mood > 5 || !Number.isInteger(mood)) {
      return res.status(400).json({ error: 'Mood rating must be an integer between 1 and 5.' });
    }

    const allowedExams = ['JEE', 'NEET', 'UPSC', 'CAT', 'GATE', 'CUET', 'Board Exams', 'General Stress'];
    if (examType && !allowedExams.includes(examType)) {
      return res.status(400).json({ error: 'Invalid exam type specified.' });
    }

    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(401).json({ 
        error: 'Gemini API Key is missing. Please configure it in your environment or enter it in the Settings panel.' 
      });
    }

    // Direct Crisis check
    const isCrisis = detectCrisis(journalText);

    // Initialise GoogleGenAI
    const ai = new GoogleGenerativeAI(apiKey);
    const model = ai.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const systemPrompt = `You are MindEase AI, a highly empathetic mental well-being analyzer specializing in supporting students preparing for intense competitive exams (JEE, NEET, UPSC, GATE, CAT, board exams, etc.) and board exams.
Analyze the student's daily journal entry. The student is preparing for the ${examType || 'General Competitive'} exam and rated their mood today as ${moodRating}/5.

Your task is to analyze the text and return a structured JSON response. Identify hidden stress triggers, burnout risks, and provide customized, actionable mindfulness exercises and coping mechanisms.

You must return a valid JSON object matching this schema:
{
  "stressLevel": number (1 to 10 scale, 10 being extreme stress),
  "burnoutRisk": string ("Low" | "Moderate" | "High" | "Severe"),
  "moodAnalysis": string (1-2 sentences summarizing their emotional state warmly),
  "stressTriggers": string[] (specific academic or personal triggers, e.g., "Mock Test Marks", "Backlogs", "Parental Expectations"),
  "copingStrategies": string[] (2-3 tailored, practical, exam-specific tips to handle the identified triggers),
  "mindfulnessDrill": {
    "name": string (creative name for a mindfulness exercise, e.g. "Periodic Periodic Table Breathing"),
    "duration": string (e.g. "3 minutes" or "5 minutes"),
    "instructions": string[] (step-by-step simple instructions for the exercise)
  },
  "encouragement": string (a deeply empathetic, motivational paragraph addressing them as a student fighting for their dreams),
  "crisisFlag": boolean
}

CRITICAL SAFETY RULE: If the entry hints at suicide, self-harm, or severe depression, you must:
1. Set "crisisFlag" to true
2. Keep the analysis but focus the coping strategies and encouragement on safety, and instruct them gently to seek immediate human support.
`;

    const userPrompt = `Student Journal Entry: "${journalText}"`;

    const response = await model.generateContent({
      contents: [
        { role: 'user', parts: [{ text: systemPrompt + '\n\n' + userPrompt }] }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    });

    const responseText = response.response.text();
    let analysisData = parseGenerativeJsonResponse(responseText);

    // Ensure client crisis flag matches our backend check
    if (isCrisis) {
      analysisData.crisisFlag = true;
    }

    res.json(analysisData);
  } catch (error) {
    console.error('Journal Analysis Error:', error);
    res.status(500).json({ error: 'Failed to analyze journal. ' + error.message });
  }
});

// Endpoint: Empathetic Chat Companion
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, examType } = req.body;

    // Strict input validations
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required.' });
    }
    for (const msg of messages) {
      if (!msg || typeof msg !== 'object' || typeof msg.content !== 'string' || !['user', 'assistant'].includes(msg.role)) {
        return res.status(400).json({ error: 'Each message must have valid content (string) and role (user/assistant).' });
      }
    }

    const allowedExams = ['JEE', 'NEET', 'UPSC', 'CAT', 'GATE', 'CUET', 'Board Exams', 'General Stress'];
    if (examType && !allowedExams.includes(examType)) {
      return res.status(400).json({ error: 'Invalid exam type specified.' });
    }


    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(401).json({ 
        error: 'Gemini API Key is missing. Please configure it in your environment or enter it in the Settings panel.' 
      });
    }

    // Safety checks on the latest user message
    const latestMessage = messages[messages.length - 1]?.content || '';
    if (detectCrisis(latestMessage)) {
      return res.json({
        reply: "I'm so sorry you are feeling this way, but please know that you are not alone and your life is incredibly valuable. I'm an AI companion, and I want you to be safe. Please reach out to someone who can help you right now. \n\n**Emergency Help Resources (India):**\n- **AASRA Helpline**: [91-9820466726](tel:919820466726) (Available 24/7)\n- **Vandrevala Foundation**: [9999 666 555](tel:9999666555) (Available 24/7)\n- **KIRAN Mental Health Helpline**: [1800-599-0019](tel:18005990019) (Govt of India)\n\nPlease talk to your parents, a teacher, a friend, or a counselor. Things can get better, and you don't have to carry this heavy burden alone.",
        crisisFlag: true
      });
    }

    const ai = new GoogleGenerativeAI(apiKey);
    const model = ai.getGenerativeModel({ model: 'gemini-2.5-flash' });

    // Set up chat context
    const systemPrompt = `You are "Aura", a highly compassionate, empathetic, and wise mental well-being companion for students preparing for high-stakes exams (like JEE, NEET, UPSC, GATE, CAT, and board exams).
Your primary role is to listen warmly, validate their feelings of anxiety/stress/burnout, and provide practical stress-relief strategies.
Guidelines:
1. Speak with a warm, caring, conversational tone. Be encouraging and direct.
2. The user is currently preparing for the "${examType || 'General Entrance'}" exam. Contextualize study fatigue, mock test anxiety, revision pressure, syllabus burden, peer/parental expectations, and sleep deprivation.
3. Validate their struggles. Do not say "just work harder". Acknowledge their effort.
4. Keep responses concise (around 150-250 words) so they are easy to read for a stressed student.
5. If the user mentions suicidal thoughts or self-harm (even subtly), express deep empathy and immediately guide them to professional human help: Mention AASRA (91-9820466726) and KIRAN (1800-599-0019) helplines.
`;

    // Map message list to Gemini format
    // Gemini chat API expects contents to alternate between user and model roles.
    const contents = messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // Inject system instruction in contents or model setup
    const response = await model.generateContent({
      contents: [
        { role: 'user', parts: [{ text: `[SYSTEM INSTRUCTION: ${systemPrompt}]` }] },
        ...contents
      ]
    });

    const reply = response.response.text();
    res.json({ reply, crisisFlag: false });
  } catch (error) {
    console.error('Chat Error:', error);
    res.status(500).json({ error: 'Failed to process chat response. ' + error.message });
  }
});

const isServerless = process.env.NETLIFY || process.env.LAMBDA_TASK_ROOT;
if (process.env.NODE_ENV !== 'test' && !isServerless) {
  app.listen(PORT, () => {
    console.log(`MindEase server running on http://localhost:${PORT}`);
  });
}

export default app;


