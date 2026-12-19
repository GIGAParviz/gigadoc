# GIGaDoc Software Factory v1

**Design for review · 19 December 2026** · [Skill entry point](../../../SKILL.md) · [Current workflow](../../../references/workflow.md)

## Product contract

A developer should be able to approve a bounded plan, let Codex coordinate implementation and independent checks, interrupt the run, and use the checkout and evidence to resume or explain the result. Success means the agreed behavior was verified on the delivered revision. A working dashboard, a successful process exit or a high test pass rate alone cannot establish success.

**Decisions made together.** Keep Standard and Factory. Use a hybrid Node.js engine, adaptive agents and workspaces, JSON plus JSONL, hybrid acceptance scenarios and the selected Workshop CLI dashboard layout. Offer all three quality, autonomy and resource profiles. Factory defaults to Balanced quality, Autonomous execution and Balanced resources. Recommend quality and resources during brainstorming and record the user's choice.

**Proposals for review.** Standard is the default entry path. The commands, gate policies, numeric budgets, persistence rules and release boundaries below are proposed v1 behavior. Keep the current five-document kickoff, targeted fixes, design review, architecture viewer, verification and handoff available in Standard. A new Standard request creates no Factory files. An existing Factory run never silently takes over a Standard request.

## User experience

Use ordinary language or the following prompt shortcuts. These are intents interpreted by the skill. The shell interface below provides deterministic operations. Do not register global slash commands or require a second app.

| User prompt | Expected behavior |
| --- | --- |
| `$gigadoc` or `$gigadoc help` | With a task, follow Standard unless Factory is requested. Without a task, show modes, examples and any resumable run. |
| `$gigadoc factory start <goal>` | Inspect the project, discuss decisions, recommend profiles, prepare the design and plan. Show the run preview before starting. |
| `$gigadoc factory preview` | Show proposed scope, dependencies, permissions, budget and missing capabilities. No run, edits or agents. |
| `$gigadoc factory status` | Show run ID, phase, running and blocked tasks, last checkpoint, resource headroom and next action. |
| `$gigadoc factory tasks` / `$gigadoc factory task TASK-13` | List work or inspect ownership, dependencies, attempts, failed checks and evidence. |
| `$gigadoc factory dashboard` / `$gigadoc factory logs` | Open the local monitor or show recent sanitized events. |
| `$gigadoc factory pause` | Stop scheduling, drain or interrupt workers safely and save progress. |
| `$gigadoc resume` | Resolve the active run or existing handoff. Verify the checkout and authorization before continuing. Ask which run only when ambiguous. |
| `$gigadoc factory retry TASK-13` | Recheck cause, prerequisites and remaining budget. Never reset attempts implicitly. |
| `$gigadoc factory cancel` | Identify the run, confirm cancellation when ambiguous, stop work and retain evidence and edits. |
| `$gigadoc factory report` | Return a concise summary and offer Markdown and JSON exports for a selected run. |

Accept a specific run ID on all run operations. Accept natural Persian and English equivalents. Preserve code identifiers in both languages. Unknown commands show a matching example without writes. A generic request to stop means pause. Pause and cancel take priority over scheduling. Prefer chat plus the same engine for scripts. A CLI-only design makes discovery harder. A dashboard-only design prevents headless use and complicates authorization.

### First run

1. Resolve project root, instructions, any existing register and relevant repo checks. Inspect current changes before promising isolation. Reuse supplied answers and any valid approved design. Ask only about decisions affecting the outcome.
2. For new projects, use [kickoff](../../../references/project-kickoff.md) including supplemental document consent. For existing projects, scope the change against current behavior. Compare consequential alternatives using [design principles](../../../references/design-principles.md).
3. Recommend profiles with short reasons. A disposable prototype suggests Flexible. Sensitive data, expensive failures or consequential migrations suggest Strict. Otherwise recommend Balanced. Small changes or tight budgets suggest Economy. Independent work with sufficient capacity can justify Performance. Recommend Balanced otherwise. Never silently lower the chosen quality to meet a budget.
4. Get approval of the written design. Prepare the plan with acceptance IDs, dependencies, writable paths, checks and estimates. Combine plan approval and run authorization in one preview when possible. Distinguish capabilities from granted permissions. Explicitly include permission for separate agents, permitted installs, Git operations and any external action. Show ungranted actions as disabled.
5. Only after approval, initialize run state, pin inputs and execute G0. New application scaffolding waits for G1. If the user only asks to design or preview, stop there.

