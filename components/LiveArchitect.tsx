
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Project } from '../types';
import { Bot, Refresh, Terminal, Sparkles } from './ui/Icons';

interface LiveArchitectProps {
  project: Project;
  onArchitectureUpdate: (newArch: string) => void;
}

export const LiveArchitect: React.FC<LiveArchitectProps> = ({ project, onArchitectureUpdate }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const animationFrameRef = useRef<number | null>(null);

  const stopLive = () => {
    setIsActive(false);
    sourcesRef.current.forEach(s => s.stop());
    sourcesRef.current.clear();
    audioContextRef.current?.close();
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
  };

  const startLive = async () => {
    setIsConnecting(true);
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    const outputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    audioContextRef.current = outputCtx;
    
    const outputNode = outputCtx.createGain();
    outputNode.connect(outputCtx.destination);
    
    // Audio Visualizer Setup
    const analyzer = outputCtx.createAnalyser();
    analyzer.fftSize = 256;
    outputNode.connect(analyzer);
    analyzerRef.current = analyzer;

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const sessionPromise = ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-12-2025',
      callbacks: {
        onopen: () => {
          setIsConnecting(false);
          setIsActive(true);
          const source = inputCtx.createMediaStreamSource(stream);
          const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
          scriptProcessor.onaudioprocess = (e) => {
            const inputData = e.inputBuffer.getChannelData(0);
            const int16 = new Int16Array(inputData.length);
            for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
            sessionPromise.then(s => s.sendRealtimeInput({ media: { data: btoa(String.fromCharCode(...new Uint8Array(int16.buffer))), mimeType: 'audio/pcm;rate=16000' } }));
          };
          source.connect(scriptProcessor);
          scriptProcessor.connect(inputCtx.destination);
          
          updateVisuals();
        },
        onmessage: async (msg: LiveServerMessage) => {
          const base64Audio = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
          if (base64Audio) {
            const bytes = Uint8Array.from(atob(base64Audio), c => c.charCodeAt(0));
            const dataInt16 = new Int16Array(bytes.buffer);
            const buffer = outputCtx.createBuffer(1, dataInt16.length, 24000);
            const channelData = buffer.getChannelData(0);
            for (let i = 0; i < dataInt16.length; i++) channelData[i] = dataInt16[i] / 32768.0;

            const source = outputCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(outputNode);
            const startTime = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
            source.start(startTime);
            nextStartTimeRef.current = startTime + buffer.duration;
            sourcesRef.current.add(source);
            source.onended = () => sourcesRef.current.delete(source);
          }
          if (msg.serverContent?.interrupted) {
            sourcesRef.current.forEach(s => s.stop());
            nextStartTimeRef.current = 0;
          }
        }
      },
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: `You are the Live Architect for VentureForge.
        Current Architecture (Mermaid): ${project.architecture}.
        Your goal is to guide the user in designing their system hands-free.
        If they say "Add a database", acknowledge verbally and output the UPDATED Mermaid diagram code block clearly.
        I will parse your output to update their UI.`
      }
    });
  };

  const updateVisuals = () => {
    if (!analyzerRef.current) return;
    const dataArray = new Uint8Array(analyzerRef.current.frequencyBinCount);
    analyzerRef.current.getByteFrequencyData(dataArray);
    const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
    setAudioLevel(average / 128);
    animationFrameRef.current = requestAnimationFrame(updateVisuals);
  };

  return (
    <div className="fixed bottom-12 right-12 z-[100] flex flex-col items-end gap-6 group">
      {isActive && (
        <div className="w-64 p-5 bg-app-800/90 backdrop-blur-2xl border border-app-accent/30 rounded-3xl shadow-2xl animate-in slide-in-from-bottom-4 flex flex-col items-center">
           <div className="flex items-center gap-3 mb-4">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Neural Voice Link</span>
           </div>
           
           <div className="w-full flex items-center justify-center gap-1 h-8 mb-4">
             {Array.from({ length: 8 }).map((_, i) => (
               <div 
                  key={i} 
                  className="w-1.5 bg-app-accent rounded-full transition-all duration-75"
                  style={{ height: `${Math.max(10, audioLevel * (Math.random() * 50 + 20))}%` }}
               />
             ))}
           </div>
           <p className="text-[9px] text-slate-500 uppercase font-bold text-center leading-relaxed">System syncing to vocal commands...</p>
        </div>
      )}
      
      <button 
        onClick={isActive ? stopLive : startLive}
        disabled={isConnecting}
        className={`w-20 h-20 rounded-[2rem] flex items-center justify-center shadow-2xl transition-all hover:scale-110 active:scale-95 relative overflow-hidden ${isActive ? 'bg-red-600' : 'bg-app-accent'}`}
        style={{ boxShadow: isActive ? `0 0 ${audioLevel * 60 + 20}px rgba(239, 68, 68, 0.4)` : `0 0 20px rgba(16, 185, 129, 0.3)` }}
      >
        {isConnecting ? <Refresh className="w-8 h-8 animate-spin text-white" /> : <Bot className="w-10 h-10 text-white" />}
        {isActive && (
          <div className="absolute inset-0 rounded-full border-4 border-white/20 animate-ping"></div>
        )}
      </button>
    </div>
  );
};
