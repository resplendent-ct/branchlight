# Branchlight · Subagent cache gaps (synthetic sample)

Scope includes all imported calls. 7 subagent calls.

6 adjacent pairs. Token counts suggest 5 possible rewrites. By request gap, 1 fell below 5 min, 1 at or above 1 h and 1 had unknown timing.

| Clock | Known | ≥ 5 min | ≥ 1 h | Possible rewrites / gaps in [5 min, 1 h) |
|---|---:|---:|---:|---:|
| Request → request | 5 | 4 | 1 | 2 / 3 (66.7%) |
| Reply → request | 5 | 2 | 0 | 2 / 2 (100.0%) |
| Reply → reply | 6 | 5 | 1 | 4 / 4 (100.0%) |

Request gaps from two linked api-request entries · 3. Estimated from user or tool-result records · 2. Unknown · 1. Pairs where request and reply gaps fall in different buckets · 2.

### Requested and written TTL

Counts are calls. Request TTL comes from cacheControl, with promptCacheRequested as a fallback. Write TTL comes from cache_creation.

| Request ＼ Write | 5 min | 1 h | Mixed | No write | Unknown |
|---|---:|---:|---:|---:|---:|
| Unknown | 7 | 0 | 0 | 0 | 0 |

Usable request markers · 0. Assistant field only · 0. Request conflicts · 0. Mismatches · 0. Zero writes cannot confirm a write TTL.

| Prior request TTL | Gaps in [5 min, 1 h) | Estimated gaps | Possible rewrites |
|---|---:|---:|---:|
| Unknown | 3 | 1 | 2 |

| Reuse model by request gap | Count |
|---|---:|
| Eligible events | 2 |
| Candidate tokens / priced 5-minute write tokens | 48,000 / 144,250 (33.3%) |
| Write tokens without a known lifetime or rate | 0 |

| List-price model for 5-minute subagent writes | USD |
|---|---:|
| Current 5 min writes | $0.5409375 |
| 1 h, no reuse | $0.865500 |
| 1 h, all candidates reused | $0.591900 |

Even full reuse of these candidates costs more at 1 h.

The later call determines the group. Only request gaps qualify for the model, with candidate tokens capped at the previous cached volume. A request gap may include the previous response time. Missing starts stay unknown.

Token counts alone cannot establish prefix identity, eviction, quota use or actual charges.
