# Development workflow

1. **Establish the baseline.** Find the active project root, relevant nested instructions, existing conventions, real entry points, and checks used by CI. For adoption, distinguish missing, equivalent and conflicting files. Preserve existing content and reconcile overlaps before making changes.
2. **Define the outcome.** Capture acceptance criteria for the active task and the paths or interfaces affected. Consult architecture or requirements only where the change needs them. Record questions that change scope or correctness.
3. **Carry out the selected workflow.** Apply code changes, draft documentation, or update session state within scope. For a substantial feature, check dependencies before implementation and cover the behavior through its normal entry point. Follow [debugging and execution](#debugging-and-execution) for unexplained failures or eligible delegated plans.
4. **Verify and deliver.** Apply the [delivery verification gate](#verify-and-deliver) and record what each applicable check established.
5. **Checkpoint tracked work.** Put task status and evidence in `.agent/TASKS.md` and point to the current task in `.agent/STATE.md`. For projects using the shared state contract, keep the handoff's task ID synchronized with the active task. Refresh the resume details when work may continue in another session.

For a substantial refactor or a change to a contract or module boundary, apply [design review](design-review.md) while defining the outcome and check the resulting behavior before delivery. Keep this within the existing task.

## Debugging and execution

### Investigate unexpected failures

When an unexpected failure has an unclear cause, or an attempted fix fails:

1. Capture the failing output and reproduce the issue when possible. Check the relevant changes, a known working case, and the environment.
2. Trace the first incorrect behavior and test one causal hypothesis at a time. Identify the cause before another fix. When evidence is insufficient, record the blocker and the evidence still needed.
3. Apply the smallest fix supported by the evidence. Re-run the original failing entry point and relevant checks. Record the outcomes and remaining limits.

### Execute with separate agents

Use this route when the user explicitly requests or selects separate agents, the execution plan is approved, the tasks suit separate implementation and review, and agent tools are available. If the route is unavailable, report the limitation and use only an execution mode the user authorized.

1. Establish a clean baseline. Give each task a single implementer, its approved scope, acceptance criteria, allowed paths, and relevant checks. Isolate work that could interfere with other changes.
2. Have an independent reviewer check the result against the approved requirements and evidence. Address material findings and review the fix before accepting the task.
3. Review the combined result against the plan and verify the final state before delivery. Record the verified changes and unresolved items in the project handoff.

## Verify and deliver

Before claiming completion, a fix, or passing checks, identify the evidence that would prove the claim. Run the full checks relevant to the claim on the final version and read the outputs and exit codes. Inspect the delivered artifacts and independently verify delegated work. Re-run the affected checks after further changes. If a check is blocked or has not run, report which claim remains unverified and why.

| Gate | Evidence to report |
| --- | --- |
| Code | Acceptance criteria matched to actual checks, commands or manual steps with outcomes, and any required checks still pending |
| Documentation | Important claims checked against the repository or user decisions, followed by reader review for substantial documents. For a new project, complete the five core documents and agreed supplements as the first approved execution task and apply the [kickoff documentation gate](project-kickoff.md) before scaffolding. |
| Agent | Authoritative state reconciled with the current checkout, dependencies and scope checked, and the next action usable by a fresh session |

A verification failure may come from the change, an existing issue, or the environment. Identify the category with evidence before choosing a recovery. For setup, show the agreed project layout, all added or merged files, exact commands verified, and any paths or commands requiring maintainer input.
