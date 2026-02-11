
import React, { useState, useEffect } from 'react';
import { Server, Cloud, Cpu, Plus, Trash2, ShieldAlert, Sparkles, Wifi, Refresh, Download, CheckSquare } from './ui/Icons';
import { ModelDeployment, ProviderType } from '../types';
import { getModels, checkConnection, pullModel, OllamaModel } from '../services/ollamaService';

interface InfrastructureViewProps {
  deployments: ModelDeployment[];
  onUpdateDeployments: (deps: ModelDeployment[]) => void;
  onSelectKey: () => void;
  hasApiKey: boolean;
}

export const InfrastructureView: React.FC<InfrastructureViewProps> = ({ 
  deployments, 
  onUpdateDeployments,
  onSelectKey,
  hasApiKey
}) => {
  const [newDep, setNewDep] = useState<Partial<ModelDeployment>>({ 
    type: 'gemini-cloud', 
    modelId: 'gemini-3-flash-preview', 
    name: 'Primary Node' 
  });

  const [localModels, setLocalModels] = useState<OllamaModel[]>([]);
  const [isCheckingLocal, setIsCheckingLocal] = useState(false);
  const [pullTag, setPullTag] = useState('');
  const [pullProgress, setPullProgress] = useState<{ status: string, percent?: number } | null>(null);

  const activeOllama = (deployments || []).find(d => d.type === 'ollama-local');

  useEffect(() => {
    refreshLocalModels();
  }, [activeOllama?.baseUrl]);

  const refreshLocalModels = async () => {
    if (!activeOllama?.baseUrl) return;
    setIsCheckingLocal(true);
    const models = await getModels(activeOllama.baseUrl);
    setLocalModels(models);
    setIsCheckingLocal(false);
  };

  const handlePullModel = async () => {
    if (!activeOllama?.baseUrl || !pullTag) return;
    setPullProgress({ status: 'Initializing...' });
    await pullModel(activeOllama.baseUrl, pullTag, (status, percent) => {
      setPullProgress({ status, percent });
      if (status === 'success') {
        setTimeout(() => {
          setPullProgress(null);
          setPullTag('');
          refreshLocalModels();
        }, 2000);
      }
    });
  };

  const addDeployment = () => {
    if (!newDep.name || !newDep.modelId) return;
    const dep: ModelDeployment = {
      id: `dep-${Date.now()}`,
      name: newDep.name,
      type: newDep.type as ProviderType,
      modelId: newDep.modelId,
      baseUrl: newDep.baseUrl,
      apiKey: newDep.apiKey,
      isActive: (deployments || []).length === 0
    };
    onUpdateDeployments([...(deployments || []), dep]);
  };

  const deleteDeployment = (id: string) => {
    onUpdateDeployments((deployments || []).filter(d => d.id !== id));
  };

  const useLocalModel = (modelName: string) => {
    setNewDep({
      ...newDep,
      type: 'ollama-local',
      modelId: modelName,
      name: `Local ${modelName.split(':')[0]}`,
      baseUrl: activeOllama?.baseUrl || 'http://localhost:11434'
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-app-900 overflow-hidden">
      <header className="px-8 py-10 border-b border-app-700 bg-app-900/50 backdrop-blur-sm">
        <h1 className="text-3xl font-bold text-white tracking-tighter uppercase forge-glow">Neural <span className="text-app-accent">Hub</span></h1>
        <p className="mt-2 text-slate-400 font-mono text-xs">Register computational nodes and manage local intelligence registries.</p>
      </header>

      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-12 pb-20">
          
          {/* Active Fleet */}
          <section>
            <div className="flex items-center justify-between mb-6">
               <div className="flex items-center gap-3">
                  <Wifi className="w-5 h-5 text-emerald-500" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-widest">Active Fleet</h2>
               </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {(deployments || []).map(dep => (
                <div key={dep.id} className={`group p-8 rounded-3xl border transition-all ${dep.isActive ? 'bg-app-accent/5 border-app-accent/40 shadow-2xl shadow-app-accent/5' : 'bg-app-800/30 border-app-700 hover:border-slate-600'}`}>
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-2xl ${dep.type === 'gemini-cloud' ? 'bg-emerald-500/10' : dep.type === 'ollama-local' ? 'bg-blue-500/10' : 'bg-purple-500/10'}`}>
                        {dep.type === 'gemini-cloud' ? <Cloud className="w-6 h-6 text-emerald-400" /> : <Server className="w-6 h-6 text-blue-400" />}
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-lg">{dep.name}</h3>
                        <div className="flex items-center gap-2">
                           <span className={`w-2 h-2 rounded-full ${dep.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'}`}></span>
                           <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">
                             {dep.type === 'gemini-cloud' ? 'Google Gemini' : dep.type === 'ollama-local' ? 'Ollama' : 'Custom'} • {dep.modelId}
                           </p>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                       {dep.type === 'gemini-cloud' && !hasApiKey && (
                         <button onClick={onSelectKey} className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/30 text-amber-500 text-[9px] font-bold rounded-lg uppercase hover:bg-amber-500/20 transition-all">Connect Key</button>
                       )}
                       <button onClick={() => deleteDeployment(dep.id)} className="p-2 text-slate-600 hover:text-red-400 transition-colors"> <Trash2 className="w-4 h-4" /> </button>
                    </div>
                  </div>
                  
                  {dep.baseUrl && (
                    <div className="mt-4 p-3 bg-app-900/50 rounded-xl border border-app-700/50">
                       <p className="text-[9px] font-mono text-slate-500 truncate">{dep.baseUrl}</p>
                    </div>
                  )}

                  <div className="mt-6 flex justify-between items-center">
                     <button onClick={() => onUpdateDeployments(deployments.map(d => ({...d, isActive: d.id === dep.id})))} className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${dep.isActive ? 'bg-app-accent text-white' : 'bg-app-800 text-slate-400 hover:text-white border border-app-700'}`}>
                        {dep.isActive ? 'Link Active' : 'Activate Node'}
                     </button>
                     {dep.isActive && <Sparkles className="w-4 h-4 text-app-accent opacity-50" />}
                  </div>
                </div>
              ))}

              {(deployments || []).length === 0 && (
                <div className="col-span-full py-20 border-2 border-dashed border-app-700 rounded-3xl flex flex-col items-center justify-center text-slate-500">
                   <Cpu className="w-12 h-12 mb-4 opacity-20" />
                   <p className="text-sm font-medium">No computational nodes registered.</p>
                </div>
              )}
            </div>
          </section>

          {/* Local Model Manager */}
          <section className="animate-in fade-in slide-in-from-bottom-4 duration-700">
             <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Server className="w-5 h-5 text-blue-400" />
                  <h2 className="text-sm font-bold text-white uppercase tracking-widest">Local Node Registry</h2>
                </div>
                {activeOllama && (
                  <button onClick={refreshLocalModels} className={`flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase hover:text-white transition-colors ${isCheckingLocal ? 'animate-spin' : ''}`}>
                    <Refresh className="w-3 h-3" /> Refresh
                  </button>
                )}
             </div>

             <div className="bg-app-800/50 rounded-3xl border border-app-700 overflow-hidden shadow-2xl">
                {!activeOllama ? (
                  <div className="p-12 text-center">
                    <p className="text-sm text-slate-500 mb-4">Connect an Ollama Node to manage local models.</p>
                    <button 
                      onClick={() => setNewDep({ type: 'ollama-local', baseUrl: 'http://localhost:11434', name: 'Local Ollama', modelId: 'llama3' })}
                      className="px-6 py-2 bg-blue-600/20 border border-blue-600/40 text-blue-400 text-[10px] font-bold rounded-xl uppercase hover:bg-blue-600/30 transition-all"
                    >
                      Initialize Ollama Node
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-app-700">
                    {/* Pull New Model */}
                    <div className="p-8 bg-app-900/30">
                       <div className="max-w-xl">
                          <h3 className="text-xs font-bold text-white uppercase tracking-widest mb-4 flex items-center gap-2">
                             <Download className="w-4 h-4 text-app-accent" /> Pull from Ollama Registry
                          </h3>
                          <div className="flex gap-2">
                             <input 
                               value={pullTag} 
                               onChange={e => setPullTag(e.target.value)}
                               placeholder="e.g. llama3, mistral, codellama..." 
                               className="flex-1 bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-white focus:border-app-accent outline-none" 
                             />
                             <button 
                               onClick={handlePullModel}
                               disabled={!pullTag || !!pullProgress}
                               className="px-6 bg-app-accent hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-[10px] rounded-xl uppercase transition-all"
                             >
                               {pullProgress ? 'Downloading...' : 'Pull Model'}
                             </button>
                          </div>
                          {pullProgress && (
                            <div className="mt-4 animate-in fade-in slide-in-from-top-2">
                               <div className="flex justify-between text-[10px] text-slate-400 mb-2 uppercase font-bold tracking-widest">
                                  <span>{pullProgress.status}</span>
                                  {pullProgress.percent !== undefined && <span>{pullProgress.percent}%</span>}
                               </div>
                               <div className="w-full h-1.5 bg-app-900 rounded-full overflow-hidden border border-app-700">
                                  <div className="h-full bg-app-accent transition-all duration-300" style={{ width: `${pullProgress.percent || 0}%` }}></div>
                               </div>
                            </div>
                          )}
                          <p className="mt-4 text-[10px] text-slate-500">
                            Search for models on <a href="https://ollama.com/library" target="_blank" className="text-blue-400 hover:underline">Ollama Library</a> or use Hugging Face tags supported by Ollama.
                          </p>
                       </div>
                    </div>

                    {/* Installed Models */}
                    <div className="p-8">
                       <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Installed on Node</h3>
                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {localModels.map(model => (
                            <div key={model.name} className="p-5 bg-app-900/50 border border-app-700 rounded-2xl flex flex-col group hover:border-blue-500/50 transition-all">
                               <div className="flex justify-between items-start mb-3">
                                  <h4 className="font-bold text-white text-sm truncate pr-2">{model.name}</h4>
                                  <div className="p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                                     <CheckSquare className="w-3 h-3 text-blue-400" />
                                  </div>
                               </div>
                               <div className="flex-1 space-y-1 mb-4">
                                  <p className="text-[10px] font-mono text-slate-500 uppercase">Size: {(model.size / (1024 * 1024 * 1024)).toFixed(2)} GB</p>
                                  <p className="text-[10px] font-mono text-slate-500 uppercase">Modified: {new Date(model.modified_at).toLocaleDateString()}</p>
                               </div>
                               <button 
                                 onClick={() => useLocalModel(model.name)}
                                 className="w-full py-2 bg-app-800 border border-app-700 text-[9px] font-bold text-slate-400 rounded-xl uppercase hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-all"
                               >
                                 Deploy as Node
                               </button>
                            </div>
                          ))}
                          {localModels.length === 0 && !isCheckingLocal && (
                            <div className="col-span-full py-10 text-center text-slate-500 border border-dashed border-app-700 rounded-2xl">
                               <p className="text-xs">No models found in this Ollama instance.</p>
                            </div>
                          )}
                          {isCheckingLocal && (
                            <div className="col-span-full py-10 text-center text-slate-500">
                               <Refresh className="w-6 h-6 animate-spin mx-auto mb-2 opacity-20" />
                               <p className="text-xs uppercase tracking-widest font-bold">Scanning Node...</p>
                            </div>
                          )}
                       </div>
                    </div>
                  </div>
                )}
             </div>
          </section>

          {/* Node Factory */}
          <section>
            <div className="flex items-center gap-3 mb-6">
               <Plus className="w-5 h-5 text-app-accent" />
               <h2 className="text-sm font-bold text-white uppercase tracking-widest">Register New Connection</h2>
            </div>
            
            <div className="bg-app-800/50 rounded-3xl p-8 border border-app-700 shadow-2xl">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Label</label>
                  <input placeholder="e.g. Gemini-Production" value={newDep.name} onChange={e => setNewDep({...newDep, name: e.target.value})} className="w-full bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-white focus:border-app-accent outline-none" />
                </div>
                
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Neural Provider</label>
                  <select value={newDep.type} onChange={e => setNewDep({...newDep, type: e.target.value as ProviderType})} className="w-full bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-white focus:border-app-accent outline-none">
                    <option value="gemini-cloud">Google Gemini</option>
                    <option value="ollama-local">Ollama Local</option>
                    <option value="custom-openai">Custom Endpoint</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Model ID</label>
                  <input placeholder="e.g. llama3.1" value={newDep.modelId} onChange={e => setNewDep({...newDep, modelId: e.target.value})} className="w-full bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-white focus:border-app-accent outline-none" />
                </div>

                <div className="flex items-end">
                  <button onClick={addDeployment} className="w-full h-[46px] bg-app-accent hover:bg-emerald-600 text-white font-bold text-[11px] rounded-xl uppercase shadow-lg shadow-app-accent/10 transition-all">Establish Link</button>
                </div>
              </div>

              {newDep.type !== 'gemini-cloud' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 animate-in slide-in-from-top-2 duration-300">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Node Endpoint</label>
                    <input placeholder="http://..." value={newDep.baseUrl} onChange={e => setNewDep({...newDep, baseUrl: e.target.value})} className="w-full bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-emerald-400 font-mono" />
                  </div>
                  {newDep.type === 'custom-openai' && (
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Access Key</label>
                      <input type="password" placeholder="Key required..." value={newDep.apiKey} onChange={e => setNewDep({...newDep, apiKey: e.target.value})} className="w-full bg-app-900 border border-app-700 rounded-xl px-4 py-3 text-xs text-white" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          <div className="bg-app-800/20 rounded-3xl p-8 border border-app-700 flex flex-col md:flex-row items-center gap-6">
             <ShieldAlert className="w-10 h-10 text-ghost opacity-40 shrink-0" />
             <div className="flex-1">
                <h4 className="text-sm font-bold text-white mb-1 uppercase tracking-widest">Neural Security Notice</h4>
                <p className="text-xs text-slate-400 leading-relaxed">VentureForge operates on a decentralized model linkage system. Google Gemini keys are managed via the browser's secure picker and are never stored in plain text. Local and Custom node credentials remain within your browser's persistent session storage.</p>
             </div>
          </div>

        </div>
      </div>
    </div>
  );
};
