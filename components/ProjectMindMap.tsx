import React, { useMemo, useState } from 'react';
import {
  addEdge,
  Background,
  Connection,
  Controls,
  Edge,
  MiniMap,
  Node,
  ReactFlow,
  ReactFlowProvider,
  applyEdgeChanges,
  applyNodeChanges,
} from '@xyflow/react';
import { Project, TaskStatus } from '../types';

import '@xyflow/react/dist/style.css';
import './mapControls.css';

interface ProjectMindMapProps {
  project: Project;
  snapshot?: { nodes: Node[]; edges: Edge[] };
  onPersistSnapshot?: (snapshot: { nodes: Node[]; edges: Edge[]; updatedAt: number }) => void;
}

const statusOrder: TaskStatus[] = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.REVIEW,
  TaskStatus.DONE,
];

const statusColor: Record<TaskStatus, string> = {
  [TaskStatus.TODO]: '#334155',
  [TaskStatus.IN_PROGRESS]: '#1d4ed8',
  [TaskStatus.REVIEW]: '#7c3aed',
  [TaskStatus.DONE]: '#047857',
};

function buildProjectMap(project: Project): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  nodes.push({
    id: `project-${project.id}`,
    position: { x: 0, y: 0 },
    data: { label: project.name },
    style: { background: '#1d4ed8', color: '#fff', border: '1px solid #3b82f6', borderRadius: 12, padding: 10 },
  });

  const techAnchorId = `tech-${project.id}`;
  nodes.push({
    id: techAnchorId,
    position: { x: -360, y: -40 },
    data: { label: 'Tech Stack' },
    style: { background: '#0f172a', color: '#cbd5e1', border: '1px solid #334155', borderRadius: 10, padding: 8 },
  });
  edges.push({ id: `edge-root-tech-${project.id}`, source: `project-${project.id}`, target: techAnchorId, animated: true, style: { stroke: '#64748b' } });

  project.techStack.forEach((tech, index) => {
    const nodeId = `tech-${project.id}-${index}-${tech}`;
    nodes.push({
      id: nodeId,
      position: { x: -560, y: -120 + index * 72 },
      data: { label: tech },
      style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: 8, padding: 8 },
    });
    edges.push({ id: `edge-${techAnchorId}-${nodeId}`, source: techAnchorId, target: nodeId, style: { stroke: '#475569' } });
  });

  const taskAnchorId = `tasks-${project.id}`;
  nodes.push({
    id: taskAnchorId,
    position: { x: 320, y: 0 },
    data: { label: 'Execution Board' },
    style: { background: '#0f172a', color: '#cbd5e1', border: '1px solid #334155', borderRadius: 10, padding: 8 },
  });
  edges.push({ id: `edge-root-tasks-${project.id}`, source: `project-${project.id}`, target: taskAnchorId, animated: true, style: { stroke: '#64748b' } });

  statusOrder.forEach((status, statusIndex) => {
    const laneId = `lane-${project.id}-${status}`;
    const laneTasks = project.tasks.filter((task) => task.status === status);

    nodes.push({
      id: laneId,
      position: { x: 560, y: -220 + statusIndex * 150 },
      data: { label: `${status.replace('_', ' ')} (${laneTasks.length})` },
      style: {
        background: '#111827',
        color: '#e2e8f0',
        border: `1px solid ${statusColor[status]}`,
        borderRadius: 10,
        padding: 8,
      },
    });

    edges.push({ id: `edge-${taskAnchorId}-${laneId}`, source: taskAnchorId, target: laneId, style: { stroke: statusColor[status] } });

    laneTasks.forEach((task, taskIndex) => {
      const taskId = `task-${project.id}-${task.id}`;
      nodes.push({
        id: taskId,
        position: { x: 860, y: -250 + statusIndex * 150 + taskIndex * 60 },
        data: { label: task.title },
        style: {
          background: '#1f2937',
          color: '#e5e7eb',
          border: '1px solid #4b5563',
          borderRadius: 8,
          padding: 8,
          fontSize: 12,
        },
      });

      edges.push({ id: `edge-${laneId}-${taskId}`, source: laneId, target: taskId, style: { stroke: '#6b7280' } });
    });
  });

  const docNodeId = `docs-${project.id}`;
  nodes.push({
    id: docNodeId,
    position: { x: -100, y: 240 },
    data: { label: `Docs (${project.docs.length} chars)` },
    style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #475569', borderRadius: 10, padding: 8 },
  });
  edges.push({ id: `edge-root-docs-${project.id}`, source: `project-${project.id}`, target: docNodeId, style: { stroke: '#64748b' } });

  return { nodes, edges };
}

