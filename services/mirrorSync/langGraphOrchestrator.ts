import { generateProjectBlueprint } from './generateProjectBlueprint';
import { InMemoryDebouncedDeltaSyncEngine } from './debouncedDeltaSync';
import { CisoOverlayAgent, MarketValidatorAgent, MirrorGraph, ShadowWorkAgent } from './agents';
import { McpHttpClient } from './mcpClient';
import { DeltaPatch, MirrorNode, ProjectBlueprintResult } from './types';

export const CISO_AUDIT_PROMPT_TEMPLATE = `
You are Vesta CISO Overlay, aligned with ISC2 CC principles.
Apply NIST risk management and access control guidance to this architecture.

Inputs:
- Eraser DSL blueprint
- Current graph nodes and edges

Tasks:
1) Detect risk indicators: "Unencrypted", "Publicly Exposed", weak access controls.
2) Classify severity and map to NIST-style remediation.
3) Emit patch instructions to mark risky nodes as red with risk flag.
4) Attach concise security advisory notes.
`;

export interface MirrorSyncState {
  projectId: string;
  docText: string;
  previousDocText?: string;
  graph?: MirrorGraph;
  blueprint?: ProjectBlueprintResult;
  deltaPatch?: DeltaPatch;
  cisoFindings?: Array<{ id: string; title: string; nodeId: string }>;
  generatedTasks?: Array<{ id: string; title: string; nodeId: string }>;
  researchNodeId?: string;
  securityAuditPatch?: DeltaPatch;
}

export interface MirrorSyncDependencies {
  cisoAgent: CisoOverlayAgent;
  shadowWorkAgent: ShadowWorkAgent;
  marketValidatorAgent: MarketValidatorAgent;
  deltaEngine: InMemoryDebouncedDeltaSyncEngine;
  mcpClient?: McpHttpClient;
}

function buildSecurityAuditPatch(blueprint: ProjectBlueprintResult): DeltaPatch {
  const riskPattern = /unencrypted|publicly exposed/i;
  const suspiciousInDsl = riskPattern.test(blueprint.dsl);

  const riskyNodes: MirrorNode[] = blueprint.graph.nodes
    .filter((node) => {
      const source = `${node.label} ${node.description || ''} ${(node.tags || []).join(' ')}`;
      return riskPattern.test(source) || (suspiciousInDsl && (node.kind === 'database' || node.kind === 'integration'));
    })
    .map((node) => ({
      ...node,
      color: '#7f1d1d',
      riskFlag: true,
      tags: Array.from(new Set([...(node.tags || []), 'Risk', 'SecurityAudit'])),
      description: `${node.description || ''} [Risk] Flagged by CISO Overlay.`.trim(),
    }));

  return {
    graphPatch: {
      addNodes: [],
      updateNodes: riskyNodes,
      removeNodeIds: [],
      addEdges: [],
      removeEdgeIds: [],
    },
    touchedSentenceIds: [],
  };
}

function ensureSecurityAuditNode(graph: MirrorGraph): MirrorNode {
  const existing = graph.nodes.find((node) => node.id === 'security-audit');
  if (existing) {
    return existing;
  }

  const node: MirrorNode = {
    id: 'security-audit',
    label: 'Security Audit',
    kind: 'security',
    status: 'DRAFT',
    description: 'ISC2 CC + NIST overlay findings and remediations.',
    tags: ['ISC2', 'NIST', 'RiskManagement'],
    color: '#0f172a',
    position: { x: 780, y: -260 },
  };

  graph.nodes.push(node);
  return node;
}

export async function runMirrorSyncGraph(
  state: MirrorSyncState,
  deps: MirrorSyncDependencies
): Promise<MirrorSyncState> {
  const blueprint = generateProjectBlueprint(state.docText, {
    previousGraph: state.graph,
  });

  if (!state.graph) {
    deps.deltaEngine.seed(state.projectId, blueprint.graph, state.docText);
  }

  const deltaPatch = await deps.deltaEngine.analyzeAndPatch(
    state.projectId,
    state.previousDocText || '',
    state.docText
  );

  const cisoResult = await deps.cisoAgent.analyze(blueprint.graph);
  const taskDrafts = await deps.shadowWorkAgent.deriveTasks(blueprint.graph);
  const marketResearch = await deps.marketValidatorAgent.collectResearch('productivity platform');

  const mcpControlIntel = deps.mcpClient
    ? await deps.mcpClient.callTool<Array<{ id: string; text: string }>>('grc.lookup.controls', {
        framework: 'NIST',
        keywords: ['risk management', 'access control', 'encryption'],
        maxResults: 3,
      })
    : { success: false };

  const securityAuditNode = ensureSecurityAuditNode(blueprint.graph);
  if (mcpControlIntel.success && mcpControlIntel.data && mcpControlIntel.data.length > 0) {
    securityAuditNode.tags = Array.from(
      new Set([...(securityAuditNode.tags || []), ...mcpControlIntel.data.map((control) => control.id)])
    );
  }

  cisoResult.advisoryNodes.forEach((node) => {
    if (!blueprint.graph.nodes.find((existing) => existing.id === node.id)) {
      blueprint.graph.nodes.push(node);
    }
  });

  cisoResult.advisoryEdges.forEach((edge) => {
    if (!blueprint.graph.edges.find((existing) => existing.id === edge.id)) {
      blueprint.graph.edges.push(edge);
    }
  });

  blueprint.graph.edges.push({
    id: `edge-${securityAuditNode.id}-summary`,
    source: securityAuditNode.id,
    target: marketResearch.node.id,
    label: 'controls market-informed risk posture',
    confidence: 0.7,
  });

  blueprint.graph.nodes.push(marketResearch.node);
  const securityAuditPatch = buildSecurityAuditPatch(blueprint);

  return {
    ...state,
    graph: blueprint.graph,
    blueprint,
    deltaPatch,
    cisoFindings: cisoResult.findings.map((finding) => ({
      id: finding.id,
      title: finding.title,
      nodeId: finding.nodeId,
    })),
    generatedTasks: taskDrafts.map((task) => ({
      id: task.id,
      title: task.title,
      nodeId: task.nodeId,
    })),
    researchNodeId: marketResearch.node.id,
    securityAuditPatch,
  };
}
