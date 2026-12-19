# GIGaDoc

GIGaDoc is a Codex skill for starting software projects, making architecture decisions explicit, and carrying work through implementation, verification, and handoff. Invoke `$gigadoc` in your project and describe what you want to accomplish.

## How it works

A new project starts with design and planning. An existing project starts with its instructions, working tree, and relevant handoff. Both paths use the evidence appropriate to the requested work.

```mermaid
flowchart TD
    A["Invoke GIGaDoc in your project"]
    B{"New software project?"}
    C["Compare designs and agree on scope and documents"]
    D["Approve the design and execution plan"]
    E["Draft and check the five core documents"]
    F["Inspect existing instructions, scope, and handoff"]
    G["Carry out the selected workflow"]
    H{"Verification outcome"}
    I["Investigate and fix the issue"]
    J["Report evidence and remaining blockers"]
    K["Update the handoff for tracked work"]

    A --> Mode{"Execution mode"}
    Mode -->|Standard| B
    Mode -->|Factory| P["Review profiles, scope and permissions"]
    P --> B
    B -->|Yes| C
    C --> D
    D --> E
    E --> L
    B -->|No| F
    F --> L{"Review, major refactor, or boundary change?"}
    L -->|Yes| M["Trace callers and check design risks"]
    L -->|No| G
    M --> G
    G --> Route{"Factory run?"}
    Route -->|No| H
    Route -->|Yes| QA["Claim tasks, gather evidence and verify G0 through G7"]
    QA --> H
    QA -.-> Dashboard["Local dashboard and checkpoints"]
    H -->|Fixable failure| I
    I --> G
    H -->|Pass| J
    H -->|Blocked| J
    J --> K
    classDef review fill:#dcfce7,stroke:#15803d,color:#14532d
    class C,M review
```

## Capabilities

| Capability | What GIGaDoc does |
| --- | --- |
| Software Factory | Executes a bounded plan through Codex, with adaptive roles, independent checks, a resumable local journal and a live dashboard. |
| New project kickoff | Clarifies goals, scope, success criteria, and architecture. Captures the approved design and tasks, then verifies the core documentation before implementation scaffolding. |
| Existing project adoption | Inventories the repository's instructions and documentation, preserves user-authored content, and reconciles equivalent or conflicting files. |
| Documentation and architecture review | Writes or reviews requirements, specs, architecture docs, and ADRs. Traces architectural claims to source or configuration and records unresolved questions. |
| Design decisions | Compares viable approaches for consequential decisions, including how callers use the API, where rules live, and what happens on retries or failure. |
| Software design review | Checks relevant signals from a 14-item checklist. Reports supported findings by impact, with a source location, consequence, proposed correction, and verification step. |
| Feature development and implementation review | Tracks scope and dependencies, checks behavior through the normal entry point, and updates documentation when requirements or interfaces change. |
| Debugging and focused fixes | Reproduces unexplained failures where possible, investigates the cause before applying a fix, and verifies the original failing behavior. |
| Delegated execution | Uses separate implementation and review agents for suitable tasks when the user requests it, a plan is approved, and agent tools are available. |
| Verification and readiness | Runs the checks that support the delivery claims and records failures, pending checks, and blockers. |
| Handoff and resume | Uses `.agent/STATE.md`, `.agent/TASKS.md`, and `.agent/HANDOFF.md` to track work, retain evidence, and give a new session a concrete next action. |
| Interactive architecture | Produces an evidence-linked HTML diagram with confirmed, inferred, and proposed elements. The same model can be served in a local live viewer. |

See the [routing table](references/routing.md), [development workflow](references/workflow.md), and [skill instructions](SKILL.md). GIGaDoc uses the `project-documentation`, `project-harness`, and `project-engineering` companions when available. Otherwise, it follows the applicable checklist and reports any check it could not perform.

## Factory mode

Standard is the default. Ask for Factory when a change benefits from explicit task dependencies, independent verification or recovery across sessions. Codex coordinates the work. The Node.js engine validates transitions and keeps local evidence. Closing the session stops model work. Invoke GIGaDoc again to inspect the run and resume.

```text
$gigadoc factory start Make repeated equipment returns safe.
Recommend quality and resources. Show the plan, authorized paths,
independent checks and budget before starting.
```

| In chat | Result |
| --- | --- |
| `$gigadoc factory preview` | Inspect scope, required capabilities and missing approvals without creating a run |
| `$gigadoc factory status` or `$gigadoc factory tasks` | See progress, current claims and next actions |
| `$gigadoc factory task TASK-13` | Inspect attempts and evidence |
| `$gigadoc factory dashboard` or `$gigadoc factory logs` | Open local monitoring or inspect events |
| `$gigadoc factory pause` and `$gigadoc resume` | Checkpoint and return after verifying the checkout |
| `$gigadoc factory retry TASK-13` | Investigate and request a bounded repair |
| `$gigadoc factory cancel` or `$gigadoc factory report` | Stop with work preserved or export a report |

Factory needs Node.js 22+ and uses built-in modules. From this checkout, try the read-only example. The sample intentionally lacks grants and host capabilities, so expect a blocked readiness gate. No agent is launched.

