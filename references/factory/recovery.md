# Recovery and state ownership

Read [the host workflow](overview.md) before resuming. The approved requirements, plan and current project govern behavior. The task registry owns the project's formal status. Runtime is a local coordination and evidence record.

## Where to look

- Git uses the shared Git directory returned by git rev-parse --path-format=absolute --git-common-dir, followed by gigadoc/factory/runtime. Linked worktrees share a single active writer. Without Git use .gigadoc/factory/runtime. Keep this private. Before enabling Git on such a project, stop writers, verify the history and preserve it outside the tracked tree. Reconcile the private runtime under the common directory before restarting. Do not merge two histories blindly.
- Project defaults live in optional .gigadoc/factory/config.json with schemaVersion 1 and quality, resources, autonomy and limits. Explicit run input wins. Check approved project settings and host grants independently.
- Under runtime, active.json indexes runs. Each runs/RUN-ID/events.jsonl line is a complete sequenced checkpoint. state.json is the current snapshot. evidence/ contains actual outputs. context/ holds role packets. For serial non-Git editing backups/ holds original file contents by digest and per-claim indexes. Keep private data out of reports. No automated destructive restore.
- Refresh status after a lost response. Retry only an identical operation with the original run ID, operation ID and payload. The next write isolates a torn journal tail. For invalid history, unknown schema or conflicting snapshots, preserve the files and restore only a verified consistent checkpoint. Never remove a live lock. Verify process exit on the recorded host and archive an abandoned lock only with access and exclusive maintenance control.

## Return to work

1. Match the current root, checkout, dirty files, plan, permissions and test tooling to the handoff. If the run is missing, inspect the shared handoff and create a new approved run. Local evidence is not transferred by cloning.
2. Use status, inspect and logs. Match the registry to the focused task and verify dependencies. With the Markdown harness, mark tasks in-progress at first claim and blocked on unresolved failure. Keep the same ID in STATE and HANDOFF and one concrete next action. During pendingSync reconcile actual evidence and update the registry before confirming. If interrupted, repeat only missing updates.
3. Pause to drain uncertain workers. Report worker loss under E08. A deadline revokes the claim but cannot kill a process. Confirm exit, inspect partial edits, restore or preserve them with user authority, check usage and reconcile the baseline. Quarantine paths and shared services until safe. Do not replay remote effects.
4. A changed checkout or external evidence invalidates previous acceptance. Investigate before amending. Do not overwrite user work. Verify affected tests after any repair. Resume paused work with verified:true and current contextPercent if applicable. Continue an already running run by verifying the checkpoint, collecting live results or claiming the next eligible task.
5. For exhausted resources stop new admissions. Get an explicit extension before changing limits. Report uncertainty on a disconnected host. A cancelled run stays terminal. Use a new approved run for subsequent work.

When a user edit interrupts pending registry sync, preserve the edit. After independent review, amend with invalidatePendingSync set to true and the replacement plan. Reconcile any partial registry update and reverify the work before releasing dependencies. For a lost serial reviewer, reconcile to the checkout at claim time, including the previous developer's verified edits.

## Failure classification

Record observed output and reproduce the original entry point. E01 implementation and E02 test failures require a new causal hypothesis. E03 design and E06 ambiguous requirements go back to the owner. E04 dependency and E05 environment recovery require authority. E07 security stops affected work. Escalate shared risk or data loss to the whole run. E08 lost workers require quarantine. E09 exhaustion pauses. Inspect independently on repeated failures. Do not reuse the same hypothesis or weaken tests. See [controller inputs](protocol.md).
