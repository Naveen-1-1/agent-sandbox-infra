# Sleep policy cost report

TraceLab v0.0.1 coding-agent sessions (Claude Code and Codex), replayed against sleep policies with the platform's measured wake and suspend times from `bench-aws-2026-10-21.json` (aws, 2026-10-21).

Platform numbers used (mean of 2 repositories): wake to serving 13.2s, to dependencies 14.0s, suspend 3.8s, 2 PUT + 8 GET requests per cycle, 656 B snapshot + 14.7 MB dependency archive stored while asleep, benched sandbox $0.0129/h.

## Bench: kind vs AWS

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
| First run: up (clone, disk, pod) | 8.8s | 8.8s | 11.5s | 11.5s |
| First run: dependency install (cache miss) | 3.0s | 3.0s | 4.1s | 4.1s |
| Suspend | 4.5s | 7.9s | 3.7s | 4.2s |
| Files ready (from the wake request) | 4.8s | 5.9s | 11.2s | 15.4s |
| Deps ready, cache hit | 8.7s | 11.2s | 15.1s | 19.0s |
| Wake to serving, hinted | 7.5s | 8.9s | 14.6s | 17.8s |
| Wake to serving, unhinted | 7.4s | 8.0s | 13.3s | 17.9s |
| Agent waited, hinted | 0.0s | 0.0s | 6.2s | 8.9s |
| Agent waited, unhinted | 9.3s | 12.2s | 14.9s | 20.0s |
| Snapshot bundle | 663 B | 677 B | 662 B | 677 B |
| Dependency archive | 19.9 MB | 19.9 MB | 20.0 MB | 20.0 MB |
| S3 PUT-class requests per cycle | 2.0 | 2.0 | 2.0 | 2.0 |
| S3 GET-class requests per cycle | 8.1 | 9.0 | 8.0 | 8.0 |
| Sidecar CPU per wake | 1.4s | 3.9s | 1.1s | 1.2s |
| Sidecar peak RSS | 49.5 MB | 52.8 MB | 50.8 MB | 54.8 MB |
| Agent CPU per wake | 0.0s | 0.1s | 0.0s | 0.0s |
| Agent peak RSS | 12.1 MB | 14.1 MB | 11.4 MB | 11.5 MB |

**pluggy**

| Metric | kind avg | kind p95 | AWS avg | AWS p95 |
|---|---:|---:|---:|---:|
| First run: up (clone, disk, pod) | 8.7s | 8.7s | 10.2s | 10.2s |
| First run: dependency install (cache miss) | 1.9s | 1.9s | 2.6s | 2.6s |
| Suspend | 4.0s | 4.8s | 4.0s | 4.5s |
| Files ready (from the wake request) | 5.0s | 8.1s | 9.7s | 10.8s |
| Deps ready, cache hit | 8.1s | 11.3s | 12.8s | 14.3s |
| Wake to serving, hinted | 8.0s | 11.0s | 12.9s | 13.9s |
| Wake to serving, unhinted | 7.4s | 9.0s | 12.1s | 12.9s |
| Agent waited, hinted | 0.5s | 2.0s | 3.7s | 5.0s |
| Agent waited, unhinted | 8.5s | 10.1s | 13.2s | 14.0s |
| Snapshot bundle | 650 B | 666 B | 650 B | 665 B |
| Dependency archive | 9.5 MB | 9.5 MB | 9.5 MB | 9.5 MB |
| S3 PUT-class requests per cycle | 2.0 | 2.0 | 2.0 | 2.0 |
| S3 GET-class requests per cycle | 8.0 | 8.0 | 8.0 | 8.0 |
| Sidecar CPU per wake | 0.4s | 0.9s | 0.2s | 0.2s |
| Sidecar peak RSS | 48.1 MB | 49.6 MB | 47.6 MB | 48.1 MB |
| Agent CPU per wake | 0.0s | 0.1s | 0.0s | 0.0s |
| Agent peak RSS | 11.3 MB | 13.0 MB | 11.3 MB | 11.5 MB |

## Summary

- Over 2506 sessions, never sleeping costs $2896.65; the baseline (fixed 15m, no hint) costs $387.79, 86.6% less, with 5054 visible waits (18.5 h in all).
- fixed 15m + hint: 12.1% dearer vs the baseline, visible waits 54.3% fewer, and 45.8% of the wakes for a person's message finish before the agent's first call.
- fixed 5m + hint: 22.0% cheaper vs the baseline, visible waits 9.1% fewer, and 45.4% of the wakes for a person's message finish before the agent's first call.
- fixed 2m + hint: 40.1% cheaper vs the baseline, visible waits 54.6% more, and 46.2% of the wakes for a person's message finish before the agent's first call.
- adaptive (15m mid-turn, 2m after the turn) + hint: 30.7% cheaper vs the baseline, visible waits 15.0% more, and 45.7% of the wakes for a person's message finish before the agent's first call.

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

