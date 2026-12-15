# Full-page capture and broad-request verification — 13 December 2026

Implementation and the final verification round are complete for this increment. Walla's all-headlines provider-capacity failure is explicitly accepted for now; description claim recovery remains a separate gap. This report preserves unsuccessful trials and separates product failures from harness errors. No universal success claim is made.

## Implemented mechanisms

- Full loaded-document overview, readable viewport and optional detail images; semantic original containers survive boxless layout and map summarization.
- Requested regions/effects travel through browser binding, Programmer, Reviewer and Preview. Original text owners are inventoried independently of generated selectors.
- Property-specific measurements report actual outcomes. Failed-owner samples carry original-root-relative paths plus actual/expected CSS values.
- Five code attempts and five shared selection/effect corrections, cumulative 240-second processing budget excluding human waits. Fresh continuations, cancellation/Undo, and repeated-artifact suppression retain the latest useful preview.
- Map budget 2,000; image overview/detail edges 4,000/6,000; sampling budget 8 million pixels; capture stages 15 seconds. Whole-image downscaling preserves bounds and masks when provider image capacity requires it.
- General and descendant style helpers apply inline important priority and preserve original priorities for Undo. Appearance warnings do not undo useful work.

## Evidence before the final retry

- Python: 203 unit and 29 HTTP tests passed after retry-budget changes.
- Native effects: 12 focused tests passed. Manual 44-element/16-text-owner case identified four true background misses, repaired them and restored exact Undo.
- Capture: 15 unit and seven native checks passed after expanded limits. Manual PNG reduction retained the full image and correctly mapped masks.
- Panel manual demonstration completed five successive corrections and Undo. Automated cancellation and repeated A→B→A regressions passed.
- Independent review found a repeated-version regression and two harness denominator/geometry errors; these were corrected before the final retry.

## Real-site trial history

| Round | Case | Recorded outcome | Request seconds | Undo |
|---|---|---|---:|---|
| 1 | geektimeBroad | not_completed | 13.0 | not established |
| 1 | govukBroad | effect_verified_and_undone | 20.9 | yes |
| 1 | mdnBroad | stale_request_rejected | 26.1 | not established |
| 1 | wallaCardsYellow | clarification | 17.5 | not established |
| 1 | wallaHeadlines | not_completed | 17.6 | not established |
| 1 | wikipediaBroad | effect_not_completed | 40.9 | yes |
| 1 | ynet | effect_not_completed | 25.4 | not established |
| 2 | geektimeBroad | effect_not_completed | 28.4 | yes |
| 2 | mdnBroad | effect_not_completed | 54.8 | yes |
| 2 | wallaCardsYellow | proposed_target_not_visible | 23.2 | not established |
| 2 | wallaHeadlines | clarification | 9.0 | not established |
| 2 | wikipediaBroad | effect_not_completed | 32.0 | yes |
| 2 | ynet | not_completed | 12.3 | not established |
| 3 | geektimeBroad | not_completed | 14.2 | not established |
| 3 | govukBroad | effect_verified_and_undone | 19.7 | yes |
| 3 | mdnBroad | not_completed | 14.9 | not established |
| 3 | wallaCardsYellow | combined_effect_not_verified | 25.1 | yes |
| 3 | wallaHeadlines | effect_not_completed | 32.1 | yes |
| 3 | wikipediaBroad | effect_verified_and_undone | 29.7 | yes |
| 3 | ynet | accepted_with_warnings_and_undone | 18.8 | yes |

### Interpretation of earlier trials

Round 1 exposed debugger-banner capture resizing, large duplicated context, and an invalid model selection. Context projection now removes inline script/style bodies and repeated source/rule evidence without dropping requested regions. The original provider rejection and invalid-selection category were not retained, so their precise cause cannot be reconstructed. Both MDN replays passed; new diagnostics record safe categories.

Round 2 MDN enlarged all 512 independent text owners with line height 1.6 and exact Undo. Its old glyph-box ratio test was too strict: rounded single-character dimensions need not scale exactly with CSS font size. The revised oracle measures effective font size, zoom/transforms, original text identity and actual glyph growth. It still rejects unchanged owners. Round 2 Wikipedia genuinely omitted its title; later trials added the article header and toolbar and passed 1,343 independently inventoried rendered owners. Ancestor-hidden navigation text is excluded from the new denominator independently of product selection.

Round 2 Geektime changed text size/line spacing correctly but four labels retained green/gray backgrounds. Correction previously repeated identical code because owner IDs lacked usable locations; new samples resolve those descendants. Round 3 was interrupted before the Agent by the legacy hidden-window guard, so a new full request is still required.

Round 3 Walla yellow-card request changed all 12 original text owners and restored Undo. Its combined test flag also included unrelated carousel opacity/z-index/background animation, already changing before Preview. The final harness checks requested properties independently and retains unrelated style changes as diagnostics. Walla all-headline selection remained incomplete in round 3 and is not counted as a pass.

