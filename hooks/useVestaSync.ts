import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { addEdge, applyEdgeChanges, applyNodeChanges, Connection, Edge, EdgeChange, Node, NodeChange } from '@xyflow/react';
import { DeltaPatch, MirrorNode, WsClientMessage, WsServerMessage } from '../services/mirrorSync';

interface UseVestaSyncParams {
  projectId: string;
  sessionId: string;
  wsUrl?: string;
  initialNodes?: Node[];
  initialEdges?: Edge[];
}

interface UseVestaSyncResult {
  nodes: Node[];
  edges: Edge[];
  isConnected: boolean;
  version: number;
  sendDocDelta: (beforeText: string, afterText: string) => void;
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;
  updateNodes: (updater: (current: Node[]) => Node[]) => void;
  updateEdges: (updater: (current: Edge[]) => Edge[]) => void;
}

const DEFAULT_WS_URL = 'ws://localhost:8787';

function mergeMirrorNodeIntoReactNode(existing: Node | undefined, incoming: MirrorNode): Node {
  const previousPosition = existing?.position || incoming.position || { x: 0, y: 0 };
  return {
    id: incoming.id,
    position: incoming.position || previousPosition,
    data: {
      label: incoming.label,
      kind: incoming.kind,
      status: incoming.status,
      riskFlag: incoming.riskFlag,
      tags: incoming.tags || [],
      description: incoming.description,
    },
    style: {
      background: incoming.color || (incoming.riskFlag ? '#7f1d1d' : '#1e293b'),
      color: '#e2e8f0',
      border: incoming.riskFlag ? '2px solid #ef4444' : '1px solid #334155',
      borderRadius: 12,
      padding: 10,
      boxShadow: incoming.riskFlag
        ? '0 0 0 2px rgba(239,68,68,0.25), 0 8px 24px rgba(127,29,29,0.35)'
        : '0 8px 20px rgba(2,6,23,0.35)',
    },
    draggable: true,
  };
}

function applySpringTransition(current: Node[], target: Node[], onFrame: (next: Node[]) => void): void {
  const stiffness = 0.18;
  const damping = 0.78;
  const velocity = new Map<string, { x: number; y: number }>();

  target.forEach((node) => velocity.set(node.id, { x: 0, y: 0 }));

  let frame = 0;
  const maxFrames = 36;

  const run = () => {
    frame += 1;
    const nextNodes = target.map((targetNode) => {
      const currentNode = current.find((node) => node.id === targetNode.id) || targetNode;
      const v = velocity.get(targetNode.id) || { x: 0, y: 0 };

      const dx = targetNode.position.x - currentNode.position.x;
      const dy = targetNode.position.y - currentNode.position.y;

      const vx = (v.x + dx * stiffness) * damping;
      const vy = (v.y + dy * stiffness) * damping;

      velocity.set(targetNode.id, { x: vx, y: vy });

      return {
        ...targetNode,
        position: {
          x: currentNode.position.x + vx,
          y: currentNode.position.y + vy,
        },
      };
    });

    onFrame(nextNodes);

    const settled = nextNodes.every((node) => {
      const targetNode = target.find((t) => t.id === node.id) || node;
      const px = Math.abs(targetNode.position.x - node.position.x);
      const py = Math.abs(targetNode.position.y - node.position.y);
      return px < 0.5 && py < 0.5;
    });

    if (!settled && frame < maxFrames) {
      requestAnimationFrame(run);
    } else {
      onFrame(target);
    }
  };

  requestAnimationFrame(run);
}

function applyGraphPatch(nodes: Node[], edges: Edge[], patch: DeltaPatch): { nodes: Node[]; edges: Edge[] } {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const edgeMap = new Map(edges.map((edge) => [edge.id, edge]));

  patch.graphPatch.removeNodeIds.forEach((id) => nodeMap.delete(id));
  patch.graphPatch.removeEdgeIds.forEach((id) => edgeMap.delete(id));

  patch.graphPatch.addNodes.forEach((mirrorNode) => {
    nodeMap.set(mirrorNode.id, mergeMirrorNodeIntoReactNode(undefined, mirrorNode));
  });

  patch.graphPatch.updateNodes.forEach((mirrorNode) => {
    const existing = nodeMap.get(mirrorNode.id);
    nodeMap.set(mirrorNode.id, mergeMirrorNodeIntoReactNode(existing, mirrorNode));
  });

  patch.graphPatch.addEdges.forEach((mirrorEdge) => {
    edgeMap.set(mirrorEdge.id, {
      id: mirrorEdge.id,
      source: mirrorEdge.source,
      target: mirrorEdge.target,
      label: mirrorEdge.label,
      animated: true,
      style: { stroke: '#64748b' },
    });
  });

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
  };
}

