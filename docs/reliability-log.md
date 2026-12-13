# Reliability log

Deterministic (rules-only) analyze pipeline. Regenerate with `npm run reliability`.

## 2026-12-13

- Environment: Node v24.13.1, no provider key (limited mode).
- Corpus: 50 requests from eval/data/holdout, eval/data/dev.
- Timed runs: 100 (cycled over the corpus).

### Latency per analysis (ms)

| p50 | p95 | p99 | max | mean |
| ---: | ---: | ---: | ---: | ---: |
| 1.52 | 3.67 | 17.15 | 56.35 | 2.47 |

### Determinism

- Each of the 50 requests was analysed three times.
- Identical output every time: **yes** (0 mismatches).

The rules-only path is pure: same request in, same brief out. No run varied.
