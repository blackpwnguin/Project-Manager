import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { BaldwinChat } from './components/BaldwinChat';
import { ProjectView } from './components/ProjectView';
import { MindMap } from './components/MindMap';
import { INITIAL_PROJECTS } from './constants';
import { Project, TaskStatus } from './types';
import { LayoutGrid, PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose, Sparkles, Plus } from './components/ui/Icons';
import { generateProjectFromInput } from './services/geminiService';

const STORAGE_KEY = 'projectos_data_v1';

function App() {
  // Initialize from Local Storage or Constants
  const [projects, setProjects] = useState<Project[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
    } catch (e) {
      console.error("Failed to load persistence data", e);
      return INITIAL_PROJECTS;
    }
  });

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  // viewMode allows toggling between Dashboard, Ecosystem (MindMap), or standard Project view
  // If activeProjectId is set, it overrides this to show the project.
  const [dashboardView, setDashboardView] = useState<'dashboard' | 'ecosystem'>('dashboard');
  
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);

  // Dashboard State
  const [dashboardInput, setDashboardInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Persistence Effect
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  }, [projects]);
  
  // Create New Project Handler
  const handleCreateProject = (projectData?: Partial<Project>) => {
    const newProject: Project = {
      id: `p-${Date.now()}`,
      name: projectData?.name || 'New Untitled Project',
      description: projectData?.description || 'Describe your new initiative...',
      category: projectData?.category || 'Personal',
      techStack: projectData?.techStack || ['TBD'],
      status: 'active',
      createdAt: Date.now(),
      docs: projectData?.docs || '# New Project',
      tasks: projectData?.tasks || []
    } as any; // safe cast for now

    // If existing tasks come in without IDs (from AI), assign them
    if (newProject.tasks.length > 0) {
      newProject.tasks = newProject.tasks.map((t: any, idx: number) => ({
        ...t,
        id: t.id || `t-${Date.now()}-${idx}`,
        status: t.status || TaskStatus.TODO
      }));
    }

    setProjects([...projects, newProject]);
    setActiveProjectId(newProject.id);
  };

  const handleDashboardSubmit = async (mode: 'ai' | 'manual') => {
    if (!dashboardInput.trim()) return;

    if (mode === 'manual') {
      handleCreateProject({
        name: dashboardInput,
        description: 'Manual project created via dashboard.'
      });
      setDashboardInput('');
    } else {
      setIsGenerating(true);
      try {
        const generatedData = await generateProjectFromInput(dashboardInput);
        if (generatedData && generatedData.name) {
          handleCreateProject(generatedData);
        } else {
          // Fallback if AI fails
          handleCreateProject({
            name: dashboardInput,
            description: 'Project created (AI generation failed).'
          });
        }
      } catch (e) {
        console.error("Generation error", e);
      } finally {
        setIsGenerating(false);
        setDashboardInput('');
      }
    }
  };

  const activeProject = projects.find(p => p.id === activeProjectId);

  const handleUpdateProject = (updated: Project) => {
    setProjects(projects.map(p => p.id === updated.id ? updated : p));
  };

  const handleDeleteProject = (id: string) => {
    setProjects(projects.filter(p => p.id !== id));
    if (activeProjectId === id) {
      setActiveProjectId(null);
      setDashboardView('dashboard');
    }
  };

  // AI Agent wants to create a task
  const handleAIAddTask = (taskData: any) => {
    if (!activeProject) return;
    
    const newTask = {
      id: `t-${Date.now()}`,
      title: taskData.title,
      description: taskData.description || '',
      priority: taskData.priority || 'Medium',
      status: TaskStatus.TODO,
      tags: taskData.tags || ['AI-Generated']
    };

    const updatedProject = {
      ...activeProject,
      tasks: [...activeProject.tasks, newTask]
    };

    handleUpdateProject(updatedProject);
  };

  const getCurrentView = (): 'dashboard' | 'ecosystem' | 'project' => {
    if (activeProjectId) return 'project';
    return dashboardView;
  };

  return (
    <div className="flex h-screen bg-app-900 text-slate-200 font-sans selection:bg-app-accent selection:text-white overflow-hidden">
      {/* 1. Navigation Sidebar (Collapsible) */}
      <div className={`transition-all duration-300 ease-in-out ${isLeftSidebarOpen ? 'w-16 md:w-64' : 'w-0'} overflow-hidden shrink-0 border-r border-app-700 bg-app-800 relative`}>
        <Sidebar 
          projects={projects}
          activeProjectId={activeProjectId}
          currentView={getCurrentView()}
          onSelectProject={(id) => {
            if (id === 'dashboard') {
              setActiveProjectId(null);
              setDashboardView('dashboard');
            } else {
              setActiveProjectId(id);
            }
          }}
          onSelectEcosystem={() => {
            setActiveProjectId(null);
            setDashboardView('ecosystem');
          }}
          onCreateProject={() => handleCreateProject()}
        />
      </div>

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Toggle Controls Overlay - Visible on top of content */}
        <div className="absolute top-4 left-4 z-50 flex gap-2">
           <button 
             onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
             className="p-2 bg-app-800/80 backdrop-blur border border-app-700 rounded-lg text-slate-400 hover:text-white hover:border-app-accent transition-colors shadow-lg"
             title={isLeftSidebarOpen ? "Close Sidebar" : "Open Sidebar"}
           >
             {isLeftSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
           </button>
        </div>

        <div className="absolute top-4 right-4 z-50 flex gap-2">
           <button 
             onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)}
             className="p-2 bg-app-800/80 backdrop-blur border border-app-700 rounded-lg text-slate-400 hover:text-white hover:border-app-accent transition-colors shadow-lg"
             title={isRightSidebarOpen ? "Close AI Chat" : "Open AI Chat"}
           >
             {isRightSidebarOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
           </button>
        </div>

        {/* Content View */}
        <div className="flex-1 h-full overflow-hidden">
          {activeProject ? (
            <ProjectView 
              project={activeProject} 
              onUpdateProject={handleUpdateProject} 
              onDeleteProject={handleDeleteProject}
            />
          ) : dashboardView === 'ecosystem' ? (
            <MindMap 
              projects={projects}
              onSelectProject={setActiveProjectId}
            />
          ) : (
            <div className="flex-1 h-full flex flex-col items-center justify-center p-8 text-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-app-800 via-app-900 to-app-900">
              <div className="w-24 h-24 bg-app-800 rounded-3xl flex items-center justify-center mb-6 shadow-2xl border border-app-700">
                <LayoutGrid className="w-12 h-12 text-app-accent" />
              </div>
              <h1 className="text-4xl font-bold font-mono tracking-tight mb-4">PROJECT<span className="text-app-accent">_OS</span></h1>
              <p className="max-w-md text-slate-400 mb-8 leading-relaxed">
                Start a new initiative.
                <br/>
                Create manually or describe your idea to the Architect Agent.
              </p>

              {/* Dashboard Input Area */}
              <div className="w-full max-w-2xl relative group">
                <textarea 
                   disabled={isGenerating}
                   value={dashboardInput}
                   onChange={(e) => setDashboardInput(e.target.value)}
                   onKeyDown={(e) => {
                     if (e.key === 'Enter' && !e.shiftKey) {
                       e.preventDefault();
                       handleDashboardSubmit('ai');
                     }
                   }}
                   placeholder="e.g., Build a Python web scraper for real estate data..."
                   className="w-full bg-app-900/50 border border-app-700 rounded-xl p-4 pr-32 text-lg text-slate-200 focus:outline-none focus:border-app-accent focus:ring-1 focus:ring-app-accent transition-all shadow-xl resize-none h-32 disabled:opacity-50"
                />
                
                {/* Action Buttons */}
                <div className="absolute bottom-4 right-4 flex gap-2">
                   <button 
                     disabled={isGenerating || !dashboardInput.trim()}
                     onClick={() => handleDashboardSubmit('manual')}
                     className="px-4 py-2 bg-app-800 hover:bg-app-700 text-slate-300 text-sm font-medium rounded-lg border border-app-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                     title="Create with this name"
                   >
                     <Plus className="w-4 h-4" />
                     <span className="hidden sm:inline">Manual</span>
                   </button>
                   <button 
                     disabled={isGenerating || !dashboardInput.trim()}
                     onClick={() => handleDashboardSubmit('ai')}
                     className="px-4 py-2 bg-app-accent hover:bg-blue-600 text-white text-sm font-medium rounded-lg shadow-lg transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                   >
                     {isGenerating ? (
                       <>
                         <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                         Architecting...
                       </>
                     ) : (
                       <>
                         <Sparkles className="w-4 h-4" />
                         Draft with AI
                       </>
                     )}
                   </button>
                </div>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-4 text-left max-w-lg w-full">
                <div className="p-4 bg-app-800/50 rounded-xl border border-app-700 hover:border-app-600 transition-colors">
                  <h3 className="font-bold text-white mb-1">Persistent Storage</h3>
                  <p className="text-xs text-slate-500">Your silos are saved automatically.</p>
                </div>
                <div className="p-4 bg-app-800/50 rounded-xl border border-app-700 hover:border-app-600 transition-colors">
                  <h3 className="font-bold text-white mb-1">Cloud Power</h3>
                  <p className="text-xs text-slate-500">Gemini 2.0 creates tasks & docs instantly.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. AI Chat Sidebar (Collapsible) */}
      <div className={`transition-all duration-300 ease-in-out ${isRightSidebarOpen ? 'w-full md:w-96' : 'w-0'} overflow-hidden shrink-0 border-l border-app-700 shadow-2xl bg-app-900`}>
        <div className="w-full md:w-96 h-full"> {/* Inner container to maintain width during collapse */}
            <BaldwinChat 
              activeProject={activeProject} 
              onAddTask={handleAIAddTask}
            />
        </div>
      </div>
    </div>
  );
}

export default App;