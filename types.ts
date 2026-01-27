export type ProjectCategory = 'Work' | 'Personal' | 'Business' | 'R&D';

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  REVIEW = 'REVIEW',
  DONE = 'DONE',
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: 'Low' | 'Medium' | 'High';
  tags: string[];
}

export interface Project {
  id: string;
  name: string;
  description: string;
  category: ProjectCategory;
  tasks: Task[];
  techStack: string[];
  docs: string; // Markdown content for project documentation
  createdAt: number;
}

export enum AgentPersona {
  MANAGER = 'Manager', // General Project Planning
  CLOUD_ARCHITECT = 'Cloud Architect', // Azure/AWS Expert
  SECOPS = 'SecOps', // Cybersecurity & Red Teaming
  DEVELOPER = 'Developer', // General Coding
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model' | 'system';
  text: string;
  persona?: AgentPersona;
  timestamp: number;
  sources?: Array<{ title: string; uri: string }>;
}

export type AIModelMode = 'cloud' | 'local';