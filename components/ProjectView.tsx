import React, { useState } from 'react';
import { Project, Task, TaskStatus } from '../types';
import { Plus, FileText, FolderKanban, Trash2 } from './ui/Icons';

interface ProjectViewProps {
  project: Project;
  onUpdateProject: (p: Project) => void;
  onDeleteProject: (id: string) => void;
}

export const ProjectView: React.FC<ProjectViewProps> = ({ project, onUpdateProject, onDeleteProject }) => {
  const [activeTab, setActiveTab] = useState<'board' | 'docs'>('board');

  const moveTask = (taskId: string, newStatus: TaskStatus) => {
    const updatedTasks = project.tasks.map(t => 
      t.id === taskId ? { ...t, status: newStatus } : t
    );
    onUpdateProject({ ...project, tasks: updatedTasks });
  };

  const handleDelete = () => {
    if (window.confirm(`Are you sure you want to delete "${project.name}"? This cannot be undone.`)) {
      onDeleteProject(project.id);
    }
  };

  const getStatusColor = (status: TaskStatus) => {
    switch (status) {
      case TaskStatus.DONE: return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case TaskStatus.IN_PROGRESS: return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case TaskStatus.REVIEW: return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-app-900">
      {/* Header */}
      <header className="px-8 py-6 border-b border-app-700 bg-app-900/50 backdrop-blur-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-white tracking-tight">{project.name}</h1>
              <span className="px-2 py-0.5 rounded text-xs font-medium border border-app-700 text-slate-400 bg-app-800">
                {project.category}
              </span>
            </div>
            <p className="mt-2 text-slate-400 max-w-2xl text-sm">{project.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-app-800 rounded-lg p-1 border border-app-700">
                <button 
                onClick={() => setActiveTab('board')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${activeTab === 'board' ? 'bg-app-700 text-white shadow' : 'text-slate-500 hover:text-white'}`}
                >
                <FolderKanban className="w-4 h-4" /> Board
                </button>
                <button 
                onClick={() => setActiveTab('docs')}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${activeTab === 'docs' ? 'bg-app-700 text-white shadow' : 'text-slate-500 hover:text-white'}`}
                >
                <FileText className="w-4 h-4" /> Docs
                </button>
            </div>
            
            <div className="h-6 w-px bg-app-700 mx-2"></div>

            <button 
              onClick={handleDelete}
              className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors border border-transparent hover:border-red-900/50"
              title="Delete Project"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {/* Tech Stack Chips */}
        <div className="flex gap-2 mt-4">
          {project.techStack.map(tech => (
            <span key={tech} className="text-[10px] px-2 py-1 rounded bg-app-800 border border-app-700 text-app-accent font-mono">
              {tech}
            </span>
          ))}
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-x-auto overflow-y-hidden p-6">
        {activeTab === 'board' ? (
          <div className="flex gap-6 h-full min-w-max">
            {Object.values(TaskStatus).map((status) => (
              <div key={status} className="w-80 flex flex-col h-full bg-app-800/30 rounded-xl border border-app-700/50">
                <div className="p-4 border-b border-app-700/50 flex justify-between items-center">
                  <span className="font-semibold text-sm text-slate-300">{status.replace('_', ' ')}</span>
                  <span className="text-xs bg-app-800 px-2 py-0.5 rounded text-slate-500">
                    {project.tasks.filter(t => t.status === status).length}
                  </span>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {project.tasks.filter(t => t.status === status).map(task => (
                    <div key={task.id} className="bg-app-800 p-4 rounded-lg border border-app-700 shadow-sm hover:border-app-600 transition-colors group cursor-grab active:cursor-grabbing">
                      <div className="flex justify-between items-start mb-2">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                          task.priority === 'High' ? 'border-red-500/30 text-red-400 bg-red-500/10' : 
                          task.priority === 'Medium' ? 'border-yellow-500/30 text-yellow-400 bg-yellow-500/10' :
                          'border-blue-500/30 text-blue-400 bg-blue-500/10'
                        }`}>
                          {task.priority}
                        </span>
                        {/* Simple controls to move tasks for demo purposes */}
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {status !== TaskStatus.TODO && (
                            <button onClick={() => moveTask(task.id, TaskStatus.TODO)} className="w-4 h-4 bg-app-700 rounded text-[10px] flex items-center justify-center hover:bg-white hover:text-black">←</button>
                          )}
                          {status !== TaskStatus.DONE && (
                            <button onClick={() => moveTask(task.id, TaskStatus.DONE)} className="w-4 h-4 bg-app-700 rounded text-[10px] flex items-center justify-center hover:bg-white hover:text-black">→</button>
                          )}
                        </div>
                      </div>
                      <h3 className="text-sm font-medium text-slate-200 mb-1">{task.title}</h3>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {task.tags.map(tag => (
                          <span key={tag} className="text-[10px] text-slate-500">#{tag}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                  <button className="w-full py-2 text-xs text-slate-500 border border-dashed border-app-700 rounded hover:bg-app-800 transition-colors flex items-center justify-center gap-2">
                    <Plus className="w-3 h-3" /> Add Task
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
            <article className="prose prose-invert prose-headings:font-mono prose-a:text-app-accent max-w-4xl mx-auto">
               {/* Simple Markdown rendering mock */}
               <h1 className="text-3xl font-mono mb-6 pb-4 border-b border-app-700">Project Documentation</h1>
               <div className="whitespace-pre-wrap font-sans text-slate-300 leading-relaxed">
                 {project.docs}
               </div>
            </article>
          </div>
        )}
      </main>
    </div>
  );
};