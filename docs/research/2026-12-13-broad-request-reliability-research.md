# Broad-request reliability: primary-source research — 2026-12-13

## Purpose and evidence boundary

This is research and a recommended direction for discussion, **not an approved implementation specification**. The product code was read without modification. No dependencies were installed, services started, browser trials run, or commits made for this note. The current `chrome.tabs.captureVisibleTab` screenshot and Sonnet Agent → exact browser bindings → Haiku Programmer → Sonnet Reviewer → reversible Preview/Undo architecture remain the starting point. Full-page screenshot capture is deferred.

The recommendation is to carry the user's requested regions and effects through the existing workflow, preserve semantic containers independently of their own CSS boxes, recover from correctable model output once, and validate description facts individually. These are general mechanisms; none needs website-name branches, a new model, or appearance/overlap vetoes.

The local evidence is the [completed beta regression](2026-12-13-beta-real-site-regression.md), which reports 36 trials across 25 scenarios on 16 websites. It is a selected test set, not a production reliability estimate. In particular:

- MDN's whole-article request changed only 16 of 512 independently measured rendered text owners. Its `main` uses `display:contents`, and the initial map omits that containing root.
- Generic verification covers selected targets and declared writes. It does not establish that selection represents every requested region or that every requested property took effect.
- Wikipedia's article + Contents + Appearance request failed local model-response schema validation. Multi-root adaptation selections are allowed. The exact invalid combination was not retained, so its particular cause remains unknown.
- AP's description was discarded after the whole visible-map signature changed. OWID's later description failed when a requested spatial relationship could not be established.

The external sources below document relevant mechanisms. **None establishes that Playwright, Readability, PydanticAI, or the proposed design has passed these six websites through our extension.** Proposed adaptations and performance expectations are identified separately from documented behavior.

## 1. Preserve containers without confusing DOM, layout, and accessibility

### What the primary sources establish

`display:contents` removes the element's own boxes while allowing descendants to produce boxes. It does not remove document-tree semantics such as selector matching, event handling, or inheritance. The specification also records accessibility implementation concerns; an accessibility-only representation therefore cannot be assumed to recover every such container. [CSS Display, §2.5][s1]

`getClientRects()` returns an empty list when an element has no associated box. `checkVisibility()` also returns false at that first condition. Replacing the current rectangle test with `checkVisibility()` alone would retain this failure. [CSSOM View, element geometry and visibility algorithms][s2]

Playwright implements a concrete exception: `computeBox()` checks `display:contents`, visits element children recursively, and checks text-node geometry using a Range. `isElementVisible()` delegates to that computation. The source is useful evidence for descendant-aware visibility; it is not a complete painted-pixel, occlusion, viewport, or request-scope solution. [Playwright `domUtils.ts`, `computeBox`, `isVisibleTextNode`][s3]

Readability takes a different approach to finding article content. Its source scores candidate content, can promote a common ancestor when strong candidates share it, and gathers related siblings. This is a useful fallback research reference for poorly marked-up articles. It extracts and restructures content, so its output is not a drop-in source of exact live DOM write permissions. [Mozilla Readability, `_grabArticle`][s4]

### Proposed adaptation

Keep two facts separate: **this DOM node is a semantic container**, and **these descendant fragments provide visible evidence for it**.

1. During the existing scan, retain semantic ancestors of observed content, including a boxless `main`, `article`, or relevant region. A group can be observable through its descendants without being a separately painted rectangle. Register its exact original DOM node before the Agent chooses it; never silently promote a chosen child to `main` afterward.
2. Represent a group's geometry as bounded descendant fragments with provenance such as `geometry_source: descendants`. Do not invent one painted rectangle by filling all empty space between unrelated descendants. A bounding envelope can help orientation, but cannot prove that every point inside is painted or belongs to the group.
3. Preserve ancestor relationships after candidate pruning. The current nearest-group lookup can lose a link when the nearest group was omitted. Reserve space for the necessary ancestors and summarize children instead of silently dropping the structural root under the 400-item map limit.
4. Add a small structural summary, such as the visible heading anchors and counts of known children. This gives the Agent enough information to choose an article/container as a whole instead of choosing only the first heading and two visible sections.
5. If semantic markup is weak, use generic parent/sibling evidence to propose a candidate or request existing read-only discovery. Readability-style heuristics may help ranking. They must not silently turn “this article” into “everything in body.”

