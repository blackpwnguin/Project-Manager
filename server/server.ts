import http from 'node:http';
import { URL } from 'node:url';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type } from '@google/genai';
import {
  DeltaPatch,
  MirrorGraph,
  WsClientMessage,
  WsServerMessage,
  InMemoryDebouncedDeltaSyncEngine,
  LiveMarketValidatorAgent,
  McpHttpClient,
  NistIsc2CisoOverlayAgent,
  NotStartedShadowWorkAgent,
  runMirrorSyncGraph,
} from '../services/mirrorSync';
import { generateFeatureRoadmap } from './featureRoadmap';

dotenv.config();

const app = express();
const server = http.createServer(app);
const wsServer = new WebSocketServer({ server });

const port = Number(process.env.PORT || 8787);
const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({ apiKey });
const mcpClient = new McpHttpClient(process.env.MCP_TOOL_SERVER_URL || 'http://localhost:8788', process.env.MCP_API_KEY);

const GEMINI_MODEL_FLASH = 'gemini-3-flash-preview';
const GEMINI_MODEL_PRO = 'gemini-3-pro-preview';

app.use(express.json({ limit: '1mb' }));

const SYSTEM_INSTRUCTIONS: Record<string, string> = {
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
  res.json({ ok: true, ws: true });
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

    const modelName = persona === 'Cloud Architect' || persona === 'SecOps' ? GEMINI_MODEL_PRO : GEMINI_MODEL_FLASH;

    const recentHistory = Array.isArray(history)
      ? history.slice(-10).map((message) => ({
          role: message.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(message.text || '') }],
        }))
      : [];

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [
        ...recentHistory,
        { role: 'user', parts: [{ text: currentMessage }] },
      ],
      config: {
        systemInstruction: `${SYSTEM_INSTRUCTIONS[persona] || SYSTEM_INSTRUCTIONS.Manager}\n\nCURRENT PROJECT CONTEXT:\n${projectContext || 'No specific project selected. General assistance mode.'}`,
        tools: webSearchEnabled ? [{ googleSearch: {} }] : [],
        thinkingConfig: modelName === GEMINI_MODEL_PRO ? { thinkingBudget: 1024 } : undefined,
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = webSearchEnabled
      ? chunks
          .map((chunk: { web?: { title?: string; uri?: string } }) => chunk.web)
          .filter((web): web is { title?: string; uri?: string } => Boolean(web?.uri))
      : undefined;

    return res.json({
      text: response.text || 'I processed that, but generated no text output.',
      sources,
    });
  } catch (error) {
    console.error('AI response error:', error);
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

app.post('/api/ai/feature-roadmap', (req, res) => {
  try {
    const {
      projectName,
      projectDescription,
      techStack = [],
      focus = ['ai', 'integrations'],
    } = req.body || {};

    const roadmap = generateFeatureRoadmap({
      projectName,
      projectDescription,
      techStack: Array.isArray(techStack) ? techStack : [],
      focus: Array.isArray(focus) ? focus : ['ai', 'integrations'],
    });

    return res.json({
      generatedAt: Date.now(),
      topPicks: roadmap.slice(0, 5),
      roadmap,
    });
  } catch (error) {
    console.error('Feature roadmap generation failed:', error);
    return res.status(500).json({ error: 'Feature roadmap generation failed' });
  }
});

const sessionSockets = new Map<string, Set<WebSocket>>();
const sessionState = new Map<string, { version: number; graph?: MirrorGraph; docText?: string; projectId?: string }>();
const deltaEngine = new InMemoryDebouncedDeltaSyncEngine(250);

const cisoAgent = new NistIsc2CisoOverlayAgent({
  lookupControls: async (framework, keywords) => {
    const result = await mcpClient.callTool<Array<{ id: string; text: string }>>('grc.lookup.controls', {
      framework,
      keywords,
      maxResults: 5,
    });
    if (!result.success || !result.data || result.data.length === 0) {
      return keywords.map((keyword, index) => ({
        id: `${framework}-${index + 1}`,
        text: `Fallback control guidance for ${keyword}`,
      }));
    }
    return result.data;
  },
});

const shadowWorkAgent = new NotStartedShadowWorkAgent();
const marketValidatorAgent = new LiveMarketValidatorAgent(
  {
    searchWeb: async (query) => {
      const results = await mcpClient.searchMarketSignals(query);
      return results.map((item) => ({ title: item.title, snippet: item.snippet, url: item.url || '' }));
    },
  },
  mcpClient
);

function parseSessionId(requestUrl: string | undefined): string {
  try {
    const parsed = new URL(requestUrl || '/', `http://localhost:${port}`);
    return parsed.searchParams.get('sessionId') || `sess-${crypto.randomUUID()}`;
  } catch {
    return `sess-${crypto.randomUUID()}`;
  }
}

function diffGraphs(previous: MirrorGraph | undefined, next: MirrorGraph): DeltaPatch {
  const previousNodes = new Map((previous?.nodes || []).map((node) => [node.id, node]));
  const previousEdges = new Map((previous?.edges || []).map((edge) => [edge.id, edge]));
  const nextNodes = new Map(next.nodes.map((node) => [node.id, node]));
  const nextEdges = new Map(next.edges.map((edge) => [edge.id, edge]));

  const addNodes = next.nodes.filter((node) => !previousNodes.has(node.id));
  const updateNodes = next.nodes.filter((node) => {
    const previousNode = previousNodes.get(node.id);
    return previousNode && JSON.stringify(previousNode) !== JSON.stringify(node);
  });
  const removeNodeIds = Array.from(previousNodes.keys()).filter((id) => !nextNodes.has(id));

  const addEdges = next.edges.filter((edge) => !previousEdges.has(edge.id));
  const removeEdgeIds = Array.from(previousEdges.keys()).filter((id) => !nextEdges.has(id));

  return {
    graphPatch: {
      addNodes,
      updateNodes,
      removeNodeIds,
      addEdges,
      removeEdgeIds,
    },
    touchedSentenceIds: [],
  };
}

function sendToSession(sessionId: string, message: WsServerMessage): void {
  const sockets = sessionSockets.get(sessionId);
  if (!sockets || sockets.size === 0) {
    return;
  }

  const payload = JSON.stringify(message);
  sockets.forEach((socket) => {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(payload);
    }
  });
}

