# Design principles

Use these questions when choosing an architecture, defining a public contract, or moving responsibility between modules. For a new project, use the agreed requirements and identify assumptions. For existing software, follow one real caller through the affected boundary.

## Compare consequential decisions

Compare two viable designs for a decision that would be expensive to reverse. Reuse alternatives already discussed at kickoff. Include the existing design when viable. Compare common usage, ownership of rules, compatibility, operating cost, and how each design could fail. Recommend one and name the condition that would change the recommendation.

For example, a workshop can identify a return by equipment ID or by loan ID. Equipment ID is convenient at the counter, but a delayed retry can close a later loan. A stable loan ID identifies the original transaction. Choose the latter when retries must be safe and explain how callers obtain that ID.

## Keep knowledge together

- Trace a likely future change. Which components must change together, what must each caller know, and which dependencies are hard to discover?
- Give each policy or storage detail a clear owner. Split by independent decisions. Splitting by execution order can leave several stages interpreting the same data.
- Prefer a small interface that hides substantial work. Let the owner handle internal complexity. Keep decisions that require caller knowledge explicit.
- Make common operations simple. Generalize when current uses share a rule. Avoid speculative options and preserve useful adapters that isolate dependencies.

## Specify observable behavior

Define success, side effects, retries, invalid inputs, and real failures at the boundary. A repeated operation may safely succeed when the requested state already holds and the contract permits it. Keep mismatched identities, failed writes, and permission failures visible to the appropriate caller. Check compatibility before changing observable behavior.

Use consistent domain names. Document constraints, rationale, and cross-module assumptions that callers cannot infer. If the contract is hard to explain, revisit the boundary.

For existing code, apply the [review procedure](design-review.md).