function mergeSavedLayout(generated: { nodes: Node[]; edges: Edge[] }, snapshot?: { nodes: Node[]; edges: Edge[] }) {
  if (!snapshot || snapshot.nodes.length === 0) {
    return generated;
  }

  const savedById = new Map(snapshot.nodes.map((node) => [node.id, node]));
  return {
    nodes: generated.nodes.map((node) => {
      const savedNode = savedById.get(node.id);
      if (!savedNode) return node;
      return { ...node, position: savedNode.position };
    }),
    edges: snapshot.edges?.length ? snapshot.edges : generated.edges,
  };
}

const Canvas: React.FC<ProjectMindMapProps> = ({ project, snapshot, onPersistSnapshot }) => {
  const base = useMemo(() => mergeSavedLayout(buildProjectMap(project), snapshot), [project, snapshot]);
  const [nodes, setNodes] = useState<Node[]>(base.nodes);
  const [edges, setEdges] = useState<Edge[]>(base.edges);
  const selectedNodeId = useMemo(() => nodes.find((node) => node.selected)?.id, [nodes]);
  const historyRef = React.useRef<Array<{ nodes: Node[]; edges: Edge[] }>>([]);
  const historyIndexRef = React.useRef(-1);
  const [historyTick, setHistoryTick] = React.useState(0);

  const cloneGraph = React.useCallback((sourceNodes: Node[], sourceEdges: Edge[]) => {
    const clonedNodes = sourceNodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: typeof node.data === 'object' && node.data !== null ? { ...(node.data as Record<string, unknown>) } : node.data,
      style: typeof node.style === 'object' && node.style !== null ? { ...(node.style as Record<string, unknown>) } : node.style,
    }));
    const clonedEdges = sourceEdges.map((edge) => ({
      ...edge,
      data: typeof edge.data === 'object' && edge.data !== null ? { ...(edge.data as Record<string, unknown>) } : edge.data,
      style: typeof edge.style === 'object' && edge.style !== null ? { ...(edge.style as Record<string, unknown>) } : edge.style,
    }));
    return { nodes: clonedNodes, edges: clonedEdges };
  }, []);

  const seedHistory = React.useCallback(
    (seedNodes: Node[], seedEdges: Edge[]) => {
      historyRef.current = [cloneGraph(seedNodes, seedEdges)];
      historyIndexRef.current = 0;
      setHistoryTick((value) => value + 1);
    },
    [cloneGraph]
  );

  const pushHistory = React.useCallback(
    (nextNodes: Node[], nextEdges: Edge[]) => {
      const snapshotState = cloneGraph(nextNodes, nextEdges);
      const nextStack = historyRef.current.slice(0, historyIndexRef.current + 1);
      nextStack.push(snapshotState);
      historyRef.current = nextStack.slice(-100);
      historyIndexRef.current = historyRef.current.length - 1;
      setHistoryTick((value) => value + 1);
    },
    [cloneGraph]
  );

  React.useEffect(() => {
    setNodes(base.nodes);
    setEdges(base.edges);
    seedHistory(base.nodes, base.edges);
  }, [base, seedHistory]);

  React.useEffect(() => {
    if (!onPersistSnapshot) {
      return;
    }

    const timeout = window.setTimeout(() => {
      onPersistSnapshot({
        nodes,
        edges,
        updatedAt: Date.now(),
      });
    }, 250);

    return () => window.clearTimeout(timeout);
  }, [nodes, edges, onPersistSnapshot]);

  const canUndo = historyIndexRef.current > 0;
  const canRedo = historyIndexRef.current < historyRef.current.length - 1;

  const undo = React.useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    const nextIndex = historyIndexRef.current - 1;
    const snapshotState = historyRef.current[nextIndex];
    historyIndexRef.current = nextIndex;
    const nextGraph = cloneGraph(snapshotState.nodes, snapshotState.edges);
    setNodes(nextGraph.nodes);
    setEdges(nextGraph.edges);
    setHistoryTick((value) => value + 1);
  }, [cloneGraph]);

  const redo = React.useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    const nextIndex = historyIndexRef.current + 1;
    const snapshotState = historyRef.current[nextIndex];
    historyIndexRef.current = nextIndex;
    const nextGraph = cloneGraph(snapshotState.nodes, snapshotState.edges);
    setNodes(nextGraph.nodes);
    setEdges(nextGraph.edges);
    setHistoryTick((value) => value + 1);
  }, [cloneGraph]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const isModifier = event.metaKey || event.ctrlKey;
      if (!isModifier || key !== 'z') return;

      event.preventDefault();
      if (event.shiftKey) {
        redo();
      } else {
        undo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  const addNode = () => {
    const nodeId = `custom-${project.id}-${Date.now()}`;
    setNodes((current) => {
      const nextNodes = [
        ...current,
        {
          id: nodeId,
          position: { x: Math.round(Math.random() * 300) - 120, y: Math.round(Math.random() * 220) - 90 },
          data: { label: 'Custom Node' },
          style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #64748b', borderRadius: 8, padding: 8 },
        },
      ];
      pushHistory(nextNodes, edges);
      return nextNodes;
    });
  };

  const renameSelected = () => {
    if (!selectedNodeId) {
      return;
    }

    const currentNode = nodes.find((node) => node.id === selectedNodeId);
    const currentLabel = String(currentNode?.data?.label || 'Node');
    const nextLabel = window.prompt('Rename selected node:', currentLabel);
    if (!nextLabel || !nextLabel.trim()) {
      return;
    }

    setNodes((current) => {
      const nextNodes = current.map((node) =>
        node.id === selectedNodeId ? { ...node, data: { ...node.data, label: nextLabel.trim() } } : node
      );
      pushHistory(nextNodes, edges);
      return nextNodes;
    });
  };

  const deleteSelected = () => {
    if (!selectedNodeId || selectedNodeId === `project-${project.id}`) {
      return;
    }
    const nextNodes = nodes.filter((node) => node.id !== selectedNodeId);
    const nextEdges = edges.filter((edge) => edge.source !== selectedNodeId && edge.target !== selectedNodeId);
    setNodes(nextNodes);
    setEdges(nextEdges);
    pushHistory(nextNodes, nextEdges);
  };

  const handleConnect = (connection: Connection) => {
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
      pushHistory(nodes, nextEdges);
      return nextEdges;
    });
  };

  const onPaneDoubleClick = (_: React.MouseEvent, position: { x: number; y: number }) => {
    const nodeId = `custom-${project.id}-${Date.now()}`;
    setNodes((current) => {
      const nextNodes = [
        ...current,
        {
          id: nodeId,
          position,
          data: { label: 'New Node' },
          style: { background: '#1e293b', color: '#e2e8f0', border: '1px solid #64748b', borderRadius: 8, padding: 8 },
        },
      ];
      pushHistory(nextNodes, edges);
      return nextNodes;
    });
  };

  return (
    <div className="map-editor h-full w-full rounded-xl border border-app-700 bg-app-900/40 overflow-hidden relative">
      <div className="absolute top-4 left-4 z-10 rounded-md border border-app-700 bg-app-900/80 px-3 py-2">
        <div className="text-sm font-semibold text-white">{project.name} Mind Map</div>
        <div className="text-[11px] text-slate-400">Tasks, stack, and docs hierarchy</div>
      </div>
      <div className="absolute top-4 right-4 z-10 flex gap-2 rounded-lg border border-app-700 bg-app-900/85 px-2 py-2">
        <button onClick={undo} disabled={!canUndo} className="rounded bg-app-800 px-2 py-1 text-xs text-slate-200 hover:bg-app-700 disabled:opacity-40">Undo</button>
        <button onClick={redo} disabled={!canRedo} className="rounded bg-app-800 px-2 py-1 text-xs text-slate-200 hover:bg-app-700 disabled:opacity-40">Redo</button>
        <button onClick={addNode} className="rounded bg-app-700 px-2 py-1 text-xs text-white hover:bg-app-600">Add Node</button>
        <button onClick={renameSelected} disabled={!selectedNodeId} className="rounded bg-app-800 px-2 py-1 text-xs text-slate-200 hover:bg-app-700 disabled:opacity-40">Rename</button>
        <button onClick={deleteSelected} disabled={!selectedNodeId || selectedNodeId === `project-${project.id}`} className="rounded bg-red-900/40 px-2 py-1 text-xs text-red-200 hover:bg-red-800/60 disabled:opacity-40">Delete</button>
      </div>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        nodesDraggable
        nodesConnectable
        elementsSelectable
        panOnDrag
        zoomOnScroll
        zoomOnPinch
        zoomOnDoubleClick
        onConnect={handleConnect}
        onPaneDoubleClick={onPaneDoubleClick}
        onNodesChange={(changes) => {
          setNodes((current) => {
            const nextNodes = applyNodeChanges(changes, current);
            pushHistory(nextNodes, edges);
            return nextNodes;
          });
        }}
        onEdgesChange={(changes) => {
          setEdges((current) => {
            const nextEdges = applyEdgeChanges(changes, current);
            pushHistory(nodes, nextEdges);
            return nextEdges;
          });
        }}
      >
        <Background color="#1e293b" gap={20} />
        <MiniMap pannable zoomable />
        <Controls />
      </ReactFlow>
      <span className="hidden">{historyTick}</span>
    </div>
  );
};

export const ProjectMindMap: React.FC<ProjectMindMapProps> = (props) => {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
};
