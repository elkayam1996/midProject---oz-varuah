# General beta behavior — 2026-12-13

The user requested fewer restrictions throughout the system, not a workaround for one website or text enlargement alone. Imperfect layout is acceptable; changes should be previewable and reversible.

## Implementation

1. **Selected containers grant their contents.** Articles, sections, cards and other observed groups can supply readable text for measured resizing. General adaptations can modify original descendants of the selected roots. Browser-reported ancestor IDs establish membership for declared writes, and the executor checks live original nodes at mutation time.
2. **Incidental layout is not target identity.** The generic executor no longer compares entire markup strings or exact rectangles. Measured text retains the original text nodes during appearance rechecks. Site style changes do not alone cause rollback.
3. **Inspection follows the operation's needs.** Exact target resolution remains required. Initial HTML, relationship and style observations are supplementary; their absence does not automatically terminate a request. The Programmer and Reviewer can still request a specific missing fact.
4. **General requests use general execution.** Combined size, contrast, spacing or layout requests use tracked JavaScript rather than the text-only helper format. Prompts permit selected containers and descendant writes. Review instructions allow imperfect appearance.
5. **Removed preset and quota vetoes.** Resizing accepts finite positive factors. Target binding no longer rejects more than 100 matches, 50 cached selectors, 2,000 descendant nodes or 100,000 text characters. Reading no longer fails solely at 4,000 visited nodes, 12,000 characters or 120 blocks. Target summaries are not cut off at 24 groups. Useful clarification can continue beyond two answers.
6. **General execution accepts ordinary helper inputs.** Styling and other tracked helpers accept DOM nodes or CSS selectors. Every resolved match is checked before writes. Target preparation has its own boolean acknowledgement rather than being incorrectly parsed as a preview-state object. Tracked window listeners are supported and removed by Undo.
7. **Later checks stay relevant to their work.** After the screenshot, DOM binding and description checks no longer require the OS window to remain uncovered. Text scaling monitors control semantics inside the selected roots and their wrapping controls, so unrelated page-control updates do not cancel a preview.
8. **Shared failures have bounded recovery and useful diagnostics.** A dropped Bedrock connection gets one retry within the original deadline. Multiple description gaps share a valid document entry. Programmer guidance covers descendant traversal of multiple roots, and unusable screen selections produce sanitized diagnostic categories.

## Checks retained

- The selected original nodes must still belong to the current document. Replacement targets and writes outside selected subtrees are rejected.
- Actual text/control meaning, valid operation inputs, tracked changes and Undo remain checked. A second preview waits for the previous transaction to be undone.
- Private field values remain excluded from model input and local reading. Uninspectable frames and shadow content do not acquire editable IDs.
- Provider/browser format limits, timeouts and finite observation budgets remain operational constraints. These changes do not add general cross-frame editing or automatic navigation.

## Verification status

The restriction changes and independent review are complete; remaining reliability gaps are listed in the real-site report below. Latest local checks passed: **182 Python unit, 26 HTTP, 131 Node/browser, 10 native text/reliability, 4 native generic/group cases, and 1 related native layout/semantic case**. One older Node test remains gated on a separate Chrome environment variable; the native runs above were executed explicitly. These are the checks run for this update, not a claim to have repeated every historical native case.

Three real panel/provider journeys were checked independently:

| Request | Observed result |
| --- | --- |
| Wikipedia heading, 1.75× | 28.8→50.4px; no outside font changes; Undo restored the original values. |
| Geektime first three articles under הכי חדש, 1.5× | Correct three original article roots; all 16 text owners reached 1.5×; no outside font/color changes; settled Undo restored selected fonts/styles. Chrome was set to 80% zoom so all three cards were visible. |
| Wikipedia Contents, 1.5× plus black on white | All 21 initially visible text owners, and all 66 sampled group owners, reached 1.5× and black on white. All 197 inline edits were inside the selected navigation group. Undo restored measured fonts/colors and surviving original inline styles. The coordinator also inspected the actual screenshot. |

The raw Geektime result initially sampled a CSS transition before it settled; the later check confirmed exact size and restoration. The raw combined Wikipedia result says `undo_failed` because three unrelated outside text owners detached during site loading. They had already detached before Preview's first measurement, while all 66 selected owners remained present. The detached count stayed unchanged through Undo; selected styles and all surviving original styles restored. These are retained anomalies, not silently rewritten automated passes. See the [sanitized evidence](evidence/2026-12-13-general-beta-checks.json) for measured counts, ratios, raw labels and artifact paths.

The combined journey first exposed an overly strict appearance review and two execution-interface defects. Those failed trials remain in `/tmp/oz-general-real-sites/`. The final successful journey used the actual Agent, Programmer, Reviewer and installed native panel.

The separate [full real-site regression](2026-12-13-beta-real-site-regression.md) is finished: 36 trials covering 25 scenarios on 16 sites, including four broad requests. The latest observed outcomes are 15 complete, 4 clarifications, 2 partial/uncertain and 4 not completed. These results expose remaining scope-selection, description and provider failures; they do not establish reliable completion of every broad request.
