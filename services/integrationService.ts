import { GoogleGenAI, Type } from "@google/genai";
// Fix: Removed non-existent and unused IntegrationSource import
import { Project } from "../types";
import { GEMINI_MODEL_PRO } from "../constants";

export const importFromNotion = async (rawData: string): Promise<Partial<Project> | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Transform this raw Notion data into a ProjectOS JSON structure: ${rawData}`,
      config: {
        systemInstruction: "You are a data transformation engine. Convert raw Notion exports or page content into a structured Project JSON. Detect tasks, tech stack, and documentation parts.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            category: { type: Type.STRING },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            docs: { type: Type.STRING },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  status: { type: Type.STRING },
                  priority: { type: Type.STRING }
                }
              }
            }
          }
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Notion import failed", e);
    return null;
  }
};

export const parseObsidianVault = async (files: {name: string, content: string}[]): Promise<Partial<Project> | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const combinedContent = files.map(f => `File: ${f.name}\n${f.content}`).join('\n---\n');
    
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Create a project from these Obsidian notes: ${combinedContent}`,
      config: {
        systemInstruction: "You are an Obsidian vault parser. Summarize multiple markdown files into a single project silo. Extract project goals as docs and actionable bullets as tasks.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            docs: { type: Type.STRING },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  priority: { type: Type.STRING }
                }
              }
            }
          }
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Obsidian import failed", e);
    return null;
  }
};