A person's input to the agent's first sandbox call (the window a hinted wake hides in): median 11.2s, p90 37.5s over 21308 inputs; 42.0% are at least a wake to serving (13.2s), 39.6% at least a wake with dependencies (14.0s).

## Policies

| Config | Total cost | Saved vs baseline | Saved vs never | $ / session | Visible waits | Δ vs baseline | Total wait | Hidden wakes | Visible wait p50 / p90 / max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| never sleep | $2896.65 | -647.0% | +0.0% | $1.15589 | 0 | -100.0% | 0.0 h | – | – |
| fixed 15m, no hint (baseline) | $387.79 | +0.0% | +86.6% | $0.15474 | 5054 | +0.0% | 18.5 h | 0.5% (24 of 4877) | 13.2s / 13.2s / 13.2s |
| fixed 15m + hint | $434.60 | -12.1% | +85.0% | $0.17342 | 2311 | -54.3% | 3.8 h | 45.8% (1781 of 3888) | 5.3s / 9.2s / 13.2s |
| fixed 5m + hint | $302.63 | +22.0% | +89.6% | $0.12076 | 4595 | -9.1% | 7.6 h | 45.4% (3457 of 7609) | 5.0s / 9.3s / 13.2s |
| fixed 2m + hint | $232.25 | +40.1% | +92.0% | $0.09268 | 7812 | +54.6% | 14.9 h | 46.2% (5453 of 11794) | 5.2s / 9.6s / 13.2s |
| adaptive (15m mid-turn, 2m after the turn) + hint | $268.80 | +30.7% | +90.7% | $0.10726 | 5812 | +15.0% | 8.8 h | 45.7% (4717 of 10319) | 5.0s / 9.2s / 13.2s |

A hint costs something too: it wakes a sleeping sandbox even when no sandbox call follows (unused hints, below), and, like any turn starting, restarts the idle timer.

## Policy detail

| Config | Awake h | Suspending h | Waking h | Asleep h | Suspends | Aborted | Hint wakes | Request wakes | Unused hints | Waits: user message / mid-turn / deps / abort |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| never | 35498.2 | 0.0 | 0.0 | 0.0 | 0 | 0 | 0 | 0 | 0 | 0 / 0 / 0 / 0 |
| fixed-15m-nohint | 4724.4 | 8.1 | 18.5 | 30765.7 | 7584 | 24 | 0 | 5054 | 0 | 4853 / 201 / 0 / 0 |
| fixed-15m | 5297.6 | 8.2 | 18.9 | 30177.3 | 7691 | 27 | 4944 | 214 | 1092 | 2107 / 204 / 0 / 0 |
| fixed-5m | 3653.4 | 14.1 | 38.9 | 31799.4 | 13233 | 113 | 10137 | 477 | 2662 | 4152 / 443 / 0 / 0 |
| fixed-2m | 2745.8 | 24.0 | 72.6 | 32670.7 | 22634 | 333 | 18141 | 1654 | 6689 | 6341 / 1471 / 0 / 0 |
| adaptive | 3215.9 | 19.1 | 56.1 | 32215.8 | 17978 | 177 | 15081 | 214 | 4946 | 5602 / 210 / 0 / 0 |

Visible waits of user-message wakes that weren't hidden, by length:

| Config | ≤1s | ≤2s | ≤5s | ≤10s | ≤20s | ≤30s | ≤60s | >60s |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| never | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| fixed-15m-nohint | 0 | 0 | 0 | 0 | 4853 | 0 | 0 | 0 |
| fixed-15m | 166 | 210 | 624 | 1008 | 99 | 0 | 0 | 0 |
| fixed-5m | 342 | 377 | 1335 | 1892 | 206 | 0 | 0 | 0 |
| fixed-2m | 501 | 554 | 1960 | 2856 | 470 | 0 | 0 | 0 |
| adaptive | 457 | 510 | 1801 | 2572 | 262 | 0 | 0 | 0 |

By agent:

- claude: 917 sessions, baseline $173.60, best config saves 34.0%.
- codex: 1589 sessions, baseline $214.19, best config saves 45.0%.

## At scale

Simulated at $0.0816/h (one m7g.large on demand); the benched sandbox costs $0.0129/h, so savings scale by 0.158. Storage and requests are 0.0% of the baseline's cost.

| Config | Saved / session (reference) | Saved / session (benched sandbox) | 1M sessions/yr | 10M | 100M |
|---|---:|---:|---:|---:|---:|
| never | $-1.00114 | $-0.15847 | $-158.5k | $-1.58M | $-15.85M |
| fixed-15m | $-0.01868 | $-0.00296 | $-3.0k | $-29.6k | $-295.7k |
| fixed-5m | $0.03398 | $0.00538 | $5.4k | $53.8k | $537.9k |
| fixed-2m | $0.06207 | $0.00982 | $9.8k | $98.2k | $982.4k |
| adaptive | $0.04748 | $0.00752 | $7.5k | $75.2k | $751.6k |

