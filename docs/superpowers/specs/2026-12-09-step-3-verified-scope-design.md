# Shared verified scope for Step 3

Approved on 9 December 2026. This extends the [request-aware capture design](2026-12-09-step-3-request-aware-capture-design.md) and addresses the findings from [Task 7](../../research/2026-12-09-robust-inspection-contracts.md). The [Step 3 implementation plan](../plans/2026-12-09-step-3-request-aware-capture.md#task-7-demonstrate-step-3-on-real-websites-and-record-evidence) tracks the remaining work.

## Goal

Give the Programmer, static checker, and Reviewer the same verified record of what the user wants changed on the observed page. Collect each needed fact once where possible, send each role the evidence it needs, and explain the first point of failure when a run cannot continue. The panel still starts the workflow with one Send and displays the checked proposal or a specific reason it could not be checked.

## Approaches considered

1. **Tighten replies in the current workflow.** Stricter reply validation and offline replay improve diagnosis with less rework. Separate interpretations of scope and redundant evidence selection would still be possible.
2. **Derive one verified scope and tighten replies.** Backend code verifies the Agent's proposed targets against Chrome's observation, separates change targets from evidence, and shares the resulting boundaries with all three consumers. This adds contract and workflow changes. It addresses the scope and capture gaps as well as reply failures. This is the selected approach.

## What the scope contains

| Entry | Meaning |
| --- | --- |
| Primary targets | Explicitly selected elements or region subtrees. These are where the requested accessibility change may be made. |
| Supporting layout | Explicitly selected areas that may receive changes needed for reflow. The plan states the layout purpose and the interactions to preserve. The Reviewer checks that the proposed changes serve that purpose. |
| Read-only evidence | Ancestors, neighboring areas, styles, related controls, and other observations needed to understand the change. Reading an area grants no permission to change it. |
| Outside or unverified scope | Known outside matches are grounds for revision. An unresolved match or inaccessible boundary requires more evidence or a clear unavailable result before the proposal can pass that check. |

For “make the Wikipedia article text larger,” the selected prose is the primary target. The sidebar can be measured and remain protected. If responsive reflow requires changing an explicitly identified grid container, the scope can permit that supporting layout change while preserving the sidebar's controls and content. An explicit element reference covers that element. An explicit region reference can cover its verified subtree. Use the narrower target when the user asks to change a particular control or part of a larger region.

The Agent describes the intended outcome and explicitly identifies the targets. For a group such as all buttons, it provides a CSS selector. Chrome resolves the selector on the live top document and the Agent service records the exact matches as one primary area. The inspection reads CSS or layout where useful and can ask for specific additional details. Regions unrelated to the selector need no individual classification. Selectors used to gather background evidence remain read-only. For a request that selects whole regions or identifies a particular element, the Agent can use the corresponding browser references. Supporting layout areas are explicit and justified by the requested change.

Store one scope in LangGraph state, bound to the request and its Chrome inspection. It carries the target list or region boundaries, supporting layout purposes, expected outcomes and coverage gaps. Freeze the boundaries once generation starts. The Programmer writes the adaptation for those targets, and Validation checks declared matches against the same scope. For a selector group, the declared writes must cover the verified set. The browser reports limits on what it can observe. An inspection superseded by navigation or another Send cannot supply evidence for the old request.

## LangGraph flow

1. **Plan and verify.** Validate the Agent's reply, establish the requested scope and identify the facts needed for the job. Use the existing context loop to resolve references that require further inspection before generation.
2. **Retrieve and assess evidence.** Chrome returns the requested HTML, CSS and relationships with coverage and version. Backend code accepts the exact pending batch and builds the scope and evidence record from accepted results.
3. **Generate.** The Programmer sees the verified scope plus selected evidence and returns a proposal with declared targets or asks for a missing fact.
4. **Check in parallel.** Static validation and the Reviewer receive the same scope and exact proposal. When a check asks for more evidence, LangGraph resumes that check using the retained proposal. A previous pass is reusable when the proposal, target bindings, scope and facts it depended on are still valid. A revision makes a new proposal under the same verified boundaries. The existing maximum of three generation attempts remains in effect.
5. **Return the result.** Show checked code, clarification, or a concrete reason the request could not be checked. Descriptions and one-time action suggestions still use the direct route. A description uses its coverage record and may use a compact outline. An action requires one fresh, verified target.

## Evidence and target checks

- **HTML.** Share accepted evidence across requirements when it demonstrates the requested facts. If an ancestor and a descendant are both requested, try the ancestor first when its markup is itself needed. Reuse it for the descendant only after correlated coverage proves the descendant requirement was met in the same observation. A pending cursor, omitted element, unsupported boundary or incomplete required fact keeps the narrower requirement open. Use the narrowest relevant region when only the descendant is needed.
- **CSS.** Track why a fact is needed. Ask for the relevant computed values and, when needed, layout bounds, source rules or state information. For example, recorded text size can satisfy a current-value requirement even with an unreadable sheet. A required focus rule or site text-size dependency still needs evidence of that rule or dependency. Report optional source gaps and block only when required evidence remains unavailable. Keep computed values, candidate rules and verified source separate in the role inputs.
- **Role inputs.** Both roles see the scope and gaps. The Programmer gets the facts needed to write the change. The Reviewer gets the actual proposal, the target observations, and independent evidence to assess the expected result and nearby effects. Either can request additional read-only facts. Static validation gets the selector results and corresponding membership decisions it needs. Keep failed or unavailable evidence visible through its status and limits.
- **Target declarations.** For a Step 3 adaptation, the Programmer identifies the existing elements it intends to change with selectors. Each declaration specifies its verified target or supporting area and expects either one match or a nonempty set. Static validation uses the completed, correlated live query for the entire match set. Check every match against that declared boundary. Use separate declarations for edits with different permissions. An empty or wrong-cardinality result or a confirmed outside match needs revision. An incomplete query or unknown membership needs evidence. Where the current result cannot assign ordinary matches to their owner regions, include each match's owner reference from the existing DOM map. General page observations and selectors used only as read anchors stay separate. These write-target declarations belong to the scoped proposal and Validation handoff. Existing `required_selectors` remain single-match preconditions for code that already uses them.

For example, the Programmer can declare that `.article-body p` must match a nonempty set inside the verified article region. Chrome supplies the match IDs. Backend code checks that each ID belongs to that region and passes the resulting facts to Validation. An extra match in the sidebar requires a revision even when all the article paragraphs matched correctly.

The static check verifies the declarations, and the Reviewer compares them with the actual code, including scoped stylesheet rules and edits inside event handlers. The Reviewer asks for a rewrite if the code can write to an undeclared existing element or the intended targets cannot be followed from the code. Attaching a tracked stylesheet in `head` or a tracked document listener can support a scoped change. The declarations cover the elements addressed by its rules or handler, and the Reviewer checks the attachment itself for broader effects on page behavior. Static selector checks alone cannot prove the effects of arbitrary JavaScript.

A checked proposal means both pre-execution checks passed. In Step 4 the browser must verify the actual rendered effects, including indirect effects from CSS inheritance or script execution, at relevant viewport widths and zoom. The preview checks site preferences, readability, page controls and keyboard behavior, and tracks primary and supporting changes together for undo.

## Replies and offline verification

Each model call uses Bedrock Structured Outputs with the supported JSON Schema derived from its local reply contract. Check the provider's completion reason, the role's strict JSON shape, and the reply's references and meaning as separate steps. Preserve the role, stage and first failing field path or reference category in local diagnostic output, with raw page content and private values excluded. Distinguish output-limit stops from invalid JSON, wrong field types, unknown or stale references, unavailable required facts and out-of-scope matches. Reuse existing request identity, exact-batch correlation and one-use continuations. [Bedrock Structured Outputs](https://docs.aws.amazon.com/bedrock/latest/userguide/structured-output.html)

Run the real local graph and Validation API against small sanitized browser and provider fixtures. Supply recorded or scripted replies at those boundaries through the same parsers used in live runs. Use freshly issued continuation IDs, compare operations and their options, and fail on unexpected calls. Check these cases before resuming live trials:

- A nested article reuses complete parent coverage, while partial parent evidence still requests the missing child context.
- Article prose matches a declared set. A selector including the sidebar fails. Reading the sidebar and reading a broad parent do not authorize writes to either area. A separate case verifies an explicitly approved supporting grid change.
- An unavailable optional stylesheet leaves known computed values usable. A missing required focus or preference dependency is reported specifically.
- The Programmer and both checks use the same scope. A Reviewer context request retains the proposal and attempt. Malformed, wrong-shaped, out-of-scope, and truncated responses produce distinct diagnostics. A whole-page description uses its recorded coverage.
- After local verification, Task 7 demonstrates the local and page-wide cases in Chrome on public sites and records actual role inputs, transferred bytes and results. Compare observed duplication, coverage and checks before claiming an improvement.

## Implementation boundaries

| File or area | Expected change |
| --- | --- |
| [`context_contracts.py`](../../../services/common/context_contracts.py) | Add the internal verified scope and target declarations, with typed role messages and bound validation payloads. |
| [`context_workflow.py`](../../../services/agent/context_workflow.py) and [Agent prompts](../../../services/agent/prompts.py) | Derive scope, resolve evidence requirements, select role inputs, and keep the same boundaries through context requests and revisions. |
| [DOM mapper](../../../extension/dom-map.js) | Return per-match owner references from the existing map when needed to verify membership in mixed selector results. |
| [Validation API](../../../services/validation/validation_api.py), [checks](../../../services/validation/checks.py), and [prompts](../../../services/validation/prompts.py) | Check declarations against live match evidence and give both checks the same scope. |
| [Bedrock client](../../../services/common/bedrock_client.py) and scoped reply parsers | Preserve distinct completion, format and reference diagnostics. |
| [Workflow tests](../../../tests/unit/test_context_outcomes.py) and [HTTP tests](../../../tests/http/test_context_exchange.py) | Replay the scope, evidence, correction and failure cases locally. |
| [Product spec](../../spec.md) and [Step 3 plan](../plans/2026-12-09-step-3-request-aware-capture.md) | Incorporate the agreed behavior and split implementation and verification into small steps after design review. |

The design uses the existing DOM and CSS maps and browser permissions. Applying code, preview, undo, saved changes and deployment belong to the later roadmap stages. Request sizes, token-counting access and library selection are deferred. Concrete helper names and serialization details are implementation choices provided they preserve the boundaries above.