```sh
node scripts/factory/cli.mjs help
node scripts/factory/cli.mjs preview --root . --input examples/factory/workshop.json --json
node --test tests/factory/*.test.mjs
```

| Setting | Choices | Default |
| --- | --- | --- |
| Quality | Flexible, Balanced, Strict | Balanced |
| Resources | Economy, Balanced, Performance | Balanced |
| Autonomy | Supervised, Autonomous, Full Auto | Autonomous |

The default budget is three worker slots, three repairs per task, two integration repairs and 120 active minutes. Host capacity may be lower. Token and cost figures are advisory when supplied. The engine checks deadlines on mutations. Profiles never grant external access or permission to publish. The host must verify permissions, isolate workers, inspect original outputs and perform any Git actions.

The dashboard serves the current run on a private loopback URL. Controls require an attending host. Keep the URL and runtime private. Git projects use the common Git directory for runtime. Other projects use `.gigadoc/factory/runtime/`. A fresh clone needs a shared handoff and new verification.

Read the [host guide](references/factory/overview.md), [controller protocol](references/factory/protocol.md), [profiles and roles](references/factory/policies.md), [recovery guide](references/factory/recovery.md) and [design](docs/gigadoc/specs/2026-12-19-factory-design.md).

## Software design review

At kickoff, use the [design principles](references/design-principles.md) to explore decisions that would be costly to reverse. For an existing system, the [review procedure](references/design-review.md) traces real callers and tests. The [14 red flags](references/design-red-flags.md) guide investigation. A forwarding layer, for example, can earn its place by insulating clients from a changing dependency.

**Example** — A workshop accepts returns by equipment ID. A retry after the drill has been loaned out again could close the new loan. Identifying the original loan by its own ID makes the retry safe if the implementation also preserves the original return record. A regression test should replay the old request and check both the history and the new loan.

Routine fixes stay focused. The review uses the existing task and requires no extra project document or external skill installation.

The design guidance draws on John Ousterhout’s *A Philosophy of Software Design* and the skill guides by [markduan](https://github.com/markduan/a-philosophy-of-software-design-skills) and [luoling8192](https://github.com/luoling8192/software-design-philosophy-skill).

## New project deliverables

The default locations for the approved design and execution plan are `docs/gigadoc/specs/YYYY-MM-DD-<topic>-design.md` and `docs/gigadoc/plans/YYYY-MM-DD-<topic>.md`. The first task in the approved plan prepares these five documents.

| File | What it covers |
| --- | --- |
| `README.md` | Project introduction, starting point, and links to the guides |
| `docs/PROJECT.md` | Purpose, users, scope, and exclusions |
| `docs/REQUIREMENTS.md` | Expected behavior and observable acceptance criteria |
| `docs/ARCHITECTURE.md` | Agreed components, boundaries, data flows, and dependencies |
| `docs/TESTING.md` | Planned checks, runnable commands, and observed results |

GIGaDoc proposes supplemental documents based on the project and asks before adding them. For example, accounts or sensitive data may warrant `docs/SECURITY.md`. A consequential design decision may warrant an ADR. See the [kickoff workflow](references/project-kickoff.md) for the full sequence.

## Install in Codex

Clone this repository into your user skills directory. The cloned folder should contain `SKILL.md` at its root. [Codex skills documentation](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

**macOS or Linux**

```sh
mkdir -p "$HOME/.agents/skills"
git clone https://github.com/GIGAParviz/gigadoc.git "$HOME/.agents/skills/gigadoc"
```

**Windows PowerShell**

```powershell
$skillsDir = Join-Path $HOME '.agents/skills'
New-Item -ItemType Directory -Path $skillsDir -Force | Out-Null
git clone https://github.com/GIGAParviz/gigadoc.git (Join-Path $skillsDir 'gigadoc')
```

Restart Codex if the skill does not appear in the skill picker. To update a checkout installed this way, run `git -C "$HOME/.agents/skills/gigadoc" pull --ff-only`.

## Usage examples

Open the project folder in Codex and invoke the skill in your prompt.

**Kick off a new project**

```text
$gigadoc Start a local CLI for a workshop equipment lending register.
The first release should register equipment, record loans and returns,
and keep a loan history. Ask me about storage and deployment before
we settle the design. Then prepare the core project documents.
```

**Review a design without editing code**

```text
$gigadoc Review the return API for retry safety and backwards compatibility.
Trace the CLI through storage. Compare equipment IDs and loan IDs as return
identifiers. Cite the code, explain the risks, and propose regression tests.
Report findings only.
```

**Investigate a regression**

```text
$gigadoc Investigate why returning a loan a second time gives an error.
Reproduce it through the CLI, fix the cause, and verify that a later
loan for the same equipment remains open.
```

**Resume tracked work**

```text
$gigadoc Resume from the project handoff. Check the current checkout
against the recorded baseline and report what is verified before
continuing the active task.
```

**Visualize an existing system**

```text
$gigadoc Create an interactive architecture diagram for the path from
the CLI entry point to storage. Link each confirmed component and
connection to repository evidence and export a standalone HTML file.
```

The optional renderer uses Node.js. From the skill directory, run either command with a [version 1 JSON model](references/architecture-visualization.md#model-version-1).

```sh
node scripts/architecture.mjs render model.json diagram.html
node scripts/architecture.mjs serve model.json
```
