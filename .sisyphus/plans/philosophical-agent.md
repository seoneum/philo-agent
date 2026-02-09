# Philosophical AI Agent (OpenClaw Workspace Skill) — Revised Plan

## TL;DR

 > **Quick Summary**: Build a Philosophical AI Agent as an OpenClaw Workspace Skill that fosters critical thinking through Socratic Maieutics (v1) and Hegelian Dialectics (v1 interface-ready), with append-only artifact storage, RAG from Stanford Encyclopedia of Philosophy (SEP-compliant), Obsidian integration, and a **cross-session vector embedding system** for seamless session continuity.
> 
> **Deliverables**:
> - Complete OpenClaw skill package (`skill/` directory with SKILL.md, prompts, references, assets)
> - SKILL.md manifest with proper frontmatter (`name` + `description` only)
> - Socratic dialogue prompt with phase-aware design; Hegelian interface stub
> - **Cross-session continuity via vector embeddings** (OpenAI `text-embedding-3-large`, stored in SQLite as BLOB, cosine similarity in pure TS)
> - SQLite-backed storage: append-only artifacts (source of truth) + rebuildable derived indexes (FTS, graph edges, note index, **embeddings**)
> - SEP RAG pipeline with `crawl-delay: 5s` compliance, caching, and section-wise chunking
> - Obsidian publisher with wikilinks and session notes
> - MCP server configurations (filesystem, fetch, sqlite) with ports/adapters layer
> - Schema versioning + migration support from day 1
> - Citation/provenance data model (Source, Chunk with offsets)
> - Evaluation harness with golden tests
> 
> **Estimated Effort**: Large (5-7 days)
> **Parallel Execution**: YES - 3 waves
> **Critical Path**: Task 1 (Setup) → Task 1.5 (Embeddings) → Task 3 (Memory) → Task 6 (Dialogue Engine) → Task 9 (Integration)

---

## Context

### Original Request
Create a Philosophical AI Agent based on the OpenClaw architecture that functions as a life-oriented information provider, fostering critical thinking through dialogue based on Socratic Maieutics or Hegelian Dialectics.

### Interview Summary
**Key Discussions**:
- **Architecture**: OpenClaw Workspace Skill (https://github.com/openclaw/openclaw, 177,942 stars)
- **Memory**: Token-efficient, AI-readable compression with zero loss across sessions
- **RAG Sources**: Stanford Encyclopedia of Philosophy, Academic Papers, NotebookLM (concept-only)
- **Output**: Obsidian-compatible Markdown with bi-directional links
- **MCP**: Maximize use for filesystem, fetching, and storage

**Research Findings**:
- OpenClaw uses SKILL.md format with YAML frontmatter requiring ONLY `name` and `description` fields
- Skills can have `references/`, `scripts/`, `assets/` directories for bundled resources
- MCP servers available: `@modelcontextprotocol/server-filesystem`, `@anthropic/fetch`, SQLite options
- SEP `robots.txt` specifies `crawl-delay: 5` seconds (NOT 1 req/sec); `/entries/` is allowed; `/archives/` is blocked
- Academic precedent: "Revisited Socratic Knowledge Interaction Framework" (Tonekaboni & Soleymani, 2025) decomposes Socratic dialogue into Elenchus, Maieutics, Aporia, and Dialectic phases
- "The Philosophic Turn for AI Agents" (Koralus, 2025, Oxford) — autonomy-preserving AI via Socratic design

### Architecture Evaluation (Incorporated)
**Oracle Consultation + Independent Analysis**:
1. **V1 Scope**: Narrowed to Socratic-first with Hegelian interface ready
2. **Memory Strategy**: Append-only artifacts (source of truth) + rebuildable derived indexes
3. **SEP Compliance**: `crawl-delay: 5s`, exponential backoff, conditional requests (ETag/Last-Modified), local fetch cache
4. **SKILL.md**: Simplified to actual spec — only `name` + `description` in frontmatter; configuration via bundled resources
5. **Schema Versioning**: Migration support from day 1
6. **Citation Model**: Formal Source/Chunk tables with provenance linking
7. **Ports/Adapters**: MCP abstraction layer for testability
8. **Evaluation**: Golden tests, chunking regression fixtures, dialogue coherence checks

### Self-Gap Analysis (Metis Unavailable)
**Identified gaps addressed in this revision**:
- **Missing**: Error recovery strategy for network failures, corrupt DB, missing Obsidian vault
- **Missing**: Offline mode for development/testing (serve from cache, no network)
- **Missing**: Logging/observability for debugging dialogue decisions
- **Missing**: User onboarding — how does a user first interact with the skill?
- **Guardrail**: Lock down "additional dialogue modes" — v1 is Socratic ONLY
- **Guardrail**: Lock down "RAG source expansion" — v1 is SEP ONLY
- **Assumption validated**: OpenClaw skills are instruction-based markdown, not executable plugins; the "code" lives in prompts + MCP tool orchestration

---

## ⚠️ CRITICAL: Pre-Implementation Cleanup

**Before starting ANY task**, the executor MUST:
1. **Delete** the `socrates/` directory entirely (`rm -rf socrates/`) — it was created by a previous session that misunderstood the project. It's a generic Next.js landing page with ZERO relevance to this plan.
2. **Verify** the working directory is `/home/seoneum/Desktop/philo_agent/`
3. **All paths below are relative to `/home/seoneum/Desktop/philo_agent/`**

---

## Project Structure Blueprint (MANDATORY — Follow Exactly)

> **THIS IS THE SINGLE SOURCE OF TRUTH FOR FILE LAYOUT.**
> Every file listed below must exist when the plan is complete.
> Do NOT create files outside this structure. Do NOT rename or reorganize.
> If a file says "(Task N)" — it is created during that task, not before.

```
philo_agent/                                    ← PROJECT ROOT (already exists)
│
├── .sisyphus/                                  ← Planning artifacts (already exists, DO NOT TOUCH)
│   └── plans/philosophical-agent.md
│
├── package.json                                ← (Task 1) Root package.json for the project
├── tsconfig.json                               ← (Task 1) TypeScript configuration
├── vitest.config.ts                            ← (Task 1) Vitest test runner configuration
├── .gitignore                                  ← (Task 1) Git ignore rules
│
├── src/                                        ← ALL TypeScript source code lives here
│   │
│   ├── ports/                                  ← (Task 5) Interface definitions (ports)
│   │   ├── filesystem.ts                       ← IFileSystem interface
│   │   ├── http-client.ts                      ← IHttpClient interface (with rate limiting)
│   │   └── database.ts                         ← IDatabase interface (query, run, transaction)
│   │
│   ├── adapters/                               ← (Task 5) Concrete implementations (adapters)
│   │   ├── mcp-filesystem.ts                   ← MCP filesystem adapter implementing IFileSystem
│   │   ├── mcp-http-client.ts                  ← MCP fetch adapter implementing IHttpClient
│   │   ├── sqlite-database.ts                  ← SQLite adapter implementing IDatabase
│   │   └── mock/                               ← (Task 5) Mock implementations for testing
│   │       ├── mock-filesystem.ts              ← In-memory filesystem mock
│   │       ├── mock-http-client.ts             ← Canned-response HTTP mock
│   │       └── mock-database.ts                ← In-memory SQLite mock
│   │
│   ├── db/                                     ← (Task 1, 3) Database layer
│   │   ├── migrate.ts                          ← (Task 1) Migration runner utility
│   │   ├── init.ts                             ← (Task 1) DB initialization (WAL mode, schema_version table)
│   │   └── migrations/                         ← (Task 1, 3) Ordered SQL migration files
│   │       ├── 001_schema_version.sql          ← (Task 1) Creates schema_version table
│   │       ├── 002_artifacts.sql               ← (Task 3) Append-only artifact storage
│   │       ├── 003_graph.sql                   ← (Task 3) Knowledge graph tables (concepts, claims, arguments, questions, graph_edges)
│   │       ├── 004_provenance.sql              ← (Task 3) Sources, chunks, chunk_claims tables
│   │       ├── 005_fts.sql                     ← (Task 3) FTS5 virtual table over chunks
│   │       └── 006_embeddings.sql              ← (Task 1.5) Embedding vectors table (BLOB storage)
│   │
│   ├── embedding/                               ← (Task 1.5) Cross-session vector embedding system
│   │   ├── embedder.ts                         ← OpenAI text-embedding-3-large API client (batch support)
│   │   ├── chunker.ts                          ← Markdown/code chunker for embedding (section-based, ~500-1000 tokens)
│   │   ├── store.ts                            ← SQLite BLOB storage + cosine similarity search (pure TS, no native deps)
│   │   ├── indexer.ts                          ← Pipeline: watch files → chunk → embed → store (incremental, hash-based dedup)
│   │   ├── retriever.ts                        ← Semantic query: embed query → top-k similar chunks → return with metadata
│   │   └── index.ts                            ← Re-exports all embedding modules
│   │
│   ├── memory/                                 ← (Task 3) Memory system
│   │   ├── artifacts.ts                        ← Artifact storage with SHA256 hashing + dedup
│   │   ├── graph.ts                            ← Knowledge graph CRUD (concepts, claims, arguments, questions, edges)
│   │   ├── provenance.ts                       ← Source/chunk/chunk_claims management
│   │   ├── search.ts                           ← FTS5 search over chunks
│   │   └── index.ts                            ← Re-exports all memory modules
│   │
│   ├── rag/                                    ← (Task 4) RAG pipeline
│   │   ├── fetcher.ts                          ← SEP fetcher with crawl-delay:5s, exponential backoff, ETag caching
│   │   ├── parser.ts                           ← HTML parser — extracts article body, skips nav/footer/bibliography
│   │   ├── chunker.ts                          ← Heading-based chunker (h2/h3 sections) with stable chunk IDs
│   │   ├── cache.ts                            ← Local fetch cache keyed by canonical URL + retrieval timestamp
│   │   └── index.ts                            ← Re-exports; main RAG pipeline orchestrator
│   │
│   ├── dialogue/                               ← (Task 6) Dialogue engine
│   │   ├── types.ts                            ← DialoguePolicy interface, DialogueState, DialogueResponse, ExtractedStructure
│   │   ├── socratic.ts                         ← SocraticPolicy implementation (maieutic questioning)
│   │   ├── hegelian.ts                         ← HegelianPolicy STUB (throws NotImplementedError("v1.1"))
│   │   ├── extractor.ts                        ← Structure extractor (response → Concept/Claim/Question for graph)
│   │   └── index.ts                            ← Mode switcher, re-exports
│   │
│   ├── obsidian/                               ← (Task 7) Obsidian publisher
│   │   ├── publisher.ts                        ← Main publisher: generates session notes + concept pages
│   │   ├── templates.ts                        ← Note templates (frontmatter generators, wikilink formatters)
│   │   └── index.ts                            ← Re-exports
│   │
│   └── utils/                                  ← (Task 1) Shared utilities
│       ├── hash.ts                             ← SHA256 hashing utility
│       ├── errors.ts                           ← Custom error classes (NotImplementedError, NetworkError, etc.)
│       └── logger.ts                           ← Simple logging utility for dialogue decision debugging
│
├── skill/                                      ← OpenClaw Skill package (what OpenClaw actually reads)
│   │
│   ├── SKILL.md                                ← (Task 2) Skill manifest — YAML frontmatter: name + description ONLY
│   │
│   ├── prompts/                                ← (Task 8) Prompt templates loaded by OpenClaw
│   │   ├── system.md                           ← Global constraints, tool-use policy, citation rules
│   │   ├── socratic.md                         ← Maieutic questioning instructions
│   │   ├── hegelian.md                         ← STUB — "v1.1 Coming Soon" with design docs
│   │   └── output-obsidian.md                  ← Note formatting rules (frontmatter, wikilinks, citations)
│   │
│   ├── references/                             ← (Task 4, 5, 9) Bundled reference documents
│   │   ├── RAG_POLICY.md                       ← (Task 4) SEP ethical usage, crawl-delay compliance docs
│   │   ├── MCP_SETUP.md                        ← (Task 5) MCP server setup instructions
│   │   ├── USAGE.md                            ← (Task 9) Example usage documentation
│   │   └── EVALUATION.md                       ← (Task 9) Evaluation methodology docs
│   │
│   └── assets/                                 ← (Task 5) Config templates and schemas
│       └── mcp-config.json                     ← (Task 5) MCP server configuration template
│
├── data/                                       ← Runtime data (gitignored except .gitkeep)
│   ├── .gitkeep                                ← (Task 1) Ensures directory exists in git
│   ├── philo.sqlite                            ← (RUNTIME) Created by init.ts, NOT committed
│   └── cache/                                  ← (RUNTIME) SEP fetch cache directory
│       └── .gitkeep                            ← (Task 1) Ensures directory exists in git
│
└── tests/                                      ← ALL test files
    │
    ├── setup.test.ts                           ← (Task 1) Project setup verification
    ├── embedding.test.ts                       ← (Task 1.5) Embedding pipeline verification
    ├── manifest.test.ts                        ← (Task 2) SKILL.md validation
    ├── memory.test.ts                          ← (Task 3) Artifact storage, graph CRUD, provenance, FTS
    ├── rag.test.ts                             ← (Task 4) Fetcher, parser, chunker, cache tests
    ├── mcp.test.ts                             ← (Task 5) Interface/mock verification
    ├── dialogue.test.ts                        ← (Task 6) Socratic flow, Hegelian stub, mode switching
    ├── obsidian.test.ts                        ← (Task 7) Note generation, idempotency, wikilinks
    ├── prompts.test.ts                         ← (Task 8) Prompt file validation
    ├── integration.test.ts                     ← (Task 9) Full E2E flow tests
    │
    └── fixtures/                               ← (Task 4, 9) Test fixtures
        ├── sep/                                ← (Task 4) SEP HTML fixtures for offline testing
        │   └── aristotle-ethics.html           ← (Task 4) Snapshot of real SEP page for chunker regression
        └── golden/                             ← (Task 9) Golden test inputs + expected outputs
            ├── what-is-justice.json            ← (Task 9) Input/expected-structure pairs
            └── i-believe-x.json               ← (Task 9) Challenge-belief golden test
```

### File Count Summary

| Directory | Files | Created In |
|-----------|-------|------------|
| Root config | 4 | Task 1 |
| `src/ports/` | 3 | Task 5 |
| `src/adapters/` | 3 + 3 mocks | Task 5 |
| `src/db/` | 2 + 6 migrations | Task 1, 1.5, 3 |
| `src/embedding/` | 6 | Task 1.5 |
| `src/memory/` | 5 | Task 3 |
| `src/rag/` | 5 | Task 4 |
| `src/dialogue/` | 5 | Task 6 |
| `src/obsidian/` | 3 | Task 7 |
| `src/utils/` | 3 | Task 1 |
| `skill/` | 1 + 4 prompts + 4 refs + 1 asset | Tasks 2, 4, 5, 8, 9 |
| `data/` | 2 .gitkeep | Task 1 |
| `tests/` | 10 + 3 fixtures | Tasks 1-9 (incl. 1.5) |
| **Total** | **~62 files** | |

### Key Structural Decisions (WHY this layout)

1. **`src/` vs `skill/` separation**: `src/` holds TypeScript logic (compiled, tested with Vitest). `skill/` holds what OpenClaw reads directly (SKILL.md, prompts, references, assets). This is intentional — OpenClaw skills are markdown-based instruction sets, not executable code. The TypeScript in `src/` provides the underlying tools/MCP implementations that the skill's prompts orchestrate.

2. **`tests/` at root, not `__tests__/`**: Flat test directory at root matches common TypeScript project convention. Each test file maps 1:1 to a task. No nesting, no confusion about which test covers what.

3. **`src/db/migrations/` with numbered SQL files**: Explicit ordering (001, 002...) makes migration sequence unambiguous. The `migrate.ts` runner reads files in order and applies any not yet in `schema_version`.

4. **`data/` gitignored**: Runtime data (SQLite DB, cache) is never committed. `.gitkeep` files ensure the directory structure exists after clone.

5. **`src/ports/` + `src/adapters/` + `src/adapters/mock/`**: Classic hexagonal architecture. Every external dependency (filesystem, HTTP, database) goes through a port interface. Real implementations in `adapters/`, test doubles in `adapters/mock/`.

6. **No `node_modules/` anywhere in the tree**: Managed by package manager, gitignored.

7. **`src/embedding/` for cross-session continuity**: Vector embeddings stored as SQLite BLOBs (no native extensions). Uses OpenAI `text-embedding-3-large` with dimension reduction to 1024. Cosine similarity in pure TypeScript. Indexes `.sisyphus/plans/**`, `.sisyphus/drafts/**`, `skill/references/**` for semantic session resume.

---

## Work Objectives

### Core Objective
Build a fully functional OpenClaw Workspace Skill that enables philosophical dialogue through Socratic questioning, backed by append-only artifact memory, SEP-sourced RAG with proper compliance, and Obsidian note export.

### Concrete Deliverables
- `skill/SKILL.md` — Skill manifest (name + description only)
- `skill/prompts/` — System, Socratic, Hegelian (stub), Obsidian prompts
- `skill/references/` — Schema docs, RAG policy, config
- `skill/assets/` — Config templates, schema definitions
- `src/` — All TypeScript source (memory, RAG, dialogue, obsidian, ports/adapters, db)
- `data/philo.sqlite` — Unified database (created at runtime, NOT committed)
- `tests/` — Full test suite with TDD coverage (Vitest)
- Test fixtures for offline SEP testing and golden dialogue tests

### Definition of Done
- [ ] Skill loads in OpenClaw without errors
- [ ] Socratic mode generates maieutic questions from user input
- [ ] Hegelian interface is defined but clearly marked as "coming soon"
- [ ] Artifacts are stored immutably with SHA256 hashes
- [ ] SEP articles are fetched with `crawl-delay: 5s` compliance, cached, chunked, and cited
- [ ] Obsidian notes are created with working wikilinks and frontmatter
- [ ] Schema version table exists; migrations can run
- [ ] All tests pass (`bun test`)
- [ ] Golden test fixtures validate chunking and dialogue structure

### Must Have
- SKILL.md with proper frontmatter (`name`, `description` only)
- **Cross-session vector embedding system** (OpenAI `text-embedding-3-large`, SQLite BLOB storage, cosine similarity retrieval)
- Socratic dialogue mode with maieutic questioning
- Hegelian dialogue interface defined (implementation deferred to v1.1)
- Append-only artifact storage with SHA256 hashing
- Citation/provenance model (Source, Chunk with offsets)
- SEP RAG with `crawl-delay: 5s` compliance, caching, and chunking
- Obsidian output with frontmatter and wikilinks
- MCP integration with ports/adapters layer
- Schema versioning with migration support
- Error recovery for network failures and missing resources

### Must NOT Have (Guardrails)
- NO bulk SEP mirroring (fetch on-demand only)
- NO storing copyrighted full-text PDFs (excerpts only)
- NO hardcoded API keys (use OpenClaw config/env)
- NO heavyweight vector DB (FAISS, Qdrant, Pinecone) — use SQLite BLOB + pure TS cosine similarity
- NO embedding of runtime/transient data — only embed project reference files (plans, drafts, skill references)
- NO NotebookLM API calls (concept-only, design interface for future)
- NO breaking OpenClaw's security model (follow skill conventions)
- NO Hegelian mode implementation in v1 (interface only)
- NO additional RAG sources in v1 (SEP only)
- NO multi-user features in v1 (add namespace columns but single-user logic)
- NO `metadata.openclaw` or custom frontmatter fields in SKILL.md (not supported by spec)
- NO full event-sourcing framework (simple append-only table, not complex event replay)

---

## Verification Strategy (MANDATORY)

> **UNIVERSAL RULE: ZERO HUMAN INTERVENTION**
>
> ALL tasks are verified by agent-executed scenarios using tools.

### Test Decision
- **Infrastructure exists**: NO (new project)
- **Automated tests**: YES (TDD)
- **Framework**: Vitest (aligns with OpenClaw ecosystem)

### If TDD Enabled

Each TODO follows RED-GREEN-REFACTOR:

**Task Structure:**
1. **RED**: Write failing test first
2. **GREEN**: Implement minimum code to pass
3. **REFACTOR**: Clean up while keeping green

**Test Setup Task:**
- [ ] 0. Setup Test Infrastructure
  - Install: `bun add -d vitest`
  - Config: Create `vitest.config.ts`
  - Verify: `bun test --help` → shows help
  - Example: Create initial test file
  - Verify: `bun test` → test runs

### Agent-Executed QA Scenarios (MANDATORY — ALL tasks)

> Every task includes Bash/Playwright scenarios for verification.
> These complement TDD tests at integration/E2E level.

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Foundation — Start Immediately):
├── Task 1: Project Setup, Test Infrastructure, Schema Versioning
├── Task 2: SKILL.md Manifest (simplified)
└── Task 5: MCP Configuration with Ports/Adapters Layer

