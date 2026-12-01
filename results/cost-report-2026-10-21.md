# Sleep policy cost report

TraceLab v0.0.1 coding-agent sessions (Claude Code and Codex), replayed against sleep policies with the platform's measured wake and suspend times from `bench-kind-2026-10-21.json` (kind, 2026-10-21).

Platform numbers used (mean of 3 repositories): wake to serving 7.6s, to dependencies 9.4s, suspend 4.1s, 2 PUT + 8 GET requests per cycle, 630 B snapshot + 67.4 MB dependency archive stored while asleep, benched sandbox $0.0152/h.

## Bench: kind vs AWS

No AWS run yet; kind only.

**vggt**

| Metric | kind avg | kind p95 | AWS avg | AWS p95 |
|---|---:|---:|---:|---:|
| First run: up (clone, disk, pod) | 10.0s | 10.0s | – | – |
| First run: dependency install (cache miss) | 21.1s | 21.1s | – | – |
| Suspend | 3.7s | 4.2s | – | – |
| Files ready (from the wake request) | 5.0s | 7.0s | – | – |
| Deps ready, cache hit | 11.5s | 14.0s | – | – |
| Wake to serving, hinted | 7.6s | 9.0s | – | – |
| Wake to serving, unhinted | 7.8s | 10.0s | – | – |
| Agent waited, hinted | 2.2s | 3.2s | – | – |
| Agent waited, unhinted | 11.6s | 14.1s | – | – |
| Snapshot bundle | 577 B | 594 B | – | – |
| Dependency archive | 172.8 MB | 172.8 MB | – | – |
| S3 PUT-class requests per cycle | 2.0 | 2.0 | – | – |
| S3 GET-class requests per cycle | 8.0 | 8.0 | – | – |
| Sidecar CPU per wake | 3.4s | 5.0s | – | – |
| Sidecar peak RSS | 49.6 MB | 50.9 MB | – | – |
| Agent CPU per wake | 0.0s | 0.0s | – | – |
| Agent peak RSS | 11.4 MB | 12.4 MB | – | – |

**graphql-js**

| Metric | kind avg | kind p95 | AWS avg | AWS p95 |
|---|---:|---:|---:|---:|
| First run: up (clone, disk, pod) | 8.8s | 8.8s | – | – |
| First run: dependency install (cache miss) | 3.0s | 3.0s | – | – |
| Suspend | 4.5s | 7.9s | – | – |
| Files ready (from the wake request) | 4.8s | 5.9s | – | – |
| Deps ready, cache hit | 8.7s | 11.2s | – | – |
| Wake to serving, hinted | 7.5s | 8.9s | – | – |
| Wake to serving, unhinted | 7.4s | 8.0s | – | – |
| Agent waited, hinted | 0.0s | 0.0s | – | – |
| Agent waited, unhinted | 9.3s | 12.2s | – | – |
| Snapshot bundle | 663 B | 677 B | – | – |
| Dependency archive | 19.9 MB | 19.9 MB | – | – |
| S3 PUT-class requests per cycle | 2.0 | 2.0 | – | – |
| S3 GET-class requests per cycle | 8.1 | 9.0 | – | – |
| Sidecar CPU per wake | 1.4s | 3.9s | – | – |
| Sidecar peak RSS | 49.5 MB | 52.8 MB | – | – |
| Agent CPU per wake | 0.0s | 0.1s | – | – |
| Agent peak RSS | 12.1 MB | 14.1 MB | – | – |

**pluggy**

| Metric | kind avg | kind p95 | AWS avg | AWS p95 |
|---|---:|---:|---:|---:|
| First run: up (clone, disk, pod) | 8.7s | 8.7s | – | – |
| First run: dependency install (cache miss) | 1.9s | 1.9s | – | – |
| Suspend | 4.0s | 4.8s | – | – |
| Files ready (from the wake request) | 5.0s | 8.1s | – | – |
| Deps ready, cache hit | 8.1s | 11.3s | – | – |
| Wake to serving, hinted | 8.0s | 11.0s | – | – |
| Wake to serving, unhinted | 7.4s | 9.0s | – | – |
| Agent waited, hinted | 0.5s | 2.0s | – | – |
| Agent waited, unhinted | 8.5s | 10.1s | – | – |
| Snapshot bundle | 650 B | 666 B | – | – |
| Dependency archive | 9.5 MB | 9.5 MB | – | – |
| S3 PUT-class requests per cycle | 2.0 | 2.0 | – | – |
| S3 GET-class requests per cycle | 8.0 | 8.0 | – | – |
| Sidecar CPU per wake | 0.4s | 0.9s | – | – |
| Sidecar peak RSS | 48.1 MB | 49.6 MB | – | – |
| Agent CPU per wake | 0.0s | 0.1s | – | – |
| Agent peak RSS | 11.3 MB | 13.0 MB | – | – |

