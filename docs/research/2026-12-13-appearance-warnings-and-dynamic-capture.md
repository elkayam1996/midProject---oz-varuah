# Appearance warnings and dynamic capture

13 December 2026. The user requested removal of appearance-based blocks: “all blocks. it can look ugly for now.”

## Behavior

- Ordinary text Preview remains applied when text clips, overlaps, is covered, creates horizontal overflow, or affects nearby appearance. These become warnings. No extra keep button is required. Undo restores the journaled change.
- If the requested font size cannot be confirmed, the receipt records no confirmed actual factor and the panel says so. It does not claim verified fit.
- Capture no longer requires every visible element to remain identical. It checks active document identity, real viewport coordinates/revision and private masks. Nested scrolling and unrelated moving ticker items do not reject a stable article.
- Original target nodes and meaning remain bound even if their position changes. Runtime failures, replacement nodes and changed control semantics are still distinct execution failures.

## Real-site evidence

Ynet summary: the exact summary from the user's screenshot was selected. Ordinary Preview enlarged it from **16px to 24px**, retained the change with a clipping warning during polling, and Undo restored the original size and inline styles. This used the real extension panel, live Agent/Programmer/Validator services and actual Ynet page. Raw evidence: `/tmp/oz-keep-enlarged-live/final-unblocked-ynetSummary.json` and corresponding page/panel screenshots.

Walla diagnosis: five samples failed the old strict comparison while four news-ticker controls repeatedly changed rectangle positions. Viewport, privacy masks and event revision were unchanged in those samples; the main article did not need to move for the old check to fail. The new capture succeeded with 50 mapped elements. Evidence: `/tmp/oz-walla-capture-diagnosis/attempt-0.json` through `attempt-4.json` and `/tmp/oz-dynamic-capture-report.txt`.

The first full Walla panel test did not submit because the test runner waited 60 seconds for document load completion. The follow-up waits for main content, fonts and stable target geometry without claiming all third-party resources finished. Its final result is recorded below.

## Focused verification and review

The coordinator's final Node gate passed **71 tests** covering panel, worker and capture. Python screen contracts passed **12 tests**. Changed JavaScript files passed syntax checks. Native cases cover appearance warnings, original-node/semantic guards, actual worker dispatch, Undo, dynamic capture, privacy movement, and pending resize; see the final native results below.

An independent scoped reviewer found two defects, both corrected: unmatched private surfaces entering/leaving the viewport now mask the full viewport; pending resize no longer claims the previous measurements are verified. [Review report](../../.superpowers/sdd/2026-12-13-keep-enlarged-text/final-review.md).

This is focused verification of the requested behavior change, not a rerun of the previous 329-check architecture gate or an estimate of general website reliability. Earlier blocked development trials remain under `/tmp/oz-keep-enlarged-live/`; they are not counted as successful final tests.

## Final follow-up

Walla final trial dismissed the observed “הבנתי” cookie notice under the user's prior consent authorization, waited for main content and fonts, and permitted normal ongoing layout activity. The user's exact request, “make the main article text bigger”, reached the real services and applied to the lead headline and summary. The headline changed **50→62.5px** and its summary **22→27.5px** (both1.25×). The coverage warning remained informational through polling. Undo restored all sampled sizes and inline styles, with an explicit restored receipt. Raw evidence: `/tmp/oz-keep-enlarged-live/final-consent-ready-walla.json` and its screenshots.

The initial automated oracle expected only the headline and consequently labeled the additional summary change `effect_not_completed`. The raw result is preserved. Manual evidence review correlated both selected map fragments uniquely to the independently captured h2 and p in the same lead-article ancestor, confirmed both measured1.25× changes, inspected the actual page screenshot, and confirmed Undo. This is a manually checked two-target result, not an automated headline-only pass.

Earlier Walla attempts are retained: one waited for all resources and timed out; one demanded stable target geometry and stopped before submission; one reached the model but requested clarification because the cookie notice covered the article. The final trial handles that notice and does not require a dynamic beta page to become globally static.

Final native checks passed **5 cases** in focused batches:2 text apply/identity cases,1 pending-resize case covering both clean and warning previews, and2 capture/privacy cases. Together with the71 Node and12 Python checks,88 focused checks passed across the final change and its review fixes. No full architecture suite was repeated. Independent review has no unresolved material findings.

Both local services were checked through Agent readiness and remain ready. Implementation is local; no commit or deployment was performed.
