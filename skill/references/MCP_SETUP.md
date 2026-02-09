# MCP Server Setup Guide

This document describes how to configure MCP servers for the Philosophical Agent skill.

## Required Servers

### 1. Filesystem Server

Provides access to the Obsidian vault for note export.

**Installation:**
```bash
npx -y @modelcontextprotocol/server-filesystem /path/to/obsidian/vault
```

**Configuration:**
Set `OBSIDIAN_VAULT_PATH` environment variable to your vault location.

### 2. Fetch Server

Enables HTTP requests to Stanford Encyclopedia of Philosophy.

**Installation:**
```bash
npx -y @anthropic/mcp-server-fetch
```

**Rate Limiting:**
The skill enforces `crawl-delay: 5s` per SEP's robots.txt.

### 3. SQLite Server

Manages the local database for memory and knowledge graph.

**Installation:**
```bash
npx -y @anthropic/mcp-server-sqlite --db-path ./data/philo.sqlite
```

## Configuration Template

Copy `assets/mcp-config.json` and replace placeholders:
- `${OBSIDIAN_VAULT_PATH}` — Path to your Obsidian vault
- `${PROJECT_ROOT}` — Path to the philo-agent installation

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `OBSIDIAN_VAULT_PATH` | Yes | Path to Obsidian vault |
| `OPENAI_API_KEY` | Yes | For cross-session embeddings |

## Verification

Test each server independently:

```bash
# Test filesystem access
npx @modelcontextprotocol/server-filesystem /path/to/vault --test

# Test fetch capability
curl -I https://plato.stanford.edu/entries/aristotle/

# Test SQLite connection
sqlite3 data/philo.sqlite "SELECT * FROM schema_version;"
```
