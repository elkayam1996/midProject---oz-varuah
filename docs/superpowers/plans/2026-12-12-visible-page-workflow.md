# Visible Page Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task **only after the user explicitly gives the start cue**. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Identify the user's requested target from the rendered screen, inspect its implementation, and produce a checked description, action or reversible adaptation with specific recovery.

**Architecture:** The extension sends one screenshot plus a visible-element map with the initial request. The Agent selects observed IDs; the browser binds those exact elements before selective DOM/CSS inspection feeds the existing Programmer/Validation path. Descriptions use checked screen facts, while previews retain measurement, restoration and Undo.

**Model assignment — user update, 12 December 2026:** Agent `us.anthropic.claude-sonnet-5-5`; Programmer `us.anthropic.claude-haiku-5-5`; Reviewer `us.anthropic.claude-sonnet-5-5`. Use these roles for live verification and preserve the three-role architecture.

**Tech Stack:** Existing Manifest V3 JavaScript extension, Python/Pydantic/FastAPI/LangGraph, boto3 Bedrock Converse, unittest, Node tests and native Chrome. No new runtime dependency is planned.

**Spec:** [Visible-page architecture](../specs/2026-12-12-visible-page-architecture.md)

**Execution status:** Complete locally, 13 December 2026. Tasks 1–6, cleanup, one fresh independent review and its fixes are finished. The final gate passed 329 checks with no skips. Two final repeats covered 36 trials across 14 real websites; 14/18 ordinary focus/enlargement attempts completed. See the [verification report and remaining limits](../../research/2026-12-12-visible-page-verification.md). No commit, push or deployment was performed.

**Later beta follow-up:** The user's broader restriction cleanup and expanded real-site test round are recorded separately in the [13 December regression report](../../research/2026-12-13-beta-real-site-regression.md). That later round has 36 additional trials across 25 scenarios on 16 sites. Broad scope selection, delayed descriptions and model/provider recovery remain open reliability work. Full-page image capture was discussed and deferred; the existing viewport capture API is unchanged.

## Global Constraints

- Keep the extension, Agent service, Validation service and current three model roles; add no runtime dependency without a demonstrated need.
- Send the screenshot and visible-element map together in the initial Agent call; no separate vision-planning model call.
- Bind exact observed targets before detailed code inspection or any effect.
- Preserve cancellation, protected content, exact identities, scope checks, measured rollback and Undo.
- Never silently substitute hidden/offscreen content for a screen-relative target, or DOM order for visual order.
- Explicitly report incomplete or unavailable observation and verification.
- Keep screenshot values redacted and images out of logs, persistent storage and unsanitized test artifacts.
- Keep all work local; do not stage or commit existing untracked product code wholesale.
- Implementation waits for the user's explicit start cue; planning approval does not start implementation.

## Review Focus

- A scroll, panel resize, browser zoom or tab switch between map and image capture must not produce a mismatched observation (Tasks 1–3).
- An overlay, CSS-reordered card, RTL section or pointer-events rule must not make DOM order or one hit test stand in for visible evidence (Tasks 2 and 4).
- A visually recognizable frame, canvas or image must not acquire an invented editable DOM text target; protected values must remain excluded from pixels and logs (Tasks 1–3).
- A repeated label or replaced DOM node must not transfer target authority during clarification, delayed Preview or smaller-size recovery (Tasks 3 and 5).
- Partial observations, failed cleanup and reading-only outcomes must remain distinct from a verified in-page success in the panel and public trial reports (Tasks 4–6).

## File responsibilities

| Files | Responsibility |
|---|---|
| New `services/common/screen_contracts.py` | Leaf types for screen observations, typed decisions, bindings, descriptions and execution receipts. Import common contract primitives, not `context_contracts.py`, to avoid a circular schema dependency. |
| Existing `services/common/context_contracts.py`, `bedrock_client.py` | Compose the new types into the current request/reply protocol and add optional image input to the provider adapter. |
| New `extension/visible-map.js` | Visible facts, local node references, geometry, grouping and binding checks. |
| New `extension/screen-capture.js` | Worker-side screenshot coordination, local redaction, coordinate metadata and capture consistency. |
| Existing `extension/dom-map.js`, `css-map.js`, `capture.js` | Reusable IDs, safe DOM reads, selective source/style evidence and deferred detailed indexing. |
| New `services/agent/screen_workflow.py`, `page_descriptions.py` | Selection/binding state transition and deterministic claim validation/rendering. |
| Existing Agent workflow/API/prompts, panel/worker/preview/text executor | Integrate the new initial observation, existing generation/review, browser verification and recovery. |
| New `tests/unit/test_screen_contracts.py`, `test_screen_provider.py`, `test_screen_workflow.py`, `test_page_descriptions.py`; new `tests/browser/native-screen-observation.test.mjs` | Contract, image transport, graph integration, factual descriptions and actual rendered-DOM regressions. |
| Existing panel/worker/HTTP/native/live tests | Preserve existing behavior and exercise the installed extension against public websites. |

