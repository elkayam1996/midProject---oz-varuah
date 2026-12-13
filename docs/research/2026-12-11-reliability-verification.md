# Reliability verification: real websites and regression checks

11 December 2026

The implemented safeguards pass the regression suites, and several previously failing public journeys now complete. **The system is not yet generally reliable across arbitrary requests and responsive layouts.** This record separates achieved tasks, reading recovery, safe refusal, uncertain descriptions and browser-access blocks. The tests used the actual extension side panel, local Agent/Validation services, configured Bedrock models and native Chrome 159. Public-site results were not produced by fixture providers.

## What changed

- Clarification retains the original request, observation, question token and exact browser-issued choices. A unique affirmative choice needs no further planning call. Follow-up questions retain the original choice boundary; changed nodes or meaning cannot silently substitute another control.
- A map fragment update preserves a task in the same document. Path/query transitions invalidate immediately, including a rapid route change and return. Replacement documents remain invalid.
- One read-only browser preflight independently checks text preview and reading eligibility. Actions stay disabled until their checks finish; stale replies cannot enable them. Actual size and fit are measured after reversible application.
- Heading-adjacent plain text can receive a unique browser-issued selector even when the website gives it no summary class. Topic labels inside headings and footer metadata are excluded from this hint path.
- One active turn has a 240-second deadline and 64-exchange ceiling. Provider attempts share a 125-second budget, with one retry for supported transient errors. Questions expire after 15 minutes. Closed run IDs retain their original expiry callback, so canceled/failed runs cannot accumulate forever.
- Expired-question retry starts a new inspection with the goal and answer retained. Older focus-capable services receive their negotiated candidate fields. Timing logs record stages, duration and IDs without page text or prompts.

The [architecture research](2026-12-10-reliable-browser-architecture.md), [design](../superpowers/specs/2026-12-10-reliable-browser-design.md) and [implementation plan](../superpowers/plans/2026-12-10-reliable-browser.md) explain these boundaries. No other product was shown to pass the same full journeys.

## Automated evidence on the final implementation

| Suite | Result | Coverage |
| --- | --- | --- |
| Python unit | 133 passed | Exact choices, duplicate answers, second-question confinement, replacement targets, expiry, stalled work, shared deadlines, provider retry and schema contracts |
| HTTP | 24 passed | Actual FastAPI exchange contracts, including answer endpoint |
| JavaScript browser | 102 passed; zero skipped | Panel/worker/executor behavior, route races, old-service compatibility, expired-question retry and real DOM undo |
| Native Chrome | 4 test cases passed; zero skipped | Exact node/name/location/destination checks; independent preflight; adjacent-sentence hints; full text preview acceptance |

The native text acceptance test exercised 16 proposals across desktop/narrow layouts and 125% zoom, factors 1.25/1.5/2, unchanged protected controls and form values, measured clipping rollback, reading recovery and Undo. These deterministic cases use controlled pages and scripted service decisions. They isolate invariants; they are not counted as real-site success.

The final plan-completion gate reran all four suites after the last fixes and passed: `.superpowers/sdd/2026-12-10-reliable-browser/task-6-tests.log`, with summary `/tmp/oz-final-task6.log`. Earlier final outputs remain at `/tmp/oz-final-{unit,http,node,native}.log`. The source/tests remain in the current checkout. No user source was staged, committed or pushed.

## Public-site findings

There were **40 development trials across nine public sites**, using fresh native profiles. They span intermediate revisions, so their aggregate is not a current-version success-rate estimate. Raw runner classifications were 12 direct passes, 3 reading recoveries, 14 failures, 6 blocks before completion and 5 descriptions awaiting grounding review. All attempts are retained below and in [structured evidence](evidence/2026-12-11-public-journeys.json).

