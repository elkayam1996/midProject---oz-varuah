# Step 3 Request-aware Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development, adapted to the project's guided-work rules. Use separate builders and reviewers. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One Send click obtains selected, versioned HTML/CSS evidence through the extension and returns a backend result in the panel.

**Architecture:** Chrome builds connected DOM and CSS indexes locally. The Agent plans scope, LangGraph requests and receives context over resumable HTTP exchanges, and the existing Programmer/Validation path operates on explicit evidence bundles. Page-wide work uses systematic batches with coverage tracking, while each model call receives only its selected input.

**Tech Stack:** Existing Chrome Manifest V3 JavaScript, DOM/CSSOM, Python, FastAPI, Pydantic, LangGraph, HTTPX, boto3 and Acorn. Optional library selection is deferred; do not install dependencies just to save or start this plan.

**Spec:** [Agreed capture design](../specs/2026-12-09-step-3-request-aware-capture-design.md), [approved verified scope design for Task 7](../specs/2026-12-09-step-3-verified-scope-design.md), [project spec](../../spec.md), and [seven-step roadmap](2026-12-08-part-2-minimum.md). This plan supersedes the older whole-snapshot capture task for this step only.

## Global Constraints

- "Code checks and a Reviewer model run in parallel; both must pass."
- "one initial attempt and two automatic corrections" per adaptation round. Context requests do not count as generated proposals.
- "Actions and descriptions bypass the Programmer and Validation API."
- "Never silently truncate or apply unchecked code." Selective evidence has explicit scope and coverage; it is never mislabeled as a complete snapshot.
- Preserve intact selected HTML and existing password/file-value redaction; separate downloads remain CSS-only.
- [Responsive accessibility](../../spec.md#6-functional-and-non-functional-requirements) is a core product requirement. Step 3 plans the requested targets and any supporting layout changes and gathers their evidence. Step 4 verifies that the applied preview adjusts as space changes and preserves access and working interactions.
- Stage 3 displays results. No executor, preview application, approval, undo, persisted adaptations, voice/control execution or deployment is part of this plan.
- Services remain local: Validation `8004`, Agent `8005`. Do not disturb unrelated services.
- Validate exchanged JSON and correlate replies with their request and document. The application has no fixed byte caps on snapshots, messages or generated code. Each Send issues one observation ID for its document, and ordinary edits to that document can occur while more evidence is read. Token-counting access and optional-library selection are deferred.
- Follow [guided-project-work](../../../.agents/skills/guided-project-work/SKILL.md): explain each small task; implement; demonstrate manually; add focused checks afterward; obtain an independent review; update observed status. Preserve unrelated work. No commit, merge or deployment is implied by saving this plan.

## Review Focus

1. Missing labels, external label references and collapsed panels remain discoverable; test with Task 2.
2. Shared CSS, root variables, inactive conditions and restricted sources are represented honestly; test with Task 3.
3. Navigation, replaced nodes, replayed replies and closed panels never resume the wrong work; test with Tasks 4 and 6.
4. Context gathering does not spend proposal attempts or lose the proposal being reviewed; test with Task 5.
5. For a request targeting a group across the page, Chrome resolves the group and obtains relevant details directly. Validate the proposal against those matches. Test this through the real panel and services, including “all buttons.make them 20% bigger” on Wikipedia.

## File boundaries

| File | Responsibility |
| --- | --- |
| `services/common/context_contracts.py` (new) | Strict page-map, inspection, evidence and continuation schemas. |
| `services/common/contracts.py` | Integrate scoped evidence and structured outcomes with existing request/result/proposal contracts. |
| `extension/dom-map.js` (new) | Local region/element indexing, references, relationships and versioned HTML inspection. |
| `extension/css-map.js` (new) | Stylesheet/rule indexing, dependency context and selected style evidence. |
| `extension/capture.js` | Own document/observation identity and expose the inspection facade. |
| `extension/background.js` | Inject inspection code, validate extension messages and perform permitted CSS retrieval. |
| `services/agent/context_workflow.py` (new) | Scope planning support, coverage assessment, pending context and per-call evidence selection. |
| `services/agent/agent_workflow.py` | Graph edges, checkpoint/resume integration, proposal state and generation attempts. |
| `services/agent/agent_api.py` | Start/continue/cancel exchanges with correlated responses. |
| `services/agent/prompts.py`, `services/validation/prompts.py` | Partial-context instructions and structured model outcomes. |
| `services/agent/validation_client.py`, `services/validation/validation_api.py`, `services/validation/checks.py` | Carry context requests and retain parallel static/Reviewer checks with honest selector scope. |
| `extension/panel.js`, `panel.html` | One-click request orchestration, progress, terminal results and explicit missing-context/clarification states. |
| `tests/unit/`, `tests/http/`, `tests/browser/`, `tests/fixtures/` | Focused checks added after each manual demonstration. Use existing tools or the standard library; discuss any new browser test dependency before adding it. |

The following signatures and names are planning interfaces. Task 1 records their complete JSON field definitions before dependent implementations. New start/continue messages are versioned separately from legacy full-snapshot requests so intermediate tasks do not silently break the existing demo.

## Task 1: Establish the shared context messages

**Files:** Create `services/common/context_contracts.py` and `examples/context_exchange.json`; modify `services/common/contracts.py`; test `tests/unit/test_context_contracts.py`.

**Interfaces:** Define `PageOverview`, `InspectionRequest`, `InspectionResult`, `EvidenceBundle`, `ScopePlan`, `StartInspectionRequest`, `ContinueInspectionRequest` and `InspectionReply`. Reuse the existing request/session identifiers and adaptation type. `InspectionReply` is discriminated by `status`: `need_context`, `needs_clarification`, or `complete`; failures use the existing error envelope. Inspection results distinguish complete, partial and unavailable evidence and carry continuation references when paged.

- [x] Define strict schemas with document/version identity, issued element/rule references, requested operations, covered/pending/unavailable regions, and backend-issued continuation identity. Specify operation fields for region listing, HTML inspection, style inspection, relationship lookup and read-only target resolution. Unknown operations/fields are rejected.
- [x] Define model-result unions: scope plan or clarification; Programmer proposal or context request; Reviewer pass, revision or context request. Transport identity and attempts come from backend code, not model output.
- [x] Demonstrate one complete example exchange using `examples/context_exchange.json`, including a missing-source response; confirm that it cannot imply applying code.
- [x] Add `test_valid_exchange`, `test_unknown_operation`, `test_partial_requires_coverage`, and `test_incompatible_status_fields`. Run `uv run python -m unittest discover -s tests/unit -p 'test_context_contracts.py' -v`; expect all checks to pass.
- [x] Review contracts and example before Task 2. Record this task's actual completion in the status table.

**Observed on 9 December 2026:** All seven example payloads validated locally; the missing stylesheet remained an explicit gap. The focused suite passed all 17 tests, and independent review approved the contracts after fixes for paging with gaps, stylesheet provenance/import ancestry, layout measurements and coverage consistency. The `context-v1` messages are defined in [context_contracts.py](../../../services/common/context_contracts.py), with a readable [example exchange](../../../examples/context_exchange.json). Existing request/response JSON schemas remain compatible. This was a schema demonstration, not a Chrome, HTTP or live-model run. Runtime issuance/replay checks and reference validation remain Task 4.

## Task 2: Build the DOM map and read-only HTML retrieval

**Files:** Create `extension/dom-map.js`, `tests/fixtures/context-page.html`; modify `extension/capture.js`, `extension/background.js` and `services/common/context_contracts.py`; test `tests/browser/dom-map.test.cjs` and `tests/unit/test_context_contracts.py`.

**Interfaces:** `buildDomMap(document: Document): DomIndex`; `DomIndex.overview(cursor?: string): PageOverview`; `DomIndex.inspect(request: InspectionRequest): InspectionResult`; `DomIndex.dispose(): void`. The capture facade exposes `overview()` and `inspect(request)` in the isolated world. Inspection code does not return live DOM objects across the extension boundary.

- [x] Index regions and elements with document-lifetime references. Show useful semantic areas and inferred groups in the first overview, with paged expansion and explicit pending coverage.
- [x] Implement selected HTML, relationship and target inspection. Preserve inline scripts and handlers in selected markup, redact protected password and file values, and report frame and shadow boundaries.
- [x] Add opt-in accessible-name evidence to relationship lookup. Report named, unnamed or unknown for the supported native control cases. Preserve label references and keep hidden or ambiguous results distinct from unnamed controls.
- [x] Bind inspection results to the active document and observation. Reject stale references after replacement and record relevant viewport and page state.
- [x] Demonstrate the fixture, Wikipedia, GOV.UK and GitHub in Chrome. Check the overview, selected HTML, generic grouping and the supported and unknown name cases.
- [x] Run focused mock DOM and Python protocol checks, then complete independent review.

**Observed on 9 December 2026:** Installed Chrome found the main region, expanded a child and returned version-matched selected HTML on Wikipedia's Accessibility article, the GOV.UK homepage and the public `microsoft/playwright` GitHub repository. The fixture exposed an inferred component group and distinguished image-alt, hidden-reference, unnamed and ambiguous CSS cases. Selected fixture HTML retained its script and handler and excluded the protected values. Fourteen mock DOM checks and eighteen Python contract checks passed. Independent review approved the Task 2 scope. Inspections ran locally in Chrome. CSS mapping and the panel's selective Send flow remain later tasks.

## Task 3: Add the CSS map and selected dependency evidence

**Files:** Create `extension/css-map.js` and `tests/fixtures/context-page.css`; connect the CSS map through `extension/capture.js`, `extension/dom-map.js` and `extension/background.js`; extend `services/common/context_contracts.py`, the shared fixture and focused tests.

**Interfaces:** `buildCssMap(document: Document): CssIndex`; `CssIndex.overview(cursor?: string): object`; `CssIndex.inspect(request: InspectionRequest, domIndex: DomIndex): Promise<InspectionResult>`; `CssIndex.dispose(): void`. All returned objects conform to Task 1 evidence schemas.

- [x] Index readable CSSOM sources, inline declarations and adopted stylesheets. Preserve references, ordering, priorities, import ancestry, conditions, layers and custom-property references. Reuse permitted CSS acquisition with explicit provenance and limits.
- [x] Retrieve computed values, candidate declarations and ancestor dependencies for selected targets. Return relevant declarations first, retain full rules by ID, and record unresolved selectors once per inspection. Preserve inactive rules and distinguish candidate evidence from computed values.
- [x] Demonstrate inherited typography, a root variable, `!important`, active and inactive media, scoped CSS, a shared rule and an unavailable stylesheet in the fixture. Verify live computed values on Wikipedia, GOV.UK and GitHub.
- [x] Check dependency references, rule order and conditions, stale observations, unavailable and permitted acquisition paths, and deduplication. Run the focused Node and Python checks.
- [x] Complete independent review and record the observed status.

**Observed on 9 December 2026:** Chrome confirmed the fixture's shared rule ID and full-rule lookup, inherited `system-ui`, the root color variable and important priority, active and inactive media branches, and `23px` from scoped CSS retained as unresolved rule evidence. Chrome denied access to a cross-origin stylesheet's rules but still reported the applied `1.5px` letter spacing. Selected font size, line height and color matched Chrome on Wikipedia, GOV.UK and GitHub. The final GitHub probe returned 146,072 bytes, compared with 731,479 bytes on the initial three-property probe. These are local observations. Twenty-four Node browser and worker mock checks and nineteen Python checks passed, and independent review approved the task. Task 4 begins the LangGraph and API exchange.

## Task 4: Introduce the context-gathering LangGraph loop

**Files:** Create `services/agent/context_workflow.py`; connect it through `services/agent/agent_api.py`, `services/agent/prompts.py` and `services/common/context_contracts.py`; test `tests/unit/test_context_workflow.py` and `tests/http/test_context_exchange.py`.

**Interfaces:** `route_and_plan(state) -> dict`, `assess_context(state) -> dict`, `request_context(state) -> dict`, `select_role_evidence(state, role) -> EvidenceBundle | None`. `POST /inspection-requests` starts a run; `POST /inspection-requests/{request_id}/context` resumes it. `DELETE /inspection-requests/{request_id}?session_id=...` cancels only the matching session's pending work. Start/continue return an `InspectionReply` or a structured error. `context_ready` identifies the next stage, and `context_unavailable` explains missing required evidence. `/requests` retains the original full-snapshot workflow while the panel migrates.

- [x] Checkpoint the scope plan, evidence references, coverage, pending batch and next stage in a session-scoped LangGraph run. Use a dedicated interrupt node and expire local checkpoints with a clear restart response.
- [x] For responsive layout, record the primary targets, supporting areas and interactions to preserve. Retrieve relevant HTML, computed styles and geometry, and report any missing required evidence.
- [x] Validate the request, session, document, observation version, issued operations and evidence targets. Consume a continuation once and reject stale, duplicate and mismatched replies.
- [x] Collect whole-page evidence progressively and keep each batch selectable. Build a scoped handoff, including one default batch for a global plan without explicit targets. Retrieve full CSS only when selected declarations are insufficient or the plan requires the source.
- [x] Handle cancellation, expiry, repeated unproductive requests and required evidence gaps. Return an explicit clarification when the goal or target is ambiguous.
- [x] Demonstrate start, pause and resume over loopback HTTP and exchange live fixture data from Chrome. Exercise stale replies and cancellation, and verify the planner runs once per fixture request.
- [x] Run graph, contract, HTTP and existing browser mock tests, including article-only and supporting-sidebar cases.
- [x] Complete independent review and record the observed status.

**Observed on 9 December 2026:** A real local API and LangGraph run paused for article evidence and resumed to `context_ready`. An installed Chrome fixture demonstration used a stand-in planner to exchange article and sidebar HTML/CSS when the layout needed both. A separate article-only request left the sidebar outside its scope and was cancelled. The whole-page run used 12 region listings and four HTML requests and reported unavailable scopes. The final revision passed the loopback stale, wrong-batch, replay, cancellation and whole-page checks, 43 Python unit checks, nine HTTP checks and 24 browser mocks. Independent review approved the final changes. Live Bedrock planning for the new routes, selective generation and the panel's Send flow are later integration checks.

## Task 5: Integrate context-aware generation and Validation

**Files:** Modify the Agent API, workflow, scoped prompts and Validation HTTP client in `services/agent/`, the Validation API, checks and Reviewer prompt in `services/validation/`, and shared messages in `services/common/context_contracts.py`. Verify the new paths in `tests/unit/test_context_outcomes.py`.

**Interfaces:** The Programmer returns the Task 1 proposal/context union. The Agent calls `POST /validate-context` and checks that the independent static and Reviewer outcomes match the request, observation, proposal version and attempt. `resume_stage` returns evidence to the requesting stage. The Agent derives proposal metadata.

- [x] Teach all roles to distinguish inspected, pending and unavailable evidence. Retain the Agent, Programmer and Reviewer roles.
- [x] Pass the primary scope, supporting layout scope and preserved interactions to the Programmer and Reviewer. Check proposed scope and responsive behavior from the code and evidence. Verify rendered layout and interactions during the browser preview in Step 4.
- [x] Increment the proposal attempt for code-generation attempts. Retain the attempt number for valid context requests. Preserve the three-attempt correction limit and bounded handling of malformed outputs.
- [x] Keep initial static checks and Reviewer work parallel. Retain the exact proposal and completed checks across evidence exchanges. Send confirmed failures back for correction even when another check needs more evidence.
- [x] Use read-only selector results from the observed top-level light DOM. Mark unresolved selector evidence explicitly. Leave execution for Step 4.
- [x] Demonstrate same-proposal review after an evidence request, a successful correction, and the third failed proposal ending the round.
- [x] Verify attempt accounting, proposal and check retention, concurrency, required selector evidence, scoped layout, correlation and malformed outputs.
- [x] Complete independent review and record the observed status.

**Observed on 9 December 2026.** Two temporary local services exchanged actual HTTP requests using LangGraph, Acorn and deterministic model responses. A Reviewer CSS request resumed the same proposal and attempt with its passing static check retained. A Programmer context request also kept attempt one. A revision passed on attempt two and three failed proposals stopped with a structured error. An inspected sidebar outside the plan required correction. A separate responsive plan passed with both the article and sidebar in scope. The final implementation passed 62 Python unit checks, including 19 for Task 5, nine HTTP checks and 24 browser mocks. Independent review approved the corrections and verified the legacy routes. Live Bedrock on the selective routes and the Chrome Send flow remain for the integrated verification.

## Task 6: Connect the panel's single Send action

**Files:** The panel, background and capture paths are in `extension/`. The direct replies use `services/agent/agent_api.py`, `context_workflow.py` and `prompts.py`. Focused checks are in `tests/browser/context-panel.test.cjs` and `tests/http/test_context_exchange.py`.

**Interfaces:** `startInspection(text: string): Promise<void>`, `continueInspection(reply: InspectionReply): Promise<void>`, `cancelInspection(): Promise<void>`. The panel drives start/inspect/continue exchanges using Task 4 endpoints and Task 1 schemas, and displays only terminal results matching its active session and document.

- [x] Send the compact overview after consent and handle validated `need_context` replies automatically. Show when Chrome maps the page, collects detail and waits for the Agent.
- [x] Display clarification, unavailable evidence, checked code, action suggestions and descriptions as text. Whole-page descriptions use an outline and selected details. Action suggestions require a unique live match within scope.
- [x] Preserve drafts through interruption. Revoke the old request on navigation, replacement and panel closure. Release the corresponding backend work by cancellation or expiry.
- [x] Demonstrate a one-click exchange with the local services, replacement, navigation and closure. Verify the article's styles and suggested control remain untouched.
- [x] Verify consent, automatic exchanges, mismatched replies, cancellation, stale results and direct reply scope.
- [x] Complete independent review and record the observed status.

**Observed on 9 December 2026.** A native Chrome for Testing side panel with the two local APIs and stand-in model responses sent an overview, selected article HTML, computed font size and live selector evidence after one Send. The panel displayed checked code and the article remained 16px. Clarification, local and whole-page descriptions, and action suggestions appeared. A sidebar suggestion outside the requested scope returned unavailable. Replacement, navigation and panel closure cancelled old requests, and reopening restored the draft. The final checks passed 40 browser mocks, 62 Python unit checks and 20 HTTP checks. Independent review approved the final changes. Task 7 covers the public-site and live Bedrock verification.

**Session consent.** The first request to an origin uses **Allow and send** and explains what is shared with Amazon Bedrock. Later requests to that origin use **Send** for the rest of the Chrome session. A native side panel verified the first approval, a checked adaptation, repeated requests, same-origin navigation and reopening, separate approval for a second origin, and a fresh prompt after Chrome restarted. Opening the panel and typing caused no uploads. An automated check verified that a delayed approval stays with its original site when the displayed page changes. All 50 browser checks passed after this refinement.

## Task 7: Demonstrate step 3 on real websites and record evidence

**Observed on 9 December 2026.** The native panel reached live Bedrock from Wikipedia and W3C WAI. The [demo record](../../demo.md) captures browser exchanges, model input sizes, Reviewer findings and failure outcomes. The user approved the [shared verified scope design](../specs/2026-12-09-step-3-verified-scope-design.md). Complete the local tasks below before the next live runs.

**Review focus.** An ordinary selector can match both an article and a sidebar (7.1 and 7.4). A broad HTML lookup can expose an element outside the requested changes (7.2). A descendant may be absent from a partial parent fragment (7.3). A response can be truncated while its text looks complete (7.5). A page-wide request can have an unverified required region after all accessible listings were read (7.2 and 7.5).

### 7.1 Record the owning region of each selector match

**Files:** `extension/dom-map.js` returns the ownership references. `services/common/context_contracts.py` validates the updated result. `tests/browser/dom-map.test.cjs` and `tests/unit/test_context_contracts.py` check both boundaries.

**Interface:** Add optional `TargetEvidence.owner_region_ids: dict[ElementRef, RegionRef] | None`. Chrome sends a mapping for every match of `resolve_target`, including `{}` for a complete empty match. When present, the keys match `element_ids` exactly and every owner appears in the same result's `coverage.covered`. Older evidence without the mapping still parses.

- [x] In `inspect(request)` build the mapping from the existing `owners` and `elementId` functions during the read-only selector query. Validate it inside `TargetEvidence` and its enclosing `InspectionResult`.
- [x] In Chrome on `tests/fixtures/context-page.html`, inspect `#fixture-article > p, #fixture-style-aside > #open-shadow` with `resolve_target`. Observe two IDs with distinct owners from the same document version. Inspect `#fixture-nonexistent` and verify the empty mapping. Reading the host element supplies no shadow-tree content.
- [x] Add `mock selector results preserve each match's owner` and `test_target_owners_match_evidence_and_coverage`. Assert distinct owners, acceptance of legacy evidence, and rejection of an extra element key, a missing key or an uncovered owner. Run `node --test tests/browser/dom-map.test.cjs` and the focused `test_context_contracts.py` unittest suite.

**Observed on 9 December 2026.** Chrome for Testing 159 returned two match IDs with distinct owning regions in the same observation. The missing selector and the attempted shadow descendant query each returned an empty match list and owner map. Invalid syntax returned unavailable. The Python contract accepted all six recorded browser results. All 15 focused DOM tests and 20 contract tests passed. Independent spec and code review approved the change.

### 7.2 Derive one verified scope before generation

**Files:** `services/common/context_contracts.py`, `services/agent/context_workflow.py`, `services/agent/prompts.py`, `services/validation/validation_api.py`, `services/validation/checks.py`, `tests/unit/test_context_outcomes.py` and `tests/http/test_context_exchange.py`.

**Interfaces:** Add `VerifiedScope` to the adaptation graph state and to `ScopedPageContext`. Bind it to `InspectionIdentity`, with a list of validated `ScopeArea` entries and expected outcomes. Each area has an `area_id` issued by the backend, a `primary` or `supporting_layout` role, one element or region reference and, for layout, its purpose and interactions to preserve. Keep coverage on the scoped page. Add `ScopePlan.excluded_regions` as a list of `{region_id, reason}` for explicit exclusions on page-wide adaptations. Define `_verify_scope(state: ContextState) -> VerifiedScope` as a handoff after required planning evidence has been assessed.

- [x] Use the Agent's explicit regions, elements and layout entries, verified against same-observation evidence. Remove adaptation fallbacks in `_scope_membership` that turn HTML or `resolve_target` context lookups into authorization. Keep direct action and description routing. Compute static membership from the same scope object the Programmer and Reviewer receive.
- [x] When the first plan needs discovery, list or look up read-only evidence and let the Agent refine its plan against issued references before generation. For page-wide adaptations, enumerate relevant regions via the existing listings and require each candidate to be included, covered by a verified subtree, or explicitly excluded with a reason in the plan. Resolve overlapping permissions before freezing scope. A potentially relevant area with missing required evidence stops the original whole-page request. A read request or revision after generation starts keeps scope fixed.
- [x] With stand-in model replies, demonstrate one scope for an article request across the Programmer and both checks. Inspect the sidebar and show it remains outside scope. Repeat with a named grid container allowed for supporting reflow. Show a known unverified relevant region blocking a whole-page adaptation.
- [x] Add scope authority, shared scope, stale observation and page-wide coverage regressions. Update the fixture that used an implicit target to refine the plan explicitly. Check relevant outcomes through the real graph and Validation API and obtain independent review.

**Observed by 10 December 2026.** Local runs showed the same scope at all handoffs, a sidebar lookup that granted no write access, a permitted exact grid change, and required missing page-wide evidence blocking generation. Independent review verified the follow-up cases for content directly under `body`, exact-element permission, and unresolved overlapping boundaries. The focused scope regressions passed.

### 7.3 Collect only the evidence needed for that scope

**Files:** `services/agent/context_workflow.py`, `services/common/context_contracts.py`, Agent and Reviewer prompts, and the focused workflow and HTTP tests.

**Interfaces:** Keep `InspectionRequest` and `InspectionResult` for browser transport. Associate each planned inspection with the fact it must establish in graph state. Use `InspectStyles.properties` for computed values, `include_layout` for bounds and issued `rule_ids` for full source rules. Use the correlated region and element coverage to satisfy HTML requirements. `_scoped_page(state, role, ...)` constructs each role's view using `select_role_evidence(state, role, ...)` and the verified scope.

- [x] Hold the narrower HTML request while an already-required ancestor is pending. If accepted evidence proves the child's required markup and element coverage, reuse it. If the child is missing or its required coverage is incomplete, issue the narrower request. Never substitute a large ancestor when only the child is needed.
- [x] Check style requirements by property, bounds or exact rule ID. Keep stylesheet and candidate-rule gaps visible alongside usable values. Replace the blanket `requires_complete_style_sources` gate with checks for the specific required evidence. If a requested dependency is essential, ask for specific rule or state evidence and report which fact is missing if it remains unavailable.
- [x] Build each role's starting view independently. Give the Reviewer the verified scope, code, coverage and observations needed to check it. Preserve specific on-demand lookups. Use the existing compact outline for a page-wide description and keep detailed fragments selective.
- [x] Demonstrate an article and nested section with one HTML transfer, then a partial ancestor that leads to a child lookup. With the same stylesheet unavailable in both cases, show that a known computed value satisfies one request and a missing required fact blocks another.
- [x] Add regressions for verified parent coverage, nested recovery, required computed values and full CSS rules, independent Reviewer input, and reuse of requested cached evidence. Test that unrelated cached style results stay out of the narrower view and that unsupported boundaries remain unavailable. Run focused workflow and HTTP suites and obtain independent review.

**Observed on 10 December 2026.** Local replays proved parent reuse, recovery with narrower evidence, independent role views and an outline-only page description. Independent review verified the nested recovery and cache selection cases. The W3C WAI live description used 104 listings and zero HTML inspections.

### 7.4 Verify every declared write match

**Files:** `services/common/context_contracts.py`, `services/agent/context_workflow.py`, `services/agent/agent_workflow.py`, `services/agent/prompts.py`, `services/agent/validation_client.py`, `services/validation/validation_api.py`, `services/validation/checks.py`, `services/validation/prompts.py`, `tests/unit/test_context_outcomes.py` and `examples/context_exchange.json`.

**Interfaces:** Add typed `WriteTarget` entries in the scoped Programmer reply with `selector`, `area_id` and `cardinality` of `one` or `nonempty_set`. Carry declarations and membership decisions for matched elements in `ScopedValidationRequest`, bound to the existing attempt and code version. Keep `Adaptation.required_selectors` as existing single-match preconditions. The scope and the declaration bindings have separate jobs.

- [x] Validate that each declaration names an issued area. Reuse or request the exact live `ResolveTarget` operation, then resolve each match against the named area. Use exact IDs for element scopes and verified ownership or correlated markup for subtree scopes. Static validation requires the full set and checks cardinality, outside matches, and unknown membership separately. Known outside matches require revision. Missing required facts yield context work or an unavailable result.
- [x] Give the Reviewer the declaration bindings with the exact code and shared scope. The prompt checks declared writes against existing-node edits, stylesheet rules and event handlers, as well as supporting layout purpose and preserved interactions. Keep parallel checking. During context resume, retain the code and attempt, and reuse only checks whose inputs and relevant bindings are still valid.
- [x] Demonstrate a set of article paragraphs passing, the same selector additionally matching the sidebar and requiring revision, and a supporting grid change passing under its own area. Show a request for evidence during review resuming the same proposal and attempt.
- [x] Add `test_declared_set_checks_every_live_match`, `test_declared_area_cannot_be_replaced_by_another_allowed_area`, and `test_context_resume_keeps_proposal_and_scope`. Assert that a known outside match fails, unknown membership cannot pass, the supporting layout cannot be used as a primary target, and requesting more evidence uses the same proposal and attempt. Run focused workflow and contract suites and obtain independent review.

**Observed on 10 December 2026.** Local Validation passed the allowed article set, rejected a mixed article/sidebar set and accepted the narrower correction. Additional regressions covered exact supporting areas, unknown and conflicting matches, and a unique sidebar read precondition paired with a separate authorized article write. Review approved both the task and the integrated handoffs.

### 7.5 Diagnose replies and replay the workflow offline

**Files:** `services/common/bedrock_client.py`, scoped parsers in `services/agent/context_workflow.py` and `services/agent/agent_workflow.py`, `services/validation/validation_api.py`, `tests/unit/test_context_outcomes.py`, `tests/http/test_context_exchange.py` and `docs/demo.md`.

**Interface:** Preserve `InvalidModelOutput` for caller compatibility. Give it a diagnostic reason (`output_limit`, `invalid_json`, `invalid_shape`, `invalid_reference`, or another explicit provider stop), plus stage and a sanitized field path where present. Required browser evidence and out-of-scope writes retain their separate workflow outcomes. Exclude raw response strings and private page values from new diagnostic logs.

- [x] Require Bedrock Structured Outputs for each model decision, including direct descriptions. Use Bedrock's completion reason before parsing. Distinguish Pydantic JSON parse errors from typed-field errors, then check references in the workflow. Keep the panel's typed response. A provider stop at the output limit cannot complete that route.
- [x] Script sanitized browser and provider replies at the existing test seams. Run through the real graph and Validation API, matching exact issued operations and substituting each newly issued continuation. Capture only test inputs, selected evidence, checks and the first divergence from expectation. Reject unexpected operations. Demonstrate the local and whole-page flows offline before adding the regressions.
- [x] Add `test_replay_distinguishes_provider_and_contract_failures` using an output-limit stop, malformed JSON, a wrong field type and an unknown reference. Include a successful description from a multi-region outline, an unverified page-wide adaptation and an outside adjustment. Verify that a `need_context` reply does not consume a proposal attempt, the third failed proposal ends the round, and a reused continuation cannot resume it. Obtain independent review and record the observed results in [the demo record](../../demo.md#10-december-2026). Task 7.6 reruns all three suites after the final changes.

### 7.6 Repeat the real-site acceptance demonstration

**Files:** Update `docs/demo.md` with observations, then update progress in this plan and the seven-step roadmap.

- [x] With the installed extension and local services, demonstrate a local request on Wikipedia: overview, selected article HTML/CSS, context exchange and returned result. Record actual success or errors, not an expected outcome.
- [x] Demonstrate a whole-page description on W3C WAI. Show the observed outline, coverage across the relevant batches and the returned description. Record unsupported regions and observed results for this site.
- [x] Inspect the actual exchanged payloads and role inputs in local development without exposing secrets or private user content. Record sizes, duplication, retrieval rounds and selected coverage as observations, not universal savings claims. No token-counting permission change is required for this inspection milestone.
- [x] Run the browser, Python unit and Python HTTP suites after the final changes. Require zero failures and retain separate real-browser evidence.
- [x] Complete independent final review, leave the isolated extension and services usable and provide [self-test instructions](../../demo.md#verification-and-self-test). Stop before Step 4.

**Observed on 10 December 2026.** The native panel displayed **Validated adaptation received** on Wikipedia after the first proposal passed both checks. The W3C WAI live Agent returned a whole-page description with 104 region listings and zero HTML inspections. The [demo record](../../demo.md#10-december-2026) records the actual data, earlier failures and input size that remains large for the Programmer. All 51 browser assertions, 85 unit tests and 22 HTTP tests passed.

### 7.7 Add named examples and role-and-name lookup

**Files.** `extension/dom-map.js` chooses the examples and looks up live elements. `extension/panel.js` accepts the new read-only request. `services/common/context_contracts.py` defines its request and evidence. `services/agent/context_workflow.py` and `services/agent/prompts.py` let the Agent use the evidence to select an explicit adaptation target.

- [x] Display up to one named heading and control per overview region using the [selection rule](../../research/2026-12-10-dom-mapper-agent-landscape.md#what-to-improve-first). Keep element IDs, roles and names tied to live nodes.
- [x] Handle `find_by_role` across the browser and backend. Return all matching element IDs and their owners. Use that evidence to select explicit targets, gather selected styles and validate the Programmer's DOM selectors through the existing path.
- [x] Demonstrate named controls and exact lookup in Chrome. Check both the lookup-to-adaptation path and the existing selector path in the regression suites. See the [demo record](../../demo.md#named-controls-in-the-overview-and-lookup).

## Status

**Review fixes verified on 10 December 2026.** CSS inspection now reads current rules within the same Send, including after pending stylesheet downloads. Existing rule references stay tied to their underlying CSSOM objects; removed rules return unavailable. Mixed regional context requests skip already supplied evidence and collect new evidence without replacing the proposal or consuming another attempt. Local demonstrations and regressions verified both fixes. The final suites passed 102 Python unit tests, 22 HTTP tests and 69 browser-mock checks. Replaying the new regressions against the previous implementations reproduced the failures. Independent review found no blocking issues. These fixes were checked locally with browser API mocks and stand-in model replies; live Chrome and Bedrock were not rerun.

**Known review limitations.** When the same constructed stylesheet is adopted more than once, removing an occurrence can invalidate the surviving occurrence's earlier reference; a fresh inspection read still reports the correct rule and source order. CSS reads now walk the current stylesheet tree and retain encountered CSSOM objects until the next inspection or disposal. Performance and memory use on large, frequently rewritten stylesheets have not been measured. Step 4 has started with the [first apply-and-undo piece](2026-12-10-step-4-apply-undo.md).

| Task | Status |
| --- | --- |
| 1. Shared context messages | Complete: example validated, 17 focused tests passed, independent review approved |
| 2. DOM map | Complete. Read-only retrieval demonstrated on the local fixture and three public sites. |
| 3. CSS map | Complete. Selected styles verified in Chrome on the fixture and three public websites. |
| 4. Context graph and API | Complete. Local pause/resume, evidence correlation and cancellation verified with a fixture planner. |
| 5. Programmer/Validation integration | Complete. Two local HTTP services verified scoped proposals, context resume, corrections and exhaustion with stand-in model responses. |
| 6. Panel orchestration | Complete. One-click exchanges, direct replies and cancellation verified in Chrome with local services and stand-in model responses. |
| 7. Real-site demonstration | Complete. Local scope, evidence and replay cases passed independent review. The native Wikipedia panel returned checked code, and the W3C WAI request returned a whole-page description with observed coverage. |

## Deferred work

Token-counting authorization, retrieval-budget tuning and optional libraries are deferred by the user. Stage-4 execution, previews, applied-change verification, approval, feedback and undo are outside this plan. The main roadmap tracks Langfuse and the other course requirements.