Wave 1.5 (Embedding Foundation — After Task 1):
└── Task 1.5: Cross-Session Vector Embedding System

Wave 2 (Core — After Wave 1.5):
├── Task 3: Memory System (Append-Only Artifacts + Basic Graph + Provenance)
├── Task 4: RAG Pipeline (SEP Compliant Fetcher + Caching + FTS)
└── Task 6: Dialogue Engine (Socratic + Hegelian Interface Stub)

Wave 3 (Output + Polish — After Wave 2):
├── Task 7: Obsidian Publisher
├── Task 8: Prompt Templates
└── Task 9: Integration Tests + Evaluation Harness

Critical Path: Task 1 → Task 1.5 → Task 3 → Task 6 → Task 9
Parallel Speedup: ~30% faster than sequential
```

### Dependency Matrix

| Task | Depends On | Blocks | Can Parallelize With |
|------|------------|--------|---------------------|
| 1 | None | All | None (foundation) |
| 1.5 | 1 | 3, 4, 9 | 2, 5 |
| 2 | 1 | 8 | 1.5, 5 |
| 3 | 1, 1.5 | 6, 9 | 4, 5 (if Wave 1 done) |
| 4 | 1, 5 | 6, 9 | 3 |
| 5 | 1 | 4, 7 | 1.5, 2 |
| 6 | 3, 4 | 9 | 7, 8 |
| 7 | 1, 5 | 9 | 6, 8 |
| 8 | 2 | 9 | 6, 7 |
| 9 | 3, 4, 6, 7, 8 | None | None (final) |

### Agent Dispatch Summary

| Wave | Tasks | Recommended Agents |
|------|-------|-------------------|
| 1 | 1, 2, 5 | task(category="quick", ...) for each |
| 1.5 | 1.5 | task(category="unspecified-high", ...) — embedding pipeline + OpenAI API |
| 2 | 3, 4, 6 | task(category="ultrabrain", ...) for 3, 6; task(category="unspecified-high", ...) for 4 |
| 3 | 7, 8, 9 | task(category="unspecified-low") for 7; task(category="writing") for 8; task(category="ultrabrain") for 9 |

---

## TODOs

### Task 1: Project Setup, Test Infrastructure & Schema Versioning

**What to do**:
- **Delete `socrates/` directory** — previous session created a wrong Next.js project. Remove it entirely: `rm -rf socrates/`
- Create the full directory structure as defined in the **Project Structure Blueprint** above
- Create root config files:
  - `package.json` — name: `philo-agent`, dependencies: `better-sqlite3`; devDependencies: `vitest`, `typescript`, `@types/better-sqlite3`, `@types/node`
  - `tsconfig.json` — target: ES2022, module: NodeNext, strict: true, outDir: dist, rootDir: src
  - `vitest.config.ts` — test files pattern: `tests/**/*.test.ts`
  - `.gitignore` — node_modules, dist, data/philo.sqlite, data/cache/*, !data/.gitkeep, !data/cache/.gitkeep
- Create utility files:
  - `src/utils/hash.ts` — SHA256 hashing function
  - `src/utils/errors.ts` — NotImplementedError, NetworkError, DatabaseError custom classes
  - `src/utils/logger.ts` — Simple console logger with levels (debug/info/warn/error)
- Create DB initialization:
  - `src/db/init.ts` — Creates SQLite DB at `data/philo.sqlite`, enables WAL mode, runs migrations
  - `src/db/migrate.ts` — Migration runner: reads `src/db/migrations/*.sql` in order, applies pending ones, records in `schema_version`
  - `src/db/migrations/001_schema_version.sql`:
    ```sql
    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER PRIMARY KEY,
      applied_at TEXT DEFAULT (datetime('now')),
      description TEXT
    );
    ```
- Create data directory with `.gitkeep` files:
  - `data/.gitkeep`
  - `data/cache/.gitkeep`
- Create OpenClaw skill directory structure:
  - `skill/` (empty directories for prompts/, references/, assets/ — files added in later tasks)
- Setup Vitest and create initial test:
  - `tests/setup.test.ts` — verifies folder structure, DB init, migration runner, WAL mode
- Run `bun install` to install dependencies

**Must NOT do**:
- Don't add unnecessary dependencies beyond what's listed
- Don't configure MCP yet (Task 5)
- Don't create data tables beyond schema_version (Task 3)
- Don't create the `socrates/` project or anything Next.js-related

**Recommended Agent Profile**:
- **Category**: `quick`
  - Reason: Straightforward folder creation, config setup, and simple SQL utility
- **Skills**: `[]`
  - No special skills needed for basic setup
- **Skills Evaluated but Omitted**:
  - `playwright`: No browser interaction needed
  - `git-master`: No git operations in this task

**Parallelization**:
- **Can Run In Parallel**: NO (foundation task)
- **Parallel Group**: Wave 1 (starts first, blocks all others)
- **Blocks**: All other tasks
- **Blocked By**: None

**References**:

**Pattern References**:
- OpenClaw skill directory structure: `references/`, `scripts/`, `assets/` per SKILL.md spec (https://deepwiki.com/numman-ali/openskills/5.1-skill.md-format-specification)
- Standard directory layout from openskills spec: `SKILL.md` at root, optional `references/`, `scripts/`, `assets/`

**API/Type References**:
- Vitest config API: https://vitest.dev/config/

**External References**:
- SQLite WAL mode: https://www.sqlite.org/wal.html
- SQLite PRAGMA: https://www.sqlite.org/pragma.html

**WHY Each Reference Matters**:
- OpenClaw spec: Ensures directory structure follows the actual convention, not assumed patterns
- Vitest: The test framework matching OpenClaw's ecosystem
- SQLite WAL: Enables better concurrency for read-heavy workloads from day 1

**Acceptance Criteria**:

**TDD:**
- [ ] Test file created: `tests/setup.test.ts`
- [ ] Test verifies all directories from Blueprint exist (src/, skill/, data/, tests/)
- [ ] Test verifies SQLite can be initialized at `data/philo.sqlite` with schema_version table
- [ ] Test verifies migration runner applies 001_schema_version.sql
- [ ] Test verifies WAL mode is enabled (PRAGMA journal_mode returns "wal")
- [ ] Test verifies SHA256 hash utility works correctly
- [ ] Test verifies custom error classes instantiate with messages
- [ ] `bun test tests/setup.test.ts` → PASS

**Agent-Executed QA Scenarios:**

```
Scenario: Project structure matches Blueprint
  Tool: Bash
  Preconditions: Task 1 complete
  Steps:
    1. ls philo_agent/src/ports/ → Assert directory exists
    2. ls philo_agent/src/adapters/ → Assert directory exists
    3. ls philo_agent/src/db/migrations/ → Assert directory exists
    4. ls philo_agent/src/memory/ → Assert directory exists (empty ok)
    5. ls philo_agent/src/embedding/ → Assert directory exists (empty ok, populated in Task 1.5)
    6. ls philo_agent/src/rag/ → Assert directory exists (empty ok)
    6. ls philo_agent/src/dialogue/ → Assert directory exists (empty ok)
    7. ls philo_agent/src/obsidian/ → Assert directory exists (empty ok)
    8. ls philo_agent/src/utils/ → Assert hash.ts, errors.ts, logger.ts exist
    9. ls philo_agent/skill/ → Assert directory exists
    10. ls philo_agent/data/ → Assert .gitkeep exists
    11. ls philo_agent/tests/ → Assert setup.test.ts exists
    12. Assert: socrates/ directory does NOT exist
  Expected Result: All directories from Blueprint present, socrates/ deleted
  Failure Indicators: Any Blueprint directory missing, socrates/ still exists
  Evidence: .sisyphus/evidence/task-1-folder-structure.txt

Scenario: Vitest runs successfully
  Tool: Bash
  Preconditions: Dependencies installed
  Steps:
    1. bun test tests/setup.test.ts
    2. Assert: Exit code 0
    3. Assert: Output contains test count
  Expected Result: Test suite executes and passes
  Failure Indicators: Non-zero exit code or "FAIL" in output
  Evidence: .sisyphus/evidence/task-1-vitest-run.txt

Scenario: Schema versioning works
  Tool: Bash
  Preconditions: SQLite initialized by test
  Steps:
    1. Run init.ts to create DB
    2. sqlite3 data/philo.sqlite "SELECT * FROM schema_version;"
    3. Assert: Returns at least 1 row with version 1
    4. sqlite3 data/philo.sqlite "PRAGMA journal_mode;"
    5. Assert: Returns "wal"
  Expected Result: Schema version table exists, WAL mode enabled
  Failure Indicators: Missing table or wrong journal mode
  Evidence: .sisyphus/evidence/task-1-schema-version.txt

Scenario: socrates/ directory is deleted
  Tool: Bash
  Preconditions: None
  Steps:
    1. test -d socrates/ && echo "EXISTS" || echo "DELETED"
    2. Assert: Output is "DELETED"
  Expected Result: Previous wrong project completely removed
  Failure Indicators: socrates/ still exists
  Evidence: .sisyphus/evidence/task-1-cleanup.txt
```

**Commit**: YES
- Message: `feat(philo-agent): initialize project structure with test infra and schema versioning`
- Files: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `src/**`, `skill/`, `data/.gitkeep`, `tests/setup.test.ts`
- Pre-commit: `bun test tests/setup.test.ts`

---

### Task 1.5: Cross-Session Vector Embedding System

**What to do**:

> **PURPOSE**: Enable cross-session continuity by vectorizing project reference files. New sessions query embeddings instead of re-reading all files, minimizing token usage. This is the user's #1 priority for multi-session workflows.

- Create SQL migration `src/db/migrations/006_embeddings.sql`:
  ```sql
  CREATE TABLE IF NOT EXISTS embeddings (
    id TEXT PRIMARY KEY,             -- stable ID: sha256(source_path + chunk_index)
    source_path TEXT NOT NULL,       -- file path relative to project root
    chunk_index INTEGER NOT NULL,    -- position within file
    chunk_text TEXT NOT NULL,         -- original text (for display/context)
    chunk_hash TEXT NOT NULL,         -- sha256 of chunk_text (for dedup/change detection)
    embedding BLOB NOT NULL,          -- Float32Array as binary (1024 dimensions after reduction)
    metadata TEXT DEFAULT '{}',      -- JSON: {heading, section, file_type, updated_at}
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(source_path, chunk_index)
  );
  CREATE INDEX IF NOT EXISTS idx_embeddings_source ON embeddings(source_path);
  CREATE INDEX IF NOT EXISTS idx_embeddings_hash ON embeddings(chunk_hash);
  ```
- Implement `src/embedding/embedder.ts` — OpenAI API client:
  - Call OpenAI `text-embedding-3-large` API with `dimensions: 1024` (reduced from 3072 for 3x storage savings, ~95% accuracy retention)
  - Batch support: up to 2048 inputs per API call
  - Rate limiting: respect OpenAI rate limits (TPM/RPM)
  - Use `OPENAI_API_KEY` from environment (never hardcoded)
  - Fallback: If API unavailable, log warning and skip embedding (don't block other operations)
- Implement `src/embedding/chunker.ts` — File chunker for embedding:
  - **Markdown files** (.md): Chunk by heading hierarchy (h2/h3 sections), ~500-1000 tokens each
  - **TypeScript files** (.ts): Chunk by top-level declarations (function, class, interface, type), preserve JSDoc
  - **JSON/YAML files**: Chunk by top-level keys
  - Each chunk tagged with metadata: `{heading, section, file_type, source_path}`
  - Stable chunk IDs: `sha256(source_path + chunk_index)` for dedup
- Implement `src/embedding/store.ts` — SQLite BLOB vector storage:
  - Store embeddings as `Float32Array` → `Buffer` → SQLite BLOB
  - Retrieve and reconstruct `Float32Array` from BLOB
  - **Pure TypeScript cosine similarity**: No native extensions needed
    ```typescript
    function cosineSimilarity(a: Float32Array, b: Float32Array): number {
      let dot = 0, normA = 0, normB = 0;
      for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
      }
      return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }
    ```
  - Top-k retrieval: Load all embeddings → compute similarities → sort → return top k
  - Performance target: <100ms for 10K vectors at 1024 dimensions (well within SQLite's capability)
- Implement `src/embedding/indexer.ts` — Incremental indexing pipeline:
  - **Watched directories**: `.sisyphus/plans/**`, `.sisyphus/drafts/**`, `skill/references/**`
  - **Incremental**: Hash each chunk; only re-embed if hash changed (saves API calls)
  - **Pipeline**: Read file → chunk → hash-check → embed new/changed → upsert to SQLite
  - **Batch mode**: Process all watched files on demand (e.g., at session start)
  - **Single file mode**: Re-index a specific file after modification
- Implement `src/embedding/retriever.ts` — Semantic search:
  - Embed query text → compute cosine similarity against all stored embeddings → return top-k
  - Return format: `{ chunk_text, source_path, chunk_index, similarity_score, metadata }`
  - Score threshold: Default 0.4 (configurable), discard below threshold
  - Context assembly: Concatenate top-k chunks with source attribution for session resume
- Implement `src/embedding/index.ts` — Re-exports all modules

**Must NOT do**:
- Don't use FAISS, Qdrant, Pinecone, or any heavyweight vector DB
- Don't use native SQLite extensions (sqlite-vss, sqlite-vec) — they have Bun compatibility issues
- Don't embed runtime/transient data (only project reference files)
- Don't block on embedding failures — graceful degradation is mandatory
- Don't store full 3072-dimension vectors — use `dimensions: 1024` reduction
- Don't hardcode OPENAI_API_KEY

**Recommended Agent Profile**:
- **Category**: `unspecified-high`
  - Reason: Multi-module pipeline with API integration, SQLite BLOB handling, and incremental indexing logic
- **Skills**: `[]`
  - No browser or git skills needed; pure TypeScript/API work
- **Skills Evaluated but Omitted**:
  - `playwright`: No browser interaction needed
  - `git-master`: No git operations in this task

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 1.5 (after Task 1, parallel with Tasks 2 and 5)
- **Blocks**: Tasks 3 (memory can use embedding store), 9 (integration tests)
- **Blocked By**: Task 1 (needs SQLite, migration runner, hash utility)

**References**:

**Pattern References**:
- TriliumNext embeddings table: `CREATE TABLE "note_embeddings" (... "embedding" BLOB NOT NULL, "dimension" INTEGER NOT NULL ...)` — production-proven SQLite BLOB storage pattern
- claude-flow embedding cache: `embeddings (key TEXT PRIMARY KEY, embedding BLOB NOT NULL, dimensions INTEGER NOT NULL)` — lightweight caching pattern
- Roo-Code/kilocode embedding profiles: `{ "text-embedding-3-large": { dimension: 3072, scoreThreshold: 0.4 } }` — dimension and threshold config
- Agent-MCP config pattern: `EMBEDDING_MODEL_NAME = 'text-embedding-3-large'`, `EMBEDDING_DIMENSIONS = 1536` — env-based configuration
- mastra embedding router: `{ id: 'text-embedding-3-large', dimensions: 3072, maxInputTokens: 8191 }` — API limits

**API/Type References**:
- OpenAI Embeddings API: `POST https://api.openai.com/v1/embeddings` with `model: "text-embedding-3-large"`, `input: string[]`, `dimensions: 1024`
- Response format: `{ data: [{ embedding: number[], index: number }], usage: { prompt_tokens, total_tokens } }`
- Pricing: ~$0.13/1M tokens for text-embedding-3-large

**Documentation References**:
- OpenAI embeddings guide: https://platform.openai.com/docs/guides/embeddings
- Dimension reduction: OpenAI supports native `dimensions` parameter (MRL — Matryoshka Representation Learning) for text-embedding-3 models

**WHY Each Reference Matters**:
- TriliumNext pattern: Proves SQLite BLOB storage works at production scale for embeddings in an Electron/Node app (similar to our Bun environment)
- Dimension reduction (1024): 3x less storage and 3x faster cosine similarity with ~95% accuracy retention — critical for the user's token efficiency goal
- Agent-MCP env pattern: Shows how to safely configure API keys without hardcoding

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/embedding.test.ts`
- [ ] Test: Markdown chunker splits by h2/h3 headings with correct metadata
- [ ] Test: TypeScript chunker splits by top-level declarations
- [ ] Test: Chunk hash is deterministic (same content → same hash)
- [ ] Test: Embedding BLOB round-trips correctly (store → retrieve → identical Float32Array)
- [ ] Test: Cosine similarity returns 1.0 for identical vectors
- [ ] Test: Cosine similarity returns ~0 for orthogonal vectors
- [ ] Test: Top-k retrieval returns correct number of results sorted by similarity
- [ ] Test: Incremental indexer skips unchanged chunks (hash match → no API call)
- [ ] Test: Retriever respects score threshold (discards below 0.4)
- [ ] Test: Graceful degradation when OPENAI_API_KEY missing (logs warning, returns empty results)
- [ ] `bun test tests/embedding.test.ts` → PASS (10+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Embedding BLOB storage round-trip
  Tool: Bash (bun test runner)
  Preconditions: SQLite initialized with 006_embeddings.sql migration
  Steps:
    1. Create a Float32Array of 1024 random values
    2. Convert to Buffer and store in embeddings table
    3. Retrieve the BLOB from SQLite
    4. Convert back to Float32Array
    5. Assert: All 1024 values match original (within float precision)
    6. Assert: BLOB size is exactly 4096 bytes (1024 × 4 bytes per float32)
  Expected Result: Perfect round-trip fidelity for vector storage
  Failure Indicators: Data corruption, wrong array length, precision loss
  Evidence: .sisyphus/evidence/task-1.5-blob-roundtrip.txt

Scenario: Incremental indexing with hash-based dedup
  Tool: Bash
  Preconditions: Embedding module implemented, mock OpenAI API
  Steps:
    1. Create test markdown file with 3 sections
    2. Run indexer on the file
    3. Assert: 3 chunks created, 3 embeddings stored
    4. Assert: Mock OpenAI API called 1 time (batch of 3)
    5. Run indexer again WITHOUT changing the file
    6. Assert: Mock OpenAI API NOT called again (hashes match, skipped)
    7. Modify one section of the file
    8. Run indexer again
    9. Assert: Mock OpenAI API called 1 time (batch of 1 — only changed chunk)
    10. Assert: Total embeddings in DB is still 3 (upserted, not duplicated)
  Expected Result: Only changed chunks trigger new API calls
  Failure Indicators: Redundant API calls, duplicate rows, missed changes
  Evidence: .sisyphus/evidence/task-1.5-incremental-index.txt

Scenario: Semantic retrieval returns relevant chunks
  Tool: Bash
  Preconditions: 10 chunks indexed from different files (plans, skill refs)
  Steps:
    1. Store 10 chunks with mock embeddings (known cosine similarity relationships)
    2. Query: "Socratic dialogue implementation" (mock embed to be similar to dialogue chunks)
    3. Assert: Top result is from the dialogue-related chunk
    4. Assert: Results sorted by descending similarity score
    5. Assert: All results have similarity ≥ 0.4 (threshold)
    6. Query: "quantum physics equations" (mock embed to be dissimilar)
    7. Assert: Zero results above threshold (philosophical project, no physics content)
  Expected Result: Semantic search surfaces relevant project context
  Failure Indicators: Wrong ranking, threshold not applied, irrelevant results
  Evidence: .sisyphus/evidence/task-1.5-semantic-retrieval.txt

Scenario: Graceful degradation without API key
  Tool: Bash
  Preconditions: OPENAI_API_KEY not set in environment
  Steps:
    1. Attempt to run indexer
    2. Assert: No crash
    3. Assert: Warning logged about missing API key
    4. Assert: Retriever returns empty results (not an error)
    5. Assert: Other modules (memory, RAG, dialogue) unaffected
  Expected Result: System operates without embeddings when API unavailable
  Failure Indicators: Crash, unhandled rejection, blocked operations
  Evidence: .sisyphus/evidence/task-1.5-graceful-degradation.txt
```

**Commit**: YES
- Message: `feat(philo-agent): add cross-session vector embedding system with OpenAI text-embedding-3-large`
- Files: `src/embedding/*.ts`, `src/db/migrations/006_embeddings.sql`, `tests/embedding.test.ts`
- Pre-commit: `bun test tests/embedding.test.ts`

---

### Task 2: SKILL.md Manifest (Simplified)

**What to do**:
- Create `skill/SKILL.md` with **only** `name` and `description` in YAML frontmatter (per actual spec)
- Write markdown content in **imperative form** (per spec guidelines)
- Include sections: Purpose, When to Use, Instructions, Bundled Resources
- Keep under 5,000 words (per spec recommendation)
- Document available commands: `/philosophy`, `/socratic`, `/dialectic-mode`
- Reference bundled resources using relative paths (e.g., `references/RAG_POLICY.md`)

**Must NOT do**:
- Don't add `metadata`, `requirements`, or custom YAML fields (not supported by spec)
- Don't hardcode paths (use relative references from skill directory)
- Don't write in second-person style ("you should...") — use imperative form ("Execute...", "Create...")
- Don't exceed 5,000 words

**Recommended Agent Profile**:
- **Category**: `writing`
  - Reason: Primarily markdown content creation following a specification
- **Skills**: `[]`
  - No special skills needed

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 1 (with Task 5)
- **Blocks**: Task 8
- **Blocked By**: Task 1

**References**:

**Pattern References**:
- SKILL.md Format Specification: https://deepwiki.com/numman-ali/openskills/5.1-skill.md-format-specification — Complete spec showing only `name` and `description` are required fields
- OpenSkills example skill: https://github.com/numman-ali/openskills/blob/main/examples/my-first-skill/SKILL.md — Reference implementation

**Documentation References**:
- Imperative writing style guide: Per spec, use "To begin, install..." not "You should install..."
- Content guidelines: Keep under 5,000 words, use step-by-step procedures

**WHY Each Reference Matters**:
- SKILL.md spec: The previous plan assumed complex frontmatter with `metadata.openclaw` — this reference proves only `name` + `description` are needed, preventing wasted effort and compatibility issues

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/manifest.test.ts`
- [ ] Test parses `skill/SKILL.md` frontmatter successfully
- [ ] Test verifies `name` field exists and equals "philosophical-agent"
- [ ] Test verifies `description` field exists and is non-empty
- [ ] Test verifies NO other YAML fields are present (no `metadata`, no `requirements`)
- [ ] Test verifies content is under 5,000 words
- [ ] `bun test tests/manifest.test.ts` → PASS

**Agent-Executed QA Scenarios:**

```
Scenario: SKILL.md has valid minimal frontmatter
  Tool: Bash
  Preconditions: skill/SKILL.md exists
  Steps:
    1. Read first 10 lines of skill/SKILL.md
    2. Assert: Line 1 is "---"
    3. Assert: Contains "name: philosophical-agent"
    4. Assert: Contains "description:"
    5. Assert: Does NOT contain "metadata:"
    6. Assert: Does NOT contain "requirements:"
    7. Assert: Closing "---" present
  Expected Result: Minimal valid YAML frontmatter per spec
  Failure Indicators: Extra YAML fields or missing required fields
  Evidence: .sisyphus/evidence/task-2-frontmatter.txt

Scenario: SKILL.md content follows imperative style
  Tool: Bash
  Preconditions: skill/SKILL.md exists
  Steps:
    1. Search for "You should" or "you'll need" in skill/SKILL.md
    2. Assert: Zero matches (imperative form required)
    3. Search for sections: "Purpose", "When to Use", "Instructions"
    4. Assert: All three section headings present
  Expected Result: Proper imperative writing style
  Failure Indicators: Second-person language found
  Evidence: .sisyphus/evidence/task-2-style-check.txt
```

**Commit**: YES
- Message: `feat(philo-agent): add SKILL.md manifest with spec-compliant frontmatter`
- Files: `skill/SKILL.md`
- Pre-commit: `bun test tests/manifest.test.ts`

---

### Task 3: Memory System (Append-Only Artifacts + Basic Graph + Provenance)

**What to do**:
- Create SQL migration files in `src/db/migrations/`:
  - `002_artifacts.sql` — Append-only artifact storage:
    ```sql
    CREATE TABLE artifacts (
      artifact_id TEXT PRIMARY KEY,
      sha256 TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now')),
      source_type TEXT NOT NULL,  -- 'session' | 'sep' | 'user'
      source_ref TEXT,
      content TEXT NOT NULL,
      content_type TEXT DEFAULT 'text/plain',
      user_id TEXT DEFAULT 'default',
      session_id TEXT DEFAULT 'default'
    );
    ```
  - `003_graph.sql` — Knowledge graph tables:
    ```sql
    -- concepts, claims (with modality), arguments, questions, graph_edges
    -- Each node has artifact_id FK, user_id, session_id with defaults
    -- graph_edges has relation_type: supports/attacks/clarifies/depends-on
    ```
  - `004_provenance.sql` — Provenance tables:
    ```sql
    -- sources (url, retrieved_at, etag, last_modified, cache_path)
    -- chunks (source_id FK, heading_path, para_range, url_anchor, content, start_offset, end_offset)
    -- chunk_claims (chunk_id, claim_id) — which chunk supports which claim
    ```
  - `005_fts.sql` — FTS5 virtual table:
    ```sql
    CREATE VIRTUAL TABLE chunks_fts USING fts5(content, content=chunks, content_rowid=rowid);
    ```
- Implement TypeScript modules in `src/memory/`:
  - `artifacts.ts` — Artifact storage with SHA256 hashing and deduplication
  - `graph.ts` — Graph node CRUD operations with typed relations
  - `provenance.ts` — Source/Chunk/chunk_claims management
  - `search.ts` — FTS5 search over chunks
  - `index.ts` — Re-exports all memory modules

**Must NOT do**:
- Don't add vector embeddings (FTS5 first, embeddings are v2+)
- Don't implement complex event replay (simple append-only, not full event sourcing)
- Don't add Merkle chain or cryptographic verification
- Don't implement multi-user logic (add columns only, use defaults)

**Recommended Agent Profile**:
- **Category**: `ultrabrain`
  - Reason: Complex data modeling with multiple related schemas, migration sequencing, and graph relationships
- **Skills**: `[]`
  - No special skills needed; pure TypeScript/SQL logic

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 2 (with Tasks 4, 6)
- **Blocks**: Tasks 6, 9
- **Blocked By**: Task 1

**References**:

**Pattern References**:
- SQLite FTS5 documentation: https://www.sqlite.org/fts5.html — Full-text search configuration
- Oracle recommendation: Concept/Claim/Argument/Question graph model with typed relations

**API/Type References**:
- better-sqlite3 or bun:sqlite API for synchronous SQLite access
- SHA256: Use `crypto.createHash('sha256')` from Node.js crypto module

**Documentation References**:
- SQLite WAL mode: https://www.sqlite.org/wal.html — Already enabled in Task 1
- SQLite data types: https://www.sqlite.org/datatype3.html

**WHY Each Reference Matters**:
- FTS5: Core retrieval mechanism for philosophical text; understand tokenizers and ranking
- Oracle graph model: Provides the node types and relation types validated by architecture review
- better-sqlite3: Synchronous API simplifies transaction handling for migrations

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/memory.test.ts`
- [ ] Test: Migration runner applies 002-005 in order after 001
- [ ] Test: Can create and retrieve artifact by ID
- [ ] Test: Artifact SHA256 hash matches content; duplicate content returns existing artifact
- [ ] Test: Can create Concept node with artifact reference
- [ ] Test: Can create Claim with modality (asserted/considered/rejected)
- [ ] Test: Can link Claim to Argument via typed edge (supports/attacks)
- [ ] Test: Can create Source and Chunk with provenance
- [ ] Test: Can link Chunk to Claim via chunk_claims
- [ ] Test: FTS search returns relevant chunks ranked by relevance
- [ ] Test: Namespace columns exist with defaults
- [ ] `bun test tests/memory.test.ts` → PASS (10+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Artifact storage with hash verification and dedup
  Tool: Bash (bun REPL or test runner)
  Preconditions: Memory module implemented, DB initialized
  Steps:
    1. Create artifact with content "Virtue is knowledge - Socrates"
    2. Assert: Returned artifact_id is valid UUID/integer
    3. Assert: SHA256 matches expected hash for content
    4. Create artifact with SAME content again
    5. Assert: Returns SAME artifact_id (deduplication)
    6. Retrieve artifact by ID
    7. Assert: Retrieved content equals original
  Expected Result: Artifacts stored with integrity and deduplicated
  Failure Indicators: Different IDs for same content, hash mismatch
  Evidence: .sisyphus/evidence/task-3-artifact-dedup.txt

Scenario: Knowledge graph CRUD with typed relations
  Tool: Bash
  Preconditions: Graph tables exist
  Steps:
    1. Create Concept: "Virtue" with definition "Excellence of character"
    2. Create Claim: "Virtue is knowledge" with modality "asserted"
    3. Create edge: Claim → Concept with relation "clarifies"
    4. Create Argument: conclusion "Therefore virtue can be taught"
    5. Create edge: Claim → Argument with relation "supports"
    6. Query graph for Concept "Virtue"
    7. Assert: Returns Concept with linked Claim and Argument
    8. Assert: Edge types are correct (clarifies, supports)
  Expected Result: Graph relationships maintained with typed edges
  Failure Indicators: Missing relations, wrong edge types
  Evidence: .sisyphus/evidence/task-3-graph-crud.txt

Scenario: Provenance linking works
  Tool: Bash
  Preconditions: Source and Chunk tables exist
  Steps:
    1. Create Source: url="https://plato.stanford.edu/entries/aristotle-ethics/", retrieved_at=now
    2. Create Chunk: source_id=above, heading_path="Eudaimonia > Definition", content="..."
    3. Create Claim: "Happiness is activity of soul in accordance with virtue"
    4. Link chunk to claim via chunk_claims
    5. Query: What chunks support this claim?
    6. Assert: Returns the correct chunk with source URL
  Expected Result: Full provenance chain from claim → chunk → source
  Failure Indicators: Broken foreign key links
  Evidence: .sisyphus/evidence/task-3-provenance.txt

Scenario: FTS search returns relevant chunks
  Tool: Bash
  Preconditions: Chunks indexed in FTS5
  Steps:
    1. Insert 5 chunks with varying philosophical content
    2. Search FTS for "eudaimonia"
    3. Assert: Results contain chunk mentioning eudaimonia
    4. Assert: Results are ranked by relevance
    5. Search for "quantum mechanics"
    6. Assert: Zero results (not philosophical content in test data)
  Expected Result: FTS returns relevant, ranked results
  Failure Indicators: Wrong results or no ranking
  Evidence: .sisyphus/evidence/task-3-fts-search.txt
```

**Commit**: YES
- Message: `feat(philo-agent): implement memory system with artifacts, graph, provenance, and FTS`
- Files: `src/memory/*.ts`, `src/db/migrations/002-005*.sql`
- Pre-commit: `bun test tests/memory.test.ts`

---

### Task 4: RAG Pipeline (SEP Compliant Fetcher + Caching + FTS)

**What to do**:
- Implement TypeScript modules in `src/rag/`:
  - `fetcher.ts` — SEP article fetcher with **strict `crawl-delay: 5s` compliance**
    - Exponential backoff on failures (5s → 10s → 20s → 40s, max 60s)
    - Conditional requests with `ETag` / `Last-Modified` headers
    - Uses `IHttpClient` port from `src/ports/http-client.ts`
  - `cache.ts` — Local fetch cache
    - Keyed by canonical SEP URL + retrieval timestamp
    - Cache directory: `data/cache/`
    - "No network" mode for tests (serve entirely from cache)
  - `parser.ts` — HTML content parser
    - Extract main article body (skip navigation, footer, bibliography)
    - Handle SEP-specific HTML structure
  - `chunker.ts` — Section-based chunker
    - Chunk by heading hierarchy (h2/h3 sections)
    - Stable chunk IDs: `sha256(url + heading_path + ordinal)`
    - Store metadata: entry, section_path, para_range, url_anchor, start_offset, end_offset
    - Citation spans (exact text offsets within chunk)
  - `index.ts` — Re-exports; orchestrates fetch → parse → chunk → index pipeline
- Index chunks into FTS5 (using memory module from Task 3)
- Create `skill/references/RAG_POLICY.md` documenting ethical usage
- Create snapshot regression fixture: `tests/fixtures/sep/aristotle-ethics.html`

**Must NOT do**:
- Don't bulk crawl SEP (on-demand only, one article at a time)
- Don't store full articles without chunking
- Don't ignore `crawl-delay: 5` from robots.txt
- Don't fetch from `/archives/` (blocked by robots.txt)
- Don't send more than 1 request per 5 seconds
- Don't skip caching (always cache fetched HTML locally)

**Recommended Agent Profile**:
- **Category**: `unspecified-high`
  - Reason: Web scraping compliance + text processing pipeline + caching layer
- **Skills**: `[]`
  - No special browser skills needed; server-side fetch only

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 2 (with Tasks 3, 6)
- **Blocks**: Tasks 6, 9
- **Blocked By**: Task 1, Task 5 (MCP fetch config)

**References**:

**Pattern References**:
- SEP base URL: `https://plato.stanford.edu/entries/`
- SEP robots.txt: `crawl-delay: 5`, `/entries/` allowed, `/archives/` blocked (all case variations)
- HTML structure of SEP articles: Use `https://plato.stanford.edu/entries/aristotle-ethics/` as reference fixture

**API/Type References**:
- Fetch API with `ETag`/`If-None-Match` headers for conditional requests
- `p-limit` or `bottleneck` npm packages for rate limiting

**Documentation References**:
- robots.txt specification: https://www.robotstxt.org/robotstxt.html
- HTTP conditional requests: https://developer.mozilla.org/en-US/docs/Web/HTTP/Conditional_requests

**WHY Each Reference Matters**:
- SEP robots.txt: CRITICAL — the previous plan had wrong rate limiting (1s vs 5s). Non-compliance risks IP blocking
- Conditional requests: Reduces network load and respects SEP infrastructure
- Reference SEP article: Needed for snapshot regression tests to detect HTML structure changes

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/rag.test.ts`
- [ ] Test: Fetcher enforces 5s minimum delay between requests (mock timing)
- [ ] Test: Fetcher uses ETag for conditional requests (returns 304 when cached)
- [ ] Test: "No network" mode serves from cache without HTTP calls
- [ ] Test: HTML parsing extracts article content, skips navigation/footer
- [ ] Test: Chunking produces sections with metadata (heading_path, url_anchor)
- [ ] Test: Chunk IDs are stable (same article → same chunk IDs)
- [ ] Test: FTS search returns relevant chunks with citation URL
- [ ] Test: Exponential backoff kicks in on 429/5xx responses
- [ ] Test: `/archives/` paths are rejected (not fetched)
- [ ] `bun test tests/rag.test.ts` → PASS (9+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Fetch and chunk SEP article with compliance
  Tool: Bash
  Preconditions: RAG module implemented, network available
  Steps:
    1. Fetch article: "aristotle-ethics" (well-known, stable structure)
    2. Assert: Response received (non-empty HTML)
    3. Assert: At least 5 seconds passed since any previous fetch
    4. Parse and chunk
    5. Assert: At least 5 chunks produced
    6. Assert: First chunk has metadata.heading_path (e.g., "1. Preliminaries")
    7. Assert: Chunk includes url_anchor for citation
    8. Assert: HTML from cache is stored locally
  Expected Result: Article fetched compliantly, chunked with metadata, cached
  Failure Indicators: Rate limit violation, missing metadata, no cache file
  Evidence: .sisyphus/evidence/task-4-fetch-chunk.txt

Scenario: Conditional request uses ETag
  Tool: Bash
  Preconditions: Article already cached from previous scenario
  Steps:
    1. Fetch same article again
    2. Assert: Request includes "If-None-Match" header with cached ETag
    3. If 304 response: Assert no new content downloaded
    4. If 200 response: Assert cache updated with new ETag
  Expected Result: Conditional request reduces unnecessary transfers
  Failure Indicators: Missing ETag header, full re-download without checking
  Evidence: .sisyphus/evidence/task-4-conditional-request.txt

Scenario: FTS search returns relevant chunks with citations
  Tool: Bash
  Preconditions: "aristotle-ethics" article indexed
  Steps:
    1. Search for "eudaimonia"
    2. Assert: Results contain chunk mentioning eudaimonia
    3. Assert: Result includes source URL (https://plato.stanford.edu/entries/aristotle-ethics/)
    4. Assert: Result includes url_anchor for direct link
    5. Search for "quantum entanglement"
    6. Assert: Zero results from SEP content
  Expected Result: Search finds relevant philosophy content with proper citations
  Failure Indicators: No results for valid query, missing citation data
  Evidence: .sisyphus/evidence/task-4-fts-search.txt

Scenario: Archives path is rejected
  Tool: Bash
  Preconditions: RAG module implemented
  Steps:
    1. Attempt to fetch from /archives/ path
    2. Assert: Request is rejected before HTTP call
    3. Assert: Error message mentions robots.txt compliance
  Expected Result: Blocked paths are not fetched
  Failure Indicators: HTTP request actually sent to archives
  Evidence: .sisyphus/evidence/task-4-archives-blocked.txt

Scenario: Chunker regression on real SEP page
  Tool: Bash
  Preconditions: Snapshot fixture exists for aristotle-ethics
  Steps:
    1. Run chunker on saved HTML fixture
    2. Compare chunk count, heading paths, and IDs to snapshot
    3. Assert: Output matches snapshot (or acceptable diff tolerance)
  Expected Result: Chunker produces consistent results
  Failure Indicators: Chunk count drift, ID changes
  Evidence: .sisyphus/evidence/task-4-chunker-regression.txt
```

**Commit**: YES
- Message: `feat(philo-agent): implement SEP RAG pipeline with 5s crawl-delay compliance and caching`
- Files: `src/rag/*.ts`, `skill/references/RAG_POLICY.md`, `tests/fixtures/sep/`
- Pre-commit: `bun test tests/rag.test.ts`

---

### Task 5: MCP Configuration with Ports/Adapters Layer

**What to do**:
- Configure MCP servers in OpenClaw workspace config structure:
  - **Filesystem MCP**: Obsidian vault path (configurable) + skill data directory
  - **Fetch MCP**: HTTP access for SEP with caching headers
  - **SQLite MCP**: Connect to `data/philo.sqlite`
- Create `skill/assets/mcp-config.json` as config template
- **Create ports/adapters interfaces** for all MCP interactions:
  - `IFileSystem`: `readFile`, `writeFile`, `listDir`, `exists`
  - `IHttpClient`: `fetch(url, headers)` with rate limiting built-in
  - `IDatabase`: `query`, `run`, `transaction`
- Create mock implementations of each interface for testing
- Document MCP setup in skill instructions and `skill/references/MCP_SETUP.md`

**Must NOT do**:
- Don't give filesystem access beyond Obsidian vault + skill data
- Don't disable caching for SEP fetches
- Don't hardcode Obsidian vault path (use configuration)
- Don't skip the ports/adapters layer (critical for testability)

**Recommended Agent Profile**:
- **Category**: `quick`
  - Reason: Configuration file creation + interface definitions
- **Skills**: `[]`
  - No special skills needed

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 1 (with Task 2)
- **Blocks**: Tasks 4 (fetch), 7 (filesystem)
- **Blocked By**: Task 1

**References**:

**Pattern References**:
- MCP specification architecture: https://modelcontextprotocol.io/specification/2025-06-18/architecture — Client-host-server model
- MCP server packages: `@modelcontextprotocol/server-filesystem`, `@anthropic/fetch` (npm)
- Ports/adapters pattern: https://alistair.cockburn.us/hexagonal-architecture/

**Documentation References**:
- OpenClaw MCP integration: Check OpenClaw docs for workspace MCP configuration format
- MCP tools API: https://modelcontextprotocol.io/specification/2025-06-18/server/tools

**WHY Each Reference Matters**:
- MCP spec: Understanding client-host-server boundaries for correct configuration
- Ports/adapters: Oracle specifically recommended this for test mockability — without it, every test needs real MCP servers running
- OpenClaw config: The skill needs to tell OpenClaw which MCP servers to start

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/mcp.test.ts`
- [ ] Test: MCP config JSON is valid and parseable
- [ ] Test: Filesystem paths are properly scoped (no root access)
- [ ] Test: IFileSystem interface has required methods
- [ ] Test: IHttpClient interface includes rate limiting
- [ ] Test: IDatabase interface supports transactions
- [ ] Test: Mock implementations pass same interface tests as real ones
- [ ] `bun test tests/mcp.test.ts` → PASS

**Agent-Executed QA Scenarios:**

```
Scenario: MCP config validates correctly
  Tool: Bash
  Preconditions: Config file exists
  Steps:
    1. Read skill/assets/mcp-config.json
    2. Parse as JSON
    3. Assert: No parse errors
    4. Assert: Contains "filesystem" server config
    5. Assert: Contains "fetch" server config
    6. Assert: Contains "sqlite" server config
  Expected Result: Valid MCP configuration with all three servers
  Failure Indicators: JSON parse error, missing server configs
  Evidence: .sisyphus/evidence/task-5-mcp-config.txt

Scenario: Filesystem MCP scoped correctly
  Tool: Bash
  Preconditions: MCP config exists
  Steps:
    1. Extract allowedPaths from filesystem config
    2. Assert: Contains Obsidian vault placeholder ("${OBSIDIAN_VAULT_PATH}")
    3. Assert: Contains skill data directory
    4. Assert: Does NOT contain "/" or "/home" or any root-level path
  Expected Result: Filesystem access properly restricted
  Failure Indicators: Overly permissive paths
  Evidence: .sisyphus/evidence/task-5-fs-scope.txt

Scenario: Mock implementations satisfy interfaces
  Tool: Bash
  Preconditions: Interfaces and mocks implemented
  Steps:
    1. Run tests using mock IFileSystem
    2. Assert: Can write and read a file
    3. Run tests using mock IHttpClient
    4. Assert: Rate limiting enforced (mock timer)
    5. Run tests using mock IDatabase
    6. Assert: Transaction commit/rollback works
  Expected Result: Mocks are fully functional for testing
  Failure Indicators: Interface method missing on mock
  Evidence: .sisyphus/evidence/task-5-mock-tests.txt
```

**Commit**: YES
- Message: `feat(philo-agent): configure MCP servers with ports/adapters for testability`
- Files: `skill/assets/mcp-config.json`, `src/ports/`, `src/adapters/`, `skill/references/MCP_SETUP.md`
- Pre-commit: `bun test tests/mcp.test.ts`

---

### Task 6: Dialogue Engine (Socratic + Hegelian Interface)

**What to do**:
- Define shared dialogue interface:
  ```typescript
  interface DialoguePolicy {
    name: string;
    generateResponse(state: DialogueState, input: string, context: RetrievedContext): DialogueResponse;
    extractStructures(response: DialogueResponse): ExtractedStructure[];
  }
  ```
- Implement `SocraticPolicy`:
  - Generates maieutic questions from user statements
  - Probes assumptions, definitions, and implications
  - Tracks dialogue phase informally (questioning → deeper questioning → synthesis)
  - Includes citations from RAG context when available
- Define `HegelianPolicy` **interface stub** with clear "v1.1 — Coming Soon" marker:
  - Interface defined with method signatures
  - Implementation throws `NotImplementedError("Hegelian mode available in v1.1")`
  - Document the intended thesis/antithesis/synthesis flow in comments
- Implement mode switching via user command (currently only Socratic active)
- Integrate memory retrieval for context (query relevant concepts/claims)
- Integrate RAG for sourced responses (include citations)
- Extract structured objects from responses (Concept, Claim, Question) for graph storage
- **Error handling**: Graceful degradation when RAG/memory unavailable
- **Logging**: Log dialogue decisions for debugging (which context was used, why)

**Must NOT do**:
- Don't implement Hegelian mode logic (stub only)
- Don't hardcode philosophical positions
- Don't skip citations when using RAG content
- Don't fail hard if SEP is unreachable (degrade gracefully, dialogue continues without RAG)

**Recommended Agent Profile**:
- **Category**: `ultrabrain`
  - Reason: Core logic implementing philosophical dialogue method with RAG integration and structure extraction
- **Skills**: `[]`
  - No special skills; complex TypeScript logic with prompt design

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 2 (with Tasks 3, 4 — but depends on both)
- **Blocks**: Task 9
- **Blocked By**: Tasks 3 (memory), 4 (RAG)

**References**:

**Pattern References**:
- Socratic Method overview: https://plato.stanford.edu/entries/socrates/#SocMet — Questioning techniques
- "Revisited Socratic Knowledge Interaction Framework" (Tonekaboni & Soleymani, 2025) — 4-phase model: Elenchus, Maieutics, Aporia, Dialectic — design interface to accommodate these phases in future
- Oracle recommendation: `(state, input) → response` with strategy pattern for mode switching

**API/Type References**:
- Task 3 Memory API: The graph CRUD operations and FTS search
- Task 4 RAG API: The chunk retrieval and citation generation

**Documentation References**:
- Hegelian Dialectic: https://plato.stanford.edu/entries/hegel-dialectics/ — For documenting the stub's intended behavior

**WHY Each Reference Matters**:
- Socratic Method (SEP): Authoritative source on maieutic questioning — the dialogue must authentically reflect Socratic practice
- Academic 4-phase model: Future evolution path; designing the interface now to support phases later prevents refactoring
- Oracle strategy pattern: Validated approach for extensible dialogue modes

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/dialogue.test.ts`
- [ ] Test: SocraticPolicy.generateResponse produces a question from user statement
- [ ] Test: Response includes "?" (it's a question)
- [ ] Test: Response probes the user's statement (not generic)
- [ ] Test: When RAG context available, response includes citation
- [ ] Test: When RAG unavailable, response still generates (graceful degradation)
- [ ] Test: extractStructures returns at least one Concept or Question
- [ ] Test: HegelianPolicy throws NotImplementedError with clear message
- [ ] Test: Mode switching returns correct policy by name
- [ ] Test: Dialogue state accumulates across turns
- [ ] `bun test tests/dialogue.test.ts` → PASS (8+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Socratic questioning flow
  Tool: Bash (run dialogue engine directly)
  Preconditions: Dialogue module implemented, memory and RAG modules available
  Steps:
    1. Initialize SocraticPolicy
    2. Input: "I believe happiness is the highest good"
    3. Get response
    4. Assert: Response contains "?" (it's a question)
    5. Assert: Response relates to "happiness" or "good" (not generic)
    6. Input: "Because happiness is what everyone pursues"
    7. Get response
    8. Assert: Follow-up question deepens inquiry (references "pursuit" or "everyone")
    9. Assert: extractStructures returns at least one Concept ("happiness" or "good")
  Expected Result: Authentic maieutic questioning that probes the user's assumptions
  Failure Indicators: Generic questions, no structure extraction
  Evidence: .sisyphus/evidence/task-6-socratic-flow.txt

Scenario: RAG-enhanced Socratic response with citation
  Tool: Bash
  Preconditions: "aristotle-ethics" chunks indexed in FTS
  Steps:
    1. Initialize SocraticPolicy
    2. Input: "What did Aristotle think about eudaimonia?"
    3. Get response with RAG context
    4. Assert: Response references SEP content
    5. Assert: Response includes citation URL (plato.stanford.edu/entries/aristotle-ethics/)
    6. Assert: Response still asks a follow-up question (Socratic, not just informational)
  Expected Result: RAG-informed Socratic dialogue with proper citation
  Failure Indicators: No citation, no question, hallucinated content
  Evidence: .sisyphus/evidence/task-6-rag-socratic.txt

Scenario: Graceful degradation without RAG
  Tool: Bash
  Preconditions: Dialogue module with RAG deliberately unavailable
  Steps:
    1. Mock RAG to return empty/error
    2. Input: "Is justice a virtue?"
    3. Get response
    4. Assert: Response is still a valid Socratic question
    5. Assert: No error thrown
    6. Assert: No hallucinated citations
  Expected Result: Dialogue continues without RAG, clearly without sourced claims
  Failure Indicators: Error thrown, fake citations
  Evidence: .sisyphus/evidence/task-6-no-rag-degradation.txt

Scenario: Hegelian mode returns NotImplementedError
  Tool: Bash
  Preconditions: HegelianPolicy stub exists
  Steps:
    1. Attempt to call HegelianPolicy.generateResponse
    2. Assert: NotImplementedError thrown
    3. Assert: Error message contains "v1.1" or "Coming Soon"
  Expected Result: Clear, informative error for unimplemented mode
  Failure Indicators: Silent failure, vague error message
  Evidence: .sisyphus/evidence/task-6-hegelian-stub.txt
```

**Commit**: YES
- Message: `feat(philo-agent): implement Socratic dialogue engine with RAG integration and Hegelian stub`
- Files: `src/dialogue/socratic.ts`, `src/dialogue/hegelian.ts`, `src/dialogue/types.ts`, `src/dialogue/extractor.ts`, `src/dialogue/index.ts`, `tests/dialogue.test.ts`
- Pre-commit: `bun test tests/dialogue.test.ts`

---

### Task 7: Obsidian Publisher

**What to do**:
- Implement Markdown note generator with YAML frontmatter:
  ```yaml
  ---
  id: <stable-id>
  created: <ISO datetime>
  type: session | concept | argument
  tags: [philosophy, socratic]
  source: philosophical-agent
  ---
  ```
- Generate session notes from dialogue exchanges
- Add wikilink generation for concept cross-references (`[[Concept Name]]`)
- Create basic concept pages from extracted graph nodes
- Use MCP filesystem (via ports/adapters) to write to Obsidian vault
- Include stable IDs for note deduplication:
  - Session notes: `session-<session_id>`
  - Concept pages: `concept-<concept_name_slug>`
- Content-addressed IDs only for source/chunk references, NOT for all derived objects
- Idempotent export: re-running produces same output (no duplicate notes)

**Must NOT do**:
- Don't overwrite existing user-created notes (check for manual edits)
- Don't create broken wikilinks (only link to concepts that have pages)
- Don't generate argument map visualizations (v2+ feature)
- Don't hash every derived object (only sources/chunks need content-addressed IDs)

**Recommended Agent Profile**:
- **Category**: `unspecified-low`
  - Reason: Markdown generation with file I/O through MCP adapter
- **Skills**: `[]`
  - No special skills needed

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 3 (with Tasks 6, 8)
- **Blocks**: Task 9
- **Blocked By**: Tasks 1, 5

**References**:

**Pattern References**:
- Obsidian Markdown syntax: https://help.obsidian.md/Editing+and+formatting/Basic+formatting+syntax
- Wikilinks: `[[Note Name]]` or `[[Note Name|Display Text]]`
- Obsidian YAML frontmatter: Between `---` delimiters, standard YAML

**API/Type References**:
- Task 5 IFileSystem interface: For writing notes to Obsidian vault
- Task 3 Memory API: For querying concepts and session data

**WHY Each Reference Matters**:
- Obsidian syntax: Notes must be compatible with Obsidian's parser, not just generic Markdown
- IFileSystem: All I/O goes through the ports/adapters layer, enabling testing without real filesystem

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/obsidian.test.ts`
- [ ] Test: Session note has valid YAML frontmatter with required fields
- [ ] Test: Note includes stable ID in frontmatter
- [ ] Test: Wikilinks use `[[Concept Name]]` format
- [ ] Test: Concept page generated from graph Concept node
- [ ] Test: Re-export produces identical output (idempotent)
- [ ] Test: Wikilinks only point to existing concepts (no broken links)
- [ ] `bun test tests/obsidian.test.ts` → PASS (6+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Generate valid Obsidian session note
  Tool: Bash
  Preconditions: Publisher module implemented, mock filesystem
  Steps:
    1. Generate session note from test dialogue data
    2. Assert: Note starts with "---" (frontmatter)
    3. Assert: Frontmatter contains "id:" field with stable ID
    4. Assert: Frontmatter contains "type: session"
    5. Assert: Note body contains dialogue exchange
    6. Assert: Note contains at least one wikilink "[[" + "]]"
    7. Assert: File extension is .md
  Expected Result: Valid Obsidian-compatible session note
  Failure Indicators: Missing frontmatter, no wikilinks, wrong file extension
  Evidence: .sisyphus/evidence/task-7-session-note.txt

Scenario: Concept page generated from graph
  Tool: Bash
  Preconditions: Concept "Eudaimonia" exists in graph
  Steps:
    1. Generate concept page for "Eudaimonia"
    2. Assert: Note has id "concept-eudaimonia"
    3. Assert: Note has type "concept"
    4. Assert: Body includes definition from graph
    5. Assert: Body includes related claims (if any)
    6. Assert: Wikilinks to related concepts present
  Expected Result: Concept page with rich philosophical content
  Failure Indicators: Missing definition, no related content
  Evidence: .sisyphus/evidence/task-7-concept-page.txt

Scenario: Idempotent export
  Tool: Bash
  Preconditions: Notes already generated
  Steps:
    1. Export notes once
    2. Capture file list and content hashes
    3. Export notes again (same data)
    4. Compare file list and content hashes
    5. Assert: Identical output (no duplicates, no changes)
  Expected Result: Re-export produces same files
  Failure Indicators: Duplicate files, content differences
  Evidence: .sisyphus/evidence/task-7-idempotent.txt
```

**Commit**: YES
- Message: `feat(philo-agent): implement Obsidian publisher with session notes and concept pages`
- Files: `src/obsidian/publisher.ts`, `src/obsidian/templates.ts`, `src/obsidian/index.ts`, `tests/obsidian.test.ts`
- Pre-commit: `bun test tests/obsidian.test.ts`

---

### Task 8: Prompt Templates

**What to do**:
- Create `skill/prompts/system.md` — Global constraints, tool-use policy, citation rules, error handling
- Create `skill/prompts/socratic.md` — Maieutic questioning instructions:
  - How to generate probing questions
  - When to challenge assumptions vs. elicit definitions
  - How to incorporate RAG context naturally
  - Citation format requirements
  - Phase-aware hints (currently informal; formalized in v2)
- Create `skill/prompts/hegelian.md` — Stub with intended dialectical progression:
  - Clearly marked as "v1.1 — Not yet active"
  - Documents intended thesis/antithesis/synthesis flow
  - Serves as design document for future implementation
- Create `skill/prompts/output-obsidian.md` — Note formatting rules:
  - Frontmatter structure
  - Wikilink conventions
  - Citation format in notes
- Use `{baseDir}` placeholder for paths (per OpenClaw convention)
- Write in **imperative form** (per SKILL.md spec)

**Must NOT do**:
- Don't include sensitive information in prompts
- Don't hardcode specific philosophical positions
- Don't write in second-person style
- Don't implement Hegelian prompt as if it were active

**Recommended Agent Profile**:
- **Category**: `writing`
  - Reason: Prompt engineering and documentation — high-quality natural language needed
- **Skills**: `[]`
  - No special skills needed

**Parallelization**:
- **Can Run In Parallel**: YES
- **Parallel Group**: Wave 3 (with Tasks 6, 7)
- **Blocks**: Task 9
- **Blocked By**: Task 2 (SKILL.md defines prompt references)

**References**:

**Pattern References**:
- OpenClaw prompt patterns: Imperative form, step-by-step procedures
- Socratic questioning techniques: https://plato.stanford.edu/entries/socrates/#SocMet
- Academic 4-phase model: Elenchus, Maieutics, Aporia, Dialectic — include awareness in socratic.md for future

**Documentation References**:
- SKILL.md writing guidelines: https://deepwiki.com/numman-ali/openskills/5.1-skill.md-format-specification — Imperative form, under 5,000 words per file
- Hegelian dialectic structure: https://plato.stanford.edu/entries/hegel-dialectics/

**WHY Each Reference Matters**:
- Socratic Method (SEP): Prompts must authentically represent Socratic practice, not a pop-culture caricature
- 4-phase model: Even though v1 doesn't implement phases formally, the prompts should be written with awareness of this future direction
- SKILL.md guidelines: Prompts are loaded by OpenClaw agents — they must follow the platform's content conventions

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/prompts.test.ts`
- [ ] Test: All 4 prompt files exist and are non-empty
- [ ] Test: system.md contains "citation" section
- [ ] Test: system.md contains "tool-use" section
- [ ] Test: socratic.md contains "question" or "maieutic"
- [ ] Test: hegelian.md contains "v1.1" or "Coming Soon"
- [ ] Test: output-obsidian.md contains "frontmatter" and "wikilink"
- [ ] Test: All prompts use `{baseDir}` placeholder (at least one occurrence per file)
- [ ] Test: No prompt contains "you should" (imperative form check)
- [ ] `bun test tests/prompts.test.ts` → PASS

**Agent-Executed QA Scenarios:**

```
Scenario: All prompt files exist with correct content
  Tool: Bash
  Preconditions: Prompt templates created
  Steps:
    1. ls skill/prompts/
    2. Assert: system.md exists and size > 200 bytes
    3. Assert: socratic.md exists and size > 200 bytes
    4. Assert: hegelian.md exists and size > 100 bytes
    5. Assert: output-obsidian.md exists and size > 200 bytes
    6. Search all prompts for "you should" or "You'll need"
    7. Assert: Zero matches (imperative form)
  Expected Result: All prompts present, non-trivial, imperative form
  Failure Indicators: Missing files, too small, second-person language
  Evidence: .sisyphus/evidence/task-8-prompts-check.txt

Scenario: Hegelian prompt clearly marked as stub
  Tool: Bash
  Preconditions: hegelian.md exists
  Steps:
    1. Read hegelian.md
    2. Assert: Contains "v1.1" or "Coming Soon" or "Not yet active"
    3. Assert: Contains "thesis" and "antithesis" and "synthesis" (design docs)
    4. Assert: Does NOT contain implementation instructions (no "Execute...", "Generate...")
  Expected Result: Clear stub with design documentation for future
  Failure Indicators: Looks like an active prompt, missing stub marker
  Evidence: .sisyphus/evidence/task-8-hegelian-stub.txt
```

**Commit**: YES
- Message: `feat(philo-agent): add prompt templates for Socratic mode and Hegelian stub`
- Files: `skill/prompts/*.md`, `tests/prompts.test.ts`
- Pre-commit: `bun test tests/prompts.test.ts`

---

### Task 9: Integration Tests + Evaluation Harness

**What to do**:
- Create integration tests combining all modules:
  - Full dialogue flow: input → memory query → RAG retrieval → Socratic response → structure extraction → graph storage → Obsidian note
- Create **evaluation harness**:
  - **Golden test fixtures**: Known inputs with expected structural outputs (not exact text, but structure: "must contain a question", "must reference eudaimonia", "must include citation")
  - **Chunking regression tests**: Snapshot tests on real SEP page fixtures (from Task 4)
  - **Dialogue coherence checks**: Follow-up responses must relate to previous input (keyword overlap, topic continuity)
  - **Citation accuracy**: Every cited claim must trace back to a real chunk with valid source URL
- Test error recovery scenarios:
  - SEP network failure → dialogue continues without RAG
  - Empty knowledge graph → dialogue still generates questions
  - Obsidian vault path doesn't exist → graceful error, no crash
  - Corrupt SQLite → meaningful error message
- Create `skill/references/USAGE.md` with example usage documentation
- Create `skill/references/EVALUATION.md` documenting evaluation methodology

**Must NOT do**:
- Don't skip error handling tests (these are critical for production use)
- Don't test exact response text (LLM outputs are non-deterministic; test structure)
- Don't require live SEP access for integration tests (use cached fixtures)
- Don't ignore edge cases (empty input, very long input, non-philosophical input)

**Recommended Agent Profile**:
- **Category**: `ultrabrain`
  - Reason: Complex integration testing across all modules with evaluation methodology design
- **Skills**: `[]`
  - No browser-based verification needed; all testable via Bash/bun

**Parallelization**:
- **Can Run In Parallel**: NO (final integration)
- **Parallel Group**: Wave 3 (runs after all other tasks complete)
- **Blocks**: None (final task)
- **Blocked By**: Tasks 3, 4, 6, 7, 8

**References**:

**Pattern References**:
- All previous task implementations (Tasks 3-8)
- Golden test methodology: Snapshot testing with structural assertions
- OpenClaw skill testing patterns

**API/Type References**:
- All module interfaces from Tasks 3-7
- Vitest snapshot testing: https://vitest.dev/guide/snapshot.html

**WHY Each Reference Matters**:
- All module interfaces: Integration tests verify the modules work together, not in isolation
- Vitest snapshots: Efficient way to detect regression in chunker output without brittle string matching

**Acceptance Criteria**:

**TDD:**
- [ ] Test file: `tests/integration.test.ts`
- [ ] Test: Full Socratic dialogue produces Obsidian session note with citations
- [ ] Test: Structure extraction stores Concept/Claim in graph
- [ ] Test: Memory persists and loads correctly across "sessions" (close and reopen DB)
- [ ] Test: Error handling for network failures (mock fetch failure)
- [ ] Test: Error handling for missing Obsidian vault (mock fs error)
- [ ] Test: Empty input produces meaningful response (not crash)
- [ ] Test: Golden fixture: "What is justice?" produces question with relevant philosophical content
- [ ] Test: Chunker snapshot matches saved fixture for aristotle-ethics
- [ ] Test: Citation traces back to valid Source + Chunk in provenance chain
- [ ] `bun test tests/integration.test.ts` → PASS (8+ tests)

**Agent-Executed QA Scenarios:**

```
Scenario: Complete philosophical dialogue E2E
  Tool: Bash
  Preconditions: All modules implemented, cached SEP fixtures available
  Steps:
    1. Initialize skill in test mode (mock MCP, cached RAG)
    2. Set mode to Socratic
    3. Input: "What is justice?"
    4. Assert: Response is a question (contains "?")
    5. Assert: Response relates to "justice" (keyword present)
    6. Input: "Justice is giving each their due"
    7. Assert: Response probes this definition (references "due" or "giving" or "definition")
    8. Assert: At least one Concept or Claim extracted and stored in graph
    9. Export to Obsidian
    10. Assert: Session note created with dialogue content
    11. Assert: Note has wikilinks to extracted concepts
    12. Assert: Note has valid frontmatter
  Expected Result: Full flow from dialogue to structured note
  Failure Indicators: Missing question, no extraction, broken export
  Evidence: .sisyphus/evidence/task-9-e2e-dialogue.txt

Scenario: RAG-enhanced response with provenance chain
  Tool: Bash
  Preconditions: Cached "aristotle-ethics" article indexed
  Steps:
    1. Input: "Discuss Aristotle's view of virtue"
    2. Get Socratic response
    3. Assert: Response references content from SEP
    4. Assert: Response includes citation URL
    5. Trace citation: Find Claim → chunk_claims → Chunk → Source
    6. Assert: Full provenance chain intact
    7. Assert: Source URL is valid SEP URL
  Expected Result: RAG provides authoritative sources with full provenance
  Failure Indicators: Broken provenance chain, missing citation
  Evidence: .sisyphus/evidence/task-9-provenance-chain.txt

Scenario: Memory persistence across sessions
  Tool: Bash
  Preconditions: Memory module working
  Steps:
    1. Session 1: Discuss "freedom", extract Concept node
    2. Close DB connection (simulate session end)
    3. Session 2: Reopen DB
    4. Query memory for "freedom"
    5. Assert: Previous Concept node found with definition
    6. Assert: Original artifact with discussion retrievable
    7. Assert: Schema version table shows current version
  Expected Result: Zero memory loss across sessions
  Failure Indicators: Missing data, schema mismatch
  Evidence: .sisyphus/evidence/task-9-persistence.txt

Scenario: Graceful error recovery
  Tool: Bash
  Preconditions: All modules with error injection
  Steps:
    1. Test 1: Mock SEP fetch to throw NetworkError
       Assert: Dialogue still responds (without RAG)
       Assert: No citation in response (honest about no sources)
    2. Test 2: Mock filesystem to throw "vault not found"
       Assert: Export fails with clear error message
       Assert: No crash, other operations unaffected
    3. Test 3: Send empty string as input
       Assert: Meaningful response (e.g., "What philosophical question would you like to explore?")
    4. Test 4: Send very long input (10,000 chars)
       Assert: Truncated or handled without crash
  Expected Result: All error paths handled gracefully
  Failure Indicators: Unhandled exceptions, crashes, silent failures
  Evidence: .sisyphus/evidence/task-9-error-recovery.txt

Scenario: Evaluation harness golden tests
  Tool: Bash
  Preconditions: Golden fixtures defined
  Steps:
    1. Run golden test: Input "What is justice?" 
       Assert: Response is a question
       Assert: Response contains philosophical vocabulary
    2. Run golden test: Input "I believe X" 
       Assert: Response challenges the belief
    3. Run chunker regression on aristotle-ethics fixture
       Assert: Chunk count within ±10% of snapshot
       Assert: Heading paths match snapshot
    4. Run citation accuracy check
       Assert: Every cited URL resolves to a real Source record
  Expected Result: Evaluation harness validates quality
  Failure Indicators: Golden test failures, regression drift
  Evidence: .sisyphus/evidence/task-9-evaluation.txt
```

**Commit**: YES
- Message: `feat(philo-agent): add integration tests, evaluation harness, and error recovery verification`
- Files: `tests/integration.test.ts`, `tests/fixtures/golden/`, `skill/references/USAGE.md`, `skill/references/EVALUATION.md`
- Pre-commit: `bun test`

---

## Commit Strategy

| After Task | Message | Files | Verification |
|------------|---------|-------|--------------|
| 1 | `feat(philo-agent): initialize project structure with test infra and schema versioning` | package.json, tsconfig.json, vitest.config.ts, .gitignore, src/**, skill/, data/, tests/setup.test.ts | bun test tests/setup.test.ts |
| 1.5 | `feat(philo-agent): add cross-session vector embedding system with OpenAI text-embedding-3-large` | src/embedding/*.ts, src/db/migrations/006_embeddings.sql, tests/embedding.test.ts | bun test tests/embedding.test.ts |
| 2 | `feat(philo-agent): add SKILL.md manifest with spec-compliant frontmatter` | skill/SKILL.md, tests/manifest.test.ts | bun test tests/manifest.test.ts |
| 3 | `feat(philo-agent): implement memory system with artifacts, graph, provenance, and FTS` | src/memory/*.ts, src/db/migrations/002-005*.sql, tests/memory.test.ts | bun test tests/memory.test.ts |
| 4 | `feat(philo-agent): implement SEP RAG pipeline with 5s crawl-delay compliance` | src/rag/*.ts, skill/references/RAG_POLICY.md, tests/rag.test.ts, tests/fixtures/sep/ | bun test tests/rag.test.ts |
| 5 | `feat(philo-agent): configure MCP servers with ports/adapters for testability` | skill/assets/mcp-config.json, src/ports/*, src/adapters/*, skill/references/MCP_SETUP.md, tests/mcp.test.ts | bun test tests/mcp.test.ts |
| 6 | `feat(philo-agent): implement Socratic dialogue engine with RAG integration` | src/dialogue/*, tests/dialogue.test.ts | bun test tests/dialogue.test.ts |
| 7 | `feat(philo-agent): implement Obsidian publisher with session notes and concept pages` | src/obsidian/*, tests/obsidian.test.ts | bun test tests/obsidian.test.ts |
| 8 | `feat(philo-agent): add prompt templates for Socratic mode and Hegelian stub` | skill/prompts/*.md, tests/prompts.test.ts | bun test tests/prompts.test.ts |
| 9 | `feat(philo-agent): add integration tests, evaluation harness, and error recovery` | tests/integration.test.ts, tests/fixtures/golden/, skill/references/USAGE.md, skill/references/EVALUATION.md | bun test |

---

## Success Criteria

### Verification Commands
```bash
# All tests pass
bun test
# Expected: All tests pass (45+ tests across 10 test files)

# Embedding system works
sqlite3 data/philo.sqlite "SELECT count(*) FROM embeddings;"
# Expected: Returns count of indexed chunks (>0 after indexing)

# Skill structure valid
ls -la skill/
# Expected: SKILL.md, prompts/, references/, assets/
ls -la src/
# Expected: ports/, adapters/, db/, memory/, rag/, dialogue/, obsidian/, utils/
ls -la tests/
# Expected: setup.test.ts, manifest.test.ts, memory.test.ts, rag.test.ts, mcp.test.ts, dialogue.test.ts, obsidian.test.ts, prompts.test.ts, integration.test.ts, fixtures/

# SKILL.md valid frontmatter (minimal)
head -5 skill/SKILL.md
# Expected: ---\nname: philosophical-agent\ndescription: ...\n---

# No extra frontmatter fields
grep -c "metadata:" skill/SKILL.md
# Expected: 0

# Schema versioning works
sqlite3 data/philo.sqlite "SELECT * FROM schema_version;"
# Expected: Rows showing applied migrations

# WAL mode enabled
sqlite3 data/philo.sqlite "PRAGMA journal_mode;"
# Expected: wal

# RAG policy documented
grep -i "crawl-delay" skill/references/RAG_POLICY.md
# Expected: "crawl-delay: 5" mentioned

# SEP rate limit correct
grep -i "5.*second\|crawl.delay.*5" src/rag/fetcher.ts
# Expected: 5-second delay enforced in code

# Hegelian stub clearly marked
grep -i "v1.1\|coming soon\|not.*implement" src/dialogue/hegelian.ts
# Expected: Clear stub indicators

# Citation provenance exists
sqlite3 data/philo.sqlite ".tables" | grep -c "sources\|chunks\|chunk_claims"
# Expected: 3 (all provenance tables exist)
```

### Final Checklist
- [ ] All "Must Have" present
  - [ ] SKILL.md with minimal frontmatter (name + description only)
  - [ ] **Cross-session vector embedding system** (OpenAI text-embedding-3-large, 1024-dim, SQLite BLOB)
  - [ ] Socratic dialogue mode generating maieutic questions
  - [ ] Hegelian interface defined (stub with NotImplementedError)
  - [ ] Append-only artifact storage with SHA256 dedup
  - [ ] Citation/provenance model (Source, Chunk, chunk_claims)
  - [ ] SEP RAG with `crawl-delay: 5s` compliance and caching
  - [ ] Obsidian output with frontmatter and wikilinks
  - [ ] MCP configuration with ports/adapters
  - [ ] Schema versioning with migrations
  - [ ] Error recovery for network/filesystem failures
- [ ] All "Must NOT Have" absent
  - [ ] No bulk SEP mirroring
  - [ ] No hardcoded API keys (including OPENAI_API_KEY)
  - [ ] No complex embeddings (FTS5 only)
  - [ ] No metadata.openclaw in SKILL.md
  - [ ] No Hegelian implementation (stub only)
  - [ ] No multi-user logic (namespace columns only)
  - [ ] No second-person language in prompts
- [ ] All tests pass (`bun test` → 45+ passing across 10 files)
- [ ] Evaluation harness validates dialogue quality
- [ ] Skill loads in OpenClaw (if installed)
