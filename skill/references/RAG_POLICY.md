# RAG Policy: Stanford Encyclopedia of Philosophy

## Overview

This document defines the policies and guidelines for retrieving content from the Stanford Encyclopedia of Philosophy (SEP) for use in the philo-agent's RAG pipeline.

## SEP robots.txt Compliance

**Source**: https://plato.stanford.edu/robots.txt

### Key Restrictions

| Rule | Value | Implementation |
|------|-------|----------------|
| Crawl-delay | 5 seconds | Enforced via `SEPFetcher.respectCrawlDelay()` |
| Allowed paths | `/entries/` | All fetches use this base path |
| Blocked paths | `/archives/` | Never accessed |

### Rate Limiting

- **Minimum delay**: 5000ms between requests to SEP
- **Exponential backoff**: On failure, wait 1s, 2s, 4s before retry
- **Maximum retries**: 3 attempts per URL

## Caching Strategy

### Local Cache

- **Location**: `data/cache/sep/`
- **Format**: JSON files keyed by URL hash
- **TTL**: 7 days default
- **Conditional requests**: Uses `If-None-Match` (ETag) and `If-Modified-Since` headers

### Cache Entry Structure

```json
{
  "url": "https://plato.stanford.edu/entries/aristotle-ethics/",
  "html": "<full HTML content>",
  "etag": "\"abc123\"",
  "lastModified": "Wed, 01 Jan 2025 00:00:00 GMT",
  "cachedAt": "2025-01-15T10:30:00.000Z"
}
```

## Content Chunking

### Strategy

1. Parse HTML to extract article structure
2. Split by H2/H3 heading hierarchy
3. Create chunks of ~500 tokens (target)
4. Preserve heading path for citation accuracy

### Chunk Metadata

Each chunk includes:
- `chunkId`: Deterministic hash for deduplication
- `sourceUrl`: Full SEP URL for citation
- `headingPath`: Section hierarchy (e.g., "Ethics > Virtue")
- `anchor`: HTML anchor for deep linking
- `tokenEstimate`: Approximate token count

### Size Constraints

| Parameter | Value | Purpose |
|-----------|-------|---------|
| Target tokens | 500 | Optimal for embedding models |
| Min tokens | 100 | Skip trivial fragments |
| Max tokens | 1000 | Split large sections |

## Citation Requirements

When using SEP content in responses:

1. **Always cite the source URL**
2. **Include section heading** when available
3. **Provide deep link** using anchor when possible

### Citation Format

```
[SEP: Article Title, Section Name](url#anchor)
```

Example:
```
[SEP: Aristotle's Ethics, The Doctrine of the Mean](https://plato.stanford.edu/entries/aristotle-ethics/#DocMea)
```

## Legal Considerations

### Permitted Use

- Academic and educational reference
- Linking to original content
- Quoting with proper attribution

### Prohibited

- Storing complete articles without chunking
- Serving cached content to third parties
- Claiming SEP content as original

## Error Handling

| Scenario | Action |
|----------|--------|
| HTTP 429 (Rate Limited) | Increase backoff, retry |
| HTTP 404 (Not Found) | Log warning, return empty |
| HTTP 503 (Service Unavailable) | Exponential backoff |
| Network timeout | Retry with extended timeout |

## Monitoring

Track these metrics for compliance:

- Requests per minute to SEP
- Cache hit ratio
- Average response time
- Error rate by type

## Updates

This policy should be reviewed when:
- SEP updates their robots.txt
- SEP terms of service change
- Significant changes to crawl patterns needed
