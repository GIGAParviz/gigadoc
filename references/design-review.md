# Design review

Use for explicit design reviews, significant refactors, and changes to public behavior, module ownership, or architecture. For a narrow question, inspect only the relevant boundary. A review request alone calls for findings. Keep edits within the user's authorized scope.

1. **Set the baseline.** Identify the user outcome, existing contract, and compatibility requirements. Trace one common path and one relevant edge case through callers, implementation, and tests. For proposals, cite requirements or design sections and label predictions.
2. **Evaluate the decision.** Use the [design principles](design-principles.md) for consequential choices. Check the relevant [red flags](design-red-flags.md). Look for a concrete consequence and test plausible reasons for the current design.
3. **Report by impact.** For each material finding give a source location, the triggering scenario and consequence, the smallest useful correction, and a check that would distinguish the fix. Separate observed failures from inferred risks. If none are supported, state the scope examined and any verification gaps.
4. **Verify authorized changes.** Exercise the changed contract through its normal entry point. Check existing callers and relevant old data. Update affected docs and follow [delivery verification](workflow.md#verify-and-deliver). Report checks actually run separately from proposed tests.

## Worked example

Illustrative finding for a lending CLI, using fictional paths.

- **Evidence** — `loans.ts`, function `returnLoan`, selects the currently open loan by equipment ID even though the request includes a loan ID.
- **Risk** — After loan A closes and B starts on the same drill, replaying A's return could close B.
- **Correction** — Resolve the supplied loan ID, validate its equipment, and preserve the original timestamp on a valid retry.
- **Check** — Replay A after opening B. Assert unchanged history and an open B. Check that mismatched equipment still fails without a write.
