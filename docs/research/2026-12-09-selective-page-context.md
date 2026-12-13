# Request-aware page context for accessibility adaptations

Research date: 2026-12-09. Research and options for discussion only; this is not an approved capture design. No product code, dependencies, paid inference, or browser permissions were changed.

## Finding

Selective context is a practical direction, but there is no general method demonstrated here that always identifies everything needed for an arbitrary accessibility request. The recommended approach for discussion is **a compact map of the whole captured page, followed by selected DOM/CSS details, with explicit retrieval of more context when needed**. Global requests need systematic coverage of relevant elements across the page, not only the highest-ranked matches.

Keep two decisions separate: what the extension can inspect locally, and what it sends to each model call. Inspecting the whole available DOM locally does not require sending its complete serialization to the model. Conversely, sending a small fragment does not establish that omitted material is irrelevant. These are design conclusions, not benchmark results.

## Four practical approaches

| Approach | What the model receives | Useful for | Main limitation |
| --- | --- | --- | --- |
| Compact semantic page map | Regions, headings, forms, controls, concise text, relationships, counts, states, and element references | Finding the relevant area; interpreting the request in page context | A map alone omits details needed to write reliable adaptations; malformed or missing semantics can hide important targets |
| Request-selected subtrees and CSS | Selected component markup, surrounding structure, referenced elements, relevant resolved styles and available source rules | A particular form, menu, article, or control | Selection can miss dependencies outside the subtree and unrelated-looking elements affected by shared CSS |
| Hierarchical or chunked traversal | Page map, then complete relevant regions in manageable batches, with a coverage ledger | “All forms,” page-wide reading improvements, large repeated sections | More calls; duplicated dependencies; cross-region consistency must be reconciled |
| Progressive context retrieval | Initial map plus read-only requests for element details, relationships, styles, or further regions | Ambiguous requests and pages where needed context becomes clear during analysis | Additional protocol and round trips; the model can still stop too early |

These are composable options. Begin with the first and second; use the third for broad scope and the fourth to recover missing detail. A full-context fallback remains useful when it fits and is permitted. Do not silently cut a page at a character boundary and describe it as complete.

## Primary-source evidence

