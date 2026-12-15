# Visible-page implementation and verification

13 December 2026. Implementation, independent review fixes and final local verification are complete. The final regression gate passed **329 checks with no skips**. Two final real-site repeats completed **14/18 ordinary focus/enlargement attempts**; the full 36-trial matrix below records the remaining limits.

The implementation starts with the current viewport image and visible-element facts, selects browser-issued IDs, retains the original nodes, and only then inspects the selected code and styles. The existing Programmer and Validator operate on that binding. Text changes use a measured, reversible browser operation; descriptions use checked claims; recovery keeps the original goal and target. Agent and Reviewer use Sonnet 5.5; Programmer uses Haiku 5.5.

The objective is mostly reliable completion in ordinary use. A refusal, a reading alternative, a successful in-page change and a failed test setup are separate outcomes. These selected repeated cases do not estimate a population-wide reliability percentage.

## What changed

- The first Agent call receives one locally redacted screenshot plus names, roles, rectangles, relationships and coverage gaps for the visible map. Editable values, frames and author shadow content are masked. Image bytes stay outside serialized graph state and application logs; provider-account retention was not audited.
- Selection and clarification retain exact issued IDs. Browser bindings hold original nodes; same-selector replacements and asynchronous writes to replacement nodes are rejected. Duplicate choices include their observed group and position.
- Descriptions reference observed facts and checked geometry. The service renders fixed English/Hebrew sentences. It does not invent story order from DOM order, and incomplete observation remains explicit.
- Text Preview measures the requested factor, clipping, overlap, page overflow and protected controls. Failed changes are restored. Eligible smaller changes and reading view are separate recovery choices; Undo must return an explicit restored receipt.
- Capture checks the active visible document, coordinate agreement, viewport events and before/after maps. Each browser stage has a 12-second deadline. A stalled screenshot releases the queue. An already active preview can remeasure after resize while preserving original-node identity; a new preview still requires its original observation.
- The superseded `PageFact`/`PageFacts` prototype was removed. The default panel requires `screen_observation_v1`. The documented legacy API and useful inspection/scope/Undo components remain.

The earlier [browser-agent research](2026-12-10-reliable-browser-architecture.md) and [embedded-widget research and live comparison](2026-12-11-embedded-accessibility-architecture.md) explain the design: exact references, bounded inspection and prepared local operations with measured results. They do not establish that other products solve every tested natural-language request.

## Shared failures found during implementation

