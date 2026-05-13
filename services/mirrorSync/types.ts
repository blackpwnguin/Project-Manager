export type MirrorNodeKind =
  | 'user'
  | 'service'
  | 'database'
  | 'queue'
  | 'integration'
  | 'security'
  | 'research'
  | 'task'
  | 'compliance';

export type NodeStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'DRAFT';

export interface MirrorNode {
  id: string;
  label: string;
  kind: MirrorNodeKind;
  status: NodeStatus;
  description?: string;
  tags?: string[];
  sourceSentenceId?: string;
  position?: { x: number; y: number };
  color?: string;
  riskFlag?: boolean;
}

export interface MirrorEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  confidence?: number;
}

export interface MirrorGraph {
  nodes: MirrorNode[];
  edges: MirrorEdge[];
}

export interface BlueprintDiff {
  addedNodes: MirrorNode[];
  addedEdges: MirrorEdge[];
  touchedNodeIds: string[];
}

export interface ProjectBlueprintResult {
  dsl: string;
  graph: MirrorGraph;
  diff: BlueprintDiff;
  suggestions: string[];
}

export interface SentenceDelta {
  sentenceId: string;
  before?: string;
  after?: string;
  op: 'INSERT' | 'UPDATE' | 'DELETE';
}

export interface DeltaPatch {
  graphPatch: {
    addNodes: MirrorNode[];
    updateNodes: MirrorNode[];
    removeNodeIds: string[];
    addEdges: MirrorEdge[];
    removeEdgeIds: string[];
  };
  touchedSentenceIds: string[];
}

export type WsClientMessage =
  | {
      type: 'DOC_DELTA';
      sessionId: string;
      projectId: string;
      payload: {
        beforeText: string;
        afterText: string;
      };
    }
  | {
      type: 'CURSOR_MOVED';
      sessionId: string;
      projectId: string;
      payload: { paragraphId: string; charOffset: number };
    };

export type WsServerMessage =
  | {
      type: 'GRAPH_PATCH';
      sessionId: string;
      projectId: string;
      payload: DeltaPatch;
    }
  | {
      type: 'SYNC_ACK';
      sessionId: string;
      projectId: string;
      payload: { version: number; updatedAt: number };
    };

export interface SecurityFinding {
  id: string;
  nodeId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  framework: 'NIST' | 'ISC2';
  title: string;
  recommendation: string;
}

export interface TaskDraft {
  id: string;
  title: string;
  nodeId: string;
  priority: 'Low' | 'Medium' | 'High';
  reason: string;
}

export interface ResearchNodeInput {
  competitor: string;
  metric: string;
  value: string;
  sourceUrl?: string;
}

export interface MarketResearchNode {
  node: MirrorNode;
  evidence: ResearchNodeInput[];
}
