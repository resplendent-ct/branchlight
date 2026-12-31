# Branchlight · Subagent cache gaps (synthetic sample)

Scope includes all imported calls. 13 subagent calls.

7 adjacent pairs. Token counts suggest 1 possible rewrite. By request gap, 0 fell below 5 min, 0 at or above 1 h and 0 had unknown timing.

| Clock | Known | ≥ 5 min | ≥ 1 h | Possible rewrites / gaps in [5 min, 1 h) |
|---|---:|---:|---:|---:|
| Request → request | 7 | 2 | 0 | 1 / 2 (50.0%) |
| Reply → request | 7 | 2 | 0 | 1 / 2 (50.0%) |
| Reply → reply | 7 | 2 | 0 | 1 / 2 (50.0%) |

Request gaps from two linked api-request entries · 7. Estimated from user or tool-result records · 0. Unknown · 0. Pairs where request and reply gaps fall in different buckets · 0.

### Requested and written TTL

Counts are calls. Request TTL comes from cacheControl, with promptCacheRequested as a fallback. Write TTL comes from cache_creation.

| Request ＼ Write | 5 min | 1 h | Mixed | No write | Unknown |
|---|---:|---:|---:|---:|---:|
| 5 min | 2 | 0 | 0 | 3 | 0 |
| 1 h | 1 | 3 | 0 | 1 | 0 |
| Mixed | 0 | 0 | 1 | 0 | 0 |
| Conflict | 1 | 0 | 0 | 0 | 0 |
| Unknown | 0 | 0 | 0 | 0 | 1 |

Usable request markers · 10. Assistant field only · 1. Request conflicts · 1. Mismatches · 1. Zero writes cannot confirm a write TTL.

| First calls on successive tracks | Comparable pairs | Request TTL changed |
|---|---:|---:|
| Same input | 2 | 0 |
| Different inputs | 1 | 1 |

| Prior request TTL | Gaps in [5 min, 1 h) | Estimated gaps | Possible rewrites |
|---|---:|---:|---:|
| 5 min | 1 | 0 | 1 |
| 1 h | 1 | 0 | 0 |

| Reuse model by request gap | Count |
|---|---:|
| Eligible events | 1 |
| Candidate tokens / priced 5-minute write tokens | 24,000 / 49,330 (48.7%) |
| Write tokens without a known lifetime or rate | 160 |

| List-price model for 5-minute subagent writes | USD |
|---|---:|
| Current 5 min writes | $0.1849875 |
| 1 h, no reuse | $0.295980 |
| 1 h, all candidates reused | $0.159180 |

Break-even at 81.1% reuse of candidate tokens.

| Track group | Tracks | 5 min writes | Candidates | Current | 1 h, no reuse | 1 h, all candidates reused |
|---|---:|---:|---:|---:|---:|---:|
| Any 5 to < 60 min | 2 | 49,330 | 24,000 | $0.1849875 | $0.295980 | $0.159180 |
| Insufficient timing | 4 | 0 | 0 | — | — | — |

Each track counts once. A gap from 5 to under 60 min takes priority over longer gaps. Continuous tracks have known gaps all under 5 min. Grouping includes estimated gaps. Prices cover priced writes only.

The later call determines the group. Only request gaps qualify for the model, with candidate tokens capped at the previous cached volume. A request gap may include the previous response time. Missing starts stay unknown.

Token counts alone cannot establish prefix identity, eviction, quota use or actual charges.
