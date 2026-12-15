# Beta regression on real websites — 2026-12-13

## Scope and method

This round tests the user's requested general reduction in restrictions. It covers **25 distinct scenarios on 16 public websites**, including the previously tested sites and four harder requests spanning entire articles, several cards or multiple regions. Real Chrome for Testing runs the installed extension, its native side panel and the actual local Agent, Programmer and Reviewer services through Bedrock. Temporary profiles are isolated from the user's Chrome profile.

The runner is [`tests/live/beta-regression.mjs`](../../tests/live/beta-regression.mjs). It waits for main content, fonts and the intended target to settle, handles cookie consent, and establishes expected original elements independently before sending the request. Broad tests measure the requested text, colors, spacing, links, control state and Undo. A changed page alone is not a completed request. Clarifications are reported separately from completion.

The first round is retained unchanged in `/tmp/oz-beta-regression/beta-regression1-*.json`. Six controlled retries are in `beta-regression2-service-retry-*.json`; a final targeted round is in `beta-regression3-final-*.json`. Retries are additional trials, not additional websites or distinct scenarios. Model and page variability mean that a successful retry does not erase the original failure.

## First pass

After independent evidence review: **13 completed requests, 4 clarifications, 2 partial or incompletely measured results, and 6 non-completions**. This is a deliberately mixed test set, not a statistical production reliability estimate.

| Website / condition | First-pass observation |
| --- | --- |
| W3C WAI | Requested link received focus. |
| OpenStreetMap, wide | Address field received focus. |
| MTA | Requested elevator-status link received focus. |
| IKEA | Product search field received focus. |
| GOV.UK | Search field received focus. |
| Guardian, wide | Requested text enlarged; Undo restored it. |
| MoMA | Enlargement retained with layout warnings; Undo restored it. |
| MDN, heading | Heading enlarged; Undo restored it. |
| Wikipedia, heading | Heading enlarged 1.5× (28.8→43.2px); Undo restored it. |
| Our World in Data chart | Backend produced a description; later browser visibility check prevented display. |
| Guardian, narrow | Clarification; requested summary was independently hidden. |
| OpenStreetMap, narrow | Clarification; requested input was independently hidden. |
| MoMA, covered-layout condition | Enlargement retained with warnings; Undo restored it. |
| MoMA, delayed/scrolled preview | Enlargement retained with warnings; Undo restored it. |
| Ynet | Bedrock connection closed before a usable result. |
| Open Library | Clarification; the independently inspected page did not contain the requested visible input. |
| Desmos | Clarification for canvas-drawn axis labels. |
| AP News | Local description coverage construction crashed after the model completed. |
| Walla | Bedrock connection closed before a usable result. |
| Geektime, three cards | All 16 rendered text owners enlarged 1.5×; selected Undo restored them. |
| Wikipedia Contents, combined formatting | Contrast and Undo verified; visible zoom applied, but the original measurement did not independently establish its numerical magnification. |
| MDN, entire article | Later browser visibility check stopped the request before programming. |
| GOV.UK, entire results area | All 47 rendered text owners enlarged 1.25×; links underlined; all 40 original links/controls retained their state and semantics; Undo restored the change. |
| Geektime, three cards with size/contrast/spacing | Partial: all three roots received zoom, but only 11/16 text owners had requested contrast and 7/16 had requested line spacing. Undo worked. |
| Wikipedia, article + Contents + Appearance | Model selection was unusable; no change applied. |

Two test-measurement issues are preserved rather than silently relabeled. The Geektime simple enlargement was initially classified as failed because the panel uses `data-error` for accepted appearance warnings; original-node measurements and the active receipt verify its effect. CSS `zoom` does not change computed `font-size`, so the first combined Wikipedia trial lacks an exact numerical visual-size check. Later trials also measure the same original single-character Range before and after Preview. MDN's `display:contents` root needs descendant rectangles in the independent test's visibility check; this test correction does not fix the product's missing broad root selection.

## Shared fixes made from observed failures

