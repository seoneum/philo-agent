# Obsidian Output Rules

## Frontmatter Requirements
Every note must include a YAML frontmatter block with the following fields:
- `tags`: A list of relevant philosophical tags (e.g., #ethics, #epistemology).
- `date`: The creation date in YYYY-MM-DD format.
- `source`: The origin of the note (e.g., "Socratic Dialogue Session").
- `concepts`: A list of wikilinks to related concept notes.

## Wikilink Formatting
- Use double brackets for all internal links: `[[Concept Name]]`.
- Ensure concept names are capitalized consistently.
- Link to existing concept notes whenever possible to maintain graph density.

## Citation Format for SEP
- Format all Stanford Encyclopedia of Philosophy references as follows:
  `[Source: SEP - Article Name, Section](url#anchor)`
- Example: `[Source: SEP - Virtue Ethics, §1.1](https://plato.stanford.edu/entries/ethics-virtue/#1.1)`

## Session Note Structure
1. **Title**: `Session - [Topic] - [Date]`
2. **Frontmatter**: As defined above.
3. **Summary**: A brief overview of the dialogue's trajectory.
4. **Dialogue Highlights**: Key exchanges, organized by phase (Elenchus, Maieutics, etc.).
5. **Extracted Claims**: A list of significant assertions made during the session.
6. **Bibliography**: A list of all cited SEP entries.

## Concept Note Structure
1. **Title**: `[Concept Name]`
2. **Frontmatter**: As defined above.
3. **Definition**: A concise definition, ideally grounded in an SEP citation.
4. **Related Sessions**: A list of wikilinks to dialogue sessions where this concept was explored.
5. **Arguments**: A summary of major philosophical arguments associated with the concept.
6. **References**: Links to external sources and SEP entries.
