
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { AgentPersona, ChatMessage, MarketIdea, Project, SlideDeck, MarketResearch } from "../types";
import { SYSTEM_INSTRUCTIONS, GEMINI_MODEL_FLASH, GEMINI_MODEL_PRO } from "../constants";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export interface AIResponse {
  text: string;
  sources?: Array<{ title: string; uri: string }>;
  usage?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
  };
}

export const generateSWOT = async (project: Project): Promise<any> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Perform a dual Strategic Audit (SWOT) and Launch Readiness Assessment for this venture: 
      Name: ${project.name}
      Description: ${project.description}
      Architecture: ${project.architecture}
      Tech Stack: ${project.techStack?.join(', ')}
      
      Return as JSON with:
      1. 'swot': { strengths: string[], weaknesses: string[], opportunities: string[], threats: string[] }
      2. 'readiness': { technical: number(0-100), market: number(0-100), financial: number(0-100), overall: number(0-100), checklist: { task: string, completed: boolean }[] }`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            swot: {
              type: Type.OBJECT,
              properties: {
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
                threats: { type: Type.ARRAY, items: { type: Type.STRING } }
              }
            },
            readiness: {
              type: Type.OBJECT,
              properties: {
                technical: { type: Type.NUMBER },
                market: { type: Type.NUMBER },
                financial: { type: Type.NUMBER },
                overall: { type: Type.NUMBER },
                checklist: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      task: { type: Type.STRING },
                      completed: { type: Type.BOOLEAN }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });
    return JSON.parse(response.text || "{}");
  } catch (e) {
    return null;
  }
};

export const generateProjectFromMultimodal = async (prompt: string, imageBase64?: string, imageMime?: string): Promise<any> => {
  try {
    const ai = getAI();
    const parts: any[] = [{ text: `Build a full venture blueprint. If an image is provided, it is a sketch or diagram of the idea. Extract all technical and business logic from it.\nPrompt: ${prompt}` }];
    
    if (imageBase64 && imageMime) {
      parts.push({
        inlineData: {
          data: imageBase64,
          mimeType: imageMime
        }
      });
    }

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: { parts },
      config: {
        systemInstruction: "You are a Solutions Architect. Generate full project JSON with 'financials', 'architecture' (Mermaid TD), and 'roadmap' (Mermaid Gantt).",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            category: { type: Type.STRING, enum: ['Work', 'Personal', 'Business', 'R&D'] },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            docs: { type: Type.STRING },
            roadmap: { type: Type.STRING },
            architecture: { type: Type.STRING },
            financials: {
              type: Type.OBJECT,
              properties: {
                monthlyBurn: { type: Type.NUMBER },
                infrastructureCost: { type: Type.NUMBER },
                apiCosts: { type: Type.NUMBER },
                humanCapitalCost: { type: Type.STRING },
                timeToMvp: { type: Type.STRING }
              }
            },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                   title: { type: Type.STRING },
                   priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
                   tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                   status: { type: Type.STRING, enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] }
                }
              }
            }
          }
        }
      }
    });
    
    const data = JSON.parse(response.text || "{}");
    return { ...data, _usage: response.usageMetadata };
  } catch (e) { return null; }
};

export const researchMarketCompetitors = async (project: Project): Promise<MarketResearch | null> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Research the competitive landscape for a venture with this description: ${project.description}. 
      Find real-world competitors, their websites, and identify current market trends. 
      Use Google Search to ensure up-to-date information.`,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            competitors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  url: { type: Type.STRING },
                  strength: { type: Type.STRING },
                  weakness: { type: Type.STRING }
                }
              }
            },
            trends: { type: Type.ARRAY, items: { type: Type.STRING } }
          }
        }
      }
    });

    const data = JSON.parse(response.text || "{}");
    return { ...data, lastUpdated: Date.now() };
  } catch (e) {
    console.error("Market research failed", e);
    return null;
  }
};

export const generateResponse = async (
  history: ChatMessage[],
  currentMessage: string,
  persona: AgentPersona,
  projectContext?: string,
  webSearchEnabled: boolean = false
): Promise<AIResponse> => {
  try {
    const ai = getAI();
    const modelName = (persona === AgentPersona.CLOUD_ARCHITECT || persona === AgentPersona.SECOPS) 
      ? GEMINI_MODEL_PRO 
      : GEMINI_MODEL_FLASH;

    const systemInstruction = `${SYSTEM_INSTRUCTIONS[persona]}\nCONTEXT: ${projectContext || "None"}`;
    const tools = webSearchEnabled ? [{ googleSearch: {} }] : [];

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [...history.slice(-10).map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] })), { role: 'user', parts: [{ text: currentMessage }] }],
      config: { systemInstruction, tools }
    });

    const text = response.text || "No output.";
    let sources: any[] | undefined;
    if (webSearchEnabled && response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
      sources = response.candidates[0].groundingMetadata.groundingChunks.map((c: any) => c.web).filter(Boolean);
    }
    
    return { 
      text, 
      sources,
      usage: response.usageMetadata ? {
        promptTokenCount: response.usageMetadata.promptTokenCount,
        candidatesTokenCount: response.usageMetadata.candidatesTokenCount
      } : undefined
    };
  } catch (e) { return { text: "Error connecting to AI." }; }
};

