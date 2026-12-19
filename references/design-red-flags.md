# Design red flags

Use this list selectively during a [design review](design-review.md). Each signal calls for investigation. Report a finding only when evidence supports a consequence for this project.

| Signal | What to check |
| --- | --- |
| Shallow module | Does using the interface require knowing nearly every implementation step? |
| Leaked decision | Would a storage or policy change require coordinated edits across independent callers? |
| Split by execution order | Do successive stages each interpret the same private format or rules? |
| Rare options on the common path | Must routine callers configure exceptional cases? |
| Forwarding layer | Does the layer protect a stable contract, enforce policy, or isolate a dependency? Keep it when it does. |
| Repeated logic | Do multiple implementations of the same rule already disagree or risk drifting? |
| Mixed responsibilities | Does a general operation depend on one client's special policy? |
| Coupled methods | Must callers discover an undocumented initialization or call sequence? |
| Redundant comment | Does a comment restate the expression while omitting a crucial constraint? |
| Exposed implementation | Does the public contract require knowledge of private mechanisms? |
| Vague name | Could a reader confuse a loan ID with an equipment ID, or seconds with milliseconds? |
| Difficult naming | Is the component doing several unrelated jobs that need different names? |
| Difficult explanation | Does an ordinary operation require a long list of caveats? |
| Surprising behavior | Are side effects, control flow, or failure semantics hidden from a reasonable caller? |
