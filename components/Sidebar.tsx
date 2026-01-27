import React from 'react';
import { LayoutGrid, FolderKanban, Settings, Plus, Terminal, Network } from './ui/Icons';
import { Project } from '../types';

interface SidebarProps {
  projects: Project[];
  activeProjectId: string | null;
  currentView: 'dashboard' | 'ecosystem' | 'project';
  onSelectProject: (id: string) => void;
  onSelectEcosystem: () => void;
  onCreateProject: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  projects, 
  activeProjectId, 
  currentView,
  onSelectProject, 
  onSelectEcosystem,
  onCreateProject 
}) => {
  return (
    <aside className="w-full h-full flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="h-16 flex items-center justify-center md:justify-start md:px-6 border-b border-app-700 min-w-max">
          <Terminal className="w-6 h-6 text-app-accent" />
          <span className="hidden md:block ml-3 font-mono font-bold text-lg tracking-tight">PROJECT<span className="text-app-accent">_OS</span></span>
        </div>

        {/* Navigation */}
        <nav className="p-2 md:p-4 space-y-2">
          <button 
            onClick={() => onSelectProject('dashboard')}
            className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${currentView === 'dashboard' ? 'bg-app-700 text-white' : 'text-slate-400 hover:bg-app-700/50 hover:text-slate-200'}`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="hidden md:block ml-3 font-medium">Dashboard</span>
          </button>
          
          <button 
            onClick={onSelectEcosystem}
            className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${currentView === 'ecosystem' ? 'bg-app-700 text-white' : 'text-slate-400 hover:bg-app-700/50 hover:text-slate-200'}`}
          >
            <Network className="w-5 h-5" />
            <span className="hidden md:block ml-3 font-medium">Ecosystem</span>
          </button>
          
          <div className="mt-8 hidden md:block px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider min-w-max">
            Silos
          </div>

          <div className="space-y-1">
            {projects.map(p => (
              <button
                key={p.id}
                onClick={() => onSelectProject(p.id)}
                className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors group min-w-max ${activeProjectId === p.id ? 'bg-app-700/80 text-app-accent border-l-2 border-app-accent' : 'text-slate-400 hover:bg-app-700/50'}`}
              >
                <FolderKanban className="w-5 h-5 shrink-0" />
                <div className="hidden md:block ml-3 text-left overflow-hidden w-40">
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="text-[10px] text-slate-500">{p.category}</div>
                </div>
              </button>
            ))}
          </div>

          <button 
            onClick={onCreateProject}
            className="w-full flex items-center justify-center md:justify-start p-2 md:px-4 mt-2 text-app-accent border border-dashed border-app-700 rounded-lg hover:bg-app-700/30 transition-colors min-w-max"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden md:block ml-3 text-sm">New Silo</span>
          </button>
        </nav>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-app-700 min-w-max">
        <button className="flex items-center text-slate-500 hover:text-white transition-colors w-full">
          <Settings className="w-5 h-5" />
          <span className="hidden md:block ml-3 text-sm">Settings</span>
        </button>
      </div>
    </aside>
  );
};