Example preview for an existing project

```text
Workshop CLI     Factory / Adaptive      3 tasks
Goal             Preserve the next loan on a repeated return
Quality          Balanced · behavior changes need independent QA
Resources        Economy · serial execution fits this narrow fix
Autonomy         Autonomous · continue within the approved plan
Writes           src/loans.js, tests/, relevant docs and local run state
Agents           Developer and separate QA/review, sequential
Limits           45 min active time · 2 repairs per task
Unavailable      Exact token usage and financial cost
External actions No install, commit, push or deployment
Choices          Approve plan and start with these agents | Adjust | Save plan only
```

### Interaction during a run

Report meaningful transitions, blockers and milestones in chat. Keep verbose output in the run log. A decision request includes the failing requirement, consequence, evidence, what can continue and the smallest decision needed. Never infer approval from silence. Changes to scope, requirements, tests or grants create a versioned amendment with an impact check. Invalidate affected approvals and evidence. A new session must verify that grants still apply to the same project, plan and operations.

| Autonomy | Interaction contract |
| --- | --- |
| Supervised | Check in before each planned implementation task. Carry out approved checks and bounded repairs within it. |
| Autonomous | Continue through approved tasks and repairs. Allow planned installs and local commits only when explicitly granted. Ask before each push or deployment unless the user already authorized that exact action. |
| Full Auto | Also carry out explicitly preauthorized delivery steps for named targets and revisions or a bounded approved release policy. Stop on a mismatch. |

All levels obey host controls. Preserve user edits, require authority for destructive actions, and escalate architectural changes outside the approved decision. A config value alone grants no rights. A completed local run is a valid outcome without publishing.

## Approaches and boundaries

| Decision | Selected approach and trade-off | Alternatives considered |
| --- | --- | --- |
| Execution | Hybrid. Codex reasons, calls tools and dispatches agents. Node validates deterministic decisions and owns state. Work can resume after a new invocation. | Markdown alone has weaker enforcement. A standalone service could run unattended but requires credentials and operations. |
| Roles | Adaptive. Use separate reviewers where independence is required and combine compatible roles elsewhere. | Single-agent is cheaper but lacks independence. Full isolation for every role uses more capacity. |
| Files | Single-writer JSON snapshots and JSONL events. Easy to inspect, requires explicit crash recovery. | SQLite offers transactions. SQLite plus JSON exports adds synchronization work. |
| Workspaces | Adaptive. Isolate parallel writers, serialize small changes. | Shared-only risks interference. Always using worktrees excludes non-Git projects. |
| QA | Hybrid. Publish behavior, protect independent evaluation inputs where possible. | Fully open exposes every case. Fully hidden makes ordinary debugging harder. |

No resident AI service, account billing integration, model switching, remote control plane, production credentials, hosted dashboard or automatic deployment infrastructure in v1. The engine cannot keep reasoning after the Codex session ends. A local viewer can only present the latest saved state.

### Installed skill layout

- `SKILL.md` and `references/routing.md` select Standard or Factory. Load `references/factory/` guidance only when appropriate. Include roles, lifecycle, quality, recovery, resource and state contracts.
- `scripts/factory/cli.mjs` is the Node entry point. Controller, scheduler, state, gates, resources, recovery and reporter modules implement rules. A local viewer serves `assets/factory-dashboard.html` independently of the existing architecture renderer.
- `tests/factory/` contains deterministic fixtures, CLI and failure tests. Target Node 22+ with built-in modules and Node's test runner. Missing Node blocks Factory and leaves Standard available. No global install. Module boundaries within the engine are a builder decision.

### CLI and host protocol

```sh
node "<skill>/scripts/factory/cli.mjs" preview --root . --input plan.json --json
node "<skill>/scripts/factory/cli.mjs" status --root . --run RUN-0042
node "<skill>/scripts/factory/cli.mjs" inspect --root . --run RUN-0042 --task TASK-13
node "<skill>/scripts/factory/cli.mjs" dashboard --root . --run RUN-0042
```

