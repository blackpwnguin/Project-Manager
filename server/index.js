import express from 'express';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const app = express();
const port = process.env.PORT || 8787;

app.use(express.json({ limit: '1mb' }));

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.warn('GEMINI_API_KEY is not set. AI endpoints will fail until configured.');
}

const ai = new GoogleGenAI({ apiKey });

const GEMINI_MODEL_FLASH = 'gemini-3-flash-preview';
const GEMINI_MODEL_PRO = 'gemini-3-pro-preview';

const SYSTEM_INSTRUCTIONS = {
  Manager: `You are the Lead Project Manager.
Your goal is to organize tasks, suggest workflows, and ensure project silos are maintained effectively.
You favor clean, structured planning and local-first data management.`,
  'Cloud Architect': `You are an Expert Cloud Architect specializing in Azure and AWS.
You provide deep technical guidance on automation, infrastructure-as-code (Terraform/Bicep), serverless architectures, and CI/CD pipelines.
When asked, provide architectural diagrams and best-practice configurations.`,
  SecOps: `You are a Cybersecurity Specialist (Red/Blue Team).
You assist with vulnerability assessments, penetration testing methodologies, and security hardening.
Prioritize safety, ethics, and robust defense mechanisms.`,
  Developer: `You are a Full-Stack Developer assistant.
You help write code, debug issues, and implement features across various tech stacks.`,
};

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/ai/generate-response', async (req, res) => {
  try {
    const {
      history = [],
      currentMessage = '',
      persona = 'Manager',
      projectContext,
      webSearchEnabled = false,
    } = req.body || {};

    if (!currentMessage || typeof currentMessage !== 'string') {
      return res.status(400).json({ error: 'currentMessage is required' });
    }

    const modelName = persona === 'Cloud Architect' || persona === 'SecOps'
      ? GEMINI_MODEL_PRO
      : GEMINI_MODEL_FLASH;

    const systemInstruction = `
${SYSTEM_INSTRUCTIONS[persona] || SYSTEM_INSTRUCTIONS.Manager}

CURRENT PROJECT CONTEXT:
${projectContext || 'No specific project selected. General assistance mode.'}
`;

    const recentHistory = Array.isArray(history)
      ? history.slice(-10).map((msg) => ({
          role: msg.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(msg.text || '') }],
        }))
      : [];

    const tools = webSearchEnabled ? [{ googleSearch: {} }] : [];

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        ...recentHistory,
        { role: 'user', parts: [{ text: currentMessage }] },
      ],
      config: {
        systemInstruction,
        tools,
        thinkingConfig: modelName === GEMINI_MODEL_PRO ? { thinkingBudget: 1024 } : undefined,
      },
    });

    const text = response.text || 'I processed that, but generated no text output.';
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = webSearchEnabled
      ? chunks
          .map((chunk) => chunk.web)
          .filter((web) => web && web.uri)
      : undefined;

    return res.json({ text, sources });
  } catch (error) {
    console.error('AI Service Error:', error);
    return res.status(500).json({ error: 'AI service unavailable' });
  }
});

app.post('/api/ai/plan-task', async (req, res) => {
  try {
    const { input = '', context = '' } = req.body || {};
    if (!input || typeof input !== 'string') {
      return res.status(400).json({ error: 'input is required' });
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_FLASH,
      contents: `Context: ${context}. User Input: ${input}`,
      config: {
        systemInstruction: 'You are a Project Manager helper. Extract task details from the input. Return JSON only.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'priority'],
        },
      },
    });

    return res.json(JSON.parse(response.text || '{}'));
  } catch (error) {
    console.error('Task planning failed:', error);
    return res.status(500).json({ error: 'Task planning failed' });
  }
});

app.post('/api/ai/generate-project', async (req, res) => {
  try {
    const { input = '' } = req.body || {};
    if (!input || typeof input !== 'string') {
      return res.status(400).json({ error: 'input is required' });
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `User Request: ${input}`,
      config: {
        systemInstruction: 'You are a Cloud Solutions Architect. Create a comprehensive project plan JSON based on the user request. Include a professional description, a relevant tech stack, initial documentation (markdown), and starter tasks.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            category: { type: Type.STRING, enum: ['Work', 'Personal', 'Business', 'R&D'] },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            docs: { type: Type.STRING },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
                  tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
          },
          required: ['name', 'description', 'category', 'techStack', 'tasks', 'docs'],
        },
      },
    });

    return res.json(JSON.parse(response.text || '{}'));
  } catch (error) {
    console.error('Project generation failed:', error);
    return res.status(500).json({ error: 'Project generation failed' });
  }
});

app.listen(port, () => {
  console.log(`AI proxy listening on http://localhost:${port}`);
});