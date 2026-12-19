---
name: gigadoc
description: Coordinate new software project kickoff with a five-file core documentation package, existing project adoption, and development across documentation, harness, and engineering. Review software design, API contracts, module boundaries, and refactoring risks. Create a source-backed interactive 2D architecture diagram or live architecture view when requested.
---

# GIGaDoc

Use the repository's conventions and the current request to scope the work. On entry, read the applicable project instructions and inspect the smallest set of repository files needed to resolve the request. For a handoff or tracked task, start with `.agent/STATE.md`, the active entry in `.agent/TASKS.md`, and the relevant part of `.agent/HANDOFF.md`.

Select the workflows that materially affect the deliverable using [routing](references/routing.md). Use the host's skill mechanism if it exposes the selected skill. Otherwise read its `SKILL.md` by name from the same skill source or another trusted local copy. Companion skills also work independently. If one is missing, use its outcome in the routing table as a checklist and disclose any gate you could not perform. Avoid recursive routing from companion skills.

When the user asks for a graphical, interactive, or live view of the project, follow [architecture visualization](references/architecture-visualization.md). A diagram request alone authorizes repository inspection and diagram delivery.

When the user asks to start a new software project, follow [new project kickoff](references/project-kickoff.md) for the design, plan, and core documentation package.

For setup, cross-module work, unexplained failures, delegated execution, and mixed reviews, use the [development workflow](references/workflow.md). For a small bug with a known cause or a targeted edit, use the specialized skill directly and run the checks that cover the change. Create scaffolding and change the project's shared conventions only when the request includes adoption or setup.

For software design reviews, major refactors, and changes to public contracts or module boundaries, follow [design review](references/design-review.md). Keep routine fixes on the focused path.

Before claiming completion, a fix, or passing checks, apply the [delivery verification gate](references/workflow.md#verify-and-deliver) to the final state.