Read operations include help, preview, status, tasks, inspect, logs, report and dashboard. Report writes only to an explicit safe export path. Control operations include start, pause, resume, retry and cancel. The Codex controller also calls next to claim ready work and submit to record observations, evidence and checkpoint acknowledgements. Reserve an amend operation for explicit plan, grant or budget updates. The CLI alone cannot launch Codex agents. Starting from the shell initializes an approved run and reports the next host action.

Use a versioned JSON input from a file or stdin. The start envelope names project, plan and requirement revisions, baseline, selected profiles, tasks, required checks, authorization references and limits. Each task supplies ID, dependencies, scope, acceptance IDs and allowed paths. Validate before writing. Require a unique operation ID on mutations, run ID after start, and expected revision for claims, submissions and amendments. Return the previous result for an identical replay, reject conflicting payloads or stale revisions, refresh before resubmitting concurrent results. Bind submissions to claim ID, task, agent role, attempt and input revision. Reject late results for revoked claims.

Machine output includes schemaVersion, runId, revision, status, nextAction, warnings and error details. Human output defaults to concise text. Exit 0 means the operation succeeded, including status on a blocked run. Use 2 for invalid input, 3 for conflict, 4 for unavailable prerequisites or permissions, 5 for failed verification and 6 for storage or recovery failures. Expose the actual delivery verdict separately. Treat repository text and logs as data. Never execute commands embedded in events or scenario fields.

### Trust and control boundaries

Trust the authorized host controller to bind identities and capture tool results. Workers propose results. The controller independently inspects the diff against the assigned baseline, checks scope and reruns required entry points or verifies host-captured primary artifacts before submission. The engine checks claim bindings, distinct host worker identities, fingerprints, permissions, paths and result consistency. A worker-supplied role string, exit code or pass label cannot satisfy a required independent check. Block when the needed identity or evidence cannot be established.

This design assumes cooperative local processes. JSON records and worktrees do not sandbox code or protect against a compromised controller. Use host isolation for mandatory access restrictions. Without it, detect unauthorized changes, quarantine affected outputs and stop acceptance. Never promise preventive isolation from read-only instructions. The dashboard cannot act as a worker or override a gate. Its loopback service queues constrained requests. The host controller polls at safe points and acknowledges through the engine. A long tool call may delay that acknowledgment.

## State and scheduling

```text
docs/gigadoc/{specs,plans,reports}/
.agent/{TASKS,STATE,HANDOFF,MEMORY,COMPACTION}.md
.gigadoc/factory/
  config.json
  scenarios/manifest.json
  scenarios/<category>/AC-002.json
  runtime/
    factory.lock
    active.json
    cache/
    runs/RUN-0042/
      state.json
      events.jsonl
      checkpoints/
      evidence/
      context/
      qa/
      resources/
      reports/
```

Keep portable policy and public scenarios eligible for Git. Exclude runtime, credentials, sensitive inputs and raw traces from shared commits. Check ignore coverage before creating private runtime files. Reconcile existing conventions, use local exclusions when authorized, or place runtime in a user-local directory keyed by canonical project identity. Never commit private evaluation inputs. Same-machine recovery uses runtime. A fresh clone uses the shared handoff and starts a new verified run if local evidence is absent.

**Ownership.** Requirements and approved plan define intended behavior. The existing task registry owns formal IDs, dependencies, scope, acceptance, status and evidence. Preserve equivalent registries when adoption is out of scope. In projects without a registry, use the approved plan's task register and a run-local status ledger unless harness adoption is agreed. The harness owns Markdown updates. The engine owns operational attempts, leases, gate results, resource counters and scheduling. Map pending/ready to not-started, running/testing/reviewing/repairing/accepted to in-progress, blocked to blocked and verified done to done. Only start after dependencies are done. On parallel work, STATE and HANDOFF use the same single focus ID and reference the other tasks in TASKS. Use none when idle. Verify the registry checkpoint after changes. Suspend dependent scheduling on divergence.

**Run lifecycle.** Approved → preparing → running → integrating → verifying → completed. A failure that can be repaired returns to running. Pause enters pausing then paused after workers drain or claims are explicitly revoked. Missing capabilities, decisions or budgets block the run when no safe work remains. Interrupted runs need recovery. Cancelled and completed are terminal. Cancellation preserves work and cannot become success. A terminal failed run records an unrecoverable error and the last safe checkpoint. A blocked run can resume after resolution. Keep release status separate from verified local completion.

