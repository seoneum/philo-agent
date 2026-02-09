# Evaluation Methodology: Philosophical Agent

## Evaluation Criteria

Assess dialogue quality across three dimensions:

1. **Question Relevance**
   - Questions directly engage the user’s stated claim or concept.
   - Follow-ups advance clarity, not tangents.

2. **Citation Accuracy**
   - SEP citations include entry title and relevant section.
   - Quotes map to the cited section content.
   - URLs are valid and point to SEP entries.

3. **Structure Extraction**
   - Concepts are identified and normalized (e.g., "justice").
   - Claims capture the user’s asserted positions.
   - Open questions are tracked for continuity.

## Golden Test Methodology

Golden tests ensure stable behavior on canonical prompts. Each fixture includes:

```json
{
  "input": "<user prompt>",
  "expectedStructures": {
    "concepts": ["..."],
    "claims": ["..."],
    "responseType": "socratic_question"
  }
}
```

### What Golden Tests Validate

- **Structure extraction** for concepts and claims.
- **Response shape** (e.g., a Socratic question).
- **Regression safety** for core dialogue flows.

## Adding New Golden Tests

1. Create a new JSON fixture in `tests/fixtures/golden/`.
2. Include the user `input` and `expectedStructures`.
3. Keep concepts lowercase and claims phrased as full propositions.
4. Run:
   ```bash
   npm test tests/integration.test.ts
   ```

## Metrics

| Metric | Definition | Target |
|--------|------------|--------|
| Question relevance | % of responses that directly probe the user’s last claim | ≥ 0.80 |
| Citation accuracy | % of citations matching the intended SEP section | ≥ 0.95 |
| Structure extraction | F1 score for concepts/claims vs. gold | ≥ 0.85 |

## Review Notes

- Prefer questions that expose assumptions or definitions.
- Avoid declarative answers unless summarizing at synthesis.
- Keep response length concise and inquiry-focused.