## Setup after the cue

- [x] Read this spec, plan and the existing feature-branch status. Record the user's start cue in a **new** execution ledger for this plan; never resume the superseded plan's Task 2.
- [x] Snapshot current implementation/tests for a new incremental review baseline. `/tmp/oz-grounded-workflow-baseline-20261211` predates the retained discovery prototype and is not the baseline for this increment. Preserve unrelated user work; no blanket checkout/reset/staging.
- [x] Set `CHROME_BIN` and `CHROME_FOR_TESTING_BIN` to the available Chrome for Testing executable. Run the existing complete regression gate below and record any baseline failure before changing code.
- [x] Verify the configured Agent model accepts one image plus the current Structured Outputs format in one bounded provider call. If it does not, report the configuration requirement; do not advertise a working screen capability or silently switch to text-only reasoning. Do not print `.env` or credentials.

## Task 1: Define the screen protocol and image-enabled Agent input

**Files:** Create `services/common/screen_contracts.py`, `tests/unit/test_screen_contracts.py`, `tests/unit/test_screen_provider.py`; modify `services/common/context_contracts.py`, `services/common/bedrock_client.py`, `services/agent/agent_api.py`.

**Interfaces:**
- `ScreenObservation`: observation IDs, `view_id`, viewport/image geometry, redacted PNG input, visible-element facts and coverage.
- `ScreenDecision`: discriminated selection, description, clarification or expanded-discovery intent. Selection names issued `target_ids` and an outcome, never a model-written selector.
- `ScreenTargetBinding`: original observation IDs, `binding_id`, exact target IDs, browser selectors and owner references.
- `complete(role, prompt, payload, *, output_schema, reasoning=True, image=None) -> str`: existing text behavior remains the default. Decode/validate image data at the request boundary and pass a Bedrock image block separately from the JSON text. Provider retry reuses the same image within the existing deadline.
- Optional `StartInspectionRequest.screen_observation`; new `NeedScreenTargetsReply` and `ScreenTargetsRequest` correlate a one-use continuation, `view_id`, binding and existing `EvidenceBundle`.

- [x] **Write failing tests:** reject duplicate/unissued target IDs, nonfinite rectangles, invalid PNG metadata, mismatched image/viewport transforms and cross-view bindings; ensure image bytes do not appear in diagnostic text. `test_agent_image_and_json_share_one_message` asserts one Converse message contains image and text; text-only Programmer/Reviewer calls retain their old shape.
- [x] **Run RED:** `.venv/bin/python -m unittest discover -s tests/unit -p 'test_screen*.py'`. Expected: new contracts/image transport are missing or reject the new valid request; no credential/network-dependent test failure.
- [x] **Implement:** add leaf schemas and the optional image parameter through `_converse`/`complete`; validate provider-compatible image capacity explicitly and report excess instead of silently resizing/cropping away target evidence. Keep `screen_observation_v1` unadvertised until the complete route passes Tasks 2–5.
- [x] **Verify GREEN:** rerun those tests, then existing unit and HTTP suites. Expected: zero failures, including old text-only payloads. Record a source checkpoint and test output without committing unrelated untracked work.

## Task 2: Capture a consistent visible screen and exact local references

**Files:** Create `extension/visible-map.js`, `extension/screen-capture.js`, `tests/browser/native-screen-observation.test.mjs`; modify `extension/dom-map.js`, `css-map.js`, `capture.js`, `background.js`; extend `tests/browser/preview-worker.test.cjs` where worker coordination is covered.

