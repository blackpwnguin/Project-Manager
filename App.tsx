
import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { BaldwinChat } from './components/BaldwinChat';
import { ProjectView } from './components/ProjectView';
import { MindMap } from './components/MindMap';
import { SettingsView } from './components/SettingsView';
import { InfrastructureView } from './components/InfrastructureView';
import { WarRoom } from './components/WarRoom';
import { LiveArchitect } from './components/LiveArchitect';
import { INITIAL_PROJECTS } from './constants';
import { Project, MarketIdea, UsageStats, ModelDeployment, AppView } from './types';
import { Sparkles, Refresh, Plus, PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose, Terminal, Bot, Paperclip } from './components/ui/Icons';
import { generateProjectFromMultimodal, generateTrendingIdeas } from './services/geminiService';

const STORAGE_KEY = 'ventureforge_data_v2';
const IDEA_HISTORY_KEY = 'ventureforge_ideas_v2';
const IDEA_TIMESTAMP_KEY = 'ventureforge_ideas_ts_v2';
const USAGE_KEY = 'ventureforge_usage_v2';
const DEPLOYMENTS_KEY = 'ventureforge_deployments_v1';

function App() {
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : INITIAL_PROJECTS;
  });

  const [deployments, setDeployments] = useState<ModelDeployment[]>(() => {
    const saved = localStorage.getItem(DEPLOYMENTS_KEY);
    return saved ? JSON.parse(saved) : [
      { id: 'dep-1', name: 'Google Gemini', type: 'gemini-cloud', modelId: 'gemini-3-flash-preview', isActive: true },
      { id: 'dep-2', name: 'Ollama Node', type: 'ollama-local', modelId: 'llama3', baseUrl: 'http://localhost:11434', isActive: false }
    ];
  });

  const [usageStats, setUsageStats] = useState<UsageStats>(() => {
    const saved = localStorage.getItem(USAGE_KEY);
    return saved ? JSON.parse(saved) : { promptTokens: 0, candidatesTokens: 0, totalCalls: 0, lastUpdated: Date.now() };
  });

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [currentView, setCurrentView] = useState<AppView>('dashboard');
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
  const [dashboardInput, setDashboardInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFetchingIdeas, setIsFetchingIdeas] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{ base64: string, mime: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [ideaArchive, setIdeaArchive] = useState<MarketIdea[]>(() => {
    const saved = localStorage.getItem(IDEA_HISTORY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [showArchive, setShowArchive] = useState(false);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(projects)); }, [projects]);
  useEffect(() => { localStorage.setItem(IDEA_HISTORY_KEY, JSON.stringify(ideaArchive)); }, [ideaArchive]);
  useEffect(() => { localStorage.setItem(USAGE_KEY, JSON.stringify(usageStats)); }, [usageStats]);
  useEffect(() => { localStorage.setItem(DEPLOYMENTS_KEY, JSON.stringify(deployments)); }, [deployments]);

  useEffect(() => {
    const checkKey = async () => {
      const studio = (window as any).aistudio;
      if (studio?.hasSelectedApiKey) {
        setHasApiKey(await studio.hasSelectedApiKey());
      }
    };
    checkKey();

    // Daily Refresh Logic
    const lastFetch = localStorage.getItem(IDEA_TIMESTAMP_KEY);
    const oneDay = 24 * 60 * 60 * 1000;
    if (!lastFetch || (Date.now() - parseInt(lastFetch)) > oneDay) {
      fetchMarketIdeas();
    }
  }, []);
  
  const trackUsage = (usage: any) => {
    if (!usage) return;
    setUsageStats(prev => ({
      promptTokens: prev.promptTokens + (usage.promptTokenCount || 0),
      candidatesTokens: prev.candidatesTokens + (usage.candidatesTokenCount || 0),
      totalCalls: prev.totalCalls + 1,
      lastUpdated: Date.now()
    }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const full = event.target?.result as string;
      const base64 = full.split(',')[1];
      setSelectedImage({ base64, mime: file.type });
    };
    reader.readAsDataURL(file);
  };

  const fetchMarketIdeas = async () => {
    setIsFetchingIdeas(true);
    try {
      const result = await generateTrendingIdeas();
      if (result.ideas && result.ideas.length > 0) {
        setIdeaArchive(prev => {
            const existingTitles = new Set(prev.map(i => i.title));
            const newIdeas = result.ideas.filter((i: any) => !existingTitles.has(i.title));
            return [...newIdeas, ...prev];
        });
        localStorage.setItem(IDEA_TIMESTAMP_KEY, Date.now().toString());
      }
      trackUsage(result.usage);
    } catch (e) { 
      console.error("Failed to fetch market ideas", e);
    } finally {
      setIsFetchingIdeas(false);
    }
  };

  const handleOpenKeySelector = async () => {
    const studio = (window as any).aistudio;
    if (studio?.openSelectKey) {
      await studio.openSelectKey();
      setHasApiKey(true);
    }
  };

  const handleDashboardSubmit = async (mode: 'ai' | 'manual', overrideInput?: string) => {
    const input = overrideInput || dashboardInput;
    if (!input.trim() && !selectedImage) return;
    if (mode === 'manual') { 
        setProjects([...projects, { id: `p-${Date.now()}`, name: input, status: 'active', createdAt: Date.now(), tasks: [], files: [], docs: '', roadmap: '', architecture: '', category: 'Personal', isGhostMode: false, isAuditMode: false, description: '' } as any]);
        setDashboardInput('');
    } else {
      setIsGenerating(true);
      try {
        const result = await generateProjectFromMultimodal(input, selectedImage?.base64, selectedImage?.mime);
        if (result) {
            setProjects([...projects, { ...result, id: `p-${Date.now()}`, isGhostMode: false, isAuditMode: false, status: 'active', createdAt: Date.now(), files: [] } as any]);
            setActiveProjectId(`p-${Date.now()}`);
            trackUsage(result._usage);
        }
      } catch (e) { } finally { setIsGenerating(false); setDashboardInput(''); setSelectedImage(null); }
    }
  };

  const activeProject = projects.find(p => p.id === activeProjectId);

  const updateProject = (u: Project) => {
    setProjects((projects || []).map(p => p.id === u.id ? u : p));
  };

  const handleDeleteProject = (id: string) => {
    setProjects((projects || []).filter(p => p.id !== id));
    if (activeProjectId === id) {
      setActiveProjectId(null);
      setCurrentView('dashboard');
    }
  };

  return (
    <div className="flex h-screen bg-app-900 text-slate-200 font-sans selection:bg-app-accent overflow-hidden">
      <div className={`transition-all duration-300 ${isLeftSidebarOpen ? 'w-64' : 'w-0'} overflow-hidden shrink-0 border-r border-app-700 bg-app-800 shadow-2xl z-20`}>
        <Sidebar 
          projects={projects || []} 
          activeProjectId={activeProjectId} 
          currentView={activeProject ? 'project' : currentView} 
          onSelectView={(v) => { setActiveProjectId(null); setCurrentView(v); }}
          onSelectProject={(id) => { setActiveProjectId(id); setCurrentView('project'); }}
          onCreateProject={() => handleDashboardSubmit('manual', 'New Venture')} 
          onDeleteProject={handleDeleteProject}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <button onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)} className="absolute top-4 left-4 z-50 p-2 bg-app-800/80 border border-app-700 rounded-lg hover:bg-app-700 transition-colors"> {isLeftSidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />} </button>
        <button onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)} className="absolute top-4 right-4 z-50 p-2 bg-app-800/80 border border-app-700 rounded-lg hover:bg-app-700 transition-colors"> {isRightSidebarOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />} </button>

        <div className="flex-1 h-full overflow-y-auto">
          {activeProject ? (
            <div className="h-full flex flex-col">
              <div className="flex-1 h-full">
                {currentView === 'war-room' ? (
                  <WarRoom project={activeProject} />
                ) : currentView === 'deck-view' ? (
                  <div className="h-full overflow-y-auto bg-black p-12">
                    <div className="max-w-4xl mx-auto space-y-12 pb-32">
                      <div className="flex justify-between items-center mb-12 border-b border-app-700 pb-8">
                        <div>
                           <h2 className="text-4xl font-bold text-white uppercase tracking-tighter">{activeProject.slideDeck?.projectName} // Pitch Deck</h2>
                           <p className="text-xs text-slate-500 mt-2 uppercase tracking-widest font-mono">Synthesized Neural Blueprint v1.0</p>
                        </div>
                        <button onClick={() => setCurrentView('project')} className="px-6 py-2 bg-app-800 border border-app-700 rounded-xl text-sm font-bold uppercase tracking-widest hover:bg-app-700 transition-colors">Close Deck</button>
                      </div>
                      {activeProject.slideDeck?.slides.map((slide, idx) => (
                        <div key={slide.id} className="relative aspect-video rounded-[3rem] overflow-hidden bg-app-800 border border-app-700 group">
                           {slide.imageUrl && <img src={slide.imageUrl} alt={slide.title} className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:opacity-60 transition-opacity duration-1000" />}
                           <div className="absolute inset-0 p-20 flex flex-col justify-end bg-gradient-to-t from-black via-black/20 to-transparent">
                              <span className="text-[10px] font-bold text-app-accent mb-4 tracking-[0.5em] uppercase">Slide 0{idx + 1}</span>
                              <h3 className="text-5xl font-bold text-white mb-6 uppercase tracking-tighter">{slide.title}</h3>
                              <p className="text-xl text-slate-300 leading-relaxed max-w-2xl">{slide.content}</p>
                           </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <ProjectView 
                    project={activeProject} 
                    onUpdateProject={updateProject} 
                    onDeleteProject={handleDeleteProject} 
                    onOpenDeck={() => setCurrentView('deck-view')}
                  />
                )}
              </div>
              <div className="bg-app-800 border-t border-app-700 p-2 flex gap-4 px-8 overflow-x-auto min-h-[50px] items-center">
                 <button onClick={() => setCurrentView('project')} className={`text-[10px] font-bold uppercase tracking-widest px-4 py-1.5 rounded-lg border transition-all ${currentView === 'project' ? 'bg-app-accent border-app-accent text-white' : 'border-app-700 text-slate-400 hover:text-white'}`}>Silo Base</button>
                 <button onClick={() => setCurrentView('war-room')} className={`text-[10px] font-bold uppercase tracking-widest px-4 py-1.5 rounded-lg border transition-all ${currentView === 'war-room' ? 'bg-amber-600 border-amber-600 text-white' : 'border-app-700 text-slate-400 hover:text-white'}`}>War Room</button>
              </div>
              <LiveArchitect project={activeProject} onArchitectureUpdate={(arch) => updateProject({ ...activeProject, architecture: arch })} />
            </div>
          ) : currentView === 'ecosystem' ? (
            <MindMap projects={projects || []} onSelectProject={(id) => { setActiveProjectId(id); setCurrentView('project'); }} />
          ) : currentView === 'infrastructure' ? (
            <InfrastructureView deployments={deployments || []} onUpdateDeployments={setDeployments} onSelectKey={handleOpenKeySelector} hasApiKey={hasApiKey} />
          ) : currentView === 'settings' ? (
            <SettingsView usageStats={usageStats} projects={projects} />
          ) : (
            <div className="min-h-full flex flex-col items-center py-20 px-8 text-center bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-app-800 via-app-900 to-app-900">
              <h1 className="text-5xl font-bold font-mono tracking-tighter mb-10 uppercase forge-glow">VENTURE <span className="text-app-accent">FORGE</span></h1>
              
              <div className="w-full max-w-2xl mb-20 relative group">
                  <textarea disabled={isGenerating} value={dashboardInput} onChange={(e) => setDashboardInput(e.target.value)} placeholder="What are we building today? (Describe or upload a sketch)" className="w-full bg-app-900/50 border border-app-700 rounded-3xl p-8 pr-32 text-xl text-slate-200 h-40 focus:outline-none focus:border-app-accent transition-all resize-none shadow-2xl placeholder:text-slate-600" />
                  <div className="absolute bottom-8 right-8 flex gap-3">
                      <button onClick={() => fileInputRef.current?.click()} className={`p-3 border rounded-2xl transition-all ${selectedImage ? 'bg-ghost border-ghost text-white' : 'bg-app-800 border-app-700 text-slate-400 hover:text-white'}`} title="Upload Sketch/Napkin Diagram">
                        <Paperclip className="w-5 h-5" />
                      </button>
                      <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleImageUpload} />
                      <button disabled={isGenerating} onClick={() => handleDashboardSubmit('ai')} className="px-6 py-3 bg-app-accent hover:bg-emerald-600 text-sm font-bold text-white rounded-2xl shadow-xl transition-all flex items-center gap-3">
                         {isGenerating ? <Refresh className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />} FORGE BLUEPRINT
                      </button>
                  </div>
                  {selectedImage && (
                    <div className="absolute top-0 right-[-140px] w-32 h-32 rounded-2xl border-2 border-ghost overflow-hidden animate-in zoom-in-50">
                       <img src={`data:${selectedImage.mime};base64,${selectedImage.base64}`} className="w-full h-full object-cover" />
                       <button onClick={() => setSelectedImage(null)} className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-1"><Plus className="w-3 h-3 rotate-45" /></button>
                    </div>
                  )}
              </div>

              <div className="w-full max-w-6xl text-left">
                  <div className="flex items-end justify-between mb-12 border-b border-app-700/50 pb-8">
                    <h2 className="text-2xl font-bold flex items-center gap-4 uppercase tracking-tighter"> <Sparkles className="text-emerald-400 w-6 h-6" /> OPPORTUNITY RADAR </h2>
                    <div className="flex gap-2">
                        <button 
                            disabled={isFetchingIdeas}
                            onClick={fetchMarketIdeas} 
                            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-[10px] font-bold border transition-all tracking-widest uppercase ${isFetchingIdeas ? 'bg-app-800 text-slate-600 cursor-not-allowed' : 'bg-app-800 text-slate-400 hover:text-white border-app-700'}`}
                        >
                            {isFetchingIdeas ? <Refresh className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
                            {isFetchingIdeas ? 'SYNCHRONIZING AGENT...' : 'REFRESH RADAR'}
                        </button>
                        <button onClick={() => setShowArchive(!showArchive)} className={`px-5 py-2.5 rounded-2xl text-[10px] font-bold border transition-all tracking-widest uppercase ${showArchive ? 'bg-app-accent text-white' : 'bg-app-800 text-slate-400 hover:text-white border-app-700'}`}> {showArchive ? 'RECENTLY FORGED' : 'MARKET GAP ARCHIVE'} </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {(ideaArchive || []).slice(0, 6).map((idea) => (
                      <div key={idea.id} className="bg-app-800/30 border border-app-700 rounded-[2.5rem] p-8 hover:border-app-accent transition-all duration-500 shadow-xl flex flex-col group">
                          <h3 className="text-xl font-bold text-white mb-3 group-hover:text-app-accent transition-colors">{idea.title}</h3>
                          <p className="text-xs text-slate-500 mb-8 leading-relaxed flex-1">{idea.description}</p>
                          <button onClick={() => handleDashboardSubmit('ai', `Forge venture: ${idea.title}`)} className="w-full py-4 bg-app-900 border border-app-700 hover:bg-app-accent hover:text-white text-slate-400 rounded-2xl text-[10px] font-bold transition-all uppercase tracking-widest"> INITIALIZE VENTURE </button>
                      </div>
                    ))}
                    {isFetchingIdeas && ideaArchive.length === 0 && Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="bg-app-800/10 border border-app-700/50 border-dashed rounded-[2.5rem] p-8 animate-pulse flex flex-col items-center justify-center min-h-[250px]">
                            <Bot className="w-12 h-12 text-slate-700 mb-4" />
                            <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">Scanning Market Signals...</p>
                        </div>
                    ))}
                  </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className={`transition-all duration-300 ${isRightSidebarOpen ? 'w-96' : 'w-0'} overflow-hidden shrink-0 border-l border-app-700 bg-app-900 shadow-2xl`}>
        <BaldwinChat 
          activeProject={activeProject} 
          allProjects={projects || []} 
          deployments={deployments || []}
          onSelectDeployment={(id) => setDeployments((deployments || []).map(d => ({ ...d, isActive: d.id === id })))}
          onUsageUpdate={trackUsage} 
        />
      </div>
    </div>
  );
}

export default App;
