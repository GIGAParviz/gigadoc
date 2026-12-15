# GIGaDoc

GIGaDoc is a Codex skill for starting software projects, documenting decisions, and carrying work through verification and handoff.

## What it does

- **Start a project.** Work through the goals, scope, architecture, and success criteria with the user. Record the approved design and execution plan under `docs/gigadoc/`. Make the five core documents the first task, before application scaffolding, and ask which architecture-driven supplements are needed. [Project kickoff](references/project-kickoff.md)
- **Work in an existing repository.** Review its conventions and documentation, preserve existing content, and choose a workflow for the requested change. [Routing](references/routing.md)
- **Implement and verify changes.** Investigate unexplained failures before applying a fix, run checks against the final state, and record evidence and blockers for the next session. An approved plan can use separate implementation and review agents when the user requests it and agent tools are available. [Development workflow](references/workflow.md)
- **Explain architecture visually.** Build an evidence-linked interactive HTML diagram, with an optional local live view. The renderer uses Node.js. [Architecture visualization](references/architecture-visualization.md)

### Core documents for a new project

| File | What it covers |
| --- | --- |
| `README.md` | Project introduction, starting point, and links to the guides |
| `docs/PROJECT.md` | Purpose, users, scope, and exclusions |
| `docs/REQUIREMENTS.md` | Expected behavior and acceptance criteria |
| `docs/ARCHITECTURE.md` | Agreed components, boundaries, data flows, and dependencies |
| `docs/TESTING.md` | Planned checks, runnable commands, and observed results |

GIGaDoc uses the `project-documentation`, `project-harness`, and `project-engineering` skills when available. If a companion is unavailable, it follows the applicable checklist and reports any check it could not perform. [Skill instructions](SKILL.md)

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

Restart Codex if the skill does not appear in the skill picker. To update an installation cloned this way, run `git -C "$HOME/.agents/skills/gigadoc" pull --ff-only`.

## Example

Open a new project folder in Codex and invoke the skill in your prompt.

```text
$gigadoc Start a local CLI for a workshop equipment lending register.
The first release should register equipment, record loans and returns,
and keep a loan history. Ask me about storage and deployment before
we settle the design. Then prepare the core project documents.
```

GIGaDoc will clarify architecture choices and ask whether the project needs any supplemental documents. Once you approve the design and execution plan, it can draft the five core documents before implementation begins.
