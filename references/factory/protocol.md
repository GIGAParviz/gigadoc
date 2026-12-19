# Factory controller protocol v1

The host verifies identities, authorization, paths, artifacts and checkout fingerprints. Never expose the mutation interface to workers or the viewer. Use Node 22+ and the [CLI](../../scripts/factory/cli.mjs) for real runs. The deterministic [controller](../../scripts/factory/controller.mjs) alone performs no I/O. Supply a fresh operationId to every CLI mutation and the last persisted expectedRevision to next, submit and amend. Refresh after each write. Identical replays must carry identical arguments. The store assigns runId and revision. The engine increments inputRevision on amendment.

## Runnable protocol example

From the skill checkout, save the following as example.mjs and run `node example.mjs`. It simulates trusted observations in memory. The example does not dispatch agents or verify an actual project. Never reuse its synthetic evidence for a real run.

```js
import { transition } from './scripts/factory/controller.mjs'
const plan = {
  schemaVersion: 1, project: 'Workshop', plan: 'plan-v1', requirements: 'requirements-v1',
  baseline: 'checkout-before',
  config: { quality: 'balanced', resources: 'economy', autonomy: 'autonomous' },
  approvals: { design: 'decision-1', plan: 'decision-2', run: 'decision-3', agents: true },
  capabilities: { tools: true, slots: 1, agents: true },
  tasks: [{
    id: 'TASK-1', title: 'Preserve subsequent loan', paths: ['src/return.js'],
    dependencies: [], requirements: ['R1'], checks: ['return-replay']
  }],
  scenarios: [{
    id: 'AC-002', requirements: ['R1'], visibility: 'independent',
    author: 'qa', check: 'return-replay', fingerprint: 'frozen-v1'
  }]
}
let state = transition(null, 'start', plan)
const call = (command, input) => { state = transition(state, command, input) }
const fingerprint = 'checkout-after'
const checks = (worker, ids) => ids.map(id => ({
  id, procedure: 'Verify ' + id, exitCode: 0, outcome: 'PASS', artifact: worker + '-' + id + '.txt'
}))
for (const worker of ['developer', 'qa', 'reviewer', 'integrator']) {
  call('next', { taskId: 'TASK-1', worker })
  const { id, role, attempt, inputRevision } = state.tasks[0].claim
  call('submit', {
    taskId: 'TASK-1', worker, claimId: id, role, attempt, inputRevision,
    verified: true, fingerprint, checks: checks(worker, ['return-replay'])
  })
}
call('submit', { sync: true, taskId: 'TASK-1', verified: true, fingerprint })
for (const gate of ['G6', 'G7']) {
  const ids = gate === 'G6' ? ['return-replay'] : ['docs', 'handoff', 'report']
  call('submit', { gate, worker: 'controller', verified: true, fingerprint, checks: checks(gate, ids) })
}
if (state.status !== 'completed') throw new Error(state.nextAction)
console.log(state.status)
```

## Inputs and decisions

- Preview accepts the same plan. Inspect blockers before requesting permission. Use actual approval references from the design review, plan and run authorization. For kickoff set kickoff to true and supply approvals.docs confirming all five core documents and approved supplements before execution. The host checks completeness. Capability assertions require host verification.
- The CLI computes baseline and fingerprint from the checkout. In direct adapters these are nonempty stable identifiers including dirty changes. Project, plan and requirements identify the approved revisions. Relative task paths use forward slashes. Task resources list exclusive names for ports, databases and build directories. Parallel writers require both approvals.worktrees and capabilities.worktrees, isolated environments and distinct workers. Integrate serially and recheck affected behavior on the actual combined revision.
- Profiles default to balanced, balanced and autonomous. Other values are quality flexible or strict, resources economy or performance, autonomy supervised or full-auto. Supervised next needs approved true on first implementation. Authorization for installs, commits, destructive or external actions stays with the host. No profile executes them.
- The limits object under config overrides slots, repairs, integrationRepairs, minutes, heartbeatMinutes, maxTokens and maxCostUSD. Slots are capped by capabilities.slots. Usage caps default to null. With a usage cap require config.advisory true because v1 cannot guarantee a hard cutoff. Supply cumulative usage with basis measured or estimated, tokens and costUSD when available. Omit unknown values. Supply contextPercent when known. At 95 percent hand off and resume with an updated reading.
- Task behavior defaults true. Set false only for reviewed nonbehavioral scope. Set qa, review, security, sensitive or human true to request the corresponding checks. Strict always includes independent QA, review and security. For sensitive Strict work require protected scenarios and capabilities.isolation true. Scenario metadata binds frozen cases by check ID. Include the full procedure, preconditions, risks, inputs and expectations in the referenced frozen manifest. Declare every required check on its task. Required scenarios default true. The host must inspect coverage and verify referenced content before certifying it. A fingerprint does not enforce access controls.
- next takes worker and optionally taskId. Read the returned claim. Agents must never certify their own independent evidence. Roles advance through developer, qa, reviewer when required, security when required and integrator. Each successful submit covers every listed task check with primary evidence. A manual procedure uses manual true and omits exitCode. Only optional extra checks may WARN with a disposition. Include findings with severity and disposition. Use affectsRequired false only for an independently reviewed nonblocking medium issue outside Strict. Critical and high findings always fail.
- An accepted task still requires integration. After integration, pendingSync records the task and revision. Update the registry, verify it and acknowledge sync. Only done releases a dependent task. Submit G6 against the final checkout with the union of checks. Submit G7 with docs, handoff, report and human when agreed. Local completion grants no release rights.

## Interruptions and changes

- Use pause or cancel without task fields. Drain live workers. At least once per heartbeat interval (default 15 minutes), submit the same claim bindings with verified and heartbeat true to confirm contact. Deadlines are checked on mutations. The first operation detecting expiry revokes expired claims, drops that operation's evidence and reports a warning. Refresh before continuing. No background timer kills workers.
- To report loss before expiry, submit bound failure with code E08, reason and empty checks. Keep reservations until confirmed exit, reconciliation to the pinned baseline and review of uncertain usage. Submit reconcile true, taskId and verified true. Resume paused work with verified true after rechecking checkout, inputs and grants. A paused deadline needs an approved extension or fresh context. A cancelled run remains terminal.
- For failure include failure with code E01 through E09, reason, and shared or dataRisk true for a global stop. Record FAIL or BLOCKED checks with artifacts. Identify taskId on final failures. Retry with taskId and a new hypothesis. For E04/E05 include authorization. For a third repair include architectureReview. The repair counts when claimed. E03, E06, E07 and shared risk require a reviewed amendment. E09 requests pause. Reopen dependent work after a combined regression.
- For amend supply reason, impact, independent reviewer and replacement containing the complete newly approved plan for the same project. Drain claims and synchronize first. Keep previous IDs. All task evidence becomes historical and new approvals and checks are required. Attempts, usage, repairs and claim sequence persist. A failed task still requires retry after amendment. A retry already approved before amendment remains subject to the new limits. Both task and applicable integration budgets are charged on claim. Recover the original evidence from the journal.
