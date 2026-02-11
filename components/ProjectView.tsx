
import React, { useState, useEffect, useMemo } from 'react';
import { Project, Task, TaskStatus, ProjectFile } from '../types';
import { 
  Plus, FileText, FolderKanban, Trash2, Lock, FileUp, Sparkles, 
  ShieldAlert, Network, Cpu, Briefcase, Maximize2, Terminal, Refresh,
  Search, Link2, CheckSquare, Download, Bot, Cloud
} from './ui/Icons';
import { conductForensicAudit, generateSlideDeck, researchMarketCompetitors, generateSWOT } from '../services/geminiService';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface ProjectViewProps {
  project: Project;
  onUpdateProject: (p: Project) => void;
  onDeleteProject: (id: string) => void;
  onOpenDeck: (deck: any) => void;
}

export const ProjectView: React.FC<ProjectViewProps> = ({ project, onUpdateProject, onDeleteProject, onOpenDeck }) => {
  const [activeTab, setActiveTab] = useState<'board' | 'docs' | 'files' | 'roadmap' | 'architecture' | 'finance' | 'market' | 'audit' | 'swot'>('board');
  const [isAuditLoading, setIsAuditLoading] = useState(false);
  const [auditReport, setAuditReport] = useState("");
  const [isGeneratingDeck, setIsGeneratingDeck] = useState(false);
  const [isResearching, setIsResearching] = useState(false);
  const [isGeneratingSWOT, setIsGeneratingSWOT] = useState(false);

  useEffect(() => {
    if ((activeTab === 'docs' || activeTab === 'roadmap' || activeTab === 'architecture') && (window as any).mermaid) {
      setTimeout(() => (window as any).mermaid.contentLoaded(), 150);
    }
  }, [project.docs, project.roadmap, project.architecture, activeTab]);

  const handleAudit = async () => {
    setIsAuditLoading(true);
    setActiveTab('audit');
    const report = await conductForensicAudit(project);
    setAuditReport(report);
    setIsAuditLoading(false);
  };

  const handleResearch = async () => {
    setIsResearching(true);
    const research = await researchMarketCompetitors(project);
    if (research) {
      onUpdateProject({ ...project, marketResearch: research });
    }
    setIsResearching(false);
  };

  const handleSWOT = async () => {
    setIsGeneratingSWOT(true);
    const result = await generateSWOT(project);
    if (result) {
      onUpdateProject({ ...project, swot: result.swot, readiness: result.readiness });
    }
    setIsGeneratingSWOT(false);
  };

  const handleCreateDeck = async () => {
    setIsGeneratingDeck(true);
    const deck = await generateSlideDeck(project);
    if (deck) {
      onUpdateProject({ ...project, slideDeck: deck });
      onOpenDeck(deck);
    }
    setIsGeneratingDeck(false);
  };

  const handleExportMarkdown = () => {
    const md = `
# Project: ${project.name}
${project.description}

## Tech Stack
${project.techStack.join(', ')}

## Architecture
\`\`\`mermaid
${project.architecture}
\`\`\`

## Roadmap
\`\`\`mermaid
${project.roadmap}
\`\`\`

## Tasks
${project.tasks.map(t => `- [${t.status === 'DONE' ? 'x' : ' '}] ${t.title} (${t.priority})`).join('\n')}

## Market Insights
${project.marketResearch?.summary || 'No research conducted.'}
    `;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.replace(/\s+/g, '-').toLowerCase()}-blueprint.md`;
    a.click();
  };

  const burnData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const baseBurn = project.financials?.monthlyBurn || 1000;
    const userBase = project.financials?.userBase || 0;
    const infraBase = project.financials?.infrastructureCost || 500;
    
    return months.map((m, i) => {
      const scaleFactor = 1 + (userBase / 10000) * (i / 12);
      const burn = baseBurn * scaleFactor;
      return { name: m, burn: Math.round(burn), infra: Math.round(infraBase * scaleFactor) };
    });
  }, [project.financials]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const newFile: ProjectFile = {
        id: `file-${Date.now()}`,
        name: file.name,
        content: event.target?.result as string,
        type: file.type,
        size: file.size
      };
      onUpdateProject({ ...project, files: [...(project.files || []), newFile] });
    };
    reader.readAsText(file);
  };

  const isGhost = project.isGhostMode;

  const ReadinessBar = ({ label, value, color }: { label: string, value: number, color: string }) => (
    <div className="space-y-2">
      <div className="flex justify-between items-end">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{label}</span>
        <span className={`text-xs font-mono font-bold ${color}`}>{value}%</span>
      </div>
      <div className="w-full h-1 bg-app-900 rounded-full overflow-hidden border border-app-700/50">
        <div 
          className={`h-full transition-all duration-1000 ${color.replace('text', 'bg')}`} 
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden transition-all duration-700 ${project.isAuditMode ? 'bg-black font-mono' : isGhost ? 'bg-[#0a0510]' : 'bg-app-900'}`}>
      <header className={`px-8 py-6 border-b backdrop-blur-sm transition-colors duration-700 ${project.isAuditMode ? 'border-red-900 bg-red-950/20' : isGhost ? 'border-ghost/30 bg-ghost/5' : 'border-app-700 bg-app-900/50'}`}>
        <div className="flex items-start justify-between">
          <div className={`${isGhost ? 'blur-sm' : ''} transition-all duration-500`}>
            <div className="flex items-center gap-3">
              <h1 className={`text-2xl font-bold tracking-tight ${project.isAuditMode ? 'text-red-500' : isGhost ? 'text-ghost forge-glow' : 'text-white'}`}>
                {project.isAuditMode ? 'RED_TEAM::' : ''}{project.name}
              </h1>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${isGhost ? 'border-ghost/40 text-ghost bg-ghost/5' : 'border-app-700 text-slate-400 bg-app-800'}`}>{project.category}</span>
            </div>
            <p className={`mt-2 text-sm max-w-2xl transition-colors ${project.isAuditMode ? 'text-red-700' : 'text-slate-400'}`}>{project.isAuditMode ? "SYSTEM VULNERABILITY EVALUATION IN PROGRESS" : project.description}</p>
          </div>
          
          <div className="flex items-center gap-2">
            <button onClick={handleExportMarkdown} title="Forge Markdown Blueprint" className="p-2 bg-app-800 border border-app-700 rounded-lg text-slate-400 hover:text-white transition-colors">
              <Download className="w-4 h-4" />
            </button>
            <button onClick={handleAudit} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase border transition-all ${project.isAuditMode ? 'bg-red-600 text-white border-red-600' : 'bg-app-800 text-red-400 border-red-900/30 hover:bg-red-950'}`}>
              {isAuditLoading ? <Refresh className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />} Forensic Audit
            </button>
            <button onClick={() => onUpdateProject({ ...project, isGhostMode: !project.isGhostMode })} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all border ${isGhost ? 'bg-ghost text-white border-ghost shadow-lg shadow-ghost/20' : 'bg-app-800 text-slate-400 border-app-700 hover:text-ghost'}`}>
              Ghost Mode <Lock className="w-4 h-4" />
            </button>
            <div className="flex bg-app-800 rounded-lg p-1 border border-app-700 ml-4 overflow-x-auto min-w-max">
                <button onClick={() => setActiveTab('board')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'board' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>BOARD</button>
                <button onClick={() => setActiveTab('swot')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'swot' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>STRATEGY</button>
                <button onClick={() => setActiveTab('finance')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'finance' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>ECONOMY</button>
                <button onClick={() => setActiveTab('market')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'market' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>INTEL</button>
                <button onClick={() => setActiveTab('files')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'files' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>KNOWLEDGE</button>
                <button onClick={() => setActiveTab('architecture')} className={`px-3 py-1.5 rounded-md text-[10px] font-bold ${activeTab === 'architecture' ? 'bg-app-700 text-white' : 'text-slate-500'}`}>DESIGN</button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden p-6 relative">
        {activeTab === 'board' && (
          <div className="flex gap-6 h-full overflow-x-auto pb-4">
            {Object.values(TaskStatus).map((status) => (
              <div key={status} className={`w-80 flex flex-col h-full rounded-xl border shrink-0 transition-colors ${isGhost ? 'bg-ghost/5 border-ghost/10' : 'bg-app-800/30 border-app-700/50'}`}>
                <div className="p-4 border-b border-app-700/50 flex justify-between items-center">
                  <span className={`font-bold text-xs uppercase tracking-widest ${isGhost ? 'text-ghost' : 'text-slate-500'}`}>{status}</span>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {(project.tasks || []).filter(t => t.status === status).map(task => (
                    <div key={task.id} className={`p-4 rounded-lg border group transition-all ${isGhost ? 'bg-app-900 border-ghost/20 hover:border-ghost' : 'bg-app-800 border-app-700 hover:border-app-accent'}`}>
                      <h3 className="text-sm font-medium text-slate-200">{task.title}</h3>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'swot' && (
           <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
              <div className="max-w-5xl mx-auto pb-32">
                 <div className="flex justify-between items-center mb-10">
                    <div>
                       <h2 className="text-xl font-bold flex items-center gap-3 text-app-ghost"> <Sparkles className="w-5 h-5" /> STRATEGIC AUDIT </h2>
                       <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest">Neural evaluation of internal and external venture factors.</p>
                    </div>
                    <button onClick={handleSWOT} disabled={isGeneratingSWOT} className="flex items-center gap-2 px-4 py-2 bg-ghost/10 border border-ghost/30 text-ghost text-xs font-bold rounded-xl uppercase hover:bg-ghost/20 transition-all">
                       {isGeneratingSWOT ? <Refresh className="w-4 h-4 animate-spin" /> : <Refresh className="w-4 h-4" />} {project.swot ? 'Recalculate Audit' : 'Initialize Strategy'}
                    </button>
                 </div>

                 {isGeneratingSWOT ? (
                    <div className="flex flex-col items-center justify-center py-20 opacity-40">
                       <Refresh className="w-12 h-12 animate-spin mb-4" />
                       <p className="text-xs font-bold uppercase tracking-widest">Synthesizing Strategic Pillars...</p>
                    </div>
                 ) : project.swot ? (
                    <div className="space-y-12">
                       {/* Launch Readiness Gauge */}
                       <div className="bg-app-900/50 border border-app-700 rounded-[3rem] p-10 grid grid-cols-1 lg:grid-cols-3 gap-12 relative overflow-hidden">
                          <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none"><Sparkles className="w-64 h-64 text-app-accent" /></div>
                          <div className="flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-app-700 pb-10 lg:pb-0 lg:pr-10">
                             <div className="relative w-40 h-40 flex items-center justify-center mb-6">
                                <svg className="w-full h-full -rotate-90">
                                   <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-app-800" />
                                   <circle cx="80" cy="80" r="70" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray={440} strokeDashoffset={440 - (440 * (project.readiness?.overall || 0)) / 100} className="text-app-accent transition-all duration-1000" />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                   <span className="text-4xl font-bold font-mono text-white">{project.readiness?.overall || 0}%</span>
                                   <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Readiness</span>
                                </div>
                             </div>
                             <h4 className="text-sm font-bold text-white uppercase tracking-tighter">Venture Forge Score</h4>
                          </div>

                          <div className="space-y-6 lg:col-span-2">
                             <h3 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-4">Readiness Metrics</h3>
                             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                                <ReadinessBar label="Technical" value={project.readiness?.technical || 0} color="text-cyan-400" />
                                <ReadinessBar label="Market" value={project.readiness?.market || 0} color="text-emerald-400" />
                                <ReadinessBar label="Finance" value={project.readiness?.financial || 0} color="text-amber-400" />
                             </div>

                             <div className="mt-8 pt-8 border-t border-app-700">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em] mb-4 flex items-center gap-2"><CheckSquare className="w-3 h-3 text-app-accent" /> The Forge Ledger (Checklist)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                                   {(project.readiness?.checklist || []).map((item, i) => (
                                      <div key={i} className="flex items-center gap-3 text-[11px] text-slate-400">
                                         <div className={`w-3 h-3 rounded border flex items-center justify-center ${item.completed ? 'bg-app-accent border-app-accent' : 'border-app-700 bg-app-900'}`}>
                                            {item.completed && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                                         </div>
                                         <span className={item.completed ? 'line-through opacity-40' : ''}>{item.task}</span>
                                      </div>
                                   ))}
                                </div>
                             </div>
                          </div>
                       </div>

                       {/* SWOT GRID */}
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-8 bg-emerald-500/5 border border-emerald-500/20 rounded-3xl relative overflow-hidden group">
                             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity"> <CheckSquare className="w-12 h-12 text-emerald-500" /> </div>
                             <h3 className="text-emerald-500 font-bold uppercase tracking-widest text-xs mb-6">Strengths</h3>
                             <ul className="space-y-4">
                                {project.swot.strengths.map((s, i) => <li key={i} className="text-sm text-slate-300 flex gap-3"><span className="text-emerald-500 font-mono">/</span>{s}</li>)}
                             </ul>
                          </div>

                          <div className="p-8 bg-red-500/5 border border-red-500/20 rounded-3xl relative overflow-hidden group">
                             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity"> <ShieldAlert className="w-12 h-12 text-red-500" /> </div>
                             <h3 className="text-red-500 font-bold uppercase tracking-widest text-xs mb-6">Weaknesses</h3>
                             <ul className="space-y-4">
                                {project.swot.weaknesses.map((w, i) => <li key={i} className="text-sm text-slate-300 flex gap-3"><span className="text-red-500 font-mono">/</span>{w}</li>)}
                             </ul>
                          </div>

                          <div className="p-8 bg-blue-500/5 border border-blue-500/20 rounded-3xl relative overflow-hidden group">
                             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity"> <Maximize2 className="w-12 h-12 text-blue-500" /> </div>
                             <h3 className="text-blue-500 font-bold uppercase tracking-widest text-xs mb-6">Opportunities</h3>
                             <ul className="space-y-4">
                                {project.swot.opportunities.map((o, i) => <li key={i} className="text-sm text-slate-300 flex gap-3"><span className="text-blue-500 font-mono">/</span>{o}</li>)}
                             </ul>
                          </div>

                          <div className="p-8 bg-amber-500/5 border border-amber-500/20 rounded-3xl relative overflow-hidden group">
                             <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity"> <ShieldAlert className="w-12 h-12 text-amber-500" /> </div>
                             <h3 className="text-amber-500 font-bold uppercase tracking-widest text-xs mb-6">Threats</h3>
                             <ul className="space-y-4">
                                {project.swot.threats.map((t, i) => <li key={i} className="text-sm text-slate-300 flex gap-3"><span className="text-amber-500 font-mono">/</span>{t}</li>)}
                             </ul>
                          </div>
                       </div>
                    </div>
                 ) : (
                    <div className="text-center py-24 bg-app-900/30 border-2 border-dashed border-app-700 rounded-[3rem]">
                       <Cpu className="w-16 h-16 text-slate-800 mx-auto mb-6" />
                       <h3 className="text-slate-400 font-bold uppercase tracking-widest text-sm">Strategic Engine Offline</h3>
                       <p className="text-xs text-slate-600 mt-2">Initialize SWOT and Readiness Assessment to map your venture's trajectory.</p>
                    </div>
                 )}
              </div>
           </div>
        )}

        {activeTab === 'files' && (
          <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
            <div className="max-w-4xl mx-auto">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className={`text-xl font-bold flex items-center gap-3 ${isGhost ? 'text-ghost' : 'text-white'}`}> <FileUp className="w-5 h-5" /> KNOWLEDGE BASE (RAG) </h2>
                  <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest">Index local files, Notion exports, or Obsidian vaults.</p>
                </div>
                <label className={`flex items-center gap-2 px-4 py-2 border text-xs font-bold rounded-xl uppercase cursor-pointer transition-all ${isGhost ? 'bg-ghost/10 border-ghost/30 text-ghost hover:bg-ghost/20' : 'bg-app-accent/10 border-app-accent/30 text-app-accent hover:bg-app-accent/20'}`}>
                  <Plus className="w-4 h-4" /> Index Artifact
                  <input type="file" className="hidden" onChange={handleFileUpload} accept=".txt,.md,.json" />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(project.files || []).map(file => (
                  <div key={file.id} className="p-6 bg-app-900/50 border border-app-700 rounded-2xl flex items-center justify-between group hover:border-app-accent transition-all">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-app-800 rounded-xl"><FileText className="w-5 h-5 text-slate-400" /></div>
                      <div>
                        <h4 className="text-sm font-bold text-white truncate w-40">{file.name}</h4>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest">{(file.size / 1024).toFixed(1)} KB • Local Cache</p>
                      </div>
                    </div>
                    <button onClick={() => onUpdateProject({...project, files: project.files.filter(f => f.id !== file.id)})} className="p-2 text-slate-600 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'market' && (
          <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
             <div className="max-w-4xl mx-auto">
               <div className="flex justify-between items-center mb-8">
                 <div>
                    <h2 className="text-xl font-bold flex items-center gap-3 text-app-ghost"> <Search className="w-5 h-5" /> MARKET INTELLIGENCE </h2>
                    <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest">Real-time competitive analysis using Google Search grounding.</p>
                 </div>
                 <button onClick={handleResearch} disabled={isResearching} className="flex items-center gap-2 px-4 py-2 bg-ghost/10 border border-ghost/30 text-ghost text-xs font-bold rounded-xl uppercase hover:bg-ghost/20 transition-all">
                   {isResearching ? <Refresh className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} {project.marketResearch ? 'Refresh Intelligence' : 'Sync Intel'}
                 </button>
               </div>

               {isResearching ? (
                 <div className="flex flex-col items-center justify-center py-20 opacity-40">
                    <Refresh className="w-12 h-12 animate-spin mb-4" />
                    <p className="text-xs font-bold uppercase tracking-widest">Neural Agent Scanning World-Wide Web...</p>
                 </div>
               ) : project.marketResearch ? (
                 <div className="space-y-8 animate-in fade-in duration-500">
                    <div className="bg-app-900/50 border border-app-700 p-8 rounded-3xl">
                       <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Strategic Summary</h3>
                       <p className="text-sm text-slate-300 leading-relaxed">{project.marketResearch.summary}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       {project.marketResearch.competitors.map((comp, idx) => (
                         <div key={idx} className="bg-app-800/50 border border-app-700 p-6 rounded-2xl">
                            <div className="flex justify-between items-start mb-4">
                               <h4 className="font-bold text-white flex items-center gap-2"> <Link2 className="w-3 h-3 text-ghost" /> {comp.name}</h4>
                               <a href={comp.url} target="_blank" className="text-[10px] text-ghost hover:underline">VISIT SITE</a>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                               <div>
                                  <p className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest mb-1">STRENGTH</p>
                                  <p className="text-[11px] text-slate-400">{comp.strength}</p>
                               </div>
                               <div>
                                  <p className="text-[10px] text-red-500 font-bold uppercase tracking-widest mb-1">WEAKNESS</p>
                                  <p className="text-[11px] text-slate-400">{comp.weakness}</p>
                               </div>
                            </div>
                         </div>
                       ))}
                    </div>

                    <div className="p-8 border-t border-app-700">
                       <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Emerging Trends</h3>
                       <div className="flex flex-wrap gap-2">
                          {project.marketResearch.trends.map((trend, i) => (
                            <span key={i} className="px-3 py-1 bg-ghost/5 border border-ghost/20 text-ghost text-[10px] font-bold rounded-full uppercase">{trend}</span>
                          ))}
                       </div>
                    </div>
                 </div>
               ) : (
                 <div className="text-center py-20 bg-app-900/20 border border-dashed border-app-700 rounded-3xl">
                    <Bot className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                    <p className="text-sm text-slate-500">No market research data available. Initializing your Agent...</p>
                 </div>
               )}
             </div>
          </div>
        )}

        {activeTab === 'finance' && (
            <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
                <div className="max-w-4xl mx-auto">
                    <div className="flex justify-between items-center mb-8">
                      <h2 className="text-xl font-bold flex items-center gap-3 text-amber-400"> <Briefcase className="w-5 h-5" /> VENTURE ECONOMY SIMULATOR </h2>
                      <button onClick={handleCreateDeck} disabled={isGeneratingDeck} className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-bold rounded-xl uppercase hover:bg-emerald-500/20 transition-all">
                        {isGeneratingDeck ? <Refresh className="w-4 h-4 animate-spin" /> : <Maximize2 className="w-4 h-4" />} Generate Pitch Deck
                      </button>
                    </div>

                    <div className={`grid grid-cols-1 md:grid-cols-2 gap-8 mb-12 ${isGhost ? 'blur-md hover:blur-none transition-all duration-700' : ''}`}>
                        <div className="bg-app-900/50 p-8 rounded-3xl border border-app-700 shadow-xl">
                            <p className="text-[10px] font-bold text-slate-500 uppercase mb-6 tracking-widest">Burn Rate Dynamics</p>
                            <div className="h-64 chart-glow">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={burnData}>
                                        <defs>
                                          <linearGradient id="colorBurn" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                                          </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                                        <XAxis dataKey="name" stroke="#64748b" fontSize={10} axisLine={false} tickLine={false} />
                                        <YAxis stroke="#64748b" fontSize={10} axisLine={false} tickLine={false} />
                                        <Tooltip 
                                            contentStyle={{ backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: '8px', fontSize: '10px' }}
                                            itemStyle={{ color: '#10b981' }}
                                        />
                                        <Area type="monotone" dataKey="burn" stroke="#10b981" fillOpacity={1} fill="url(#colorBurn)" strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="bg-app-900/50 p-8 rounded-3xl border border-app-700 shadow-xl flex flex-col gap-6">
                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Growth Sliders</p>
                            
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-medium text-slate-300">Target User Base (MAU)</span>
                                    <span className="text-xs font-mono text-emerald-400">{project.financials?.userBase?.toLocaleString() || 0}</span>
                                </div>
                                <input 
                                    type="range" min="0" max="100000" step="1000" 
                                    value={project.financials?.userBase || 0} 
                                    onChange={(e) => onUpdateProject({ ...project, financials: { ...project.financials!, userBase: parseInt(e.target.value) } })}
                                    className="w-full h-1.5 bg-app-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                />
                            </div>

                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-medium text-slate-300">Infrastructure Intensity</span>
                                    <span className="text-xs font-mono text-amber-400">{project.financials?.infrastructureCost || 500} pts</span>
                                </div>
                                <input 
                                    type="range" min="100" max="5000" step="100" 
                                    value={project.financials?.infrastructureCost || 500} 
                                    onChange={(e) => onUpdateProject({ ...project, financials: { ...project.financials!, infrastructureCost: parseInt(e.target.value) } })}
                                    className="w-full h-1.5 bg-app-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                                />
                            </div>

                            <div className="mt-auto p-4 bg-app-800/50 border border-app-700 rounded-2xl">
                                <p className="text-[10px] text-slate-500 font-bold uppercase mb-2">AI Forecast Suggestion</p>
                                <p className="text-[11px] text-slate-300 italic leading-relaxed">
                                    "Increasing MAU to 50k requires shifting to Serverless SQL to mitigate the 24% spike in fixed compute burn."
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}

        {activeTab === 'architecture' && (
            <div className="h-full bg-app-800/30 rounded-xl border border-app-700 p-8 overflow-y-auto">
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-xl font-bold mb-6 flex items-center gap-3 text-cyan-400"> <Cpu className="w-5 h-5" /> SYSTEM ARCHITECTURE </h2>
                    <div className="mermaid bg-app-900/50 p-10 rounded-2xl border border-app-700 shadow-inner flex justify-center overflow-x-auto">
                        {project.architecture || "graph TD\nA[Client] --> B[Server]"}
                    </div>
                </div>
            </div>
        )}

        {activeTab === 'audit' && (
            <div className="h-full bg-black rounded-xl border border-red-900/50 p-8 overflow-y-auto font-mono text-red-500">
               {isAuditLoading ? (
                 <div className="flex flex-col items-center justify-center h-full gap-4">
                    <div className="w-16 h-16 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                    <p className="animate-pulse">PENETRATING NEURAL BLUEPRINT...</p>
                 </div>
               ) : (
                 <div className="max-w-4xl mx-auto whitespace-pre-wrap leading-relaxed text-sm">
                    <div className="mb-8 border-b border-red-900 pb-4 flex justify-between items-center">
                        <h2 className="text-xl font-bold uppercase">:: SYSTEM_FORENSIC_AUDIT_LOG ::</h2>
                        <button onClick={() => setActiveTab('board')} className="text-xs hover:underline hover:text-white transition-colors">[CLOSE_TERMINAL]</button>
                    </div>
                    {auditReport || "Awaiting scan sequence..."}
                    <span className="terminal-cursor"></span>
                 </div>
               )}
            </div>
        )}
      </main>
    </div>
  );
};