| Journey | Observed outcome |
| --- | --- |
| MTA, explicitly named Quick links elevator control | Correct non-footer control focused, page received keyboard focus. Passed after the focus-button regression was fixed, including the final batch. |
| MTA, vague “elevator outages” wording | Failed to identify the desired control; subsequent clarification did not recover. An additional request inviting a location question produced a direct correct focus, so it does **not** establish that live duplicate-choice clarification was exercised. That race is covered by deterministic server/native tests. |
| OpenStreetMap Search, wider page | Hash update preserved the task; Search received focus and accepted typing without submitting. Final fresh-profile repeat was blocked by Chrome withholding tab access. |
| OpenStreetMap Search/Directions, narrower page | Search was hidden by the responsive layout and the extension refused focus with layout-recovery guidance. Directions reached clarification without completion. A separate attempt failed in the runner's active-tab lookup. These are not successes. |
| Guardian first News description, wide page | Final live run enlarged only the sentence from **14px to 21px**, with zero sampled outside text changes. Reading matched the source; Undo restored sizes. Send to checked result: **11.45s**, then **13.81s** in the post-review repeat. |
| Guardian first News description, narrow page | Remained unsuccessful. A direct native DOM probe established that its parent span has `display:none` and the sentence has zero rendered rectangles at 683px. At 1099px it is rendered and the new exact hint is present. Earlier broad/hidden-selector attempts exhausted checks or returned unavailable; they did not produce a verified successful change. |
| MoMA welcome heading, two widths | Both live runs enlarged only the intended heading **32px → 48px**, preserved other sampled text, matched reading content and undid to baseline. An earlier profile was blocked at tab access. |
| Ynet lead headline and summary, three runs | Enlargement clipped at 125% zoom and was undone. Reading displayed the same two Hebrew blocks with RTL direction and reading-heading focus; no sampled font changes remained. This is reading recovery, not successful in-page enlargement. |
| IKEA product search and ZIP-code control | Native focus reached the requested control; search accepted typing without submission. The first ZIP trial was mislabeled failed by a description-only runner oracle despite a correct focus receipt and active control; a corrected acceptance case later passed. No inventory search or ZIP submission was performed. |
| NYC pothole guidance | Final answer named the observed “Report problems” and “Go to 311” links; the independent page log contains both destinations. This supports guidance on where to start, not an end-to-end pothole report. One intermediate profile was blocked before Send. |
| AP orientation | The previous long stall did not recur in two completed runs (10.63s and 8.38s Send to answer). Description quality is not established: the final answer described Short Stories as the beginning of main content, while the independent leading-headings sample began with news headlines. Do not count terminal output alone as correct orientation. |
| BBC cancel/retry | Cancel produced a terminal receipt; explicit retry returned an answer. The output contained a stray markup token, so no clean content-quality pass is claimed. |

Chrome access blocks occurred despite the automated toolbar invocation and bounded retries. Their underlying trigger is still unconfirmed; they cannot simply be assigned to the website, Agent or user. No screen-reader listening or participant testing was performed.

## Failures found and corrected during this work

1. The new choice array initially included a `maxItems` constraint rejected by Bedrock. A minimal real provider call isolated it. Schema projection now sends the supported subset while local validation keeps the bound. The failed trials remain recorded. [Bedrock structured-output schema support](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)
2. Text eligibility accidentally disabled the independent focus button. A panel test reproduced it; separate eligibility fixed it and subsequent native MTA/OSM/IKEA focus ran successfully.
3. The panel discarded specific unavailable-context reasons. A regression now checks that recovery information reaches the person.
4. The independent reviewer identified eight additional defects: lost expiry cleanup, escaping a choice set through a second question, overbroad free-text choice matching, rapid route-return races, retrying a spent question token, leaking new fields to an older negotiated service, comparing raw rather than resolved link destinations, and allowing enlargement of accessibility-hidden text. Each was reproduced before its fix; focused suites and the final full suites passed afterward.

This is one independent review followed by one test-backed fix pass. It is not a second reviewer approval of the final fixes. The reviewer inspected every original file section and relevant call paths, but a tool-output limit clipped part of the public runner; the later heading-hint addition was not independently read. These coverage limits remain explicit.

One low-impact acceptance gap is deferred: the public runner skips a terminal reading-only result when Preview is unavailable. None of the 40 recorded trials returned that state, so this did not change their classifications. Native preflight separately verifies reading-only eligibility. A future public reading-only case needs an added runner branch and an exact-text assertion.

## What the embedded-widget comparison taught us

The user's suggestion prompted [a separate source investigation](2026-12-11-embedded-accessibility-architecture.md) of Sienna, One Click, NagishLi, UserWay and accessiBe. Prepared local operations and explicit settings explain how these tools act quickly. Their broad changes are different tasks from identifying one requested sentence.

A real deployed NagishLi variant on **shemshem.co.il** was measured in native Chrome using its actual controls. One text-size step changed all 100 sampled text elements; the observed dispatch plus two animation frames took **40ms**. Normal text restored all sampled computed font sizes; text and input values stayed equal. Contrast applied an `invert(100%)` root filter, then normal colors removed it. This was DOM activation of the real controls, not a keyboard/VoiceOver usability audit, and no clipping or visual contrast ratio was verified. The normal modes did not restore byte-identical style attributes. [Widget measurements](evidence/2026-12-11-widget-effects.json)

The deployed script is locally modified, with SHA-256 `93d5ff463e0ccbdc776e41f8cbc3e67db4d1383b1819c764fec0951e1e30e674`. Unlike the unmodified 2.3 source examined in research, it collects per-element baseline sizes first, then applies a proportional factor. This supports the existing two-phase baseline/write design in our executor; it is not evidence for copying the stock widget's uniform sizing. [Actual deployed script](https://shemshem.co.il/nagishli/nagishli.js?v=20261109)

