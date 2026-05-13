import { ChatMessage, Project } from '../types';
import { Edge, Node } from '@xyflow/react';

const APP_MEMORY_KEY = 'projectos_memory_v2';
const LEGACY_PROJECTS_KEY = 'projectos_data_v1';
const MAX_CHAT_MESSAGES_PER_CONTEXT = 250;

export interface MindMapSnapshot {
  nodes: Node[];
  edges: Edge[];
  updatedAt: number;
}

export interface AppMemoryState {
  projects: Project[];
  mindMaps: Record<string, MindMapSnapshot>;
  chatMemory: Record<string, ChatMessage[]>;
}

function sanitizeChatMemory(memory: Record<string, ChatMessage[]> | undefined): Record<string, ChatMessage[]> {
  if (!memory || typeof memory !== 'object') {
    return {};
  }

  return Object.entries(memory).reduce<Record<string, ChatMessage[]>>((accumulator, [contextId, messages]) => {
    if (!Array.isArray(messages)) {
      return accumulator;
    }

    accumulator[contextId] = messages.slice(-MAX_CHAT_MESSAGES_PER_CONTEXT);
    return accumulator;
  }, {});
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeMindMaps(mindMaps: unknown): Record<string, MindMapSnapshot> {
  if (!mindMaps || typeof mindMaps !== 'object') {
    return {};
  }

  const entries = Object.entries(mindMaps as Record<string, unknown>);
  const sanitized: Record<string, MindMapSnapshot> = {};

  for (const [key, rawSnapshot] of entries) {
    if (!rawSnapshot || typeof rawSnapshot !== 'object') {
      continue;
    }

    const snapshotValue = rawSnapshot as Record<string, unknown>;
    const rawNodes = Array.isArray(snapshotValue.nodes) ? snapshotValue.nodes : [];
    const rawEdges = Array.isArray(snapshotValue.edges) ? snapshotValue.edges : [];

    const nodes = rawNodes.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Record<string, unknown>;
      if (typeof candidate.id !== 'string') return false;
      const position = candidate.position as Record<string, unknown> | undefined;
      if (!position) return false;
      return isFiniteNumber(position.x) && isFiniteNumber(position.y);
    }) as Node[];

    const edges = rawEdges.filter((item) => {
      if (!item || typeof item !== 'object') return false;
      const candidate = item as Record<string, unknown>;
      return typeof candidate.id === 'string' && typeof candidate.source === 'string' && typeof candidate.target === 'string';
    }) as Edge[];

    if (nodes.length === 0) {
      continue;
    }

    sanitized[key] = {
      nodes,
      edges,
      updatedAt: isFiniteNumber(snapshotValue.updatedAt) ? snapshotValue.updatedAt : Date.now(),
    };
  }

  return sanitized;
}

function normalizeProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const value = raw as Partial<Project> & Record<string, unknown>;
  const id = typeof value.id === 'string' && value.id.trim() ? value.id : `p-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const name = typeof value.name === 'string' && value.name.trim() ? value.name : 'Untitled Project';

  const normalized: Project = {
    id,
    name,
    description: typeof value.description === 'string' ? value.description : '',
    category: value.category === 'Work' || value.category === 'Personal' || value.category === 'Business' || value.category === 'R&D'
      ? value.category
      : 'Personal',
    status: value.status === 'active' || value.status === 'paused' || value.status === 'completed' || value.status === 'archived'
      ? value.status
      : 'active',
    tasks: Array.isArray(value.tasks) ? (value.tasks as Project['tasks']) : [],
    techStack: Array.isArray(value.techStack) ? value.techStack.filter((item): item is string => typeof item === 'string') : [],
    docs: typeof value.docs === 'string' ? value.docs : '# Project Notes',
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : Date.now(),
  };

  return normalized;
}

function sanitizeProjects(projects: unknown, fallbackProjects: Project[]): Project[] {
  if (!Array.isArray(projects)) {
    return fallbackProjects;
  }

  const normalized = projects
    .map((project) => normalizeProject(project))
    .filter((project): project is Project => Boolean(project));

  return normalized.length > 0 ? normalized : fallbackProjects;
}

export function loadAppMemory(fallbackProjects: Project[]): AppMemoryState {
  try {
    const saved = localStorage.getItem(APP_MEMORY_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<AppMemoryState>;
      return {
        projects: sanitizeProjects(parsed.projects, fallbackProjects),
        mindMaps: sanitizeMindMaps(parsed.mindMaps),
        chatMemory: sanitizeChatMemory(parsed.chatMemory),
      };
    }

    const legacyProjects = localStorage.getItem(LEGACY_PROJECTS_KEY);
    if (legacyProjects) {
      const parsedProjects = JSON.parse(legacyProjects);
      return {
        projects: sanitizeProjects(parsedProjects, fallbackProjects),
        mindMaps: {},
        chatMemory: {},
      };
    }
  } catch (error) {
    console.error('Failed to load app memory', error);
  }

  return {
    projects: fallbackProjects,
    mindMaps: {},
    chatMemory: {},
  };
}

export function saveAppMemory(memory: AppMemoryState): void {
  try {
    const payload: AppMemoryState = {
      projects: memory.projects,
      mindMaps: memory.mindMaps,
      chatMemory: sanitizeChatMemory(memory.chatMemory),
    };

    localStorage.setItem(APP_MEMORY_KEY, JSON.stringify(payload));
  } catch (error) {
    console.error('Failed to save app memory', error);
  }
}