**Interfaces:**
- `buildVisibleMap(document, domIndex)` returns `observeVisible(query)`, `bindScreenTargets(viewId, targetIds)` and target revalidation operations; reuse existing opaque IDs and safe label readers.
- `collectScreenObservation(windowId, expectedPage, query) -> ScreenObservation` calls the local map, captures/redacts pixels, verifies active document/layout before and after, and retries an inconsistent capture once.
- `observeScreenTargets(viewId, targetIds) -> {binding, evidence}` binds first, then gathers existing DOM/CSS evidence. No detailed source-style collection before a target needs it.

- [x] **Write failing native tests:** a requested visible control after 70 generic controls remains discoverable; a CSS-reordered pair retains actual rectangles; hidden/offscreen duplicates cannot replace the visible target; a sticky overlay reports covered/uncertain state; a visible `pointer-events:none` label is not discarded solely by a hit test. Zoom/scroll/image transforms select the same node; changing the tab or viewport during capture returns no usable observation.
- [x] **Add redaction/boundary tests:** fill input, textarea and editable values with unique markers and verify their image regions are masked before transport; uninspectable frame surfaces remain unbound. Observe a visible canvas without inventing editable text nodes. Partial mapping reports its omitted area; a clipped paragraph does not export its hidden lines as visible text.
- [x] **Run RED:** `node --test tests/browser/native-screen-observation.test.mjs`. Expected: missing capture/binding behavior, not a skipped Chrome suite.
- [x] **Implement:** keep viewport scanning separate from detailed region/CSS inventory; retain labels and geometry needed for the request without a silent top-40 cutoff. Associate heading/text groups conservatively. Store live bindings locally, not as selectors reconstructed by the model. Do not change page layout to obtain the screenshot.
- [x] **Verify GREEN:** run the native screen tests and existing DOM/CSS/worker tests with Chrome enabled. Expected: no page writes during capture and no regressions in exact bindings. Record the checkpoint.
- [x] **Public stage check:** run the actual new mapper/capture code on WAI, MoMA and OSM before continuing to graph integration. Inspect screenshots and candidate geometry against the real page; retain failures. This supplements, and does not replace, final native-panel acceptance.

## Task 3: Route the initial visual decision into verified scope

**Files:** Create `services/agent/screen_workflow.py`, `tests/unit/test_screen_workflow.py`; modify `services/agent/context_workflow.py`, `agent_api.py`, `prompts.py`, `extension/panel.js`, `preview.js`, `background.js`, `capture.js`; extend `tests/http/test_context_exchange.py` and `tests/browser/context-panel.test.cjs`.

**Interfaces:**
- `select_screen_targets(request) -> ScreenDecision`: the existing initial Agent planning call receives request, image and visible map together.
- `accept_screen_targets(state, binding, evidence) -> dict`: validate the pending one-use continuation and exact selection, then build the existing `ScopePlan`/verified-scope evidence for generation.
- `POST /inspection-requests/{request_id}/screen-targets`: resumes the same request after the panel's `inspection_screen_targets` browser operation. Wrong request/view/target sets, duplicate submissions and cancellations cannot advance the graph.
- Existing `/context`, clarification answers, Programmer and Validation continue after the binding stage. Additional discovery is read-only and explicitly scoped; it does not authorize scrolling or menu activation.

- [x] **Write failing workflow/HTTP tests:** one initial model call receives image plus map; the selected target is bound before HTML/CSS collection; an unissued ID never reaches the browser; a replacement node fails binding; an explicit choice retains original IDs; cancellation and double submission produce no duplicate effect. A subsequent request cannot reuse the prior view's binding.
- [x] **Write failing panel tests:** initial capture receives the original prompt after consent; image-sharing copy includes the screenshot and an old DOM-only sharing approval does not silently authorize the expanded disclosure; the new continuation preserves the goal; a missing screen capability gives an explicit setup outcome instead of claiming DOM-only data represents the screen. Existing documented legacy callers still work.
- [x] **Run RED:** `.venv/bin/python -m unittest discover -s tests/unit -p test_screen_workflow.py` and `node --test tests/browser/context-panel.test.cjs`. Expected: missing new state transitions.
- [x] **Implement:** bridge exact browser targets into the current scope machinery without another planning model call. Let the browser supply selectors and owners. Keep original outcome, binding and observation IDs on every later handoff; Programmer/Reviewer cannot replace them independently.
- [x] **Verify GREEN:** run new workflow tests plus unit, HTTP, panel and preview-worker regressions. Expected: correct binding/evidence order, preserved legacy behavior and zero failures. Record the checkpoint.