The other public site's WordPress widget was present as a deferred script but did not initialize in the bounded probe, including after a native interaction. No effect success is claimed for that site. Early probes that clicked menu containers rather than action children produced no effects; the corrected probe used the observed child controls.

The resulting architectural direction is **resolve intent and exact target → select a versioned prepared operation → execute locally → measure → retain or undo**. Our packaged focus/text paths already supply much of this. General code generation still carries additional model/review cost. A separate direct path for more supported operations should be measured and designed explicitly; this increment does not claim that the widget's 40ms is achievable for open-ended target interpretation, nor add a global stylesheet to satisfy an exact-target request.

## Remaining work before claiming broad reliability

- Better intent-aware control/text discovery for vague requests and clear recovery when the responsive page hides the requested content.
- Independent grounding of orientation/descriptions; a schema-valid terminal answer is insufficient.
- Identify the native toolbar/access-grant instability in matched manual and automated runs.
- More representative repeated runs with fixed tasks/layouts, including p50/p95 stage timings and provider-call counts. These heterogeneous development samples cannot establish a speedup or production success rate.
- Participant and screen-reader validation, lifecycle/restart deployment checks, and documented support boundaries for frames/shadow content.

## Reproduce

Run the README's local Agent and Validation commands using real provider credentials for public trials. Set Chrome paths explicitly; commands below do not print credentials.

```bash
.venv/bin/python -m unittest discover -s tests/unit
.venv/bin/python -m unittest discover -s tests/http
CHROME_BIN="/path/to/chrome" node --test tests/browser/*.test.cjs
CHROME_FOR_TESTING_BIN="/path/to/chrome" node --test --test-concurrency=1 tests/browser/native-reliability.test.mjs tests/browser/native-text-scale.test.mjs
CHROME_FOR_TESTING_BIN="/path/to/chrome" OZ_RETRY_TOOLBAR=1 OZ_TOOLBAR_TRIES=2 node tests/live/public-reliability.mjs guardianWide mta2 osmField1 ikea1 ynet1 nyc ap
CHROME_FOR_TESTING_BIN="/path/to/chrome" node tests/live/embedded-widgets.mjs
```

Public runners use fresh profiles and may incur model charges. They do not submit forms. Changes in content, responsive layout and authorization can change results.

## Every public trial

Times are Send to the terminal result for each turn; clarification-answer times follow a slash. A failed task can still return promptly. `round1` predates the schema fix; early `round2` profiles predate the focus-button fix; `round4` adds adjacent text hints; `final` includes the first six review fixes; `post_review` also includes resolved-link and hidden-text fixes. Runner verdicts are preserved verbatim, including the ZIP oracle mismatch explained above.

| Batch | Case | Runner verdict | Turn seconds |
| --- | --- | --- | --- |
| round1 | mta2 | failed | 2.38 |
| round1 | osmField1 | failed | 0.83 |
| round1 | osmField2 | blocked | — |
| round1 | guardian1 | failed | 1.04 |
| round2 | mta2 | failed | 8.27 |
| round2 | osmField1 | failed | 2.08 |
| round2 | osmField2 | failed | 2.79 |
| round2 | guardian1 | failed | 37.10 |
| round2 | ynet1 | pass with reading fallback | 0.43 / 17.21 |
| round2 | moma1 | blocked | — |
| round2 | ikea1 | pass | 2.36 |
| round2 | ikeaZip | failed | 3.80 |
| round2 | nyc | description returned; grounding review pending | 7.10 |
| round2 | ap | blocked | — |
| round3 | mta2 | pass | 3.93 |
| round3 | mta1 | failed | 8.89 / 5.73 |
| round3 | osmField1 | pass | 2.08 |
| round3 | osmDirections | blocked | — |
| round3 | moma1 | pass | 8.56 |
| round3 | moma2 | pass | 8.36 |
| round3 | guardian2 | failed | 17.48 / 55.00 |
| round3 | ynet2 | pass with reading fallback | 9.43 |
| round3 | bbcCancel1 | description returned; grounding review pending | 9.02 |
| round4 | guardian1 | failed | 38.41 |
| round4 | guardian2 | failed | 18.57 |
| round4 | mtaChoice | pass | 4.68 |
| round4 | osmDirections | failed | 5.84 |
| round4 | osmField2 | failed | 1.86 |
| round4 | ikeaZip | pass | 2.46 |
| round4 | nyc | blocked | — |
| round4 | ap | description returned; grounding review pending | 10.63 |
| final | guardianWide | pass | 11.45 |
| final | mta2 | pass | 3.19 |
| final | osmField1 | blocked | — |
| final | ikea1 | pass | 2.48 |
| final | ynet1 | pass with reading fallback | 0.73 / 31.90 |
| final | nyc | description returned; grounding review pending | 7.12 |
| final | ap | description returned; grounding review pending | 8.38 |
| post_review | guardianWide | pass | 13.81 |
| post_review | mta2 | pass | 2.06 |