This is a two-pass implementation opportunity: collect usable leaf evidence once, then propagate bounded summaries up ancestor chains. Repeatedly scanning every container's complete subtree would make nested pages unnecessarily expensive. Cache computed styles and Range work within an observation, and measure collection time and payload size. This performance design is proposed; no timing improvement was measured here.

**Viewport versus requested extent:** a screenshot proves only the current viewport. A visible article root can anchor a request for its whole existing DOM subtree, while the browser inventories below-fold descendants locally. Report these as DOM-verified descendants, not screenshot-observed text. Newly lazy-loaded content and uninspected embedded surfaces remain explicit unknowns. This does not require a full-page screenshot. “Visible part” and “whole article” need different extent values in the request contract.

**Where it fits:** [`extension/visible-map.js`](../../extension/visible-map.js), especially `describe`, `scan`, group relationships, and the candidate limit; [`services/common/screen_contracts.py`](../../services/common/screen_contracts.py), where `VisibleElement` requires a rectangle list and `ScreenObservation.check_map` enforces nonempty geometry; and the existing binding bridge in [`extension/capture.js`](../../extension/capture.js). A descendant-derived rectangle must be labeled as such, rather than reusing a field whose meaning still claims an own rendered box.

## 2. Measure the requested work independently of the chosen work

### What the sources and local code establish

Anthropic describes prompt chaining, task decomposition, and evaluator-feedback loops, and recommends starting with simple composable workflows. It explicitly identifies latency/cost tradeoffs. These are architectural patterns, not a measured guarantee that a second model can infer complete UI intent. [Building effective agents][s5]

Locally, `ScreenSelection` has selected IDs, one outcome string, and optional scale/action fields. `accept_screen_targets()` converts the string to `expected_outcomes=[selection.outcome]`. `ScopePlan.expected_outcomes` and `VerifiedScope.expected_outcomes` are free-text lists. `scoped_static_result()` verifies coverage of targets already inside the verified scope. The generic executor's `status()` reports version/cleanup state, rather than a property-by-property outcome receipt. Text scaling has a more developed receipt, which can be reused as a starting point. See [`screen_workflow.py`](../../services/agent/screen_workflow.py), [`context_contracts.py`](../../services/common/context_contracts.py), [`checks.py`](../../services/validation/checks.py), [`executor.js`](../../extension/executor.js), and [`text-scale.js`](../../extension/text-scale.js).

### Proposed adaptation

Ask the **same initial Agent call** to return both selection and a compact decomposition of the user's request. Keep the original user text beside it. For each obligation, identify the requested region, extent, property, desired value, and source phrase. This adds structured data to the existing call; it does not add a planning-model round trip.

Example obligations for a broad combined request:

| Requested region | Extent | Requested effects | Independently established expected set |
| --- | --- | --- | --- |
| Main article | Whole existing article subtree | Text size ×1.25; line spacing | Browser inventory of eligible original text owners under the intended article root |
| Contents | Whole named region | Text size ×1.25; dark text/light background | Browser inventory under the Contents root |
| Appearance | Whole named region | Same requested formatting | Browser inventory under the Appearance root |

Two coverage questions must remain distinct:

1. **Selection coverage:** do selected roots account for every requested region and extent? A heading and two sections are not a full article merely because those three targets are valid. Retain a compact set of alternative semantic roots/ancestry in the Agent/Reviewer context to make this omission detectable.
2. **Effect coverage:** for each region and property, how many expected original owners now satisfy the requested effect? The denominator must come from the independently resolved intended region before generated code runs, not from the Programmer's declared selector or the set it happened to modify.

The first question includes natural-language interpretation and can remain ambiguous. Deterministic code can check missing explicit region obligations and ancestor/subtree relationships; it cannot prove that the Agent understood every human request. Give the existing Reviewer the original request, candidate root summaries, and obligations so it can flag omissions during its current call. If it reports `coverage_mismatch`, return to the Agent for reselection from browser-issued roots, then refresh binding. The current fixed `VerifiedScope` cannot be widened through Programmer context requests; the Programmer must not expand its own permissions. The second question becomes substantially more deterministic once the intended roots and measurable properties are established within the request.

