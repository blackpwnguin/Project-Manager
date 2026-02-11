
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Project, Task } from '../types';
import { 
  FileText, 
  FolderKanban, 
  CheckSquare, 
  Terminal, 
  Network,
  Maximize2
} from './ui/Icons';

interface MindMapProps {
  projects: Project[];
  onSelectProject: (id: string) => void;
}

const CONSTANTS = {
  NODE_RADIUS: {
    ROOT: 40,
    CATEGORY: 30,
    PROJECT: 22,
    SUB: 18, 
    TASK: 14
  },
  COLORS: {
    ROOT: '#10b981', 
    CATEGORY: '#111827', 
    PROJECT: '#1f2937', 
    PROJECT_EXPANDED: '#10b981',
    DOCS: '#0ea5e9', 
    TASK_GROUP: '#10b981', 
    TASK: '#0a0f1e', 
    LINK: '#374151',
  }
};

interface NodeData {
  id: string;
  type: 'root' | 'category' | 'project' | 'doc_group' | 'task_group' | 'task';
  label: string;
  parentId?: string;
  projectData?: Project;
  taskData?: Task;
  x: number;
  y: number;
}

interface LinkData {
  source: string;
  target: string;
  type: 'main' | 'sub';
}

export const MindMap: React.FC<MindMapProps> = ({ projects, onSelectProject }) => {
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [nodePositions, setNodePositions] = useState<Map<string, {x: number, y: number}>>(new Map());
  const [dragState, setDragState] = useState<{
    isDragging: boolean;
    type: 'view' | 'node';
    nodeId?: string;
    startX: number;
    startY: number;
    initialViewX?: number;
    initialViewY?: number;
    initialNodeX?: number;
    initialNodeY?: number;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);

  const { nodes, links } = useMemo(() => {
    const generatedNodes: NodeData[] = [];
    const generatedLinks: LinkData[] = [];
    const cx = 800; 
    const cy = 600;

    generatedNodes.push({ id: 'root', type: 'root', label: 'Venture Forge', x: cx, y: cy });

    const categories = Array.from(new Set(projects.map(p => p.category))) as string[];
    const catRadius = 180;
    
    categories.forEach((cat, i) => {
      const angle = (i / categories.length) * 2 * Math.PI;
      const nx = cx + Math.cos(angle) * catRadius;
      const ny = cy + Math.sin(angle) * catRadius;
      generatedNodes.push({ id: `cat-${cat}`, type: 'category', label: cat, x: nx, y: ny, parentId: 'root' });
      generatedLinks.push({ source: 'root', target: `cat-${cat}`, type: 'main' });
    });

    const projRadius = 320;
    projects.forEach((proj) => {
      const catId = `cat-${proj.category}`;
      const siblings = projects.filter(p => p.category === proj.category);
      const idx = siblings.findIndex(p => p.id === proj.id);
      const catIndex = categories.indexOf(proj.category);
      const baseAngle = (catIndex / categories.length) * 2 * Math.PI;
      const spread = 0.6; 
      const offset = siblings.length > 1 ? -spread/2 + (idx / (siblings.length - 1)) * spread : 0;
      const angle = baseAngle + offset;
      const nx = cx + Math.cos(angle) * projRadius;
      const ny = cy + Math.sin(angle) * projRadius;

      generatedNodes.push({ id: proj.id, type: 'project', label: proj.name, projectData: proj, x: nx, y: ny, parentId: catId });
      generatedLinks.push({ source: catId, target: proj.id, type: 'main' });

      if (expandedKeys.has(proj.id)) {
        const subRadius = 80;
        const docId = `${proj.id}-docs`;
        generatedNodes.push({ id: docId, type: 'doc_group', label: 'Docs', x: nx + Math.cos(angle - 0.5) * subRadius, y: ny + Math.sin(angle - 0.5) * subRadius, parentId: proj.id });
        generatedLinks.push({ source: proj.id, target: docId, type: 'sub' });
        const taskId = `${proj.id}-tasks`;
        generatedNodes.push({ id: taskId, type: 'task_group', label: `Tasks`, x: nx + Math.cos(angle + 0.5) * subRadius, y: ny + Math.sin(angle + 0.5) * subRadius, parentId: proj.id });
        generatedLinks.push({ source: proj.id, target: taskId, type: 'sub' });
      }
    });

    return { nodes: generatedNodes, links: generatedLinks };
  }, [projects, expandedKeys]);

  const visibleNodes = useMemo(() => {
    return nodes.map(node => {
      const override = nodePositions.get(node.id);
      return { ...node, x: override ? override.x : node.x, y: override ? override.y : node.y };
    });
  }, [nodes, nodePositions]);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const direction = e.deltaY > 0 ? 1 / 1.1 : 1.1;
    setView(prev => ({ ...prev, k: Math.min(Math.max(prev.k * direction, 0.1), 5) }));
  };

  const handleMouseDown = (e: React.MouseEvent, nodeId?: string) => {
    e.stopPropagation();
    if (nodeId) {
      const node = visibleNodes.find(n => n.id === nodeId);
      if (node) {
        setDragState({ isDragging: true, type: 'node', nodeId: nodeId, startX: e.clientX, startY: e.clientY, initialNodeX: node.x, initialNodeY: node.y });
      }
    } else {
      setDragState({ isDragging: true, type: 'view', startX: e.clientX, startY: e.clientY, initialViewX: view.x, initialViewY: view.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragState || !dragState.isDragging) return;
    if (dragState.type === 'view') {
      setView(prev => ({ ...prev, x: (dragState.initialViewX || 0) + (e.clientX - dragState.startX), y: (dragState.initialViewY || 0) + (e.clientY - dragState.startY) }));
    } else if (dragState.type === 'node' && dragState.nodeId) {
      const newMap = new Map(nodePositions);
      newMap.set(dragState.nodeId, { x: (dragState.initialNodeX || 0) + (e.clientX - dragState.startX) / view.k, y: (dragState.initialNodeY || 0) + (e.clientY - dragState.startY) / view.k });
      setNodePositions(newMap);
    }
  };

  const handleMouseUp = () => setDragState(null);

  const toggleExpand = (id: string) => {
    const newSet = new Set(expandedKeys);
    if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
    setExpandedKeys(newSet);
  };

  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'root': return <Network className="text-white w-6 h-6" />;
      case 'category': return <Terminal className="text-slate-500 w-5 h-5" />;
      case 'project': return <FolderKanban className="text-white w-4 h-4" />;
      case 'doc_group': return <FileText className="text-white w-3 h-3" />;
      case 'task_group': return <CheckSquare className="text-white w-3 h-3" />;
      case 'task': return <Terminal className="text-slate-400 w-3 h-3" />;
      default: return null;
    }
  };

  return (
    <div className="flex-1 h-full w-full bg-app-900 overflow-hidden relative select-none">
       <div className="absolute top-8 left-8 z-10 pointer-events-none">
        <h2 className="text-2xl font-mono font-bold text-white mb-1 uppercase tracking-tighter">Venture Ecosystem</h2>
        <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest opacity-60">Status: ALL SYSTEMS OPERATIONAL</p>
      </div>
      
      <svg 
        ref={svgRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={(e) => handleMouseDown(e)}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <g transform={`translate(${view.x}, ${view.y}) scale(${view.k})`}>
          {links.map((link) => {
            const s = visibleNodes.find(n => n.id === link.source);
            const t = visibleNodes.find(n => n.id === link.target);
            if (!s || !t) return null;
            return <line key={`${link.source}-${link.target}`} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke={CONSTANTS.COLORS.LINK} strokeWidth={link.type === 'main' ? 1.5 : 0.5} strokeOpacity={0.4} />;
          })}
          {visibleNodes.map((node) => {
            const radius = node.type === 'root' ? CONSTANTS.NODE_RADIUS.ROOT : node.type === 'category' ? CONSTANTS.NODE_RADIUS.CATEGORY : node.type === 'project' ? CONSTANTS.NODE_RADIUS.PROJECT : CONSTANTS.NODE_RADIUS.SUB;
            return (
              <g 
                key={node.id} 
                className="transition-opacity duration-300 hover:opacity-90"
                transform={`translate(${node.x}, ${node.y})`}
                onMouseDown={(e) => handleMouseDown(e, node.id)}
                // Fixed: Removed unreachable 'project' check in the else if branch. When node.type is 'project', it is already handled by the first if branch, and narrowed out of the else if branch.
                onClick={(e) => { e.stopPropagation(); if (node.type === 'project' || node.type === 'task_group') toggleExpand(node.id); else if (node.type === 'doc_group') onSelectProject(node.projectData?.id || node.parentId || ''); }}
                style={{ cursor: 'pointer' }}
              >
                <circle r={radius} fill={node.type === 'root' ? CONSTANTS.COLORS.ROOT : node.type === 'project' && expandedKeys.has(node.id) ? CONSTANTS.COLORS.PROJECT_EXPANDED : CONSTANTS.COLORS.PROJECT} stroke="#111827" strokeWidth="2" className="shadow-2xl" />
                <foreignObject x={-radius/1.5} y={-radius/1.5} width={radius*1.33} height={radius*1.33} className="pointer-events-none">
                    <div className="w-full h-full flex items-center justify-center">{getNodeIcon(node.type)}</div>
                </foreignObject>
                <text y={radius + 18} textAnchor="middle" fill="#94a3b8" fontSize={9} fontWeight="bold" className="pointer-events-none uppercase tracking-widest">{node.label}</text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};
