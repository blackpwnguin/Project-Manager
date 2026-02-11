
import React from 'react';
import { Briefcase, Download, ShieldAlert } from './ui/Icons';
import { UsageStats, Project } from '../types';

/* Fix: Define proper interface for SettingsView props to correctly structure usageStats and projects */
interface SettingsViewProps {
  usageStats: UsageStats;
  projects: Project[];
}

export const SettingsView: React.FC<SettingsViewProps> = ({ usageStats, projects }) => {
  const estimatedCost = (
    (usageStats.promptTokens / 1000000) * 0.10 + 
    (usageStats.candidatesTokens / 1000000) * 0.40
  ).toFixed(6);

  const exportData = () => {
    const dataStr = JSON.stringify({
      projects,
      usageStats,
      exportDate: new Date().toISOString(),
      version: "2.0.0"
    }, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `ventureforge-blueprint-${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-app-900 overflow-hidden">
      <header className="px-8 py-10 border-b border-app-700 bg-app-900/50 backdrop-blur-sm">
        <h1 className="text-3xl font-bold text-white tracking-tighter uppercase forge-glow">Settings</h1>
        <p className="mt-2 text-slate-400 font-mono text-xs">Manage your neural workspace and audit infrastructure consumption.</p>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-8 pb-20">
           {/* Data Portability Section */}
           <div className="bg-app-800/50 rounded-3xl p-10 border border-app-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-app-ghost"></div>
              <div className="flex justify-between items-start mb-8">
                 <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-3">
                       <Download className="w-6 h-6 text-app-ghost" /> DATA PORTABILITY
                    </h3>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-2">Local-First backup of your neural workspace.</p>
                 </div>
              </div>
              <p className="text-sm text-slate-400 mb-8 leading-relaxed">
                If your cloud synchronization is offline, you can export your entire workspace silo as a 
                structured JSON blueprint. This includes all project docs, task histories, and financial models.
              </p>
              <button 
                onClick={exportData}
                className="w-full flex items-center justify-center gap-3 bg-app-900 border border-app-700 hover:border-app-ghost text-slate-300 py-4 rounded-2xl font-bold text-xs transition-all group"
              >
                <Download className="w-4 h-4 group-hover:text-app-ghost transition-colors" /> 
                DOWNLOAD NEURAL BLUEPRINT (.JSON)
              </button>
           </div>

           <div className="bg-app-800/50 rounded-3xl p-10 border border-app-700 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500"></div>
              <div className="flex justify-between items-start mb-12">
                 <div>
                    <h3 className="text-lg font-bold text-white flex items-center gap-3">
                       <Briefcase className="w-6 h-6 text-emerald-400" /> CLOUD EQUITY BURN
                    </h3>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-2">Real-time projection based on token throughput.</p>
                 </div>
                 <div className="text-right">
                    <span className="text-5xl font-mono font-bold text-emerald-400">${estimatedCost}</span>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-3">Estimated Cumulative (USD)</p>
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
                 <div className="bg-app-900/50 p-6 rounded-2xl border border-app-700">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest">Inbound Neural</p>
                    <p className="text-2xl font-mono text-white">{(usageStats.promptTokens / 1000).toFixed(2)}k</p>
                    <p className="text-[9px] text-slate-500 mt-1 uppercase">Tokens Processed</p>
                 </div>
                 <div className="bg-app-900/50 p-6 rounded-2xl border border-app-700">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest">Outbound Neural</p>
                    <p className="text-2xl font-mono text-white">{(usageStats.candidatesTokens / 1000).toFixed(2)}k</p>
                    <p className="text-[9px] text-slate-500 mt-1 uppercase">Tokens Generated</p>
                 </div>
                 <div className="bg-app-900/50 p-6 rounded-2xl border border-app-700">
                    <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest">Compute Cycles</p>
                    <p className="text-2xl font-mono text-white">{usageStats.totalCalls}</p>
                    <p className="text-[9px] text-slate-500 mt-1 uppercase">API Requests</p>
                 </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4">
                 <a href="https://console.cloud.google.com/billing" target="_blank" className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-4 rounded-2xl font-bold text-xs text-center transition-all shadow-xl shadow-emerald-900/20">ACCESS GCP BILLING CONSOLE</a>
                 <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="flex-1 bg-app-900 border border-app-700 text-slate-300 py-4 rounded-2xl font-bold text-xs text-center transition-all hover:border-emerald-500">VIEW PRICING SCHEMAS</a>
              </div>
           </div>

           <div className="p-8 bg-app-800/20 border border-app-700 rounded-3xl">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Audit Transparency</h4>
              <p className="text-xs text-slate-400 leading-relaxed">Financial estimates are calculated locally using the standard Gemini-3 rates ($0.075/1M input, $0.30/1M output). This data is stored in your private browser cache and is never transmitted to external servers. Final charges are determined by your provider's native billing system.</p>
           </div>
        </div>
      </div>
    </div>
  );
};