**Durability.** One active run per canonical project including linked worktrees. One engine writer per transaction with an exclusive lock, owner identity and heartbeat or process checks. Never steal a live or ambiguous lock. The active pointer is a recoverable index. The snapshot holds run ID, schema and revision, plan/config fingerprints, baseline, tasks and claims, gate evidence references, limits, cumulative counters, pending synchronization and next action. Reject newer incompatible schemas with a recovery message.

1. Under lock, validate the requested transition. Append a sequenced event including operation ID, timestamp, actor, revision, reason and sufficient state delta for replay. Flush before acknowledging. Use safe temporary files and same-directory replacement for snapshots. Make each transition recoverable and retain full checkpoints at phase boundaries, pause, interruption and handoff.
2. Project confirmed changes to the registry and handoff through an idempotent pending-sync record. Verify before clearing it. Detect concurrent user edits against the expected baseline. Never discard them. On disk failure stop scheduling immediately.
3. Recover from a verified checkpoint plus complete subsequent events. Preserve and isolate a torn final record. Stop on a gap, invalid middle record or conflicting history. Reconcile unsynced Markdown, stale claims, partial merges and unconfirmed external effects before retrying. Never replay a push, deployment or other external effect blindly.
4. Recheck Git HEAD, known dirty edits, relevant inputs, tool versions, scoped grants and elapsed budget. Without Git use a file manifest and protected backups of edited files. Unknown edits trigger review. Invalidate affected results and rerun verification. If impact is unclear invalidate all relevant checks. Require fresh checks for the final combined revision.

### Adaptive workers

Controller owns scheduling and acceptance. Architect and Planner prepare decisions and the dependency graph. Developers implement within claims. QA prepares independent scenarios. Reviewer assesses code, Security reviews relevant risks and Documentation updates reader-facing material. Independent roles may combine when capacity is limited, but cannot judge their own work where independence is required. Serialize independent sessions for Economy. If required independence is unavailable, report blocked and request a decision. No silent downgrade.

Reject cyclic or missing dependencies. Prioritize unblocking work, then plan order. Claim only ready tasks with disjoint writable paths and isolated test resources. Canonicalize paths and reject traversal and symlink escapes. Treat database files, ports, build outputs and shared services as resources. Use one writer per path. For small or non-Git runs use a shared workspace with serial edits. For concurrent writers use isolated worktrees off a pinned integration baseline when supported and authorized. Use separate temporary branches such as `factory/RUN-0042-task-13`. Follow host worktree conventions. Otherwise serialize or use reviewed patches. Integrate one change at a time, recheck combined results and preserve user edits. Never force reset or remove unrelated files. Recover a task with scoped changes, undo an authorized integration with a reviewed inverse, and retain interrupted work until cleanup is safe.

**Dependency release.** Applicable G2–G5 passes yield accepted. Apply the reviewed change to the run's integration workspace, or confirm it is already present in serial mode. Recheck affected behavior on that exact baseline, persist evidence and synchronize the registry. Only then mark done and release dependent claims against that revision or a verified descendant containing every prerequisite. An integration conflict keeps dependents waiting. G6 checks the combined run before delivery. It does not gate every initial claim.

**Lost-worker quarantine.** Revocation rejects results but cannot stop a process. Keep its paths, ports, database and worktree reserved until exit is confirmed and partial edits are reconciled. Allow reassignment only in a fresh, isolated workspace from the last verified baseline with disjoint resources and no shared writable access by the lost worker. If isolation is uncertain, block affected tasks. A shared workspace stays blocked until safe. Do not report a clean pause or cancellation while unresolved writers remain.

## QA, acceptance and failure policy

Trace requirement → task → scenario → check → evidence → decision. QA drafts from approved requirements before seeing implementation. Freeze versioned scenario definitions and manifest fingerprints before implementation. Developers see behavior, public fixtures and known regressions. Keep independent combinations outside developer-readable paths when isolation exists. A checksum detects drift but cannot enforce separation. If hidden cases are required and isolation is unavailable, block. A changed frozen test requires independent review, reason and revalidation. Changed requirements require user approval.

Each scenario has ID, requirement IDs, risk, category, preconditions, action, observable expectations, required flag, visibility and a binding to a test or manual procedure. Categories cover normal, negative, boundary, regression, business rules, compatibility, recovery, security and performance cases as relevant. A scenario definition alone yields no pass. Require evidence for manual acceptance. Example AC-002 replays a return of loan A after B opens for the same equipment. A's timestamp and history stay unchanged, B stays open and mismatched equipment still fails without a write.

