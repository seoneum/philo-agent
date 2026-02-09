# Draft: Philosophical AI Agent — Session Context

## Session History (5 sessions)

### Session 1: ses_3bd7d5f07ffeMFhvZkGqc9z1Io
- User requested Korean-organized summary of project sessions (errors + fixes) for Obsidian
- Scope/filename confirmation dialogue
- Output: Draft summary started

### Session 2: ses_3bde90d68ffeRdxaGD67JFu3QG
- Architecture evaluation of OpenClaw-based philosophical agent
- Research: SEP robots.txt, SKILL.md spec, MCP, academic papers
- Key corrections: SEP crawl-delay 5s, SKILL.md simplified, v1 scoped to Socratic-first
- Plan file updated with Project Structure Blueprint
- **Error encountered**: `Model not found: anthropic/sonnet 4.5` on `/start-work`

### Session 3: ses_3bdd6440dffeIsTngHdIGgEKIb
- Wrong build: Created Next.js landing page `socrates/` instead of OpenClaw skill
- Turbopack root warning fixed
- Anthropic model error → switched to Copilot Opus 4.6

### Session 4: ses_3be06c3b2ffeSDgnQo1HCvrUB6
- Initial project requirements defined (memory compression, RAG, MCP, Obsidian)
- Plan created at `.sisyphus/plans/philosophical-agent.md` (9 tasks, 3 waves)

### Session 5: Current (ses_3bd6c51c6ffeJ59YwC3KuG6xEy)
- Cross-session continuity via vector embeddings requested
- Embedding system added to plan as Task 1.5
- Technical decision: OpenAI text-embedding-3-large, 1024-dim reduction, SQLite BLOB, pure TS cosine similarity

---

## User Preferences (Confirmed)
- Responses in English, questions only in Korean
- Project reference files → vectorized (OpenAI text-embedding-3-large)
- All saved files → English
- Embedding targets: `.sisyphus/plans/**`, `.sisyphus/drafts/**`, `skill/references/**`
- Token efficiency is top priority

## User Environment
- Uses OpenCode with Copilot Opus 4.6
- Available models: OpenAI, Gemini, Copilot (NOT Anthropic — no subscription)
- Obsidian vault: `/home/seoneum/new_my`

---

## Technical Decisions
- **Embedding model**: OpenAI text-embedding-3-large with `dimensions: 1024` (3x reduction, ~95% accuracy)
- **Vector storage**: SQLite BLOB (no native extensions — Bun compatibility)
- **Similarity search**: Pure TypeScript cosine similarity (no FAISS/Qdrant)
- **Incremental indexing**: Hash-based dedup to minimize API calls
- **Test framework**: Vitest (TDD approach)
- **Architecture**: Ports/adapters pattern for MCP abstraction

## Scope Boundaries
- INCLUDE: All 10 tasks (1, 1.5, 2-9) in single plan
- EXCLUDE: Hegelian implementation (stub only), multi-user, bulk SEP crawling
- EXCLUDE: Heavyweight vector DBs (FAISS, Qdrant, Pinecone)

---

## Stale Files to Clean Up (executor should delete)
- `.sisyphus/drafts/session-summary.md` — early stub, superseded
- `.sisyphus/drafts/architecture-evaluation.md` — incorporated into plan
- `.sisyphus/drafts/philo-agent-draft.md` — incorporated into plan
- `socrates/` directory — wrong build from Session 3

## Active Plan
- **Location**: `.sisyphus/plans/philosophical-agent.md`
- **Tasks**: 10 (Task 1 through 9, plus Task 1.5 for embeddings)
- **Waves**: 4 (Wave 1, 1.5, 2, 3)
- **Status**: Ready for execution via `/start-work`