## Summary

- Over 2506 sessions, never sleeping costs $2896.65; the baseline (fixed 15m, no hint) costs $387.24, 86.6% less, with 5050 visible waits (10.7 h in all).
- fixed 15m + hint: 12.2% dearer vs the baseline, visible waits 76.7% fewer, and 74.9% of the wakes for a person's message finish before the agent's first call.
- fixed 5m + hint: 22.0% cheaper vs the baseline, visible waits 55.2% fewer, and 76.1% of the wakes for a person's message finish before the agent's first call.
- fixed 2m + hint: 40.3% cheaper vs the baseline, visible waits 12.8% fewer, and 75.1% of the wakes for a person's message finish before the agent's first call.
- adaptive (15m mid-turn, 2m after the turn) + hint: 31.5% cheaper vs the baseline, visible waits 46.5% fewer, and 76.0% of the wakes for a person's message finish before the agent's first call.

## Sessions

| | Claude Code | Codex | Total |
|---|---:|---:|---:|
| Raw sessions in the trace | 2676 | 1589 | 4265 |
| of which subagents | 1880 | 0 | 1880 |
| Root sessions (subagents grouped) | 917 | 1589 | 2506 |

Expected 2506 roots: matches. Simulated 2506 (0 have no timestamps); 121 subagents had no parent in the trace.

## Where the time goes

| Class | Hours | Share of session time | Gaps | Median | p90 |
|---|---:|---:|---:|---:|---:|
| Tool running | 1043.6 | 3.0% | 286529 | 0.3s | 10.4s |
| AI thinking | 8158.0 | 23.8% | 321888 | 5.9s | 24.3s |
| Human wait | 25043.7 | 73.1% | 33734 | 1.9 min | 23.6 min |
| Session tail | 1253.0 | (30 min per session) | 2506 | 30.0 min | 30.0 min |

A person's input to the agent's first sandbox call (the window a hinted wake hides in): median 11.2s, p90 37.5s over 21308 inputs; 69.3% are at least a wake to serving (7.6s), 59.3% at least a wake with dependencies (9.4s).

## Policies

| Config | Total cost | Saved vs baseline | Saved vs never | $ / session | Visible waits | Δ vs baseline | Total wait | Hidden wakes | Visible wait p50 / p90 / max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| never sleep | $2896.65 | -648.0% | +0.0% | $1.15589 | 0 | -100.0% | 0.0 h | – | – |
| fixed 15m, no hint (baseline) | $387.24 | +0.0% | +86.6% | $0.15452 | 5050 | +0.0% | 10.7 h | 0.6% (28 of 4877) | 7.6s / 7.6s / 7.6s |
| fixed 15m + hint | $434.43 | -12.2% | +85.0% | $0.17335 | 1178 | -76.7% | 1.1 h | 74.9% (2913 of 3888) | 2.4s / 4.4s / 7.6s |
| fixed 5m + hint | $302.17 | +22.0% | +89.6% | $0.12058 | 2261 | -55.2% | 2.2 h | 76.1% (5793 of 7615) | 2.4s / 4.5s / 7.6s |
| fixed 2m + hint | $231.06 | +40.3% | +92.0% | $0.09220 | 4403 | -12.8% | 5.3 h | 75.1% (8868 of 11812) | 2.5s / 5.1s / 7.6s |
| adaptive (15m mid-turn, 2m after the turn) + hint | $265.28 | +31.5% | +90.8% | $0.10586 | 2702 | -46.5% | 2.1 h | 76.0% (7916 of 10413) | 2.3s / 4.5s / 7.6s |