Resolve roots and construct the expected-node inventory during the existing browser binding/context exchange. Capture computed-style/value baselines immediately before the first Preview write, because the page can change while models work. Retain original node references and an operation-specific inventory. Text owners, links, and controls are different sets: underlining links needs a link denominator; enlarging prose needs text owners; preserving controls needs a before/after semantic baseline. Do not count nested inline spans twice. Deduplicate overlapping executable roots/owners and share one baseline while retaining separate requested obligations: a named subregion can already belong to a selected main region, and applying the same relative scale twice would be wrong. This is a general risk, not the established cause of Wikipedia's failure.

After Preview, produce a per-obligation receipt with `expected`, `satisfied`, `unsatisfied`, `unavailable`, and `unknown`, together with the measurement method. Count already-satisfied properties as satisfied even when no write was needed; changed/unchanged is a separate diagnostic. A root style change or a nonempty write list is insufficient. For zoom, computed font size alone is insufficient: retain effective scale/glyph geometry evidence where appropriate. Effective background/color, line height, and decoration require their own measurements. Layout changes can move text outside the viewport without making its requested styling unapplied; viewport visibility must not become a new denominator that hides missing or moved owners.

**Beta behavior:** missing effects remain visible as partial completion, while the useful Preview and Undo stay active. Coverage mismatch and missing-effect feedback must be advisory and retain a previewable partial artifact; feeding them directly into today's blocking `needs_revision`/attempt-limit path would violate this behavior. Seek a better selection or correction when the attempt budget permits, but do not classify partial styling as total success. Do not roll back merely because some effects remain incomplete, text clips, or elements overlap. Existing exact-node, mutation, and cleanup protections remain their separate concerns; this proposal introduces no appearance veto.

For repairs, preserve the original baseline and expected set across attempts so “×1.25” means ×1.25 from the original state, not another ×1.25 applied to an already enlarged preview. Prefer the existing verified cleanup/Undo followed by reapply once a corrected proposal is ready, rather than introducing a composition engine. Keep the useful partial preview available while preparing the correction. If cleanup cannot be verified, report the partial/cleanup-pending state and do not layer a replacement over unknown effects. This transition needs explicit implementation work; the current correction loop should not be assumed to make live repairs automatically safe.

Generic changes that lack a reliable browser predicate should report `unmeasured` and use the existing Reviewer with the original request plus obligations. They should not acquire a fabricated completion score. Start with text size, color/background, line spacing, and link decoration because those expose the observed gaps and can be measured locally.

**Where it fits:** `ScreenSelection`/selection prompt, `ScopePlan` and `VerifiedScope`, the existing browser binding/context payload, Programmer/Reviewer prompts, Preview execution receipts, and the panel's existing result/coverage presentation. This is a shared request-to-result contract, not six website fixes.

## 3. Recover from unusable model output without repeating the whole workflow

### What the primary sources establish

Bedrock supports schema-constrained output through `outputConfig.textFormat`, but supports a JSON Schema subset. Local constraints remain necessary. Its documentation also warns that token-limit termination can leave incomplete JSON. A new schema can require approximately 90 seconds to compile, and cached identical schemas are reused for 24 hours from first access. [Bedrock structured outputs][s6]

**Native structured output is already enabled here.** [`bedrock_client.py`](../../services/common/bedrock_client.py) sends `outputConfig.textFormat`; `structured_output_schema()` removes unsupported bounds while retaining local Pydantic checks. Adding “use structured output” is therefore not a diagnosis or fix for the Wikipedia incident.

PydanticAI documents output retries for validation failures and `ModelRetry`. Its source consumes an output-retry budget and constructs a new model request containing validation feedback. This is a directly inspectable precedent for bounded correction, rather than merely hoping a repeated identical call will work. [PydanticAI retries][s7]; [PydanticAI `_build_retry_node` and `consume_output_retry`][s8]

### Proposed adaptation

Keep the native schema, then validate in layers and attach a **single failure-only correction opportunity** to the initial selection stage:

