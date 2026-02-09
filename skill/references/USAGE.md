# Usage Guide: Philosophical Agent

## Quick Start

1. Ensure required MCP servers are configured (see `references/MCP_SETUP.md`).
2. Set the Obsidian vault path:
   ```bash
   export OBSIDIAN_VAULT_PATH="/path/to/obsidian/vault"
   ```
3. Start a dialogue with a topic or belief.

### Example Commands

- `/philosophy What is justice?`
- `/socratic I believe happiness is the highest good`
- `/dialectic-mode` (Hegelian mode stub)

## Example Dialogue Session

**User**:
```
/philosophy What is justice?
```

**Assistant**:
```
To begin, what do you take "justice" to mean in concrete terms?
```

**User**:
```
I think justice is fairness in how we treat one another.
```

**Assistant**:
```
What makes a treatment "fair" rather than merely equal?
```

## Available Commands

| Command | Purpose |
|---------|---------|
| `/philosophy <topic>` | Start a new philosophical inquiry |
| `/socratic <belief>` | Challenge a specific belief using Socratic method |
| `/dialectic-mode` | Switch to Hegelian dialectic (stub in v1) |

## Obsidian Configuration

Session notes are saved to your Obsidian vault. Configure the path using:

```bash
export OBSIDIAN_VAULT_PATH="/path/to/obsidian/vault"
```

The agent will create a `sessions/` directory and store notes with YAML frontmatter and wikilinks.

## Tips

- Use clear, focused statements for the best Socratic probing.
- Ask for citations when grounding in SEP is needed.
- Use `/save-session` when ready to export your dialogue.