| Profile | Acceptance policy |
| --- | --- |
| Flexible | Relevant developer checks required. Independent review and scenario coverage optional unless the plan or risk requires them. Report remaining gaps. |
| Balanced | Independent review, traceability and frozen independent scenarios for behavior changes. Risk-based security. Medium issues affecting required behavior block. |
| Strict | Independent QA and review, all applicable requirements traced, broader regression, security review for each change, protected cases for sensitive behavior, human acceptance where agreed. Medium findings block. Resolve or record disposition of low findings. |

All profiles block critical/high issues and unmet requirements. Required checks must pass. An optional warning needs a documented disposition. Use NOT_APPLICABLE only with a reviewed reason that the check is outside scope. Missing tooling means BLOCKED. PENDING, RUNNING, FAIL, BLOCKED and STALE never satisfy required checks. A required warning needs resolution or an authorized change to the criterion. Prevent deleting tests, weakening thresholds or ignoring errors to gain acceptance.

| Gate | Owner and evidence |
| --- | --- |
| G0 Readiness | Controller checks approvals, dependencies, tools, clean or documented baseline, capacity and grants. |
| G1 Design | Architect checks boundaries, contracts, compatibility and planned checks. At kickoff complete the five core docs and approved supplements before scaffolding. |
| G2 Implementation | Developer records scope diff, build, syntax, type and lint outcomes as applicable. |
| G3 Testing | QA or eligible verifier checks relevant tests, regression and acceptance scenarios. |
| G4 Code quality | Reviewer checks maintainability, design signals and approved requirements. |
| G5 Security | Review access, input handling, secrets and defensive checks appropriate to risk. |
| G6 Integration | Recheck combined behavior, data compatibility and affected suites even after isolated passes. |
| G7 Delivery | Controller checks current evidence, all required tasks, docs, open findings, handoff and final report. |

G3–G5 may run concurrently on the same stable input. Join all applicable checks before acceptance. Record gate, task, attempt, reviewer, command or procedure, input fingerprint including dirty files, outcome, timestamps, counts, exit code where relevant and sanitized artifact reference. Detect stale inputs, missing artifacts and disagreement between declared outcome and actual results. Task completion requires local acceptance evidence. Integration regressions reopen affected work and invalidate dependents before rescheduling.

### Repair loop

Capture, reproduce if possible, classify, test one hypothesis and apply the smallest authorized repair. Recheck the original failure and affected gates. Use a second independent investigation where possible, then architectural review before a third repair. Count each repair when claimed, beyond the initial attempt. Never reset counters through restart or worker replacement. Stop early when no new evidence or hypothesis exists. Integration repairs consume their own budget and any actual task repairs also consume that task's budget.

- E01 implementation and E02 test failure allow scoped repairs. E03 design conflict returns to Architect. E06 ambiguity goes to the user.
- E04 dependencies and E05 environment permit only authorized recovery. E07 security stops the affected path immediately. Stop the entire run for shared exposure or data risk.
- E08 worker loss revokes the claim, inspects partial edits and reassigns only within remaining budgets. E09 resource exhaustion checkpoints and pauses. Independent unaffected work may continue for a local blocker only.

## Resources and memory

| Profile | Worker slots | Repairs per task | Active minutes |
| --- | ---: | ---: | ---: |
| Economy | 1 | 2 | 45 |
| Balanced | 3 | 3 | 120 |
| Performance | 5 | 4 | 240 |

Use the lower of host capacity and approved slots. Two integration repairs by default. Count active wall time including parallel work once. Pause time is excluded. Check admission and heartbeat deadlines. On lost contact use the last confirmed checkpoint and flag uncertain usage before resuming. A CLI process cannot guarantee termination of an external worker. Record requests to stop separately from confirmed stops.

Config schema v1 holds mode, profile names, overrides, deadlines, optional maxTokens and maxCostUSD, 80% warning threshold, cache policy and default-disabled external actions. Resolve built-in defaults → profile → project settings → explicit run overrides, subject to grants and host limits. Pin the effective values. Null means no user cap. Label usage measured, estimated or unavailable, including per-agent attribution where possible. Never add parent totals to included worker usage. An unavailable price is unknown. If a requested hard cap cannot be enforced, block start until a supported limit or explicit advisory policy is chosen. At warning levels prioritize essential work, reduce concurrency and checkpoint. At an exhausted cap stop admitting tasks, preserve evidence and request an extension or pause.