wsServer.on('connection', (socket, request) => {
  const sessionId = parseSessionId(request.url);
  const sockets = sessionSockets.get(sessionId) || new Set<WebSocket>();
  sockets.add(socket);
  sessionSockets.set(sessionId, sockets);

  if (!sessionState.has(sessionId)) {
    sessionState.set(sessionId, { version: 1 });
  }

  socket.on('message', async (payload) => {
    try {
      const message = JSON.parse(String(payload)) as WsClientMessage;
      if (message.type !== 'DOC_DELTA') {
        return;
      }

      const state = sessionState.get(sessionId) || { version: 1 };
      const orchestrated = await runMirrorSyncGraph(
        {
          projectId: message.projectId,
          docText: message.payload.afterText,
          previousDocText: message.payload.beforeText,
          graph: state.graph,
        },
        {
          cisoAgent,
          shadowWorkAgent,
          marketValidatorAgent,
          deltaEngine,
          mcpClient,
        }
      );

      const patch = diffGraphs(state.graph, orchestrated.graph || { nodes: [], edges: [] });
      patch.touchedSentenceIds = orchestrated.deltaPatch?.touchedSentenceIds || [];

      const nextVersion = (state.version || 1) + 1;
      sessionState.set(sessionId, {
        version: nextVersion,
        graph: orchestrated.graph,
        docText: message.payload.afterText,
        projectId: message.projectId,
      });

      sendToSession(sessionId, {
        type: 'GRAPH_PATCH',
        sessionId,
        projectId: message.projectId,
        payload: patch,
      });

      sendToSession(sessionId, {
        type: 'SYNC_ACK',
        sessionId,
        projectId: message.projectId,
        payload: { version: nextVersion, updatedAt: Date.now() },
      });
    } catch (error) {
      console.error('WebSocket message processing failed:', error);
    }
  });

  socket.on('close', () => {
    const existing = sessionSockets.get(sessionId);
    if (!existing) {
      return;
    }
    existing.delete(socket);
    if (existing.size === 0) {
      sessionSockets.delete(sessionId);
    }
  });
});

server.listen(port, () => {
  console.log(`Vesta server listening on http://localhost:${port}`);
});