## Task 4: Render descriptions from verified screen relationships

**Files:** Create `services/agent/page_descriptions.py`, `tests/unit/test_page_descriptions.py`; extend screen contracts/workflow, Agent prompts and panel contract tests.

**Interfaces:** `ScreenDescriptionDecision` selects `present`, `contains`, `above`, `below`, `left_of` and `right_of` claims by observed IDs; `render_description(decision, observation) -> str` verifies them and renders labels/relationships. Support English and Hebrew templates with the same checks. The new screen route never displays arbitrary model-written orientation prose.

- [x] **Write failing tests:** reject invented IDs, false containment, reversed or overlapping geometry and a covered target asserted visible. A DOM-first element displayed below another cannot support an `above` claim. Partial observations explicitly limit the description; there is no accepted `first_story` claim. Hebrew labels preserve direction and physical left/right semantics.
- [x] **Run RED:** `.venv/bin/python -m unittest discover -s tests/unit -p test_page_descriptions.py`. Expected: absent checked renderer.
- [x] **Implement:** validate claims deterministically and render only observed facts. Empty or unsupported evidence returns a useful limitation or clarification; no extra model reviewer and no fallback to unchecked prose. Recheck relevant observation freshness before displaying a delayed result.
- [x] **Verify GREEN:** run description, workflow, HTTP and panel tests. Expected: useful valid descriptions and explicit unsupported outcomes with unchanged pages. Record the checkpoint.

## Task 5: Preserve visual targets through measured preview and recovery

**Files:** Modify `extension/text-scale.js`, `preview.js`, `panel.js`, `panel.html`; extend `services/common/screen_contracts.py`, `tests/browser/native-screen-observation.test.mjs`, `native-reliability.test.mjs`, panel and preview-worker tests.

**Interfaces:** `ExecutionReceipt` carries original request/view/binding/target IDs, expected/actual result, checked/unavailable properties and restoration state. `RecoveryDiagnosis` carries the reason and allowed explicit actions. `recover(command, binding, factor)` accepts only a supported factor below the failed attempt on the unchanged exact target; it uses the same measured executor and Undo journal.

- [x] **Write failing tests:** distinguish hidden target, blocking dialog, unsupported text and measured lack of space; reject stale bindings and unchanged/larger retry factors; keep reading unavailable for hidden/protected text. A smaller preview either passes its own measurements and remains undoable, or restores its tracked changes. `cleanup_incomplete` blocks new application and retains Undo.
- [x] **Add delayed-state tests:** scrolling, responsive movement, replaced nodes and a newly opened dialog between selection and Preview require target revalidation; unrelated page changes do not invalidate a demonstrably unchanged target. Pixel differences from an unrelated animation alone do not fail a measured text change.
- [x] **Run RED:** `node --test --test-concurrency=1 tests/browser/native-screen-observation.test.mjs tests/browser/native-reliability.test.mjs`. Expected: missing receipt/diagnosis/recovery behavior.
- [x] **Implement:** retain original goal and exact targets in the panel, worker and executor; expose only currently eligible recovery choices; do not resend an identical failed enlargement. Reading-only results remain actionable. Keep `screen_observation_v1` unadvertised until Task 6 removes the superseded default path and checks the complete route.
- [x] **Verify GREEN:** run native, panel, worker and full Python regressions. Expected: no wrong-target effects, measured recovery and exact restoration for supported edits. Record the checkpoint.

## Task 6: Remove superseded paths, verify public journeys and review

**Files:** Remove obsolete `PageFact`/`PageFacts` and `grounded_page`/`page_facts` plumbing from their current source/test locations after replacements pass. Update `tests/live/public-reliability.mjs`, `README.md`, `docs/spec.md`, the main roadmap and this checklist. Add `docs/research/2026-12-12-visible-page-verification.md` plus sanitized results under `docs/research/evidence/`.