| Failure | Verified cause and change |
| --- | --- |
| Visible fields absent from the map | Protecting editable subtrees also excluded their outer controls. The map now retains control metadata while masking values. Whitespace-only CSS generated label content no longer invalidates a name. Unknown names remain explicit coverage gaps instead of silently removing the control. A suffix button covering part of an otherwise usable field no longer invalidates its separately verified accessible name; the field is marked partially visible. |
| Screenshot capture stalls | On real MoMA, visible captures took about 215–229 ms; a second capture after the window became hidden stalled until the 12-second deadline; restoring visibility returned to about 215–222 ms. Hidden documents now fail before capture. This reproduces one trigger, not every historical timeout. |
| Changed viewport returns to the same coordinates | A monotonic viewport revision detects scroll-away/return during capture even when endpoint maps match. |
| Protected pixels outside a host box | Redaction includes overflowing editable text and author-shadow descendants. Unbounded paint effects conservatively mask the viewport. Follow-up HTML is also redacted. This can reduce useful visual evidence. |
| Nested text omitted or treated as covered | Inline text belongs to its readable owner, but a nested block sentence remains a separate candidate. Empty transparent hit areas are distinguished from painted overlays. Opaque and generated-content overlays remain rejected. |
| Scrolled document falsely clipped | Root overflow applies to the viewport, not to a root client rectangle shifted by page scroll. The mapper now handles that distinction and the body propagation rule; ordinary nested clipping remains enforced. This follows [CSS Overflow §3.3](https://www.w3.org/TR/css-overflow-3/#overflow-propagation) and native browser reproductions. |
| Public tests overstated success | Descriptions now require exact ID-to-independent-fact correlation, every claimed relation and the entire rendered prose. Undo requires retained observed nodes, unchanged sampled styles/fonts and an explicit restored receipt. Earlier provisional grades are retained as development evidence. |

The user reported scrolling during a Guardian test. Recent Guardian development trials and the first acceptance-wide attempt are therefore potentially interrupted. The first acceptance attempt also shows different content between the pre-request oracle and submitted screen map. A subsequent clean Guardian probe completed the intended sentence at 14→21px and restored it with Undo. They are retained and cannot establish normal-use target correctness. Separate controlled tests reproduce the mapper defects without that interaction.

## Acceptance method

`tests/live/public-reliability.mjs` opens fresh native Chrome profiles with the installed extension and real local HTTP services, using the configured Bedrock models. It waits for document/font completion and stable target geometry, accepts cookie consent once per profile, and records the intended target before the Agent responds. Actual public sites cover documentation, government, museums, maps, transit, retail, reference material, news, Hebrew/RTL, charts and canvas controls.

Focus must land on the independently retained exact element without submitting a form. Text success requires every expected sampled text owner to change by the requested factor, no unrelated sampled text to change, and verified Undo. Reading must match the full intended text. Description checks use independent labels, rectangles and ancestry. Model success messages are not the acceptance oracle. Native fixtures separately exercise deterministic races, redaction, occlusion, replacement and cleanup.

All retained journey-runner trials are summarized in the [sanitized evidence](evidence/2026-12-12-visible-page-journeys.json). Earlier [real-image provider probes](2026-12-12-real-screen-model-probe.md) and [capture/map trials](2026-12-13-visible-screen-stage.md) remain in their separate reports. No screenshot bytes or generated adaptation code are included in that evidence. Missing historical telemetry is not interpreted as zero model calls.

## Final results

Two final repeats (`acceptance2` and `acceptance3`) contain **36 trials, 18 conditions across 14 real websites**, on the same source SHA-256 `ecf2c526488a68be21e73f439c580bfe7c3de2b667f704af018e7b93630a14dc`.

**14/18 selected ordinary focus/enlargement attempts completed the requested action.** This denominator includes both attempts for the nine ordinary target-action cases in the first nine rows below. It includes interruptions and unsuccessful enlargement, and is not a general reliability estimate. Description fact checks and deliberate hidden/unsupported/stale conditions are reported separately.

| Site and condition | Repeat 1 | Repeat 2 |
| --- | --- | --- |
| WAI: testing/evaluation link | Window became hidden; stopped | Exact control focused |
| OpenStreetMap: wide search field | Exact control focused | Exact control focused |
| MTA: elevator link in Quick links | Exact control focused | Unresolved request; refresh offered |
| IKEA: product search field | Exact control focused | Exact control focused |
| GOV.UK: search field | Exact control focused | Exact control focused |
| Guardian: visible news sentence, 1.5× | Requested size + verified Undo | Requested size + verified Undo |
| MoMA: heading, 2× | Restored after failed enlargement; exact reading | Restored after failed enlargement; exact reading |
| MDN: heading, 1.5× | Requested size + verified Undo | Requested size + verified Undo |
| Wikipedia: heading, 1.5× | Requested size + verified Undo | Requested size + verified Undo |
| Our World in Data: visible facts | Every stated fact checked | Every stated fact checked |
| Guardian: narrow, sentence hidden | Clarification; no change | Clarification; no change |
| OpenStreetMap: narrow, field hidden | Clarification; no change | Clarification; no change |
| MoMA: narrow heading, 2× | Restored after failed enlargement; exact reading | Restored after failed enlargement; exact reading |
| MoMA: scroll before Preview | Stale Preview rejected; no change | Stale Preview rejected; no change |
| Ynet: Hebrew headline at 125% zoom | Restored after failed enlargement; exact reading | Capture stayed unstable; stopped |
| Open Library: book search field | Clarification; no change | Clarification; no change |
| Desmos: canvas axis labels | Clarification; no change | Clarification; no change |
| AP: visible-page orientation | Test setup/page-load block | Test setup/page-load block |

The MoMA narrow case name in raw records is `momaCovered`; after settling, the heading was actually visible, so its outcome is graded as a layout failure rather than a covered-target test. Open Library did not expose the requested field in the tested panel layout. AP never reached a valid submitted request in these final runs. Those conditions are retained, not replaced with successes.

Outcome totals: clarification without a change: 8, checked descriptions: 2, failed enlargement: 5, requested enlargement and Undo: 6, exact focus: 8, blocked before completion: 4, stale Preview rejected: 2, request requiring refresh: 1. Reading alternatives do not satisfy the original in-page enlargement request.

MoMA demonstrates remaining proposal variability: some earlier proposals enabled wrapping and achieved 2×, while final proposals without suitable wrapping can fail even after smaller-size recovery. The runtime restores those attempts, but restoration is not successful enlargement. Arbitrary surrounding-layout repair remains outside this increment.

### Latency and actual model calls

| Completed result | Attempts | Median Send-to-ready | Range |
| --- | ---: | ---: | ---: |
| Focus | 8 | 3.93 s | 2.90–5.06 s |
| Enlargement + Undo | 6 | 9.65 s | 7.97–11.46 s |
| Checked facts | 2 | 5.98 s | 5.94–6.02 s |

These times start at Send and end at the terminal panel response, after the page has loaded. They include capture, network, model work and browser preflight, and exclude the later Preview/Undo clicks. They do not measure time to finish loading the public website.

Correlated provider telemetry records 34 Agent calls, 14 Programmer calls and 14 Reviewer calls across the final runs. Of the 33 submitted requests, 19 used one model call, one used two, 12 used three and one used five. Focus and description normally use one Agent call; adaptation adds Programmer and Reviewer calls, with extra pairs when a proposal needs correction. Reading, smaller-size recovery and Undo run locally without another model call.

### Regression evidence

The final complete gate passed **163 Python unit + 26 HTTP + 114 Node/browser + 26 native Chrome tests = 329 checks**, with zero failures and zero skips. The native group covers actual toolbar/panel operation, target identity across execution worlds, screenshot/map races, protected pixels/HTML, root scrolling, nested cards, suffix controls, measured resize/zoom behavior, failure recovery and restoration. Logs are retained under `.superpowers/sdd/2026-12-12-visible-page-workflow/final-completion-gate-*.log`.

## Remaining limits

- Canvas text, author shadow trees and frame contents do not have editable target bindings in this increment.
- Unnamed controls remain mapped, but exact focus still requires supported name evidence.
- An exact target can be identified while its surrounding layout prevents enlargement. Arbitrary ancestor restructuring is outside the approved operation scope; reading or a smaller verified change may be the available recovery.
- The page currently needs to remain visible through target binding and description checks. Covering or hiding the Chrome window during the request can stop it and require a retry.
- Dynamic pages can change during capture or between selection and execution. Refresh/revalidation remains necessary; a refused request is not counted as completed.
- Model interpretation can still select the wrong observed item in ambiguous requests. Browser identity checks preserve the chosen item; they cannot by themselves prove that the model understood the user's intended item.
- Conservative click-through paint overlap checks can refuse areas whose paint order is not established. Whole-viewport masking for uncertain private paint can make the screenshot less useful. Screenshot/map consistency checks do not create an atomic transaction with every possible browser animation.
- Generic helper transactions do not prove reversal of arbitrary JavaScript side effects outside those helpers. Approval, saved reuse, broader adaptation operations, VoiceOver listening and participant validation remain outside this increment's completed evidence.

## Independent review

One fresh reviewer found seven Important issues and no Critical or Minor issues. The findings concerned private-pixel/HTML redaction, paint occlusion, nested text discovery, generic execution identity, viewport change-and-return, duplicate choices and false-positive public grading. Each accepted finding has a failing-then-passing regression. The review fix gate passed 324 checks with no skips; later native dispatch and public-layout checks extend that coverage. The final complete gate passed 329 checks with no skips. No second review is claimed.

## Execution decisions

The existing feature checkout and a filesystem baseline were retained because most source was preexisting untracked work; the cost is weaker Git isolation. The execution ledger remains because no commits replace it. Physical masks override accessibility-tree exclusions, at the cost of conservative masking. The old transport was temporarily retained during staged integration and removed at the completed default cutover. Discovery can inspect bounded additional relationships but cannot select unobserved offscreen targets; those require a fresh visible request. Pre-review trials were rerun after fixes, at the cost of test time. Provider-account logging settings were left unchanged, so provider-side retention remains unverified. No review minors were deferred. Work stays local, with no commit, merge, push or deployment.
