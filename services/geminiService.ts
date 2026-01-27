import { GoogleGenAI, Type } from "@google/genai";
import { AgentPersona, ChatMessage } from "../types";
import { SYSTEM_INSTRUCTIONS, GEMINI_MODEL_FLASH, GEMINI_MODEL_PRO } from "../constants";

// Initialize client
// NOTE: API Key is managed via process.env.API_KEY
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateResponse = async (
  history: ChatMessage[],
  currentMessage: string,
  persona: AgentPersona,
  projectContext?: string,
  webSearchEnabled: boolean = false
): Promise<{ text: string; sources?: Array<{ title: string; uri: string }> }> => {
  
  try {
    const modelName = (persona === AgentPersona.CLOUD_ARCHITECT || persona === AgentPersona.SECOPS) 
      ? GEMINI_MODEL_PRO 
      : GEMINI_MODEL_FLASH;

    const systemInstruction = `
      ${SYSTEM_INSTRUCTIONS[persona]}
      
      CURRENT PROJECT CONTEXT:
      ${projectContext || "No specific project selected. General assistance mode."}
    `;

    // Construct the chat history for the API
    const recentHistory = history.slice(-10).map(msg => ({
      role: msg.role === 'model' ? 'model' : 'user',
      parts: [{ text: msg.text }],
    }));

    const tools = webSearchEnabled ? [{ googleSearch: {} }] : [];

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        ...recentHistory,
        { role: 'user', parts: [{ text: currentMessage }] }
      ],
      config: {
        systemInstruction: systemInstruction,
        tools: tools,
        thinkingConfig: (modelName === GEMINI_MODEL_PRO) ? { thinkingBudget: 1024 } : undefined,
      }
    });

    let text = response.text || "I processed that, but generated no text output.";
    
    // Extract grounding chunks if web search was used
    let sources: Array<{ title: string; uri: string }> | undefined = undefined;
    if (webSearchEnabled && response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
      sources = response.candidates[0].groundingMetadata.groundingChunks
        .map((chunk: any) => chunk.web)
        .filter((web: any) => web !== undefined);
    }

    return { text, sources };

  } catch (error) {
    console.error("AI Service Error:", error);
    return { text: "Error connecting to AI Node. Please check your network connection or API configuration." };
  }
};

/**
 * Parses a natural language request to create a task.
 * Returns a JSON object structured as a partial Task.
 */
export const planTaskFromInput = async (input: string, context: string) => {
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_FLASH,
      contents: `Context: ${context}. User Input: ${input}`,
      config: {
        systemInstruction: "You are a Project Manager helper. Extract task details from the input. Return JSON only.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } }
          },
          required: ['title', 'priority']
        }
      }
    });
    
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Task planning failed", e);
    return null;
  }
};

/**
 * Generates a full project structure from a natural language prompt.
 */
export const generateProjectFromInput = async (input: string) => {
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `User Request: ${input}`,
      config: {
        systemInstruction: "You are a Cloud Solutions Architect. Create a comprehensive project plan JSON based on the user's request. Include a professional description, a relevant tech stack (favoring Azure/AWS/Local tools), initial documentation (markdown), and a list of starter tasks.",
        responseMimeType: "application/json",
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
                   tags: { type: Type.ARRAY, items: { type: Type.STRING } }
                }
              }
            }
          },
          required: ['name', 'description', 'category', 'techStack', 'tasks', 'docs']
        }
      }
    });
    
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Project generation failed", e);
    return null;
  }
};