# Vesta Mirror-Sync Engine (2026)

## System Architecture (Mermaid)

```mermaid
flowchart LR
  subgraph UI["Vesta Client"]
    E[Markdown Editor]
    M[Mind Map UI\nReact Flow]
    A[Architecture Canvas\nEraser DSL Renderer]
  end

  subgraph RT["Real-Time Sync Layer"]
    WS[WebSocket Gateway]
    DDA[Debounced Delta Analyzer]
  end

  subgraph ORCH["LangGraph Orchestration"]
    B[Blueprint Generator]
    CISO[CISO Overlay Agent]
    SHADOW[Shadow Work Agent]
    MARKET[Market Validator Agent]
  end

  subgraph DATA["State + Memory"]
    RAG[(SQLite + Vectors)]
    GRAPH[(Project Graph\nNodes/Edges)]
  end

  subgraph MCP["MCP Tool Mesh"]
    GH[GitHub MCP]
    WEB[Search MCP]
    GRC[GRC Policy MCP]
  end

  E -->|sentence deltas| WS
  WS --> DDA
  DDA -->|delta patch| ORCH
  ORCH --> B
  B --> GRAPH
  B -->|Eraser DSL| A
  B -->|graph patch| M

  CISO --> GRC
  SHADOW --> GH
  MARKET --> WEB

  ORCH --> CISO
  ORCH --> SHADOW
  ORCH --> MARKET

  ORCH --> RAG
  RAG --> GRAPH
  GRAPH --> M
```

## Mirror-Sync: WebSocket + Debounced Delta Analysis

1. Editor emits `DOC_DELTA` events (`beforeText`, `afterText`) over WebSocket.
2. Gateway forwards to `DebouncedDeltaSyncEngine` with a 250ms debounce window.
3. Engine computes sentence-level diffs (`INSERT | UPDATE | DELETE`) and maps deltas to impacted nodes only.
4. Server sends `GRAPH_PATCH` containing minimal patch operations:
   - `addNodes`
   - `updateNodes`
   - `removeNodeIds`
   - `addEdges`
   - `removeEdgeIds`
5. Client applies patch incrementally in React Flow; no full re-render.

## Technical Architecture Generation Rules

- Parse entities from documentation for:
  - Users/actors
  - Services/APIs
  - Databases
  - Queues/events
  - Third-party integrations (Stripe/AWS/GitHub/etc.)
- Build default relationship edges.
- Emit Eraser-compatible DSL.
- Growth logic:
  - If scaling signal detected, auto-insert:
    - `Load Balancer` (status `DRAFT`)
    - `Read Replica` (status `DRAFT`)

## Innovative Features (Notion-Disruptor)

### 1) CISO Overlay

- Runs continuously on current project graph.
- Pulls NIST + ISC2 controls from GRC MCP.
- Adds redline findings to impacted nodes.

### 2) Shadow Work Agent

- Watches graph for nodes in `NOT_STARTED`.
- Auto-drafts implementation tasks and pushes to task board.

### 3) Market Validator

- Uses Web Search MCP for live competitor pricing/positioning.
- Appends a `Research Node` to project vision graph.

## Growth Prediction Roadmap

### Phase 0 (Now): Rule-Based Triggers

- Trigger scaling drafts from explicit phrases (`scaling`, `high traffic`, `latency`).
- Deterministic and explainable output.

### Phase 1 (Q2 2026): Pattern-Based Risk Scoring

- Compute architecture pressure score from:
  - Node fan-in/fan-out
  - Data write frequency
  - External dependency count
- Auto-recommend cache, queue partitioning, replicas.

### Phase 2 (Q3 2026): Predictive Agentic Planning

- Use LangGraph memory + market + usage telemetry.
- Forecast infra changes 2–4 sprints ahead.
- Produce "why now" evidence and draft migration tasks.

### Phase 3 (Q4 2026): Proactive Agency

- Vesta proposes and drafts topology updates proactively:
  - "You need caching for current growth trajectory. Drafted node + tasks attached."
- Human approves/rejects with one click.

## Strategic Roadmap Alignment (2026)

| Phase | Title | Innovation Focus |
| --- | --- | --- |
| 01 | The Living Doc | Every paragraph is a graph node, not static text |
| 02 | Visual Co-Pilot | Mind Map primary UI, doc secondary UI |
| 03 | Proactive Agency | System proposes architecture changes before user asks |