Playwright ARIA snapshots encode accessible hierarchy, roles, names, states, and text, including locator-scoped snapshots. They illustrate compact semantic context, not complete DOM/CSS evidence. A content-script DOM map is not automatically a faithful native accessibility tree. [Playwright](https://playwright.dev/docs/aria-snapshots).

Browser Use combines DOM, accessibility, and enhanced snapshot information; its interaction detector considers tags, roles, attributes, listeners, and cursor information. Stagehand accepts an instruction and returns structured action descriptions/selectors. These are examples of structured discovery, not guarantees for arbitrary accessibility transformations or reasons to add these dependencies. [Browser Use service](https://github.com/browser-use/browser-use/blob/main/browser_use/dom/service.py), [interaction detector](https://github.com/browser-use/browser-use/blob/main/browser_use/dom/serializer/clickable_elements.py), [Stagehand observe](https://docs.stagehand.dev/v4/basics/observe).

Prune4Web delegates task-aware DOM filtering to generated programs; its reported 25–50× reduction concerns grounding candidates in its own system. Another study reports speedups while retaining 84%/89% of baseline success on two benchmarks. These relative retention rates demonstrate a tradeoff, not lossless selection. Neither result predicts this project's savings. The authors' abstracts/version metadata were checked; experiments were not reproduced. [Prune4Web](https://arxiv.org/abs/2511.21398), [Observation Reduction v2](https://arxiv.org/abs/2605.29397v2).

## Proposed division of work

1. **Local code indexes the document:** regions, controls, safe text, attributes, current states, relationships, stable references, and retrievable original detail. Keep unnamed controls: missing semantics may be the problem.
2. **The model interprets the request against the map:** local/global scope, likely targets, needed style information, and uncertainties. Local code can enumerate structural categories such as all controls.
3. **Local code retrieves evidence:** selected subtrees, dependency nodes, styles, and further regions. Preserve counts and unavailable regions in a coverage record.
4. **Generation/review can request more context:** do not force code from insufficient evidence.

Sending full HTML to another model just to select fragments still pays the initial full-context cost. Keyword-only selection cannot reliably interpret arbitrary requests. “Improve the checkout form” can focus on one component; “improve every form” requires enumerating all captured forms and reconciling changes across them.

## Details a subtree must not accidentally lose

**Relationships and hidden content.** Accessible names and descriptions can depend on nodes elsewhere in the document, including hidden nodes explicitly referenced by `aria-labelledby` or `aria-describedby`. Off-screen content is not automatically hidden from accessibility APIs. Keep relationship targets, associated labels, form ownership, controlled panels, and relevant error/help text. Inventory collapsed menus and dialogs even if their detailed content is fetched only when relevant. [W3C Accessible Name and Description Computation](https://www.w3.org/TR/accname-1.2/).

**CSS values versus CSS causes.** `getComputedStyle()` exposes resolved values for the current element and can inspect pseudo-elements. Values reflect the current state, including a point in an animation; visited-link values can be deliberately obscured. It does not supply the full author-rule history or all future hover, focus, expanded, or viewport states. Copy the needed values into a snapshot rather than keeping a live style object. [MDN getComputedStyle](https://developer.mozilla.org/en-US/docs/Web/API/Window/getComputedStyle).

**CSS dependencies.** Preserve relevant ancestors, ordering, conditions, layers, and importance: these affect the winning declaration. Custom properties may be inherited or depend on other variables. A resolved color does not identify which root variable to change. Record viewport and conditions; inactive media/container rules and pseudo-states may become relevant later. [W3C Cascade](https://www.w3.org/TR/css-cascade-5/), [W3C Custom Properties](https://www.w3.org/TR/css-variables-1/).

**Matched rules are an optional capability, not a free DOM primitive.** CSSOM rule access can throw `SecurityError` for sheets that are not origin-clean. The current extension already has a source-fetch path for otherwise inaccessible linked CSS; fetching source does not itself reproduce the browser's complete matching and cascade logic. [W3C CSSOM](https://www.w3.org/TR/cssom/). Chrome DevTools Protocol exposes matched-style and pseudo-state methods, but using it through the extension requires the `debugger` permission and attachment, with a browser warning bar. That is a separate design decision, not required for an initial DOM map plus selected computed styles. Native accessibility inspection through the protocol likewise should not be implied to be available from ordinary content-script DOM traversal. [CDP CSS methods](https://chromedevtools.github.io/devtools-protocol/tot/CSS/), [Chrome debugger API](https://developer.chrome.com/docs/extensions/reference/api/debugger).

**Coverage boundaries.** The current capture handles the top document; copying `document.documentElement` does not make iframe documents or shadow-tree internals part of that HTML. Any future map must identify unsupported or inaccessible regions instead of silently counting them as covered. HTML/CSS evidence also does not establish existing JavaScript keyboard behavior: that needs functional observation and, if necessary and separately agreed, further behavior/code context.

## Identity and changing pages

Existing [capture.js](../../extension/capture.js) maintains document/page identity. Selective retrieval additionally needs stable element references and a version on every fragment. Replaced nodes must not inherit old references silently. Refresh stale evidence before generation/application. Record relevant viewport, focus, hover, and animation state: DOM revisions alone do not describe every visual change.

## Keep the stage boundary small

For **stage 3**, a manageable first proposal is a semantic map and selected evidence bundle with a coverage field, leaving the established Agent → Programmer → static checks and Reviewer sequence recognizable. Requesting more evidence can initially be a structured response handled by the orchestrator; it does not require a new fleet of agents, vector database, or an unrestricted browser agent. If the bundle is built from a retained full snapshot on the server, it saves model tokens but not extension upload bytes. Building it in the extension can also reduce upload, but requires an extension/backend retrieval protocol.

The current [Agent and Programmer prompts](../../services/agent/prompts.py) and [Reviewer prompt](../../services/validation/prompts.py) describe full page data. They would need explicit partial-context instructions before accepting fragments. Current server selector checks parse supplied HTML; checking a selector against a fragment establishes only what matches that fragment. It cannot prove uniqueness or presence across the whole live page. Retaining a separate complete structural index or full snapshot can support broader static checks, but still does not replace live checks.

For **stage 4**, apply only against the intended current document, validate actual target resolution, observe rendered outcomes, and exercise relevant interactions and states. For example, confirm that a focus change works and that enlarged text is not clipped. A screenshot, a syntax check, a selector match, or another LLM's approval individually cannot prove the user's entire request is satisfied. W3C explicitly states that automated tools cannot check all accessibility aspects and require human judgment. [W3C evaluation-tool limitations](https://www.w3.org/WAI/test-evaluate/tools/selecting/).

## Validation still needed

Compare full and selected context on a declared site/request sample: tokens, total latency, retrieval rounds, missed relevant elements, actual adaptation success, and regressions. Include local/global tasks, repeated components, hidden panels, rerenders, and restricted styles. Capture coverage and successful adaptation are separate measures.

Unfinished: no implementation, benchmark, measured savings, or defensible “most sites” percentage. Next is design agreement on a small prototype, not adoption of this note as an approved architecture.