A hint costs something too: it wakes a sleeping sandbox even when no sandbox call follows (unused hints, below), and, like any turn starting, restarts the idle timer.

## Policy detail

| Config | Awake h | Suspending h | Waking h | Asleep h | Suspends | Aborted | Hint wakes | Request wakes | Unused hints | Waits: user message / mid-turn / deps / abort |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| never | 35498.2 | 0.0 | 0.0 | 0.0 | 0 | 0 | 0 | 0 | 0 | 0 / 0 / 0 / 0 |
| fixed-15m-nohint | 4724.4 | 8.6 | 10.7 | 30765.2 | 7584 | 28 | 0 | 5050 | 0 | 4849 / 201 / 0 / 0 |
| fixed-15m | 5302.3 | 8.7 | 10.9 | 30177.3 | 7692 | 28 | 4944 | 214 | 1093 | 975 / 203 / 0 / 0 |
| fixed-5m | 3662.7 | 15.0 | 22.5 | 31800.1 | 13247 | 117 | 10147 | 477 | 2670 | 1822 / 439 / 0 / 0 |
| fixed-2m | 2759.6 | 25.6 | 42.0 | 32676.3 | 22691 | 347 | 18177 | 1661 | 6718 | 2944 / 1459 / 0 / 0 |
| adaptive | 3193.6 | 20.7 | 33.0 | 32252.9 | 18304 | 189 | 15395 | 214 | 5178 | 2497 / 205 / 0 / 0 |

Visible waits of user-message wakes that weren't hidden, by length:

| Config | ≤1s | ≤2s | ≤5s | ≤10s | ≤20s | ≤30s | ≤60s | >60s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| never | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixed-15m-nohint | 0 | 0 | 0 | 4849 | 0 | 0 | 0 | 0 |
| fixed-15m | 190 | 220 | 530 | 35 | 0 | 0 | 0 | 0 |
| fixed-5m | 410 | 375 | 947 | 90 | 0 | 0 | 0 | 0 |
| fixed-2m | 632 | 555 | 1444 | 313 | 0 | 0 | 0 | 0 |
| adaptive | 581 | 504 | 1303 | 109 | 0 | 0 | 0 | 0 |

By agent:

- claude: 917 sessions, baseline $173.34, best config saves 34.3%.
- codex: 1589 sessions, baseline $213.90, best config saves 45.2%.

## At scale

Simulated at $0.0816/h (one m7g.large on demand); the benched sandbox costs $0.0152/h, so savings scale by 0.186. Storage and requests are 0.0% of the baseline's cost.

| Config | Saved / session (reference) | Saved / session (benched sandbox) | 1M sessions/yr | 10M | 100M |
|---|---:|---:|---:|---:|---:|
| never | $-1.00136 | $-0.18643 | $-186.4k | $-1.86M | $-18.64M |
| fixed-15m | $-0.01883 | $-0.00351 | $-3.5k | $-35.1k | $-350.6k |
| fixed-5m | $0.03395 | $0.00632 | $6.3k | $63.2k | $632.0k |
| fixed-2m | $0.06232 | $0.01160 | $11.6k | $116.0k | $1.16M |
| adaptive | $0.04867 | $0.00906 | $9.1k | $90.6k | $906.0k |

## Assumptions

