
import React, { useState, useEffect, useRef } from 'react';
import { Project, AgentPersona, ChatMessage } from '../types';
import { Bot, Terminal, ShieldAlert, Cpu, Send, Refresh, Sparkles } from './ui/Icons';
import { generateResponse } from '../services/geminiService';

interface WarRoomProps {
  project: Project;
}

export const WarRoom: React.FC<WarRoomProps> = ({ project }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [topic, setTopic] = useState('');
  const [activePersona, setActivePersona] = useState<AgentPersona | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleStartDebate = async () => {
    if (!topic.trim()) return;
    
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: `CHALLENGE: ${topic}`, timestamp: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setTopic('');

    const personas = [AgentPersona.MANAGER, AgentPersona.CLOUD_ARCHITECT, AgentPersona.SECOPS];
    
    for (const persona of personas) {
      setActivePersona(persona);
      try {
        const response = await generateResponse(
          messages, 
          `${topic}. You are in a "War Room" debate. React to the project context and other agents if they have spoken.`, 
          persona, 
          `Project: ${project.name}. Architecture: ${project.architecture}. Docs: ${project.docs}`
        );
        
        setMessages(prev => [...prev, {
          id: `${Date.now()}-${persona}`,
          role: 'model',
          text: response.text,
          persona: persona,
          timestamp: Date.now()
        }]);
        // Delay to simulate human-like debate pace
        await new Promise(r => setTimeout(r, 1000));
      } catch (err) {
        console.error("Agent debate step failed", persona);
      }
    }
    setActivePersona(null);
  };

  const getPersonaStyles = (p?: AgentPersona) => {
    switch(p) {
      case AgentPersona.MANAGER: return { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' };
      case AgentPersona.CLOUD_ARCHITECT: return { color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30' };
      case AgentPersona.SECOPS: return { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30' };
      default: return { color: 'text-slate-400', bg: 'bg-app-800', border: 'border-app-700' };
    }
  };

  const getPersonaIcon = (p?: AgentPersona) => {
    switch(p) {
      case AgentPersona.MANAGER: return <Bot className="w-5 h-5" />;
      case AgentPersona.CLOUD_ARCHITECT: return <Cpu className="w-5 h-5" />;
      case AgentPersona.SECOPS: return <ShieldAlert className="w-5 h-5" />;
      default: return <Terminal className="w-5 h-5" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-app-900 overflow-hidden relative">
      <div className="absolute inset-0 opacity-5 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500 via-transparent to-transparent"></div>
      </div>

      <div className="p-8 border-b border-app-700 bg-app-800/50 backdrop-blur-md flex justify-between items-center z-10">
        <div>
          <h2 className="text-xl font-bold uppercase tracking-tighter flex items-center gap-3">
            <Sparkles className="text-emerald-400" /> Neural War Room
          </h2>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mt-1">Multi-Agent Strategic Synthesis</p>
        </div>
        <div className="flex gap-4">
           { [AgentPersona.MANAGER, AgentPersona.CLOUD_ARCHITECT, AgentPersona.SECOPS].map(p => (
             <div key={p} className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${activePersona === p ? 'bg-app-accent text-white scale-110' : 'bg-app-800 border-app-700 text-slate-500 opacity-50'}`}>
                {getPersonaIcon(p)}
                <span className="text-[10px] font-bold uppercase">{p}</span>
             </div>
           ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-8 z-10">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-20 px-10">
            <Cpu className="w-20 h-20 mb-6" />
            <h3 className="text-2xl font-bold uppercase">Initialize Strategic Debate</h3>
            <p className="text-sm max-w-md mt-4 leading-relaxed">Present a complex architectural or business dilemma to invoke a parallel consensus session between your AI project council.</p>
          </div>
        )}
        {messages.map((m) => {
          const styles = getPersonaStyles(m.persona);
          return (
            <div key={m.id} className={`flex flex-col gap-3 ${m.role === 'user' ? 'items-end' : 'items-start animate-in slide-in-from-bottom-4 duration-500'}`}>
              {m.persona && (
                <div className={`flex items-center gap-2 mb-1 px-3 py-1 rounded-full border ${styles.bg} ${styles.border}`}>
                  <span className={styles.color}>{getPersonaIcon(m.persona)}</span>
                  <span className={`text-[9px] font-bold uppercase tracking-widest ${styles.color}`}>{m.persona}</span>
                </div>
              )}
              <div className={`p-5 rounded-2xl text-sm leading-relaxed max-w-[85%] shadow-2xl ${m.role === 'user' ? 'bg-app-accent/10 border border-app-accent/30 text-white' : 'bg-app-800/80 border border-app-700 text-slate-200 backdrop-blur-sm'}`}>
                {m.text}
              </div>
            </div>
          );
        })}
        {activePersona && (
          <div className="flex items-center gap-4 animate-pulse">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${getPersonaStyles(activePersona).bg} ${getPersonaStyles(activePersona).border}`}>
                <Refresh className="w-4 h-4 animate-spin" />
            </div>
            <span className="text-[10px] font-bold text-app-accent uppercase tracking-widest">Agent {activePersona} is synthesizing...</span>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <div className="p-8 border-t border-app-700 bg-app-800/30 backdrop-blur-xl z-10">
        <div className="max-w-4xl mx-auto relative group">
          <textarea 
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={!!activePersona}
            placeholder="Pose the next project challenge..."
            className="w-full bg-app-900 border border-app-700 rounded-[2rem] p-6 pr-20 text-sm focus:outline-none focus:border-app-accent transition-all h-28 resize-none shadow-2xl placeholder:text-slate-700"
          />
          <button 
            onClick={handleStartDebate}
            disabled={!!activePersona || !topic.trim()}
            className="absolute bottom-6 right-6 w-12 h-12 bg-app-accent rounded-2xl hover:scale-105 transition-all disabled:opacity-30 disabled:scale-100 flex items-center justify-center shadow-xl shadow-app-accent/20"
          >
            <Send className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
};
