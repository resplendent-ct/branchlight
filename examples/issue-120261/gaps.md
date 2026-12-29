# Branchlight · Subagent cache gaps (synthetic sample)

Scope includes all imported calls. 7 subagent calls.

| Consecutive records | Count |
|---|---:|
| Gaps of at least 5 min | 5 |
| Of those, at least 1 h | 1 |
| Possible rewrites / gaps in [5 min, 1 h) | 3 / 4 (75.0%) |
| Events eligible for the reuse model | 2 |
| Candidate tokens / priced 5-minute write tokens | 48,000 / 120,250 (39.9%) |
| Write tokens without a known lifetime or rate | 24,000 |

Gaps use consecutive assistant timestamps for the same subagent in a session, grouped by the later call. Response time can contribute to a gap. Candidate tokens are capped at the previous cached volume.

These counts are a heuristic. They do not establish prefix identity, eviction, quota use or actual charges.
