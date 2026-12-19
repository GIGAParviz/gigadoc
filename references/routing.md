# Routing

| Request | Load and apply | Expected result |
| --- | --- | --- |
| Start, preview, monitor, control or report on a Factory run | [Factory host workflow](factory/overview.md) and [protocol](factory/protocol.md) | Authorized, bounded execution or a read-only result with supporting evidence |
| Resume Factory or reconcile interrupted workers | [Recovery](factory/recovery.md) | Verified checkpoint, current grants and safe next action |
| Start a new software project | [GIGaDoc kickoff](project-kickoff.md) for collaborative design and planning, then `project-harness` and `project-documentation` | Approved plan with the five core documents and agreed supplements as the first execution task, followed by verified documentation and a handoff |
| Adopt the structure in an existing repository | `project-harness` → `project-documentation` | Inventory and reconciled templates, followed by verified project facts |
| Write or audit `ARCHITECTURE.md`, a spec, or an ADR | `project-documentation` | Sourced draft, unresolved questions, and reader evidence when relevant |
| Compare architecture options or design an API | [Design principles](design-principles.md) | Trade-offs, a recommended boundary, and observable behavior for common and edge cases |
| Review software design, refactor substantially, or change a contract or module boundary | [Design review](design-review.md) with `project-engineering` for implementation analysis | Prioritized findings with evidence, consequences, minimal corrections, and checks |
| Analyze architecture and update its documentation | `project-engineering` → `project-documentation` | Findings traced to code, then corrections to affected docs |
| Show a graphical or live view of architecture | [Architecture visualization](architecture-visualization.md), with `project-engineering` for a broader investigation | Interactive 2D architecture with repository evidence |
| Implement a substantial feature | `project-harness` → `project-engineering` → `project-harness` | Tracked scope, verified implementation, recorded evidence and next action |
| Execute an approved plan with user-authorized subagents | [Execution with separate agents](workflow.md#execute-with-separate-agents) with the applicable project skills | Isolated task ownership, independent review, and delivery evidence checked by the controller |
| Fix a focused bug or review security defensively | `project-engineering` | Focused change or findings with verification evidence |
| Diagnose an unexplained bug, failed check, or unsuccessful fix | [Investigate unexpected failures](workflow.md#investigate-unexpected-failures) with `project-engineering` before attempting a fix | Root-cause evidence or a recorded blocker, then a verified fix when supported |
| Resume, compact, hand off, or audit session state | `project-harness` | Resumable next action or a prioritized report on state gaps |
| Assess overall readiness | `project-harness` + `project-engineering` + `project-documentation` | Readiness findings across instructions, implementation and docs |
| Review implementation and edit multiple deliverables | Start with the skill that produces the facts needed by the next step | Verified findings, updated deliverables, and a record of remaining work |
| Claim completion, a fix, or passing checks | [GIGaDoc delivery verification](workflow.md#verify-and-deliver) | Fresh evidence for the final state and an explicit status for pending or blocked checks |

Add documentation to feature work when requirements, interfaces, or operating instructions materially change. Add harness work when evidence, blockers, or cross-session continuity must be recorded. Keep simple changes on the smallest relevant route.

For a mixed review, code inspection and inventory of existing docs can proceed independently when the host allows it. Give independent reviewers a precise task and minimal inputs. Base edits on reconciled findings and give each writable path one owner. A skill load alone starts no separate agent.
