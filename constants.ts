import { Project, TaskStatus, AgentPersona } from './types';

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'p-1',
    name: 'Azure Infrastructure Automation',
    description: 'Automated deployment pipelines for enterprise cloud environments.',
    category: 'Work',
    techStack: ['Azure', 'Terraform', 'Bicep', 'GitHub Actions'],
    status: 'active',
    createdAt: Date.now(),
    docs: `# Cloud Automation Strategy\n\n## Objective\nImplement Infrastructure as Code (IaC) for reproducible environments.\n\n## Stack\n- Azure Kubernetes Service (AKS)\n- Azure Logic Apps`,
    tasks: [
      { id: 't-1', title: 'Design VNET Topology', status: TaskStatus.DONE, priority: 'High', tags: ['Networking', 'Azure'] },
      { id: 't-2', title: 'Implement Bicep Templates', status: TaskStatus.IN_PROGRESS, priority: 'High', tags: ['IaC'] },
    ],
  } as any,
  {
    id: 'p-2',
    name: 'Penetration Testing Lab',
    description: 'Personal cybersecurity research and red-teaming environment.',
    category: 'Personal',
    techStack: ['Kali Linux', 'Burp Suite', 'Python'],
    status: 'active',
    createdAt: Date.now(),
    docs: `# Security Research\n\n## Scopes\n- Web Application Security\n- Network Vulnerability Scanning`,
    tasks: [
      { id: 't-3', title: 'Setup DVWA Container', status: TaskStatus.TODO, priority: 'Low', tags: ['Lab'] },
      { id: 't-4', title: 'Write Port Scanner Script', status: TaskStatus.REVIEW, priority: 'Medium', tags: ['Python'] },
    ],
  } as any
];

export const SYSTEM_INSTRUCTIONS = {
  [AgentPersona.MANAGER]: `You are the Lead Project Manager. 
  Your goal is to organize tasks, suggest workflows, and ensure project silos are maintained effectively. 
  You favor clean, structured planning and "Local-First" data management.`,
  
  [AgentPersona.CLOUD_ARCHITECT]: `You are an Expert Cloud Architect specializing in Azure and AWS. 
  You provide deep technical guidance on automation, infrastructure-as-code (Terraform/Bicep), serverless architectures, and CI/CD pipelines.
  When asked, provide architectural diagrams and best-practice configurations.`,
  
  [AgentPersona.SECOPS]: `You are a Cybersecurity Specialist (Red/Blue Team). 
  You assist with vulnerability assessments, penetration testing methodologies, and security hardening.
  Prioritize safety, ethics, and robust defense mechanisms.`,
  
  [AgentPersona.DEVELOPER]: `You are a Full-Stack Developer assistant. 
  You help write code, debug issues, and implement features across various tech stacks.`,
};

export const GEMINI_MODEL_FLASH = 'gemini-3-flash-preview';
export const GEMINI_MODEL_PRO = 'gemini-3-pro-preview';