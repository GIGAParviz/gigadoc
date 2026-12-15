# GIGaDoc

GIGaDoc is a Codex skill for starting software projects, making architecture decisions explicit, and carrying work through implementation, verification, and handoff. Invoke `$gigadoc` in your project and describe what you want to accomplish.

## How it works

A new project starts with design and planning. An existing project starts with its instructions, working tree, and relevant handoff. Both paths use the evidence appropriate to the requested work.

```mermaid
flowchart TD
    A["Invoke GIGaDoc in your project"]
    B{"New software project?"}
    C["Discuss scope, architecture, and supplemental docs"]
    D["Approve the design and execution plan"]
    E["Draft and check the five core documents"]
    F["Inspect existing instructions, scope, and handoff"]
    G["Carry out the selected workflow"]
    H{"Verification outcome"}
    I["Investigate and fix the issue"]
    J["Report evidence and remaining blockers"]
    K["Update the handoff for tracked work"]

    A --> B
    B -->|Yes| C
    C --> D
    D --> E
    E --> G
    B -->|No| F
    F --> G
    G --> H
    H -->|Fixable failure| I
    I --> G
    H -->|Pass| J
    H -->|Blocked| J
    J --> K
```

## Capabilities

| Capability | What GIGaDoc does |
| --- | --- |
| New project kickoff | Clarifies goals, scope, success criteria, and architecture. Captures the approved design and tasks, then verifies the core documentation before implementation scaffolding. |
| Existing project adoption | Inventories the repository's instructions and documentation, preserves user-authored content, and reconciles equivalent or conflicting files. |
| Documentation and architecture review | Writes or reviews requirements, specs, architecture docs, and ADRs. Traces architectural claims to source or configuration and records unresolved questions. |
| Feature development and implementation review | Tracks scope and dependencies, checks behavior through the normal entry point, and updates documentation when requirements or interfaces change. |
| Debugging and focused fixes | Reproduces unexplained failures where possible, investigates the cause before applying a fix, and verifies the original failing behavior. |
| Delegated execution | Uses separate implementation and review agents for suitable tasks when the user requests it, a plan is approved, and agent tools are available. |
| Verification and readiness | Runs the checks that support the delivery claims and records failures, pending checks, and blockers. |
| Handoff and resume | Uses `.agent/STATE.md`, `.agent/TASKS.md`, and `.agent/HANDOFF.md` to track work, retain evidence, and give a new session a concrete next action. |
| Interactive architecture | Produces an evidence-linked HTML diagram with confirmed, inferred, and proposed elements. The same model can be served in a local live viewer. |

See the [routing table](references/routing.md), [development workflow](references/workflow.md), and [skill instructions](SKILL.md). GIGaDoc uses the `project-documentation`, `project-harness`, and `project-engineering` companions when available. Otherwise, it follows the applicable checklist and reports any check it could not perform.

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
