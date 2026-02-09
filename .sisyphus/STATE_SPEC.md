# STATE.dsl Format Specification

## Purpose
Token-efficient session state for AI handoff. ~200 tokens vs ~2000 tokens markdown.

## Syntax
```
SECTION|KEY:val|KEY:val,...
```

## Sections

| Section | Purpose | Example |
|---------|---------|---------|
| META | Project metadata | P:name\|V:version\|TS:iso8601 |
| PATH | File paths | R:root\|PLAN:relative-path |
| TASKS | Task status | C:done\|R:running\|P:pending\|X:cancelled |
| TESTS | Test summary | N:count\|F:files\|PASS:bool |
| BG | Background jobs | id=desc:status |
| STK | Tech stack | RT:runtime\|DB:database\|TST:test-framework |
| X | Constraints | !forbidden\|key:val |
| MOD | Modules | name:status |
| SES | Session IDs | task:session_id (for continuation) |
| RESUME | Next action | freeform instruction |

## Abbreviations

| Abbr | Meaning |
|------|---------|
| oai-3l-1024 | OpenAI text-embedding-3-large, 1024 dims |
| blob-cosine | SQLite BLOB + pure TS cosine similarity |
| sep-delay:5s | SEP crawl-delay compliance |
| wal | SQLite WAL mode |
| wip | work in progress |

## Parsing
1. Split by newline
2. Skip lines starting with #
3. Split each line by | (first = section, rest = key:value pairs)
4. For arrays: split by comma
5. For constraints: ! prefix = forbidden

## Example Resume Flow
```
1. Read STATE.dsl
2. Parse BG section → collect completed background outputs
3. Parse TASKS.R → these need verification
4. Run: npm test
5. If PASS: update TASKS.C, clear TASKS.R
6. Execute RESUME instruction
```