Round 3 GOV.UK passed all 47 text owners and 21 link-decoration owners, preserved controls, and restored Undo. Ynet passed the requested 1.5 enlargement with clipping/overlap warnings retained and exact selected-style Undo.

Artifacts: `/tmp/oz-beta-regression/fullpage-coverage{1,2,3}-*.json`; screenshots use matching prefixes. Demo and regression logs are referenced in the implementation plan. Final run results will be appended after completion.

## Round 4: expanded limits and actionable correction feedback

| Case | Observed result | Request seconds | Undo |
|---|---|---:|---|
| Geektime three cards | All 16 text owners enlarged with requested spacing and black text on white, including four formerly colored labels | 38.4 | yes |
| Walla three yellow cards | All 12 original text owners yellow; requested properties outside the three cards unchanged | 48.9 | yes |
| Ynet main heading | Requested 1.5 enlargement retained with appearance warnings | 22.9 | yes |
| GOV.UK results area | All 47 text owners enlarged and 21 link owners underlined; controls preserved | 20.6 | yes |
| GOV.UK search focus | Correct field focused | 5.2 | not applicable |
| MDN whole article | All 500 selected title/body owners changed correctly; 12 sidebar owners excluded by Agent scope choice | 20.4 | yes |
| Wikipedia three regions | Generic code called text helpers absent from that executor | 36.9 | no changes applied |
| Walla all headlines | Provider input-capacity rejection | 26.5 | no changes applied |
| AP visible-page description | Description claim rejected; incorrectly displayed as stale page | 16.9 | not applicable |

MDN's raw harness verdict remains `effect_not_completed` because its independently declared 512-owner oracle included “In this article” and its 11 links. The request also asked to leave surrounding navigation unchanged. Independent review found the Agent's title/body-only choice defensible. The user confirmed that the Agent should make reasonable scope decisions, which can then be corrected by the user. This case is therefore a scope difference, not evidence that the selected text failed to change. No product restriction or MDN-specific branch was added.

Walla's Programmer input contained 77 inspections: about 7.18 MB before projection and 1.91 MB after projection. Bedrock explicitly classified the rejection as input capacity; no exact token count was available. The user accepts this limitation for now. No further Walla optimization or retry is planned for this increment.

AP did **not** reach the browser freshness check. The service's `render_description()` rejected a claim, but a shared unavailable-response helper set `recovery: refresh_page`; the panel translated that into “page details changed.” The original failed claim was not retained, so its precise validation rule cannot be reconstructed. The known capture-banner height change does not explain this service-side rejection. The misleading response is now fixed: description failures retain their kind and verification reason without refresh recovery. Genuine view mismatches still request refresh. Improving description claim recovery remains separate work; the reporting fix does not establish a successful AP description.

Wikipedia's generated generic artifact called `context.scaleText(1.25)` and `context.allowTextWrap()`, helpers previously exposed only by the specialized text path. Compatibility aliases now reuse the generic executor's original-root bindings, tracked descendant styles and Undo. Both prompts describe these helpers consistently.

Artifacts: `/tmp/oz-beta-regression/fullpage-coverage4-*.json` and matching page/panel screenshots. Earlier failures remain recorded above; these runs do not establish a universal success rate.

## Final Wikipedia retry and checks

Round 5 used the actual extension and Bedrock models on the loaded Wikipedia Accessibility page. The generated generic artifact again used `context.scaleText(1.25)`. All **1,343 independently inventoried rendered text owners** across article, Contents and Appearance enlarged correctly. No outside text owners changed, controls and links remained usable, and Undo restored original styles. Request processing took **39.7 seconds**; the full load/request/Preview/Undo journey took **48.5 seconds**. Artifact: `/tmp/oz-beta-regression/fullpage-coverage5-wikipediaBroad.json`, with matching page/panel screenshots.

Final automated checks: **205 Python unit tests, 31 HTTP tests, 155 Node tests passed** (one native-only Node test skipped), and **15 native effect tests passed**. Capture verification separately passed 18 unit and three focused covered-window/native geometry checks. The generic-helper manual demonstration verified overlapping roots scale once, wrapping and color can combine, outside content stays unchanged, Undo is exact, and retained calls after Undo/cancellation do nothing. Detached original roots are rejected before writes.

Independent review found no important remaining issue in the final aliases, prompts, AP response semantics, or their regressions. The Agent prompt now explicitly chooses reasonable article scope for minor boundary ambiguity, with explicit user inclusions/exclusions taking precedence. This final wording change was reviewed; no new model-driven scope test was run after it.

Remaining known gaps for the tested increment: accepted provider capacity on the large Walla request, and recovery when an Agent-generated description claim cannot be verified. Models can still choose different reasonable scopes; this is a user-correctable interpretation, not a blocker by itself. The successful trials demonstrate the listed behaviors rather than a measured reliability rate across arbitrary websites.
