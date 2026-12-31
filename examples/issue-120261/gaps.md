# Branchlight · Subagent cache gaps (synthetic sample)

Scope includes all imported calls. 7 subagent calls.

6 adjacent pairs. Token counts suggest 5 possible rewrites. By request gap, 0 fell below 5 min, 0 at or above 1 h and 5 had unknown timing.

| Clock | Known | ≥ 5 min | ≥ 1 h | Possible rewrites / gaps in [5 min, 1 h) |
|---|---:|---:|---:|---:|
| Request → request | 0 | 0 | 0 | 0 / 0 (—) |
| Reply → request | 0 | 0 | 0 | 0 / 0 (—) |
| Reply → reply | 6 | 5 | 1 | 3 / 4 (75.0%) |

Request gaps from two linked api-request entries · 0. Estimated from user or tool-result records · 0. Unknown · 6. Pairs where request and reply gaps fall in different buckets · 0.

### Requested and written TTL

Counts are calls. Request TTL comes from cacheControl, with promptCacheRequested as a fallback. Write TTL comes from cache_creation.

| Request ＼ Write | 5 min | 1 h | Mixed | No write | Unknown |
|---|---:|---:|---:|---:|---:|
| Unknown | 6 | 0 | 0 | 0 | 1 |

Usable request markers · 0. Assistant field only · 0. Request conflicts · 0. Mismatches · 0. Zero writes cannot confirm a write TTL.

| Reuse model by request gap | Count |
|---|---:|
| Eligible events | 0 |
| Candidate tokens / priced 5-minute write tokens | 0 / 120,250 (0.0%) |
| Write tokens without a known lifetime or rate | 24,000 |

| List-price model for 5-minute subagent writes | USD |
|---|---:|
| Current 5 min writes | $0.601250 |
| 1 h, no reuse | $0.962000 |
| 1 h, all candidates reused | — |

No eligible candidates to model reuse.

The later call determines the group. Only request gaps qualify for the model, with candidate tokens capped at the previous cached volume. A request gap may include the previous response time. Missing starts stay unknown.

Token counts alone cannot establish prefix identity, eviction, quota use or actual charges.
