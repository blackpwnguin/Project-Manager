
export type ProjectCategory = 'Work' | 'Personal' | 'Business' | 'R&D';

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  REVIEW = 'REVIEW',
  DONE = 'DONE',
}

export type ProviderType = 'gemini-cloud' | 'ollama-local' | 'custom-openai';

export interface ModelDeployment {
  id: string;
  name: string;
  type: ProviderType;
  modelId: string;
  baseUrl?: string; 
  apiKey?: string; 
  isActive: boolean;
}

export interface UsageStats {
  promptTokens: number;
  candidatesTokens: number;
  totalCalls: number;
  lastUpdated: number;
}

export interface ProjectFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: 'Low' | 'Medium' | 'High';
  tags: string[];
}

export interface FinancialEstimate {
  monthlyBurn: number;
  infrastructureCost: number;
  apiCosts: number;
  humanCapitalCost: string;
  timeToMvp: string;
  userBase?: number;
  marketCapture?: number;
}

export interface Slide {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  caption?: string;
}

export interface SlideDeck {
  id: string;
  projectId: string;
  projectName: string;
  slides: Slide[];
}

export interface MarketIdea {
  id: string;
  title: string;
  description: string;
  industry: string;
  category: 'Tech' | 'Business' | 'Startup';
  trendReasoning: string;
  moat: string;
  launchScore: number;
  skillsRequired: string[];
  dateGenerated: string;
}

export interface Competitor {
  name: string;
  url: string;
  strength: string;
  weakness: string;
}

export interface MarketResearch {
  summary: string;
  competitors: Competitor[];
  trends: string[];
  lastUpdated: number;
}

export interface SWOTAnalysis {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface ReadinessScore {
  technical: number;
  market: number;
  financial: number;
  overall: number;
  checklist: { task: string; completed: boolean }[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  tasks: Task[];
  techStack: string[];
  docs: string; 
  roadmap: string; 
  architecture: string; 
  financials?: FinancialEstimate;
  marketResearch?: MarketResearch;
  swot?: SWOTAnalysis;
  readiness?: ReadinessScore;
  files: ProjectFile[];
  isGhostMode: boolean;
  isAuditMode: boolean;
  status: 'active' | 'archived';
  createdAt: number;
  slideDeck?: SlideDeck;
}

export enum AgentPersona {
  MANAGER = 'Manager', 
  CLOUD_ARCHITECT = 'Cloud Architect', 
  SECOPS = 'SecOps', 
  DEVELOPER = 'Developer',
  MASTER_OS = 'Master OS',
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  text: string;
  persona?: AgentPersona;
  timestamp: number;
  sources?: Array<{ title: string; uri: string }>;
}

export type AppView = 'dashboard' | 'ecosystem' | 'infrastructure' | 'settings' | 'project' | 'war-room' | 'deck-view';
