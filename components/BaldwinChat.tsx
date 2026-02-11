
import React, { useState, useEffect, useRef } from 'react';
// Added missing Link2 and Refresh imports to resolve errors on lines 117 and 125
import { Bot, Link2, Refresh, Paperclip } from './ui/Icons';
import { ChatMessage, AgentPersona, Project, ModelDeployment } from '../types';
import { generateResponse } from '../services/geminiService';
import { chatWithOllama } from '../services/ollamaService';

interface AssistantChatProps {
  activeProject?: Project;
  allProjects?: Project[];
  deployments: ModelDeployment[];
  onSelectDeployment: (id: string) => void;
  onUsageUpdate?: (usage: any) => void;
}

export const BaldwinChat: React.FC<AssistantChatProps> = ({ 
  activeProject, 
  allProjects = [], 
  deployments,
  onSelectDeployment,
  onUsageUpdate 
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [persona, setPersona] = useState<AgentPersona>(AgentPersona.MANAGER);
  const [webSearch, setWebSearch] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatFileInputRef = useRef<HTMLInputElement>(null);

  const activeDep = deployments.find(d => d.isActive) || deployments[0];

  useEffect(() => {
    const welcomeText = activeProject 
      ? `Silo [${activeProject.name}] initialized. Knowledge artifacts: [${activeProject.files?.length || 0}]. Neural link: [${activeDep.name}].`
      : `Master OS Orchestrator Online. Link: [${activeDep.name}].`;
    
    setMessages([{ id: 'welcome', role: 'model', text: welcomeText, timestamp: Date.now(), persona: activeProject ? AgentPersona.MANAGER : AgentPersona.MASTER_OS }]);
  }, [activeProject?.id, activeDep.id]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isThinking) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      // Local RAG Context Injection
      let knowledgeContext = "";
      if (activeProject?.files?.length) {
        knowledgeContext = "\nPROJECT KNOWLEDGE ARTIFACTS:\n" + activeProject.files.map(f => `FILE: ${f.name}\nCONTENT: ${f.content.slice(0, 500)}...`).join('\n---\n');
      }

      let contextualPrompt = activeProject 
        ? `CONTEXT: ${activeProject.name}. Architecture: ${activeProject.architecture}. ${knowledgeContext}` 
        : `ECOSYSTEM: ${allProjects.map(p => p.name).join(', ')}`;

      if (activeDep.type === 'gemini-cloud') {
        const response = await generateResponse(messages, userMsg.text, persona, contextualPrompt, webSearch);
        setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', text: response.text, sources: response.sources, persona: persona, timestamp: Date.now() }]);
        if (onUsageUpdate) onUsageUpdate(response.usage);
      } else {
        const responseId = (Date.now() + 1).toString();
        setMessages(prev => [...prev, { id: responseId, role: 'model', text: "", persona: persona, timestamp: Date.now() }]);
        let accumulatedText = "";
        const contextMessages = messages.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text }));
        contextMessages.push({ role: 'user', content: `${userMsg.text}\n\n${contextualPrompt}` });
        
        await chatWithOllama(activeDep.baseUrl || 'http://localhost:11434', activeDep.modelId, contextMessages, (chunk) => {
            accumulatedText += chunk;
            setMessages(prev => prev.map(m => m.id === responseId ? { ...m, text: accumulatedText } : m));
        });
      }
    } catch (err) {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'model', text: "Critical neural disconnection. Node fallback initiated.", timestamp: Date.now() }]);
    } finally { setIsThinking(false); }
  };

  const handleChatFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
     const file = e.target.files?.[0];
     if (!file) return;
     setInput(prev => `${prev}\n[Attached File: ${file.name}] `);
     // Note: Real file content injection would happen in handleSend via local state if needed
  };

  return (
    <div className="flex flex-col h-full text-sm w-full bg-app-900 shadow-2xl z-10">
      <div className="p-3 border-b bg-app-800 border-app-700 flex flex-col gap-2">
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono font-bold text-app-accent">
              <Bot className="w-4 h-4" /> {activeProject ? 'Venture Agent' : 'Master OS'}
            </div>
            <select 
              value={activeDep.id} 
              onChange={(e) => onSelectDeployment(e.target.value)}
              className="bg-app-900 border border-app-700 text-[10px] rounded px-2 py-0.5 text-slate-300 focus:outline-none focus:border-app-accent"
            >
              {deployments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
        </div>
        <div className="flex gap-2">
            <select value={persona} onChange={(e) => setPersona(e.target.value as AgentPersona)} className="flex-1 bg-app-900 border border-app-700 text-[10px] rounded px-2 py-1 text-slate-300 font-bold uppercase tracking-widest">
                <option value={AgentPersona.MANAGER}>Manager</option>
                <option value={AgentPersona.CLOUD_ARCHITECT}>Architect</option>
                <option value={AgentPersona.SECOPS}>SecOps</option>
                <option value={AgentPersona.DEVELOPER}>Dev</option>
            </select>
            {activeDep.type === 'gemini-cloud' && (
              <button onClick={() => setWebSearch(!webSearch)} className={`px-2 py-1 rounded border text-[9px] font-bold transition-all ${webSearch ? 'bg-emerald-500 text-white border-emerald-500 shadow-lg shadow-emerald-500/20' : 'bg-app-900 border-app-700 text-slate-500 hover:text-slate-300'}`}>SEARCH</button>
            )}
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`p-3 rounded-xl text-sm leading-relaxed ${msg.role === 'user' ? 'bg-app-accent/10 border border-app-accent/30 text-white' : 'bg-app-800/50 border border-app-700 text-slate-300 shadow-sm'}`}>
              {msg.text}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 pt-2 border-t border-app-700/50">
                  {msg.sources.map((s, i) => <a key={i} href={s.uri} target="_blank" className="text-[9px] text-app-accent hover:underline flex items-center gap-1"><Link2 className="w-2 h-2" />{s.title}</a>)}
                </div>
              )}
            </div>
          </div>
        ))}
        {isThinking && (
          <div className="flex items-center gap-2 text-[10px] text-app-accent font-bold uppercase tracking-widest animate-pulse p-2">
            <Refresh className="w-3 h-3 animate-spin" /> Neural processing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t bg-app-800 border-app-700 relative">
          <textarea 
            value={input} 
            onChange={(e) => setInput(e.target.value)} 
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())} 
            placeholder="Forge a command..." 
            className="w-full bg-app-900 border border-app-700 rounded-xl px-3 pl-10 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-app-accent resize-none h-16 transition-all placeholder:text-slate-700" 
          />
          <button 
            onClick={() => chatFileInputRef.current?.click()}
            className="absolute left-5 bottom-8 text-slate-600 hover:text-app-accent transition-colors"
            title="Attach knowledge"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input type="file" ref={chatFileInputRef} className="hidden" onChange={handleChatFileUpload} />
      </div>
    </div>
  );
};