| Failure class | Proposed recovery |
| --- | --- |
| Malformed/truncated output or local schema/cross-field violation | Send the same request/observation plus a compact rule and field path to the same Agent; request a corrected complete decision. Handle output limits explicitly. |
| Valid shape, invalid/unissued ID or incompatible target | Explain the allowed reference rule and return the already-issued candidates in ordinary payload data; do not invent or auto-substitute a target. |
| Observation or exact target became stale | Re-observe/rebind the affected evidence; this is not a schema repair. Do not ask the model to fix changed reality using the old image. |
| Provider connection/throttling/transient failure | Keep the existing transport retry policy, with a shared deadline and clear transport diagnostics. |
| Service configuration/unsupported schema | Surface the configuration problem; repeating model inference is not a useful correction. |

The corrected response must pass the full local validation again. Preserve the original requested obligations during repair: removing a region from an invalid three-region response is not automatically a valid completion. Do not silently truncate arrays, drop unknown IDs, reinterpret an adaptation as an action, or “repair” arbitrary JSON through text substitutions.

Simplify contracts where doing so removes invalid combinations without restricting valid requests. For example, distinct adaptation and action shapes can encode the existing differences between many-root adaptations and one-target actions. This is a candidate schema refactor, not an assertion that route mixing caused the observed Wikipedia failure.

Use one common budget for the logical stage and share its absolute deadline across correction and transport attempts. Calling the current two-attempt `complete()` twice can otherwise allow four provider attempts and reset per-call timeouts. Keep failure categories and attempt numbers separate in telemetry. A valid first response adds no model call; a correction adds at most the explicitly budgeted inference work. Its success probability and latency must be measured.

Keep the schema stable across pages. Put transient issued IDs and semantic candidates in payload data, then validate membership locally; generating a fresh schema with every page's IDs could defeat grammar reuse. This is a latency-oriented adaptation of the documented cache behavior, not a measured result in this project.

Log safe error categories, field paths, invariant codes, counts, schema version, stop reason, and attempt outcome. The exact Wikipedia invalid response is unknown; better invariant diagnostics can make the next failure actionable without adding raw page text or images to ordinary logs. Keep any repair response only as long as needed by the active run.

**Where it fits:** [`services/agent/screen_workflow.py`](../../services/agent/screen_workflow.py) around `_adapter.validate_json` and `validate_selection`, with deadline-aware support in [`services/common/bedrock_client.py`](../../services/common/bedrock_client.py). The existing Programmer correction path is a useful architectural neighbor, but does not currently recover selection failures.

## 4. Keep supported description claims when another fact changes

### What the primary sources establish

FActScore evaluates generated text as individual atomic facts because one response can mix supported and unsupported content. Its reported experiments concern long-form factual generation, especially biographies; they do not measure live-page descriptions, browser geometry, or freshness. Claim-level validation here is a proposed transfer of that decomposition principle. [FActScore, EMNLP 2023][s9]

Playwright locators resolve a current DOM element for each action rather than relying on an old element lookup. This supports the general pattern of checking the evidence needed at use time. Our extension should retain its stronger exact-original-node binding for writes; adopting Playwright's automatic replacement-node semantics is not required. [Playwright locators][s10]

### Proposed adaptation

Separate **capture consistency** from **answer freshness**. The initial screenshot still needs matching coordinates, document identity, and redaction evidence. Once a description has selected a few claims, unrelated map entries do not determine whether those claims remain true.

The backend already has atomic `ScreenClaim` objects, and `CompleteReply` already returns `description_claims`. Apply claim-local handling twice: first in backend `render_description`, preserving supported claims instead of raising on one unsupported relation; then in the browser immediately before display. Otherwise OWID can fail before reaching the new freshness check. The panel currently sends only the `viewId` to that browser check. Replace the final all-map comparison with a check of the facts used by each claim:

| Claim | Dependencies to revalidate |
| --- | --- |
| “This heading is visible” | Original node identity, current safe label, required label completeness, and current exposure/visibility |
| “A belongs to section B” | Both original nodes, the stated semantic membership, and labels/visibility needed by the sentence |
| “A is above B” | Both nodes and their current fragment geometry, in one current coordinate system, plus labels/visibility |
| Pixel-only fact | The relevant captured pixel evidence; if no dependable local recheck exists, mark that claim stale or obtain new evidence |

Store these dependencies as structured IDs and predicates, not a whole-page hash or the text of all ancestor subtrees. Preserve the current partial-label and unnamed-control wording when `label_complete=false`; do not require every label to be complete or fetch hidden/full subtree text to fill a fragment. Stable document/tab/observation ownership remains necessary, and navigation invalidates the old claims. An unrelated advertisement or ticker change should not. If both targets move but the asserted relation remains true, comparing exact old coordinates should not reject the sentence.

