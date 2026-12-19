# New project kickoff

Use this route when the user asks to start a new software project. Use [routing](routing.md) for adoption and changes to an existing project.

## Agree on the design

During brainstorming, when discussing Factory execution, recommend a quality and a resource profile with project-specific reasons using [Factory policy](factory/policies.md). Both default to Balanced. Record chosen settings with the plan. Keep ordinary Standard kickoff free of Factory setup.

Use the [design principles](design-principles.md) to compare consequential choices during the conversation. Record the rationale in the existing design. Respect settled decisions and the agreed document set.

1. Establish the goal, users, scope, success criteria, and architecture with the user. Where a decision has viable alternatives, explain their trade-offs and record the user's choice. Reuse choices and constraints the user has supplied. Ask a focused architecture question when an unanswered decision changes the design or work. Consider where data lives, which external systems are involved, where the project runs, or who maintains it.
2. If the user has already decided which supplemental documents to include, use that decision. Otherwise, ask one focused question. Use the agreed architecture and working practices to propose only relevant files, giving a reason for each. Accounts or sensitive data may warrant the `docs/SECURITY.md` template to record trust boundaries and data handling. A consequential architecture decision may warrant an ADR. Team development or contribution needs may warrant `docs/DEVELOPMENT.md` or `CONTRIBUTING.md`. Propose a detailed design or shared agent instructions when the project needs them. If the core set is sufficient, say so and ask once whether the user wants any specific supplement. Get the user's agreement before adding any supplement and record the choice, including a core-only decision, in the design.
3. Write the design in `docs/gigadoc/specs/YYYY-MM-DD-<topic>-design.md`, or at the location the user or repository specifies. Record the agreed scope, success criteria, architecture, trade-offs, and supplemental documents. Get the user's approval of the written design before implementation. Reuse an approved design when the user provides one.

## Prepare the execution plan

1. From the approved design, write a plan in `docs/gigadoc/plans/YYYY-MM-DD-<topic>.md`, or at the agreed project location. Link the design. Give each task its affected files, dependencies, acceptance criteria, and the checks that will verify it.
2. Make drafting and checking the documentation package the first task, before application scaffolding. Refer to the core documents in the plan and handoff as sources for later work. Confirm the plan with the user and honor any execution mode they already chose. For authorized agent work, follow [execution with separate agents](workflow.md#execute-with-separate-agents).
3. Use the documentation and handoff workflows identified in [routing](routing.md). If a companion is unavailable, carry out its relevant outcomes inline, and disclose any check you could not perform.

## Draft the core documents

Use the approved design as the common source and reuse the templates from the `project-documentation` template map. Fill them with project-specific decisions and evidence. Inspect any existing core or agreed supplemental document first and preserve user-provided content, filling gaps and reconciling overlaps in place against the approved design. Keep each topic in its owning document and link to it where needed. Add the agreed supplements alongside the core set.

| Required path | Contents |
| --- | --- |
| `README.md` | Brief introduction, starting point, and links to the four core documents below. State the setup status and identify commands that can actually be run. |
| `docs/PROJECT.md` | Problem, audience, goals, scope, and exclusions. |
| `docs/REQUIREMENTS.md` | Expected behaviors, observable acceptance criteria, and open questions that affect scope. |
| `docs/ARCHITECTURE.md` | Agreed architecture, component boundaries, data flow, and dependencies. Mark unbuilt parts as designed. |
| `docs/TESTING.md` | Test scenarios and acceptance criteria. Distinguish planned tests, runnable commands, and observed results. |

`project-harness` owns the `.agent/` state and handoff. Use its workflow to record progress, reference the core documents, and leave a resumable next action.

## Check the documentation before scaffolding

- Confirm all five paths exist and their required content addresses the approved project. Confirm the supplemental files match the user's recorded choices.
- Check the README links to the four core documents, and check cross-references in the package and handoff.
- Check claims against the approved design or observed evidence. Mark unbuilt architecture as designed and unrun tests as planned. State which commands are currently runnable and record results only when observed.
- At the first real run, recheck affected claims. Update the README with verified setup status and commands, and update the testing document with the executed commands and observed outcomes. Update any architecture status the run verifies.