## Assumptions

- One sandbox per session group (a session and its subagents, grouped by session id), awake from its first event; deleted 30m0s after its last event (the session tail), snapshot included.
- Only what the gateway sees is activity: sandbox tool calls (Bash, Read, Edit, exec_command, apply_patch, ...) starting and ending, wake-hints, and wakes finishing. Model text, reasoning, web and MCP tools are invisible to it.
- A running sandbox call keeps the sandbox awake (the policy's command veto), however long it runs; the emitted-to-result span counts, approval prompts included.
- A person's input is the user message that starts a user-initiated round, or an answer to AskUserQuestion; with hints the harness sends a wake-hint then, which also counts as activity. Turn-ended is sent at a turn's last agent-side instant in every config.
- Wakes take the bench's averages: 13.2s to serving, 14.0s to dependencies; a suspend takes 3.8s and is billed awake. A call during a suspend cuts it short at no wait.
- Calls needing dependencies: auto (the trace has no executables, so shell calls can't be told apart).
- Holds are closed-loop: a held call delays everything after it in its session.
- Hints are always delivered; the policy decides instantly (the controller polls every few seconds); the operation limiter and cluster capacity are ignored.
- Asleep, a sandbox pays for 14.7 MB in S3 (snapshot plus dependency archive, not shared); each suspend makes 2 PUT-class and each wake 8 GET-class requests.
- Prices: $0.0816/h awake (one m7g.large on demand), S3 $0.023/GB-month, $0.0050 per 1k PUT, $0.0004 per 1k GET (AWS us-east-1 list prices). No provisioning cost.
- Extrapolation multiplies per-session savings at the reference price by the benched sandbox's price over the reference; storage and request costs are scaled with it although they don't depend on the sandbox's size (see their share).

## Data quality

- 605 tool calls never returned (taken as instant), 0 returned before they started, 481 duplicate call ids.
- Tools counted as the model's own time (not sandbox, subagent or human), most common: TaskUpdate 4801, TaskCreate 2621, WebFetch 2349, update_plan 1406, WebSearch 908, ToolSearch 613, TodoWrite 477, ScheduleWakeup 263, StructuredOutput 100, EnterPlanMode 90, Skill 87, TaskList 71.

## Sensitivity: every shell call needs dependencies

The trace doesn't say what a shell call ran, so this reruns the policies as if every one ran the package manager and had to wait for the dependency archive (14.0s into a wake instead of 13.2s).

| Config | Saved vs baseline | Visible waits | Total wait | Hidden wakes |
|---|---:|---:|---:|---:|
| never | -646.8% | 0 | 0.0 h | – |
| fixed-15m-nohint | +0.0% | 5068 | 19.4 h | 0.5% |
| fixed-15m | -12.1% | 2438 | 4.3 h | 42.9% |
| fixed-5m | +22.0% | 4792 | 8.5 h | 43.1% |
| fixed-2m | +40.1% | 8107 | 16.2 h | 44.0% |
| adaptive | +30.7% | 6070 | 9.9 h | 43.4% |

## Validation against the AWS bill

Not yet: it needs an AWS run (`make aws-bench`) and its billed cost, checked the next day (`make aws-cost-actual`).

## Appendix: per repository

The same simulation with each repository's own bench numbers instead of their mean.

| Repository | Config | Saved vs baseline | $ / session | Visible waits | Hidden wakes |
|---|---|---:|---:|---:|---:|
| graphql-js | never | -646.9% | $1.15589 | 0 | – |
| graphql-js | fixed-15m-nohint | +0.0% | $0.15477 | 5056 | 0.5% |
| graphql-js | fixed-15m | -12.1% | $0.17343 | 2434 | 42.7% |
| graphql-js | fixed-5m | +22.0% | $0.12078 | 4787 | 42.9% |
| graphql-js | fixed-2m | +40.1% | $0.09273 | 8106 | 43.8% |
| graphql-js | adaptive | +30.6% | $0.10745 | 6066 | 43.2% |
| pluggy | never | -647.1% | $1.15589 | 0 | – |
| pluggy | fixed-15m-nohint | +0.0% | $0.15472 | 5051 | 0.6% |
| pluggy | fixed-15m | -12.1% | $0.17342 | 2178 | 49.2% |
| pluggy | fixed-5m | +22.0% | $0.12074 | 4336 | 48.8% |
| pluggy | fixed-2m | +40.1% | $0.09263 | 7424 | 49.5% |
| pluggy | adaptive | +30.7% | $0.10715 | 5464 | 49.1% |
