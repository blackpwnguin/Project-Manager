import React, { useMemo } from 'react';
import { Project } from '../types';

interface MindMapProps {
  projects: Project[];
  onSelectProject: (id: string) => void;
}

export const MindMap: React.FC<MindMapProps> = ({ projects, onSelectProject }) => {
  // Memoize the layout calculation to avoid recalculating on every render unless projects change
  const { nodes, links } = useMemo(() => {
    const width = 800;
    const height = 600;
    const centerX = width / 2;
    const centerY = height / 2;

    const categories = Array.from(new Set(projects.map(p => p.category)));
    
    // Nodes for graph
    const nodes: any[] = [];
    const links: any[] = [];

    // 1. Central Hub Node
    nodes.push({ id: 'root', label: 'ProjectOS', x: centerX, y: centerY, type: 'root', r: 40 });

    // 2. Category Nodes (Inner Circle)
    const categoryRadius = 150;
    categories.forEach((cat, i) => {
      const angle = (i / categories.length) * 2 * Math.PI;
      const x = centerX + Math.cos(angle) * categoryRadius;
      const y = centerY + Math.sin(angle) * categoryRadius;
      
      nodes.push({ id: `cat-${cat}`, label: cat, x, y, type: 'category', r: 30 });
      links.push({ source: 'root', target: `cat-${cat}`, color: '#3b82f6' }); // App accent
    });

    // 3. Project Nodes (Outer Circle fan out from categories)
    const projectRadius = 280;
    projects.forEach((proj) => {
      const catIndex = categories.indexOf(proj.category);
      // Base angle for the category
      const baseAngle = (catIndex / categories.length) * 2 * Math.PI;
      
      // Find how many projects in this category
      const siblings = projects.filter(p => p.category === proj.category);
      const siblingIndex = siblings.findIndex(p => p.id === proj.id);
      
      // Spread them out slightly around the category angle
      // Arc spread: +/- 20 degrees (0.35 rad) depending on count
      const spread = 0.5; 
      const offset = siblings.length > 1 
        ? -spread/2 + (siblingIndex / (siblings.length - 1)) * spread 
        : 0;

      const angle = baseAngle + offset;
      
      const x = centerX + Math.cos(angle) * projectRadius;
      const y = centerY + Math.sin(angle) * projectRadius;

      nodes.push({ id: proj.id, label: proj.name, x, y, type: 'project', r: 15, data: proj });
      links.push({ source: `cat-${proj.category}`, target: proj.id, color: '#64748b' });
    });

    return { nodes, links };
  }, [projects]);

  return (
    <div className="flex-1 h-full w-full bg-app-900 flex items-center justify-center overflow-hidden relative">
      <div className="absolute top-6 left-6 z-10">
        <h2 className="text-2xl font-mono font-bold text-white mb-1">Ecosystem Map</h2>
        <p className="text-sm text-slate-500">Visualizing {projects.length} silos across {new Set(projects.map(p => p.category)).size} domains.</p>
      </div>

      <svg className="w-full h-full max-w-4xl max-h-[800px]" viewBox="0 0 800 600">
        {/* Defs for gradients/filters could go here */}
        
        {/* Links */}
        {links.map((link, i) => {
          const source = nodes.find(n => n.id === link.source);
          const target = nodes.find(n => n.id === link.target);
          if (!source || !target) return null;

          return (
            <line 
              key={i}
              x1={source.x} y1={source.y}
              x2={target.x} y2={target.y}
              stroke={link.color}
              strokeWidth="2"
              strokeOpacity="0.4"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node) => (
          <g 
            key={node.id} 
            className="cursor-pointer transition-all duration-300 hover:opacity-80 group"
            onClick={() => node.type === 'project' && onSelectProject(node.id)}
          >
            <circle 
              cx={node.x} 
              cy={node.y} 
              r={node.r} 
              fill={node.type === 'root' ? '#3b82f6' : node.type === 'category' ? '#1e293b' : '#334155'}
              stroke={node.type === 'project' ? '#3b82f6' : '#475569'}
              strokeWidth="2"
              className="drop-shadow-lg"
            />
            
            {/* Icons/Labels inside/near nodes */}
            <text 
              x={node.x} 
              y={node.y + node.r + 15} 
              textAnchor="middle" 
              fill="#cbd5e1" 
              fontSize={node.type === 'root' ? 14 : 12}
              fontWeight={node.type === 'root' ? 'bold' : 'normal'}
              className="pointer-events-none select-none font-mono"
            >
              {node.label.length > 20 ? node.label.substring(0, 18) + '..' : node.label}
            </text>

            {node.type === 'project' && (
               <title>{node.data.description}</title>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
};