- **Provider transport:** retry `ConnectionClosedError` once within the existing overall call deadline, for every model role. Repeated failures and configuration errors remain distinguishable.
- **Description coverage:** combine multiple gap reasons into one document coverage entry, preserving the reasons without violating the unique-region contract.
- **Post-screenshot work:** require OS-window visibility during screenshot capture, while later DOM target binding and description checks retain document/target checks without requiring the window to remain uncovered.
- **Generated descendant selectors:** explain correct traversal of multiple selected roots to the Programmer. Appending `" *"` to a comma-separated selector reaches descendants of only its final branch.
- **Text monitoring:** check control semantics inside the selected roots and their wrapping controls. Unrelated controls elsewhere on a live page no longer cancel a text change.
- **Diagnostics:** record safe screen-selection failure categories and counts so invalid model choices can be distinguished from page changes. No raw model response or page content is added to logs.

None of these changes uses a website name, a site-specific selector, an appearance veto or a new dependency.

## Follow-up results and remaining work

The round is finished: **36 trials across the same 25 scenarios and 16 websites**. Counting the latest observed result per scenario gives **15 completed, 4 clarifications, 2 partial or uncertain, and 4 not completed**. Earlier passing cases were not all rerun after the final small changes; the evidence records each trial's source fingerprint. These counts describe this selected mixed test set, including difficult and unavailable targets; they are not a production success-rate estimate.

| Retried scenario | Latest observation |
| --- | --- |
| Walla | Correct lead article text enlarged 1.5×: all six measured owners, both computed font size and original glyph geometry. Layout warnings retained; selected Undo exact. |
| Ynet | Original selected headline enlarged 38→57px, with the original glyph also 1.5×. Clipping warning retained; exact selected Undo. Earlier unrelated-control rollback no longer occurred. |
| MDN entire article | Partial. The Agent selected the heading, introduction and Try it section, rather than the entire requested main article. Only 16/512 independently identified rendered text owners reached 1.25×. Original control/link state and Undo passed. The main uses `display:contents`; the initial product map lacks that containing root. This is a general container-mapping and request-scope gap, not a site-specific selector problem. |
| Wikipedia Contents combined formatting | All 21 rendered owners had 1.5× computed font size and black text on effective white backgrounds; all 197 inline changes were inside the intended group. Tiny-character width rounding caused six glyph-ratio checks to disagree despite approximately 1.5× heights. Undo restored all inline attributes and font sizes, but six computed colors still differed from baseline. The cause is not established, so full restoration is **uncertain**. |
| AP News | The coverage crash is fixed and the later OS-visibility rejection is removed. A different, strict whole-view description check still discarded the result after the page changed. The description was not delivered. |
| Our World in Data chart | The retry failed to establish a requested spatial relationship; no description was delivered. The earlier trial had produced a backend description that was then discarded by the old visibility check. |
| Geektime combined three-card formatting | Final retry could not connect to Bedrock on either of the two bounded attempts. The earlier partial formatting result remains unresolved; improved selector guidance is locally demonstrated but not established as an end-to-end fix by this retry. |
| Wikipedia article + Contents + Appearance | Final retry again failed before applying. New diagnostics identify a model-response schema failure for a three-target selection. Multi-root selections themselves are allowed. The exact invalid combination was not retained, so no specific cause or fix is claimed. |

The next reliability work is **complete requested scope selection**, **description checks tied to the facts actually used**, and **recovery from unusable model output**. Provider availability and the combined-color restoration uncertainty also remain open. Appearance warnings already allow Preview; further overlap/layout policy discussion is separate from these failures.

## Verification and current setup

Fresh local checks passed: **182 Python unit tests, 26 HTTP tests and 131 Node/browser tests**. One older environment-gated Node native case was skipped. Explicit native checks additionally passed: **10 text/reliability cases, four generic/group cases and one related layout/semantic case**. These counts avoid adding repeated native runs twice. The new backend/capture/control changes received an independent code review with no material issue found.

Services were restarted with the current backend code and both readiness/health checks passed. Chrome capture remains `chrome.tabs.captureVisibleTab`; full-page capture was discussed and deferred by the user. To use the updated browser code in an existing personal Chrome profile, reload the unpacked extension and refresh the page. No commit, push or deployment was performed.

The [consolidated evidence](evidence/2026-12-13-beta-real-site-regression.json) preserves raw outcomes separately from reviewed interpretation, trial timings, measured results and source fingerprints. Raw page artifacts and screenshots remain under `/tmp/oz-beta-regression/`.