Check each claim independently and return accepted, unsupported, and stale claim results. Rebuild deterministic prose from the accepted claims and their checked labels, with a concise limitation when part of the requested description is unavailable. Never drop a claim while displaying the original full prose that still asserts it. If a failed relation concerns two still-visible objects, a grounded presence statement may be useful, but it must not pretend to answer the missing spatial question. If all requested claims fail, explain that specific limit; optionally spend the one bounded correction opportunity on fresh evidence instead of discarding an otherwise supported description.

Separate semantic membership from visual containment. The existing `contains` check requires both ancestry and enclosing bounding boxes. An ancestor can semantically contain descendants that overflow or are dispersed; that does not prove one visible box surrounds another. Use distinct predicates/prose, and keep directional relations grounded in the fragments actually relevant to the statement. Do not relax “above” into a guess merely to deliver an answer.

OWID's DOM/map gaps remain real: a canvas chart does not automatically expose its data or internal labels as browser-owned DOM evidence. Preserve supported surrounding titles/controls while stating any chart-content limit. AP's discarded-answer case motivates freshness localization, but the exact irrelevant changed field was not established in the regression note; the design must be tested against both irrelevant and relevant changes.

**Where it fits:** [`page_descriptions.py`](../../services/agent/page_descriptions.py), the description reply construction in [`context_workflow.py`](../../services/agent/context_workflow.py), [`panel.js`](../../extension/panel.js), [`screen-capture.js`](../../extension/screen-capture.js), and [`visible-map.js`](../../extension/visible-map.js). These changes can reuse the existing description claims instead of adding another summarizing model.

## Recommended cohesive direction and alternatives

Use one durable conceptual chain inside the existing run: **original request → requested obligations → intended roots/expected owners → applied effects or description claims → measured result with remaining gaps**. “Durable” here means retained through this request and its correction attempts; it does not propose a new persistence platform.

| Choice | Benefit | Tradeoff / recommendation |
| --- | --- | --- |
| Semantic ancestor map + browser inventory + structured obligations | Covers the MDN root omission and the broader selected-scope/completed-request gap | Recommended direction; requires coordinated contract changes and bounded browser work |
| More prompt examples alone | Cheap and fast to try | Can improve selection but cannot supply an omitted root or independently measure effects |
| Readability extraction as the primary selector | Useful article heuristics | Article-specific, may restructure/remove content, does not naturally cover Contents + Appearance + cards; consider only generic candidate evidence |
| Accessibility tree alone | Strong role/name signals where exposed | Not identical to painted DOM/layout, and boxless semantics have implementation caveats; use complementary evidence |
| Extra planner/reviewer calls on every request | More explicit decomposition | Additional latency/cost and correlated model mistakes; first use the existing Agent/Reviewer with stronger evidence |
| Whole-page freshness equality | Easy to implement | Rejects supported claims after irrelevant changes; retain capture synchronization, narrow final checks to claim dependencies |
| Unbounded retries or automatic target dropping | May produce more nominal successes | Slower and can hide changed scope; use one bounded correction with preserved obligations |

The likely common-path cost is more local inventory/measurement and a modestly larger initial response. Failure paths add at most the chosen correction budget. Do not promise millisecond overhead or a success-rate increase before measuring. Avoid per-node service requests: batch inventory, effect receipts, and claim checks into existing browser exchanges where possible.

## Real-site evaluation to establish whether it works

No evaluation below was run in this research step. After a separately agreed implementation, use the existing native extension/live-service runner and preserve failed trials as well as retries. Fix the intended region and expected original-owner sets independently before sending each request; do not derive success from the model's selected roots.

