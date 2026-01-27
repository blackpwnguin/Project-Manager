import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, Cpu, Cloud, Terminal, Search } from './ui/Icons';
import { ChatMessage, AgentPersona, Project, AIModelMode } from '../types';
import { generateResponse, planTaskFromInput } from '../services/geminiService';

interface AssistantChatProps {
  activeProject?: Project;
  onAddTask?: (task: any) => void;
}

// Renamed internally to reflect new branding
export const BaldwinChat: React.FC<AssistantChatProps> = ({ activeProject, onAddTask }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: "System Online. I am your Project Assistant. \n\nI can help plan Azure architectures, run security scenarios, or manage your personal tasks. How can I assist?",
      timestamp: Date.now(),
      persona: AgentPersona.MANAGER
    }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [persona, setPersona] = useState<AgentPersona>(AgentPersona.MANAGER);
  const [mode, setMode] = useState<AIModelMode>('cloud'); // Default to Cloud
  const [webSearch, setWebSearch] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isThinking) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: input,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      // Check for quick commands
      if (input.toLowerCase().startsWith('/task') && onAddTask && activeProject) {
         // Use AI to extract task JSON
         const taskData = await planTaskFromInput(input.replace('/task', ''), `Project: ${activeProject.name}`);
         if (taskData && taskData.title) {
           onAddTask(taskData);
           setMessages(prev => [...prev, {
             id: Date.now().toString(),
             role: 'model',
             text: `Task created: [${taskData.priority}] ${taskData.title}`,
             persona: AgentPersona.MANAGER,
             timestamp: Date.now()
           }]);
           setIsThinking(false);
           return;
         }
      }

      // Normal Chat Flow
      if (mode === 'cloud') {
        const response = await generateResponse(
          messages, 
          userMsg.text, 
          persona, 
          activeProject ? `Project: ${activeProject.name}\nStack: ${activeProject.techStack.join(', ')}\nDesc: ${activeProject.description}` : undefined,
          webSearch
        );

        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: response.text,
          sources: response.sources,
          persona: persona,
          timestamp: Date.now()
        }]);
      } else {
        // Mock Local Mode
        await new Promise(resolve => setTimeout(resolve, 1500));
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'model',
          text: `[LOCAL MODE: OFFLINE]\n\nLocal inference server (Ollama) not detected. \n\nPlease switch to "Cloud" mode for Azure/AWS assistance.`,
          persona: persona,
          timestamp: Date.now()
        }]);
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'model',
        text: "System Error: Connection to neural interface interrupted.",
        timestamp: Date.now()
      }]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-app-900 text-sm w-full shadow-2xl z-10">
      {/* Header */}
      <div className="p-3 border-b border-app-700 bg-app-800 flex flex-col gap-2">
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono font-bold text-app-accent">
            <Bot className="w-4 h-4" />
            AI_ASSISTANT
            </div>
            <div className="flex bg-app-900 rounded p-0.5">
            <button 
                onClick={() => setMode('cloud')}
                className={`px-2 py-1 rounded text-xs flex items-center gap-1 ${mode === 'cloud' ? 'bg-app-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
                <Cloud className="w-3 h-3" /> Cloud
            </button>
            <button 
                onClick={() => setMode('local')}
                className={`px-2 py-1 rounded text-xs flex items-center gap-1 ${mode === 'local' ? 'bg-app-700 text-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
                <Cpu className="w-3 h-3" /> Local
            </button>
            </div>
        </div>

        {/* Persona Selector */}
        <select 
          value={persona} 
          onChange={(e) => setPersona(e.target.value as AgentPersona)}
          className="w-full bg-app-900 border border-app-700 text-slate-300 text-xs rounded px-2 py-1 focus:outline-none focus:border-app-accent"
        >
          <option value={AgentPersona.MANAGER}>Manager (General)</option>
          <option value={AgentPersona.CLOUD_ARCHITECT}>Cloud Architect (Azure/AWS)</option>
          <option value={AgentPersona.SECOPS}>SecOps (Security)</option>
          <option value={AgentPersona.DEVELOPER}>Developer (Full Stack)</option>
        </select>
        
        {/* Toggle Web Search (Cloud only) */}
        {mode === 'cloud' && (
           <button 
             onClick={() => setWebSearch(!webSearch)}
             className={`flex items-center gap-2 text-xs px-2 py-1 rounded border transition-colors ${webSearch ? 'bg-app-accent/20 border-app-accent text-app-accent' : 'bg-transparent border-app-700 text-slate-500'}`}
           >
             <Search className="w-3 h-3" /> {webSearch ? 'Web Search ON' : 'Web Search OFF'}
           </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`flex items-end gap-2 max-w-[90%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-slate-700' : getPersonaColor(msg.persona)}`}>
                {msg.role === 'user' ? <span className="text-xs">You</span> : <Terminal className="w-3 h-3 text-white" />}
              </div>
              <div className={`p-3 rounded-lg text-sm whitespace-pre-wrap ${
                msg.role === 'user' 
                  ? 'bg-app-700 text-white rounded-tr-none' 
                  : 'bg-app-800 text-slate-300 border border-app-700 rounded-tl-none'
              }`}>
                {msg.persona && <div className="text-[10px] uppercase font-bold opacity-50 mb-1 tracking-wider">{msg.persona}</div>}
                {msg.text}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-3 pt-2 border-t border-app-700">
                    <div className="text-[10px] text-slate-500 mb-1">Sources:</div>
                    <ul className="space-y-1">
                      {msg.sources.map((s, idx) => (
                        <li key={idx}>
                          <a href={s.uri} target="_blank" rel="noreferrer" className="text-[10px] text-app-accent hover:underline block truncate">
                            {s.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
        {isThinking && (
          <div className="flex items-center gap-2 text-slate-500 text-xs px-2">
            <span className="w-2 h-2 bg-app-accent rounded-full animate-ping"></span>
            {persona} is processing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 bg-app-800 border-t border-app-700">
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={mode === 'local' ? "Message Local Model..." : "Message Cloud AI..."}
            className="w-full bg-app-900 border border-app-700 text-slate-200 rounded-lg pl-3 pr-10 py-2 text-sm focus:outline-none focus:border-app-accent resize-none h-12 scrollbar-none"
          />
          <button 
            onClick={handleSend}
            disabled={isThinking || !input.trim()}
            className="absolute right-2 top-2 p-1 text-app-accent hover:text-white disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <div className="text-[10px] text-slate-500 mt-2 flex justify-between">
          <span>{mode === 'cloud' ? 'Connected to Cloud Agent' : 'Local LLM (Offline)'}</span>
          <span>Shift+Enter for newline</span>
        </div>
      </div>
    </div>
  );
};

function getPersonaColor(persona?: AgentPersona) {
  switch (persona) {
    case AgentPersona.SECOPS: return 'bg-red-600';
    case AgentPersona.CLOUD_ARCHITECT: return 'bg-app-accent';
    case AgentPersona.DEVELOPER: return 'bg-purple-600';
    default: return 'bg-emerald-600';
  }
}