export function useVestaSync({
  projectId,
  sessionId,
  wsUrl = DEFAULT_WS_URL,
  initialNodes = [],
  initialEdges = [],
}: UseVestaSyncParams): UseVestaSyncResult {
  const [nodes, setNodes] = useState<Node[]>(initialNodes);
  const [edges, setEdges] = useState<Edge[]>(initialEdges);
  const [version, setVersion] = useState(1);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const nodesRef = useRef<Node[]>(initialNodes);
  const edgesRef = useRef<Edge[]>(initialEdges);

  const endpoint = useMemo(() => {
    const separator = wsUrl.includes('?') ? '&' : '?';
    return `${wsUrl}${separator}sessionId=${encodeURIComponent(sessionId)}`;
  }, [wsUrl, sessionId]);

  const sendDocDelta = useCallback(
    (beforeText: string, afterText: string) => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        return;
      }

      const msg: WsClientMessage = {
        type: 'DOC_DELTA',
        sessionId,
        projectId,
        payload: { beforeText, afterText },
      };

      wsRef.current.send(JSON.stringify(msg));
    },
    [projectId, sessionId]
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((currentNodes) => {
      const nextNodes = applyNodeChanges(changes, currentNodes);
      nodesRef.current = nextNodes;
      return nextNodes;
    });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((currentEdges) => {
      const nextEdges = applyEdgeChanges(changes, currentEdges);
      edgesRef.current = nextEdges;
      return nextEdges;
    });
  }, []);

  const onConnect = useCallback((connection: Connection) => {
    setEdges((currentEdges) => {
      const nextEdges = addEdge(
        {
          ...connection,
          id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          animated: true,
          style: { stroke: '#94a3b8' },
        },
        currentEdges
      );
      edgesRef.current = nextEdges;
      return nextEdges;
    });
  }, []);

  const updateNodes = useCallback((updater: (current: Node[]) => Node[]) => {
    setNodes((currentNodes) => {
      const nextNodes = updater(currentNodes);
      nodesRef.current = nextNodes;
      return nextNodes;
    });
  }, []);

  const updateEdges = useCallback((updater: (current: Edge[]) => Edge[]) => {
    setEdges((currentEdges) => {
      const nextEdges = updater(currentEdges);
      edgesRef.current = nextEdges;
      return nextEdges;
    });
  }, []);

  useEffect(() => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(endpoint);
    } catch (error) {
      console.warn('WebSocket init failed; continuing in local-only mode.', error);
      setIsConnected(false);
      return () => {
        wsRef.current = null;
      };
    }

    wsRef.current = ws;

    ws.onopen = () => setIsConnected(true);
    ws.onclose = () => setIsConnected(false);
    ws.onerror = () => setIsConnected(false);

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as WsServerMessage;
        if (message.projectId !== projectId || message.sessionId !== sessionId) {
          return;
        }

        if (message.type === 'SYNC_ACK') {
          setVersion(message.payload.version);
        }

        if (message.type === 'GRAPH_PATCH') {
          const currentNodes = nodesRef.current;
          const currentEdges = edgesRef.current;
          const { nodes: nextNodes, edges: nextEdges } = applyGraphPatch(currentNodes, currentEdges, message.payload);

          edgesRef.current = nextEdges;
          setEdges(nextEdges);

          applySpringTransition(currentNodes, nextNodes, (animatedNodes) => {
            nodesRef.current = animatedNodes;
            setNodes(animatedNodes);
          });
        }
      } catch (error) {
        console.warn('Ignoring invalid WebSocket message payload.', error);
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [endpoint, projectId, sessionId]);

  return {
    nodes,
    edges,
    isConnected,
    version,
    sendDocDelta,
    onNodesChange,
    onEdgesChange,
    onConnect,
    updateNodes,
    updateEdges,
  };
}
