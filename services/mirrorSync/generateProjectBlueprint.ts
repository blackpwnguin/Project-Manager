import {
  MirrorEdge,
  MirrorGraph,
  MirrorNode,
  ProjectBlueprintResult,
  NodeStatus,
} from './types';

interface GenerateBlueprintOptions {
  previousGraph?: MirrorGraph;
}

const ENTITY_PATTERNS: Array<{ kind: MirrorNode['kind']; regex: RegExp; label: string }> = [
  { kind: 'database', regex: /\b(postgres|postgresql|mysql|sqlite|mongodb|redis|dynamodb)\b/gi, label: 'Database' },
  { kind: 'service', regex: /\b(api|microservice|backend|worker|gateway|orchestrator)\b/gi, label: 'Service' },
  { kind: 'integration', regex: /\b(stripe|aws|github|slack|salesforce|twilio|google)\b/gi, label: 'Integration' },
  { kind: 'queue', regex: /\b(queue|kafka|sqs|pubsub|rabbitmq)\b/gi, label: 'Queue' },
  { kind: 'user', regex: /\b(user|admin|customer|operator|analyst|ciso|developer)\b/gi, label: 'User' },
];

const SCALING_TRIGGER = /\b(scale|scaling|high traffic|high availability|throughput|latency|multi-region|resilience)\b/i;

function normalizeId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function toNodeStatus(kind: MirrorNode['kind']): NodeStatus {
  if (kind === 'security' || kind === 'research') {
    return 'DRAFT';
  }
  return 'NOT_STARTED';
}

function extractNodesFromText(docContext: string): MirrorNode[] {
  const nodeMap = new Map<string, MirrorNode>();

  for (const pattern of ENTITY_PATTERNS) {
    const matches = docContext.match(pattern.regex) || [];
    for (const raw of matches) {
      const label = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
      const id = `${pattern.kind}-${normalizeId(label)}`;
      if (!nodeMap.has(id)) {
        nodeMap.set(id, {
          id,
          label,
          kind: pattern.kind,
          status: toNodeStatus(pattern.kind),
          tags: [pattern.label],
        });
      }
    }
  }

  if (!Array.from(nodeMap.values()).some((n) => n.kind === 'service')) {
    nodeMap.set('service-core-api', {
      id: 'service-core-api',
      label: 'Core API',
      kind: 'service',
      status: 'NOT_STARTED',
      tags: ['Default'],
    });
  }

  return Array.from(nodeMap.values());
}

function createDefaultEdges(nodes: MirrorNode[]): MirrorEdge[] {
  const edges: MirrorEdge[] = [];
  const services = nodes.filter((n) => n.kind === 'service');
  const users = nodes.filter((n) => n.kind === 'user');
  const databases = nodes.filter((n) => n.kind === 'database');
  const integrations = nodes.filter((n) => n.kind === 'integration');

  if (services.length === 0) {
    return edges;
  }

  const primaryService = services[0];

  users.forEach((user) => {
    edges.push({
      id: `edge-${user.id}-${primaryService.id}`,
      source: user.id,
      target: primaryService.id,
      label: 'uses',
      confidence: 0.7,
    });
  });

  databases.forEach((db) => {
    edges.push({
      id: `edge-${primaryService.id}-${db.id}`,
      source: primaryService.id,
      target: db.id,
      label: 'reads/writes',
      confidence: 0.8,
    });
  });

  integrations.forEach((integration) => {
    edges.push({
      id: `edge-${primaryService.id}-${integration.id}`,
      source: primaryService.id,
      target: integration.id,
      label: 'calls',
      confidence: 0.75,
    });
  });

  return edges;
}

function applyScalingGrowthLogic(docContext: string, graph: MirrorGraph): string[] {
  const suggestions: string[] = [];
  if (!SCALING_TRIGGER.test(docContext)) {
    return suggestions;
  }

  const hasLoadBalancer = graph.nodes.some((n) => /load balancer/i.test(n.label));
  const hasReadReplica = graph.nodes.some((n) => /read replica/i.test(n.label));
  const primaryService = graph.nodes.find((n) => n.kind === 'service');
  const primaryDatabase = graph.nodes.find((n) => n.kind === 'database');

  if (!hasLoadBalancer && primaryService) {
    const lbNode: MirrorNode = {
      id: 'service-load-balancer',
      label: 'Load Balancer',
      kind: 'service',
      status: 'DRAFT',
      tags: ['Scaling', 'AutoSuggested'],
    };
    graph.nodes.push(lbNode);
    graph.edges.push({
      id: `edge-${lbNode.id}-${primaryService.id}`,
      source: lbNode.id,
      target: primaryService.id,
      label: 'routes',
      confidence: 0.85,
    });
    suggestions.push('Added DRAFT Load Balancer node due to scaling requirement.');
  }

  if (!hasReadReplica && primaryDatabase) {
    const rrNode: MirrorNode = {
      id: `database-${normalizeId(primaryDatabase.label)}-read-replica`,
      label: `${primaryDatabase.label} Read Replica`,
      kind: 'database',
      status: 'DRAFT',
      tags: ['Scaling', 'AutoSuggested'],
    };
    graph.nodes.push(rrNode);
    graph.edges.push({
      id: `edge-${primaryDatabase.id}-${rrNode.id}`,
      source: primaryDatabase.id,
      target: rrNode.id,
      label: 'replicates-to',
      confidence: 0.9,
    });
    suggestions.push('Added DRAFT Read Replica node due to scaling requirement.');
  }

  return suggestions;
}

function graphToEraserDsl(graph: MirrorGraph): string {
  const lines: string[] = [];
  lines.push('title Project Blueprint');
  lines.push('');

  graph.nodes.forEach((node) => {
    lines.push(`node ${node.id} [label="${node.label}", type="${node.kind}", status="${node.status}"]`);
  });

  lines.push('');

  graph.edges.forEach((edge) => {
    const labelPart = edge.label ? `, label="${edge.label}"` : '';
    lines.push(`edge ${edge.source} -> ${edge.target}${labelPart}`);
  });

  return lines.join('\n');
}

export function generateProjectBlueprint(
  docContext: string,
  options: GenerateBlueprintOptions = {}
): ProjectBlueprintResult {
  const extractedNodes = extractNodesFromText(docContext);
  const graph: MirrorGraph = {
    nodes: extractedNodes,
    edges: createDefaultEdges(extractedNodes),
  };

  const suggestions = applyScalingGrowthLogic(docContext, graph);
  const dsl = graphToEraserDsl(graph);

  const previousIds = new Set((options.previousGraph?.nodes || []).map((n) => n.id));
  const previousEdgeIds = new Set((options.previousGraph?.edges || []).map((e) => e.id));

  const addedNodes = graph.nodes.filter((n) => !previousIds.has(n.id));
  const addedEdges = graph.edges.filter((e) => !previousEdgeIds.has(e.id));

  return {
    dsl,
    graph,
    diff: {
      addedNodes,
      addedEdges,
      touchedNodeIds: addedNodes.map((n) => n.id),
    },
    suggestions,
  };
}