Give each worker the global rules, project decisions, scoped task, files, evidence pointers, allowed writes and relevant history. Expand only as needed. Keep protected QA data and secrets out of developer context. Reuse summaries keyed to source, dependencies and tool versions. Independent reviews must inspect original evidence. At approximately 50% context summarize large outputs, 70% checkpoint, 85% prepare handoff and 95% stop assigning new work. When unknown, checkpoint at task boundaries and before known compaction. Preserve permissions, blockers, counters, evidence and next action across compaction.

## Dashboard and monitoring

Keep the selected light Workshop CLI layout with Overview, Tasks, Agents and Activity navigation, project and run header, status, report and pause/resume controls. Four metrics show task completion, active workers, elapsed time and token usage. Show cost and measurement basis in resource detail. The eight illustrated stages show textual gate IDs and outcomes. A failure opens evidence, expected versus actual behavior, affected requirement, owner and remaining repairs. Lower panels show filterable tasks and worker activity. Configuration is read-only. Support keyboard operation, focus recovery, narrow screens and text equivalents for colors.

Replace sample timers and hard-coded counters with a sanitized snapshot plus sequenced updates over loopback SSE. Reconnect by event ID or reload a full snapshot after a gap. Separate viewer connection, controller heartbeat and run status. Show last update, disconnected, paused, stale and empty states. Never animate progress from a disconnected source. Support local Markdown/JSON export. Keep simulation visibly labeled and isolated from real runs.

Bind only to loopback with an ephemeral session credential, validate host and origin, avoid exposing secrets in logs, escape all repository text and serve only allowlisted assets and sanitized data. The live viewer submits typed pause, resume or retry requests with run ID, revision and anti-forgery token. The controller confirms or rejects them through the same command path. Show pending until acknowledged. Disable writes without an attached controller or matching authority and show the equivalent chat action. Never provide arbitrary shell execution, grant editing, push or deploy buttons. A live retry requests investigation. It cannot fabricate the simulated success shown in the mockup.

## Acceptance of the Factory itself

Use disposable fixtures and deterministic fake workers for engine tests. Include real host walkthroughs before claiming agent independence or live operation. Keep test outputs separate from application evidence.

| Test | Required observation |
| --- | --- |
| Standard and preview | Existing focused fix and kickoff still work. Preview creates no run or background workers. |
| Onboarding | Persian and English prompts resolve identically. Explicit profiles override recommendations. Plan-only stops before execution. |
| Policy matrix | Exercise all 27 profile combinations with capability and permission denials. Economy never skips required review. |
| Workshop replay | Import legacy data, reproduce AC-002, reject a false pass, repair, independently rerun, preserve B and history. |
| Integrity | Reject altered frozen scenarios, missing required coverage, stale evidence, forged success against a failed exit and unauthorized writes. |
| Scheduling | Reject cycles and overlapping writes. Continue unrelated tasks after a local block. Stop on shared risk. |
| Recovery | Interrupt before and after journal flush, snapshot and registry sync. Recover exactly once. Detect a damaged journal, concurrent writer, stale worker, changed checkout and missing local state. |
| Limits | Pause, resume, cancel, exhaust retries, lose a worker and request an unsupported hard cap. Verify cumulative budgets and truthful labels. |
| Viewer | Check all tabs, gate detail, filtering, keyboard and phone layouts, stale connection, reconnection, request acknowledgment, rejected controls and sanitized exports. |
| Delivery | Verify final revision and handoff in a fresh session. No external action occurs outside recorded grants. |

Compare the same Workshop baseline in Standard and Factory. Record correctness, escaped failures, successful recovery, elapsed time, intervention count and usage with its measurement basis. Report missing telemetry and sample size. Do not infer performance improvements from a single demonstration.

**Release boundary.** Deliverable v1 includes the skill routing, local engine, dashboard, tests and English README with a diagram, setup, examples and limitations. Before enabling real writes, demonstrate preview and state recovery in temporary projects. The builder chooses internal module splits, fixture organization, presentation copy and exact schema serialization within these contracts. Implementation planning follows design approval.
