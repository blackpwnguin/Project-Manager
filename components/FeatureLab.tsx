import React, { useMemo, useState } from 'react';
import { Project } from '../types';
import { getFeatureRoadmap } from '../services/geminiService';

type FocusType = 'ai' | 'integrations' | 'security' | 'automation' | 'collaboration';

interface FeatureLabProps {
  projects: Project[];
}

const FOCUS_OPTIONS: Array<{ id: FocusType; label: string }> = [
  { id: 'ai', label: 'AI Agents' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'security', label: 'Security' },
  { id: 'automation', label: 'Automation' },
  { id: 'collaboration', label: 'Collaboration' },
];

export function FeatureLab({ projects }: FeatureLabProps) {
  const [focus, setFocus] = useState<FocusType[]>(['ai', 'integrations']);
  const [isLoading, setIsLoading] = useState(false);
  const [items, setItems] = useState<Array<{
    id: string;
    title: string;
    description: string;
    score: number;
    theme: string;
    integrations: string[];
  }>>([]);

  const context = useMemo(() => {
    const combinedStack = Array.from(new Set(projects.flatMap((project) => project.techStack || [])));
    const topProject = projects[0];
    return {
      projectName: topProject?.name,
      projectDescription: topProject?.description,
      techStack: combinedStack,
    };
  }, [projects]);

  const toggleFocus = (tag: FocusType) => {
    setFocus((previous) => {
      if (previous.includes(tag)) {
        const next = previous.filter((item) => item !== tag);
        return next.length > 0 ? next : previous;
      }
      return [...previous, tag];
    });
  };

  const runDiscovery = async () => {
    setIsLoading(true);
    try {
      const response = await getFeatureRoadmap({
        ...context,
        focus,
      });
      setItems(response?.topPicks || []);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-8 w-full max-w-4xl rounded-2xl border border-app-700 bg-app-800/50 p-5 text-left shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">AI Feature Lab</h2>
          <p className="text-xs text-slate-400">Prioritize high-moat AI and integration bets for your roadmap.</p>
        </div>
        <button
          onClick={runDiscovery}
          disabled={isLoading}
          className="rounded-lg bg-app-accent px-3 py-2 text-xs font-semibold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? 'Scoring...' : 'Generate Opportunities'}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {FOCUS_OPTIONS.map((option) => {
          const selected = focus.includes(option.id);
          return (
            <button
              key={option.id}
              onClick={() => toggleFocus(option.id)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                selected
                  ? 'border-app-accent bg-app-accent/20 text-blue-200'
                  : 'border-app-600 bg-app-900/60 text-slate-400 hover:text-slate-200'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-3">
        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-app-600 bg-app-900/30 px-3 py-3 text-xs text-slate-500">
            No opportunities generated yet. Click "Generate Opportunities" to score roadmap ideas.
          </p>
        ) : (
          items.map((item, index) => (
            <article key={item.id} className="rounded-xl border border-app-700 bg-app-900/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {index + 1}. {item.title}
                </h3>
                <span className="rounded-md border border-app-600 bg-app-800 px-2 py-1 text-xs text-slate-300">
                  Score {item.score}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">{item.description}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500">
                <span className="rounded bg-app-800 px-2 py-1">{item.theme}</span>
                {item.integrations.slice(0, 2).map((integration) => (
                  <span key={integration} className="rounded bg-app-800 px-2 py-1">
                    {integration}
                  </span>
                ))}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
