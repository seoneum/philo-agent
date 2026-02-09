# Draft: Philosophical AI Agent (OpenClaw)

## Core Concept
- **Type**: Philosophical/Socratic Agent.
- **Goal**: Foster critical thinking via Maieutics/Dialectics.
- **Architecture**: **OpenClaw** (https://github.com/openclaw/openclaw) - 178k star personal AI assistant.

## OpenClaw Architecture Understanding
- **Gateway**: WebSocket control plane (`ws://127.0.0.1:18789`)
- **Multi-channel**: WhatsApp, Telegram, Slack, Discord, Google Chat, Signal, iMessage, Teams, Matrix, WebChat
- **Skills Platform**: Bundled, managed, workspace skills with install gating
- **Canvas/A2UI**: Agent-driven visual workspace
- **Pi Agent Runtime**: RPC mode with tool streaming
- **Session Model**: `main` for direct chats, group isolation, activation modes

## Integration Strategy for Philo-Agent
Our agent will be a **Workspace Skill** within OpenClaw:
- Lives in `skills/` directory (or user workspace)
- Has its own prompts, tools, and memory system
- Leverages OpenClaw's Gateway for channel delivery
- Uses MCP servers for RAG and Obsidian access

## Requirements (Confirmed)
1. **Memory**: Token-efficient, AI-readable compression (zero loss concept).
   - *Proposal*: Use semantic hashing or a dedicated "Memory Syntax" (e.g., entity-relation shorthand) stored in vector DB.
2. **RAG Sources**:
   - Stanford Encyclopedia of Philosophy (SEP).
   - Academic Papers.
   - User's NotebookLM (Challenge: No public API).
3. **Connectivity**: Maximum MCP usage.
   - *Servers*: `mcp-server-filesystem` (Obsidian), `mcp-server-fetch` (SEP), `mcp-server-sqlite` (Memory).
4. **Output**: Obsidian-compatible Markdown integration.
   - *Format*: Frontmatter for metadata, bi-directional links `[[...]]`.

## Proposed Project Structure (Draft)
```text
philo_agent/
├── src/
│   ├── core/           # Agent loop, personality instruction (Socratic/Hegelian)
│   ├── memory/         # Compression logic, Vector DB interface
│   ├── rag/            # SEP scraper, PDF parser, NotebookLM bridge
│   ├── mcp/            # MCP server configurations & clients
│   └── obsidian/       # Markdown generation & vault integration
├── data/
│   ├── vector_store/   # Local embeddings
│   └── compressed_logs/# AI-readable logs (binary/shorthand)
├── config/             # Prompts, API keys
└── docs/               # Architecture documentation
```

## Resolved Questions
- **OpenClaw**: Confirmed as existing framework (178k stars, https://github.com/openclaw/openclaw)
- **NotebookLM**: Concept-only - design for future API, import as "Concept" nodes with provenance

## Oracle Architecture Recommendations (Incorporated)

### Memory Strategy: Event-Sourced Artifacts + Graph Index
1. **Artifacts (lossless)**: Immutable records for session transcripts, SEP excerpts, user definitions
   - Fields: `artifact_id`, `sha256`, `created_at`, `source`, `license_note`, raw text
2. **Compressed Index (AI-readable)**: Knowledge graph with:
   - `Concept` (definitions, disambiguations)
   - `Claim` (normalized, modality: asserted/denied/uncertain)
   - `Argument` (premises → conclusion, attack/support links)
   - `Question` (open issues, resolution criteria)
   - Each node links to artifact pointers (IDs + spans)
3. **Token Efficiency**: Retrieve only relevant neighborhood at runtime

### Dialogue Method: Configured Default + Dynamic Override
- Default mode in config (socratic/hegelian)
- User can switch mid-session via chat command

### SEP RAG Strategy
- Fetch per-entry on demand (no bulk mirroring)
- Rate-limit, cache locally, cite prominently
- Chunk by heading hierarchy + argument structure
- Store metadata: `entry`, `section_path`, `para_range`, `url_anchor`

### MCP Configuration
- **Filesystem MCP**: Obsidian vault + skill data directory
- **Fetch/HTTP MCP**: SEP and paper landing pages with caching
- **SQLite MCP**: Artifact registry, RAG chunks, FTS search, graph tables

## Final Project Structure (Oracle-refined)
```text
skills/philosophical-agent/
├── SKILL.md                    # AgentSkills-compatible manifest
├── prompts/
│   ├── system.md               # Global constraints + tool-use policy
│   ├── socratic.md             # Maieutic questioning loop
│   ├── hegelian.md             # Thesis/antithesis/synthesis loop
│   └── output-obsidian.md      # Note formatting + linking rules
├── schemas/
│   ├── memory.schema.json      # AI-readable graph schema
│   └── rag.schema.json         # RAG chunk schema
├── data/
│   ├── philo.sqlite            # RAG + indices + artifact registry
│   └── artifacts/              # Immutable raw text blobs (by hash/id)
└── docs/
    └── RAG_POLICY.md           # SEP/paper usage policy + citations
```

## Component Responsibilities
1. **Orchestrator**: Mode selection, RAG calls, memory slices, citation enforcement
2. **Dialogue Engine**: Generates next move (Socratic questions OR Hegelian triadic move)
3. **Memory Manager**: Appends artifacts, updates graph index, retrieves relevant subgraph
4. **RAG Manager**: Fetch/cache/parse SEP, chunk section-wise, return cited excerpts
5. **Obsidian Publisher**: Write Markdown notes with wikilinks + stable IDs + backlinks
