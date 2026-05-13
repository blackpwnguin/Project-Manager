export type FeatureTheme = 'AI Agents' | 'Integrations' | 'Security/GRC' | 'Automation' | 'Collaboration';

export interface FeatureIdea {
  id: string;
  title: string;
  description: string;
  theme: FeatureTheme;
  impact: number;
  effort: number;
  moat: number;
  timeToValue: number;
  integrations: string[];
}

export interface FeatureRoadmapRequest {
  projectName?: string;
  projectDescription?: string;
  techStack?: string[];
  focus?: Array<'ai' | 'integrations' | 'security' | 'automation' | 'collaboration'>;
}

export interface ScoredFeature extends FeatureIdea {
  score: number;
  rationale: string;
}

const FEATURE_CATALOG: FeatureIdea[] = [
  {
    id: 'graph-copilot',
    title: 'Graph Copilot (Evidence-Linked Answers)',
    description: 'Answers roadmap and architecture questions with citations from docs, tasks, and integrations.',
    theme: 'AI Agents',
    impact: 10,
    effort: 7,
    moat: 9,
    timeToValue: 8,
    integrations: ['GitHub', 'Slack', 'Google Drive'],
  },
  {
    id: 'autonomous-triage',
    title: 'Autonomous Triage Agent',
    description: 'Auto-labels, assigns, and decomposes incoming work into tasks/subtasks.',
    theme: 'Automation',
    impact: 9,
    effort: 6,
    moat: 8,
    timeToValue: 9,
    integrations: ['GitHub', 'Jira', 'Linear'],
  },
  {
    id: 'ciso-overlay-plus',
    title: 'CISO Overlay+ (Continuous Risk Redlining)',
    description: 'Flags risky architecture states and writes remediations mapped to NIST/ISC2 controls.',
    theme: 'Security/GRC',
    impact: 9,
    effort: 6,
    moat: 9,
    timeToValue: 7,
    integrations: ['NVD/CVE', 'Cloud CSPM', 'IAM'],
  },
  {
    id: 'meeting-to-execution',
    title: 'Meeting-to-Execution Pipeline',
    description: 'Converts meetings into decisions, owners, architecture changes, and task board updates.',
    theme: 'Collaboration',
    impact: 8,
    effort: 5,
    moat: 7,
    timeToValue: 10,
    integrations: ['Zoom', 'Google Meet', 'Slack'],
  },
  {
    id: 'market-signal-engine',
    title: 'Market Signal Engine',
    description: 'Attaches competitor pricing and positioning intelligence directly to vision nodes.',
    theme: 'Integrations',
    impact: 8,
    effort: 4,
    moat: 8,
    timeToValue: 8,
    integrations: ['Web Search', 'CRM', 'Product Analytics'],
  },
  {
    id: 'what-if-simulator',
    title: 'What-if Architecture Simulator',
    description: 'Simulates impacts of requirements like multi-region, SOC2, latency goals, and headcount.',
    theme: 'AI Agents',
    impact: 10,
    effort: 8,
    moat: 10,
    timeToValue: 6,
    integrations: ['Cloud Cost APIs', 'Observability'],
  },
  {
    id: 'proactive-drift-detector',
    title: 'Plan-vs-Reality Drift Detector',
    description: 'Continuously compares intended architecture/roadmap with implementation and flags drift.',
    theme: 'Automation',
    impact: 9,
    effort: 6,
    moat: 9,
    timeToValue: 8,
    integrations: ['GitHub', 'CI/CD', 'Issue Tracker'],
  },
];

function focusBoost(feature: FeatureIdea, focus: FeatureRoadmapRequest['focus']): number {
  if (!focus || focus.length === 0) {
    return 0;
  }

  let boost = 0;
  if (focus.includes('ai') && feature.theme === 'AI Agents') boost += 1.3;
  if (focus.includes('integrations') && feature.theme === 'Integrations') boost += 1.2;
  if (focus.includes('security') && feature.theme === 'Security/GRC') boost += 1.2;
  if (focus.includes('automation') && feature.theme === 'Automation') boost += 1.1;
  if (focus.includes('collaboration') && feature.theme === 'Collaboration') boost += 1.0;

  return boost;
}

function stackBoost(feature: FeatureIdea, stack: string[] | undefined): number {
  if (!stack || stack.length === 0) {
    return 0;
  }
  const normalized = stack.map((item) => item.toLowerCase());
  let boost = 0;
  if (normalized.some((item) => item.includes('github')) && feature.integrations.includes('GitHub')) boost += 0.5;
  if (normalized.some((item) => item.includes('azure') || item.includes('aws')) && feature.id === 'ciso-overlay-plus') boost += 0.6;
  if (normalized.some((item) => item.includes('slack')) && feature.integrations.includes('Slack')) boost += 0.4;
  return boost;
}

export function generateFeatureRoadmap(input: FeatureRoadmapRequest): ScoredFeature[] {
  const scored = FEATURE_CATALOG.map((feature) => {
    const weightedBase = feature.impact * 0.38 + feature.moat * 0.27 + feature.timeToValue * 0.2 + (10 - feature.effort) * 0.15;
    const score = Number((weightedBase + focusBoost(feature, input.focus) + stackBoost(feature, input.techStack)).toFixed(2));
    const rationale = `${feature.theme} | Impact ${feature.impact}/10 | Moat ${feature.moat}/10 | Effort ${feature.effort}/10`;

    return {
      ...feature,
      score,
      rationale,
    };
  });

  return scored.sort((left, right) => right.score - left.score);
}