export const generateSlideDeck = async (project: Project): Promise<SlideDeck | null> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Generate a professional 5-slide pitch deck for a venture called "${project.name}". 
      Project Context: ${project.description}. 
      Architecture: ${project.architecture}.
      Return JSON only.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  content: { type: Type.STRING },
                  imagePrompt: { type: Type.STRING, description: "A highly cinematic visual prompt for AI image generation (Imagen 4 style)." }
                },
                required: ["title", "content", "imagePrompt"]
              }
            }
          }
        }
      }
    });

    const deckData = JSON.parse(response.text || '{"slides": []}');
    const slidesWithImages = await Promise.all(deckData.slides.map(async (slide: any, idx: number) => {
      let imageUrl = "";
      try {
        const imgResponse = await ai.models.generateImages({
          model: 'imagen-4.0-generate-001',
          prompt: `Minimalist corporate high-tech 3D abstract illustration, emerald and slate theme: ${slide.imagePrompt}`,
          config: {
            numberOfImages: 1,
            aspectRatio: '16:9',
            outputMimeType: 'image/jpeg'
          }
        });
        imageUrl = `data:image/jpeg;base64,${imgResponse.generatedImages[0].image.imageBytes}`;
      } catch (err) {
        console.warn("Imagen 4 failed for slide", idx, err);
      }
      return {
        id: `slide-${idx}`,
        title: slide.title,
        content: slide.content,
        imageUrl,
        caption: slide.imagePrompt
      };
    }));

    return {
      id: `deck-${Date.now()}`,
      projectId: project.id,
      projectName: project.name,
      slides: slidesWithImages
    };
  } catch (e) {
    console.error("Deck Generation Failed", e);
    return null;
  }
};

export const conductForensicAudit = async (project: Project): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL_PRO,
    contents: `CONDUCT DEEP FORENSIC AUDIT (RED TEAM MODE) OF VENTURE Blueprint:
    Name: ${project.name}
    Architecture: ${project.architecture}
    Tech Stack: ${project.techStack.join(', ')}
    Docs: ${project.docs}
    
    Scan for: 
    1. Security vulnerabilities (OWASP, Cloud Misconfigs).
    2. Architectural single points of failure.
    3. Scalability bottlenecks.
    4. Financial burn risks based on infrastructure choice.
    
    Output in STERN, TERMINAL-STYLE, TECHNICAL report format.`,
    config: { systemInstruction: "You are a world-class Red Team Auditor and Cloud Security Expert. You find the flaws no one else sees." }
  });
  return response.text || "AUDIT_FAILED: Connection terminated.";
};

export const generateProjectFromInput = async (input: string): Promise<any> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_PRO,
      contents: `Build a full venture blueprint from this idea: ${input}`,
      config: {
        systemInstruction: "You are a Solutions Architect. Generate full project JSON with 'financials', 'architecture' (Mermaid TD), and 'roadmap' (Mermaid Gantt).",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            category: { type: Type.STRING, enum: ['Work', 'Personal', 'Business', 'R&D'] },
            techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
            docs: { type: Type.STRING },
            roadmap: { type: Type.STRING },
            architecture: { type: Type.STRING },
            financials: {
              type: Type.OBJECT,
              properties: {
                monthlyBurn: { type: Type.NUMBER },
                infrastructureCost: { type: Type.NUMBER },
                apiCosts: { type: Type.NUMBER },
                humanCapitalCost: { type: Type.STRING },
                timeToMvp: { type: Type.STRING }
              }
            },
            tasks: {
              // Fixed typo: ARRAY should be Type.ARRAY
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                   title: { type: Type.STRING },
                   priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High'] },
                   tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                   status: { type: Type.STRING, enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] }
                }
              }
            }
          }
        }
      }
    });
    
    const data = JSON.parse(response.text || "{}");
    return { ...data, _usage: response.usageMetadata };
  } catch (e) { return null; }
};

export const generateTrendingIdeas = async (industryFilter: string = "all"): Promise<any> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL_FLASH,
      contents: `Perform a deep market gap analysis for ${industryFilter} ventures. 
      Act as a Market Research Agent. Use Google Search to find current trends (today's date is ${new Date().toLocaleDateString()}), 
      underserved niches, and emerging tech demands.
      Generate 6 unique, highly actionable project ideas that solve real-world problems.`,
      config: {
        systemInstruction: "You are an elite Market Research Agent. Your job is to find 'Blue Ocean' opportunities and underserved market gaps using real-time search data. Be creative, practical, and forward-thinking.",
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              industry: { type: Type.STRING },
              category: { type: Type.STRING, enum: ['Tech', 'Business', 'Startup'] },
              trendReasoning: { type: Type.STRING },
              moat: { type: Type.STRING },
              launchScore: { type: Type.INTEGER },
              skillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } }
            }
          }
        }
      }
    });
    const raw = JSON.parse(response.text || "[]");
    return {
      ideas: raw.map((i: any) => ({ ...i, id: `idea-${Math.random().toString(36).substr(2,9)}`, dateGenerated: new Date().toISOString().split('T')[0] })),
      usage: response.usageMetadata
    };
  } catch (e) { return { ideas: [], usage: null }; }
};