- [x] **Cleanup:** move useful ranking/ID helpers to their single owner; migrate behavioral tests instead of dropping their assertions; remove duplicate prototype prompts/contracts/capabilities and unused adapters. Preserve the original failure research, actual public evidence, legacy documented API, and working scope/Undo implementation. Check callers before deleting any function; do not blanket-delete old features or unrelated user files. Enable `screen_observation_v1` in the same migration after capture, provider input, selection, descriptions and preview checks all pass together.
- [x] **Fix live grading:** exercise reading-only terminal results and structured recovery; validate description references/geometry against independent browser observations. Record expected visible target labels and rectangles before the model result. Do not use the Agent's own answer as the success oracle.
- [x] **Run the real-site matrix below twice on the final revision**, sequentially in native Chrome with actual local APIs and configured Bedrock models. Preserve all trials, including refusals and access blocks. If a website changes, record the condition and the replacement case rather than discarding the attempt.
- [x] **Run the complete regression gate** with native Chrome enabled. Expected: zero failures and no native skips. Record actual counts and source fingerprint.
- [x] **Review once:** use the fresh source baseline, spec, plan, Review Focus and ledger rulings for a fresh whole-change reviewer as required by executing-plans. Fix important findings in one red→green pass and rerun affected/full checks. Keep review results separate from public success claims.
- [x] **Publish local evidence:** report target correctness, completed requests, measured recoveries, refusals, access blocks, latency/model calls and remaining coverage gaps. Update architecture status only for implemented/verified behavior; leave unfinished checkboxes open. No commit, push or deployment is implied.

## Public trial matrix

| Site and condition | Independent acceptance evidence |
|---|---|
| MTA, Quick links in the current viewport | Vague “elevator outages” wording selects the visible intended link; duplicates retain distinct IDs and locations; focus lands on the recorded control. |
| Guardian, wide layout with News sentence visible | The sentence below the selected headline is the exact changed/read element; unrelated headline/text remain unchanged; Undo restores it. |
| Guardian, narrow layout with that sentence hidden | The current screen does not claim the hidden sentence is visible or silently select a different paragraph; explanation/clarification is recorded as non-completion. |
| AP, page orientation at a recorded scroll position | Description claims match visible labels and rectangles; no invented first story or offscreen main-start assertion. |
| Ynet, 125% browser zoom | Hebrew headline/summary selection matches the visible page; clipping restores; eligible reading or smaller-size recovery keeps the same target and records its separate outcome. |
| MoMA, visible heading enlargement | Intended heading changes by the requested supported factor, fits, preserves adjacent controls and restores with Undo. |
| OSM, wide search field | Visible intended search field retains exact identity; focusing it requires no form submission. |
| OSM, narrow/covered search state | A hidden or covered field cannot be reported as an available focus target; no automatic menu opening. |
| One listed public site with delayed Preview after scroll/resize | The original exact target is revalidated or rejected; no neighboring/replacement element changes. |

Capture/map consistency, mask correctness and deterministic race conditions also need controlled native tests; public trials alone cannot reproduce all timing boundaries. Browser/site access failures are separate from Agent interpretation failures. The two repeats are regression evidence, not a general reliability-rate estimate.

## Complete regression gate

Run from the repository with the two Chrome environment variables set as above. Commands must complete successfully; do not report skipped native tests as passing coverage.

```sh
.venv/bin/python -m unittest discover -s tests/unit
.venv/bin/python -m unittest discover -s tests/http
node --test tests/browser/*.test.cjs
node --test --test-concurrency=1 tests/browser/native-reliability.test.mjs tests/browser/native-text-scale.test.mjs tests/browser/native-screen-observation.test.mjs tests/browser/native-review-regressions.test.mjs
```

## Plan review and handoff

Self-review must check spec coverage, consistent interface names, one owner per responsibility, exact test commands, migration safety and all five Review Focus cases. The current planning deliverable does not run these future tests or claim image-model compatibility. **Wait for the user's cue before Setup or Task 1.**


**Planning self-review — 12 December 2026:** capture/coordinate/redaction requirements map to Tasks 1–2; exact binding and selective inspection to Task 3; factual descriptions to Task 4; measured outcomes/recovery to Task 5; atomic migration, public evidence and final review to Task 6. All five Review Focus conditions have explicit tests. Optional image input preserves existing text-only calls; shared leaf schemas avoid circular imports. The default capability changes only with the complete replacement, and no implementation step is marked complete. Local documentation links and the unchanged implementation-file boundary are checked separately during this planning turn.