| Site | Required observations |
| --- | --- |
| MDN | Whole article with a `display:contents` root remains selectable. Measure all intended existing rendered owners, including below-fold content when the request says whole article. Report region selection separately from ×1.25 effect coverage and exact Undo. |
| GOV.UK | Whole results area retains complete size/underline coverage and original link/control semantics. Ensure structural ancestor additions do not enlarge unrelated page chrome. |
| Wikipedia | Article + Contents + Appearance remain three requested regions. Record first-response validity, correction use, region/property coverage, and genuine remaining ambiguity. Recheck the existing unresolved color-restoration observation independently. |
| Geektime | Three cards receive every requested property on every expected owner, not only zoom on all roots. Check size, effective colors/background, and line spacing separately. |
| AP News | Deliver unchanged supported claims while an unrelated area updates; invalidate only claims whose referenced labels, visibility, or relationships actually change. Include a relevant-change control case. |
| Our World in Data | Preserve valid title/control/presence claims when one spatial relation fails. Report unsupported chart internals accurately. Test both a supported relation and a deliberately unsupported relation. |

Record selection coverage, effect coverage per property/region, supported-claim delivery, stale/unsupported claims, first-pass versus repaired outcomes, provider availability, Undo restoration, and p50/p95 stage timing once there are enough trials to make those summaries meaningful. A few successful repeats are a regression signal, not a statistical production guarantee. Cover representative narrow and wide viewports, delayed replies, unrelated page mutations, and retained appearance warnings.

Use small deterministic contract/browser regressions for the mechanisms after the manual demonstrations: nested boxless containers and direct text, ancestor preservation under map limits, a valid three-root adaptation, representative cross-field errors, unknown IDs, stale nodes, missing one property in one region, and mixed supported/unsupported description claims. Injecting known invalid output can verify recovery mechanics; it cannot identify the lost original Wikipedia combination or predict live-model recovery rates.

## Remaining uncertainties

- Natural-language intent still requires interpretation. Structural checks can expose omitted explicit regions; they cannot prove universal understanding of “the article” on arbitrary markup.
- The correct denominator for lazy-loaded or virtualized content needs an explicit extent policy. The current screenshot cannot certify content that has not been observed or inventoried.
- Browser geometry, visual scale, effective background, pseudo-elements, inherited styles, and dynamic page changes can complicate measurements. Unknown evidence should stay unknown instead of being counted as success or an automatic rollback reason.
- Fine-grained claim validation improves isolation of failure in the proposed design, but its real-world precision, usefulness, and latency remain unmeasured here.
- Provider outages and Wikipedia's color-restoration uncertainty remain separate open issues. This research does not resolve them.
- Source links to `main` and CSS editor drafts are mutable. The methods above were inspected on 2026-12-13; pin upstream revisions before copying implementation details.

## Primary sources inspected

1. [CSS Display Module Level 3, box generation][s1] — CSS/DOM semantics and accessibility implementation caveat; editor draft.
2. [CSSOM View, `getClientRects` and `checkVisibility`][s2] — box geometry and visibility definitions; editor draft.
3. [Playwright `packages/injected/src/domUtils.ts`][s3] — inspected descendant/text handling for `display:contents` in source.
4. [Mozilla Readability `Readability.js`][s4] — inspected ancestor promotion and sibling gathering in `_grabArticle`.
5. [Anthropic, Building effective agents][s5] — workflow decomposition, feedback, and simplicity/latency tradeoffs.
6. [Amazon Bedrock, Get validated JSON results from models][s6] — schema constraints, truncation, compilation, and grammar reuse.
7. [PydanticAI, Retries][s7] — documented correction/retry budgets.
8. [PydanticAI `_agent_graph.py`][s8] — inspected `consume_output_retry` and `_build_retry_node` implementation.
9. [Min et al., FActScore, EMNLP 2023][s9] — primary paper on atomic supported-fact evaluation, outside live UI automation.
10. [Playwright, Locators][s10] — current element resolution at use time.

[s1]: https://drafts.csswg.org/css-display/#box-generation
[s2]: https://drafts.csswg.org/cssom-view/#dom-element-getclientrects
[s3]: https://github.com/microsoft/playwright/blob/main/packages/injected/src/domUtils.ts#L153-L191
[s4]: https://github.com/mozilla/readability/blob/main/Readability.js#L1264-L1349
[s5]: https://www.anthropic.com/research/building-effective-agents
[s6]: https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html
[s7]: https://pydantic.dev/docs/ai/core-concepts/retries/#output-retries
[s8]: https://github.com/pydantic/pydantic-ai/blob/main/pydantic_ai_slim/pydantic_ai/_agent_graph.py#L5547-L5569
[s9]: https://aclanthology.org/2023.emnlp-main.741/
[s10]: https://playwright.dev/docs/locators#locating-elements
