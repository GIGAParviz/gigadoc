# Factory decisions

Use [the host workflow](overview.md) and [CLI contract](protocol.md). The active host is responsible for permissions, agent identity, environment isolation, command execution, independent verification and safe integration.

## Adaptive roles

| Role | Responsibility |
| --- | --- |
| Controller | Verify grants, select workers, resolve scheduling and inspect actual evidence. |
| Architect and planner | Compare viable boundaries, map dependencies and translate the approved design into a task graph and risk assessment. |
| Developer | Implement only the claimed scope and run local checks. Never change protected tests, expectations or approvals. |
| QA | Before implementation define independent acceptance scenarios from requirements. Exercise normal, negative, boundary, regression, business, compatibility, recovery, security and performance cases that matter. |
| Reviewer | Map the change to requirements and inspect [design risks](../design-red-flags.md) and evidence. Report impact without modifying code. |
| Security | Review affected access, secrets, dependencies, inputs and trust boundaries defensively. |
| Integrator | Combine reviewed work serially on the project baseline and verify actual output. |
| Documentation | Reconcile user-facing behavior, setup, diagrams, commands and handoff against verified changes. |

Combine compatible roles only. A required independent reviewer must be distinct from all implementers of the task. Codex must verify the real identities. A role string alone provides no isolation. When slots are limited, run separate sessions sequentially.

## Policy

- Flexible retains relevant developer checks. Balanced adds independent review and frozen independent behavioral coverage. Strict adds complete traceability, independent QA and security on every change and protected tests on sensitive behavior. Medium findings affecting required behavior block. Strict also blocks other medium findings. All profiles block high, critical and missing required checks. Optional warnings need a disposition.
- Use public cases for known behavior and stable regressions. Keep independent inputs outside developer context. Protected means a genuinely inaccessible evaluation environment. Keep only metadata and a stable fingerprint for protected cases on disk. Verify external contents separately. A public scenario can reference a file under .gigadoc/factory/scenarios/ with its SHA-256 fingerprint. Reviewed changes require a new approved plan revision.
- Supervised asks before each implementation task. Autonomous continues within the plan. Full Auto permits preauthorized delivery for exact targets. Never infer authority for installs, external changes, Git, production access or irreversible actions from a profile.
- Economy permits one worker, two repairs per task and 45 minutes. Balanced permits three, three and 120. Performance permits five, four and 240. Integration repairs default to two. Count cumulative usage once across workers. Report measured, estimated and unknown values distinctly. Usage caps are advisory only. Elapsed and heartbeat limits are checked on mutations. Stop launching work on warnings requiring a handoff. Pause excludes time after workers drain.
- At 50% context summarize long output, 70% record a checkpoint, 85% prepare handoff and 95% stop admissions. When telemetry is absent, checkpoint at task boundaries. Reuse summaries only after checking source, dependency and tool fingerprints. Retain approved decisions, exact evidence references, remaining budgets and blockers. Never use summaries alone for QA or final verification.

## Workspace

Use serial work for one writer or when Git, isolation or permissions are missing. For parallel claims require verified worktree availability and approval plus separate writable paths, output directories, ports and databases. Have the host create distinct linked worktrees using the host's approved locations and naming rules. Pin each to the integration checkout. Pass the absolute workspace on the developer's first next request and keep --root on the integration checkout throughout. Recheck that worktree before review. Apply only the reviewed changes on the integration root before submitting integrator evidence. Review conflicts manually, preserve existing edits and do not force-reset. A task repair reuses its assigned workspace until sync. Retain isolated work until safe cleanup is authorized.