- One sandbox per session group (a session and its subagents, grouped by session id), awake from its first event; deleted 30m0s after its last event (the session tail), snapshot included.
- Only what the gateway sees is activity: sandbox tool calls (Bash, Read, Edit, exec_command, apply_patch, ...) starting and ending, wake-hints, and wakes finishing. Model text, reasoning, web and MCP tools are invisible to it.
- A running sandbox call keeps the sandbox awake (the policy's command veto), however long it runs; the emitted-to-result span counts, approval prompts included.
- A person's input is the user message that starts a user-initiated round, or an answer to AskUserQuestion; with hints the harness sends a wake-hint then, which also counts as activity. Turn-ended is sent at a turn's last agent-side instant in every config.
- Wakes take the bench's averages: 7.6s to serving, 9.4s to dependencies; a suspend takes 4.1s and is billed awake. A call during a suspend cuts it short at no wait.
- Calls needing dependencies: auto (the trace has no executables, so shell calls can't be told apart).
- Holds are closed-loop: a held call delays everything after it in its session.
- Hints are always delivered; the policy decides instantly (the controller polls every few seconds); the operation limiter and cluster capacity are ignored.
- Asleep, a sandbox pays for 67.4 MB in S3 (snapshot plus dependency archive, not shared); each suspend makes 2 PUT-class and each wake 8 GET-class requests.
- Prices: $0.0816/h awake (one m7g.large on demand), S3 $0.023/GB-month, $0.0050 per 1k PUT, $0.0004 per 1k GET (AWS us-east-1 list prices). No provisioning cost.
- Extrapolation multiplies per-session savings at the reference price by the benched sandbox's price over the reference; storage and request costs are scaled with it although they don't depend on the sandbox's size (see their share).

## Data quality

- 605 tool calls never returned (taken as instant), 0 returned before they started, 481 duplicate call ids.
- Tools counted as the model's own time (not sandbox, subagent or human), most common: TaskUpdate 4801, TaskCreate 2621, WebFetch 2349, update_plan 1406, WebSearch 908, ToolSearch 613, TodoWrite 477, ScheduleWakeup 263, StructuredOutput 100, EnterPlanMode 90, Skill 87, TaskList 71.

## Sensitivity: every shell call needs dependencies

The trace doesn't say what a shell call ran, so this reruns the policies as if every one ran the package manager and had to wait for the dependency archive (9.4s into a wake instead of 7.6s).

| Config | Saved vs baseline | Visible waits | Total wait | Hidden wakes |
|---|---:|---:|---:|---:|
| never | -647.7% | 0 | 0.0 h | – |
| fixed-15m-nohint | +0.0% | 5079 | 12.8 h | 0.6% |
| fixed-15m | -12.1% | 1529 | 1.6 h | 66.5% |
| fixed-5m | +22.0% | 3049 | 3.2 h | 66.2% |
| fixed-2m | +40.3% | 5554 | 7.0 h | 65.8% |
| adaptive | +31.5% | 3760 | 3.4 h | 66.2% |

## Validation against the AWS bill

Not yet: it needs an AWS run (`make aws-bench`) and its billed cost, checked the next day (`make aws-cost-actual`).

## Appendix: per repository

The same simulation with each repository's own bench numbers instead of their mean.

| Repository | Config | Saved vs baseline | $ / session | Visible waits | Hidden wakes |
|---|---|---:|---:|---:|---:|
| vggt | never | -648.0% | $1.15589 | 0 | – |
| vggt | fixed-15m-nohint | +0.0% | $0.15454 | 5055 | 0.5% |
| vggt | fixed-15m | -12.2% | $0.17337 | 1193 | 74.5% |
| vggt | fixed-5m | +22.0% | $0.12057 | 2294 | 75.7% |
| vggt | fixed-2m | +40.4% | $0.09217 | 4462 | 74.6% |
| vggt | adaptive | +31.5% | $0.10585 | 2746 | 75.6% |
| graphql-js | never | -648.0% | $1.15589 | 0 | – |
| graphql-js | fixed-15m-nohint | +0.0% | $0.15453 | 5046 | 0.7% |
| graphql-js | fixed-15m | -12.2% | $0.17337 | 1141 | 75.9% |
| graphql-js | fixed-5m | +22.0% | $0.12061 | 2184 | 77.1% |
| graphql-js | fixed-2m | +40.3% | $0.09226 | 4288 | 76.0% |
| graphql-js | adaptive | +31.5% | $0.10588 | 2600 | 77.0% |
| pluggy | never | -648.1% | $1.15589 | 0 | – |
| pluggy | fixed-15m-nohint | +0.0% | $0.15450 | 5051 | 0.6% |
| pluggy | fixed-15m | -12.2% | $0.17333 | 1195 | 74.5% |
| pluggy | fixed-5m | +22.0% | $0.12055 | 2304 | 75.5% |
| pluggy | fixed-2m | +40.3% | $0.09218 | 4467 | 74.5% |
| pluggy | adaptive | +31.5% | $0.10585 | 2761 | 75.4% |
