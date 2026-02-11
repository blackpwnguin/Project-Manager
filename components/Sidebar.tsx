
import React, { useState } from 'react';
import { LayoutGrid, FolderKanban, Settings, Plus, Terminal, Network, Cpu, Trash2, ShieldAlert } from './ui/Icons';
import { Project, AppView } from '../types';

interface SidebarProps {
  projects: Project[];
  activeProjectId: string | null;
  currentView: AppView;
  onSelectView: (view: AppView) => void;
  onSelectProject: (id: string) => void;
  onCreateProject: () => void;
  onDeleteProject: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  projects, 
  activeProjectId, 
  currentView,
  onSelectView,
  onSelectProject, 
  onCreateProject,
  onDeleteProject
}) => {
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

  const handleDeleteConfirm = () => {
    if (projectToDelete) {
      onDeleteProject(projectToDelete.id);
      setProjectToDelete(null);
    }
  };

  return (
    <aside className="w-full h-full flex flex-col justify-between relative">
      <div>
        {/* Header */}
        <div className="h-16 flex items-center justify-center md:justify-start md:px-6 border-b border-app-700 min-w-max">
          <Terminal className="w-6 h-6 text-app-accent" />
          <span className="hidden md:block ml-3 font-mono font-bold text-lg tracking-tight uppercase">VENTURE <span className="text-app-accent">FORGE</span></span>
        </div>

        {/* Navigation */}
        <nav className="p-2 md:p-4 space-y-1">
          <button 
            onClick={() => onSelectView('dashboard')}
            className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${currentView === 'dashboard' ? 'bg-app-700 text-white shadow-lg' : 'text-slate-400 hover:bg-app-700/50 hover:text-slate-200'}`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="hidden md:block ml-3 font-medium">Radar</span>
          </button>
          
          <button 
            onClick={() => onSelectView('infrastructure')}
            className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${currentView === 'infrastructure' ? 'bg-app-700 text-white shadow-lg' : 'text-slate-400 hover:bg-app-700/50 hover:text-slate-200'}`}
          >
            <Cpu className="w-5 h-5" />
            <span className="hidden md:block ml-3 font-medium">Neural Hub</span>
          </button>

          <button 
            onClick={() => onSelectView('ecosystem')}
            className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${currentView === 'ecosystem' ? 'bg-app-700 text-white shadow-lg' : 'text-slate-400 hover:bg-app-700/50 hover:text-slate-200'}`}
          >
            <Network className="w-5 h-5" />
            <span className="hidden md:block ml-3 font-medium">Ecosystem</span>
          </button>
          
          <div className="mt-8 hidden md:block px-4 text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] min-w-max">
            Active Ventures
          </div>

          <div className="space-y-1 max-h-[40vh] overflow-y-auto mt-2">
            {projects.map(p => (
              <div 
                key={p.id}
                className="group relative flex items-center"
              >
                <button
                  onClick={() => onSelectProject(p.id)}
                  className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors min-w-max ${activeProjectId === p.id ? 'bg-app-700/80 text-app-accent border-l-2 border-app-accent' : 'text-slate-400 hover:bg-app-700/50'}`}
                >
                  <FolderKanban className="w-5 h-5 shrink-0" />
                  <div className="hidden md:block ml-3 text-left overflow-hidden pr-8">
                    <div className="truncate font-medium text-xs w-32">{p.name}</div>
                  </div>
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); setProjectToDelete(p); }}
                  className="absolute right-2 opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-500 transition-all rounded-md hover:bg-red-500/10"
                  title="Purge Silo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button 
            onClick={onCreateProject}
            className="w-full flex items-center justify-center md:justify-start p-2 md:px-4 mt-2 text-app-accent border border-dashed border-app-accent/30 rounded-lg hover:bg-app-accent/5 transition-colors min-w-max"
          >
            <Plus className="w-5 h-5" />
            <span className="hidden md:block ml-3 text-xs font-bold uppercase tracking-widest">Forge New</span>
          </button>
        </nav>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-app-700 min-w-max">
        <button 
          onClick={() => onSelectView('settings')}
          className={`w-full flex items-center p-2 md:px-4 rounded-lg transition-colors ${currentView === 'settings' ? 'bg-app-700 text-white' : 'text-slate-500 hover:text-white'}`}
        >
          <Settings className="w-5 h-5" />
          <span className="hidden md:block ml-3 text-sm">Settings</span>
        </button>
      </div>

      {/* Confirmation Modal */}
      {projectToDelete && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
           <div className="w-full max-w-sm bg-app-800 border border-app-700 rounded-3xl p-8 shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="flex flex-col items-center text-center">
                 <div className="p-4 bg-red-500/10 rounded-2xl mb-6">
                    <ShieldAlert className="w-10 h-10 text-red-500" />
                 </div>
                 <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-tighter">Purge Neural Silo?</h3>
                 <p className="text-sm text-slate-400 mb-8 leading-relaxed">
                   Are you sure you want to delete <span className="text-white font-bold">"{projectToDelete.name}"</span>? 
                   This action is irreversible and will permanently wipe the neural blueprint.
                 </p>
                 <div className="grid grid-cols-2 gap-4 w-full">
                    <button 
                      onClick={() => setProjectToDelete(null)}
                      className="px-6 py-3 bg-app-900 border border-app-700 text-slate-400 hover:text-white font-bold text-xs rounded-2xl uppercase tracking-widest transition-all"
                    >
                      Abort
                    </button>
                    <button 
                      onClick={handleDeleteConfirm}
                      className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-2xl uppercase tracking-widest transition-all shadow-xl shadow-red-900/20"
                    >
                      Confirm Purge
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}
    </aside>
  );
};
