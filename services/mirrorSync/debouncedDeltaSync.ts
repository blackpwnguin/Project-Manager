import { DeltaPatch, MirrorGraph, MirrorNode, SentenceDelta } from './types';

export interface MirrorSyncState {
  projectId: string;
  version: number;
  graph: MirrorGraph;
  sentenceIndex: Map<string, string>;
}

export interface DebouncedDeltaSyncEngine {
  analyzeAndPatch(projectId: string, beforeText: string, afterText: string): Promise<DeltaPatch>;
}

function sentenceSplit(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function sentenceId(sentence: string, index: number): string {
  const reduced = sentence.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  return `s-${index}-${reduced}`;
}

function buildSentenceMap(text: string): Map<string, string> {
  const map = new Map<string, string>();
  sentenceSplit(text).forEach((sentence, idx) => {
    map.set(sentenceId(sentence, idx), sentence);
  });
  return map;
}

function computeSentenceDelta(beforeText: string, afterText: string): SentenceDelta[] {
  const before = buildSentenceMap(beforeText);
  const after = buildSentenceMap(afterText);
  const deltas: SentenceDelta[] = [];

  for (const [id, prevSentence] of before.entries()) {
    if (!after.has(id)) {
      deltas.push({ sentenceId: id, before: prevSentence, op: 'DELETE' });
      continue;
    }

    const nextSentence = after.get(id) || '';
    if (nextSentence !== prevSentence) {
      deltas.push({ sentenceId: id, before: prevSentence, after: nextSentence, op: 'UPDATE' });
    }
  }

  for (const [id, nextSentence] of after.entries()) {
    if (!before.has(id)) {
      deltas.push({ sentenceId: id, after: nextSentence, op: 'INSERT' });
    }
  }

  return deltas;
}

function impactedNodeIds(graph: MirrorGraph, deltas: SentenceDelta[]): Set<string> {
  const ids = new Set<string>();
  const sentenceTokens = deltas
    .flatMap((delta) => [delta.before || '', delta.after || ''])
    .join(' ')
    .toLowerCase();

  graph.nodes.forEach((node) => {
    const label = node.label.toLowerCase();
    if (sentenceTokens.includes(label)) {
      ids.add(node.id);
    }
  });

  return ids;
}

export class InMemoryDebouncedDeltaSyncEngine implements DebouncedDeltaSyncEngine {
  private readonly debounceWindowMs: number;
  private readonly stateByProject = new Map<string, MirrorSyncState>();
  private readonly timerByProject = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly pendingResolvers = new Map<string, Array<(patch: DeltaPatch) => void>>();
  private readonly latestPayload = new Map<string, { beforeText: string; afterText: string }>();

  constructor(debounceWindowMs = 250) {
    this.debounceWindowMs = debounceWindowMs;
  }

  seed(projectId: string, graph: MirrorGraph, text: string): void {
    this.stateByProject.set(projectId, {
      projectId,
      version: 1,
      graph,
      sentenceIndex: buildSentenceMap(text),
    });
  }

  async analyzeAndPatch(projectId: string, beforeText: string, afterText: string): Promise<DeltaPatch> {
    this.latestPayload.set(projectId, { beforeText, afterText });

    return new Promise<DeltaPatch>((resolve) => {
      const existingResolvers = this.pendingResolvers.get(projectId) || [];
      this.pendingResolvers.set(projectId, [...existingResolvers, resolve]);

      const existingTimer = this.timerByProject.get(projectId);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }

      const timer = setTimeout(() => {
        const payload = this.latestPayload.get(projectId);
        if (!payload) {
          return;
        }

        const patch = this.computePatch(projectId, payload.beforeText, payload.afterText);
        const resolvers = this.pendingResolvers.get(projectId) || [];
        resolvers.forEach((fn) => fn(patch));

        this.pendingResolvers.set(projectId, []);
        this.timerByProject.delete(projectId);
      }, this.debounceWindowMs);

      this.timerByProject.set(projectId, timer);
    });
  }

  private computePatch(projectId: string, beforeText: string, afterText: string): DeltaPatch {
    const state = this.stateByProject.get(projectId);
    if (!state) {
      return {
        graphPatch: {
          addNodes: [],
          updateNodes: [],
          removeNodeIds: [],
          addEdges: [],
          removeEdgeIds: [],
        },
        touchedSentenceIds: [],
      };
    }

    const deltas = computeSentenceDelta(beforeText, afterText);
    const impactedIds = impactedNodeIds(state.graph, deltas);

    const updateNodes: MirrorNode[] = state.graph.nodes
      .filter((node) => impactedIds.has(node.id))
      .map((node) => ({
        ...node,
        description: 'Updated via debounced sentence delta analysis',
      }));

    state.version += 1;
    state.sentenceIndex = buildSentenceMap(afterText);

    return {
      graphPatch: {
        addNodes: [],
        updateNodes,
        removeNodeIds: [],
        addEdges: [],
        removeEdgeIds: [],
      },
      touchedSentenceIds: deltas.map((delta) => delta.sentenceId),
    };
  }
}
