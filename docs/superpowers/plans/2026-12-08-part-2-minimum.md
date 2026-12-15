# Part 2 Minimum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development, adapted to the project's guided-work rules below. Use a separate builder and reviewer for each agreed task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working Chrome extension that implements all six spec features and meets every mandatory Part 2 delivery requirement.

**Architecture:** The extension sends requests to a Python Agent service. The Agent uses Bedrock and sends proposed JavaScript adaptations over HTTP to a separate Python Validation service. The extension previews checked changes, stores approved changes locally, and displays or speaks results; both services trace model calls with Langfuse.

**Proposed stack:** Existing Python >=3.12 and uv setup; FastAPI, Pydantic, HTTPX, LangGraph, boto3, Langfuse, Beautiful Soup; Node.js and Acorn for JavaScript syntax checks; plain JavaScript/HTML/CSS Chrome Manifest V3 extension; pytest and Playwright; GitHub Actions; Docker Compose and Caddy on one EC2 instance. Agree on dependencies before the task that introduces them. Pin installed dependencies in `uv.lock` and `package-lock.json` during implementation.

**Spec:** [docs/spec.md](../../spec.md), together with the user's Part 2 checklist in this conversation. Read both before implementation. This document is a plan; unchecked items do not claim that a feature already works. Editing or approving the plan does not authorize product implementation, cloud changes, deployment or a merge.

## Global Constraints

- "Two Python REST services run on EC2 and communicate over HTTP. The extension uses HTTPS."
- "Code checks and a Reviewer model run in parallel; both must pass."
- "one initial attempt and two automatic corrections" per adaptation round; user feedback starts a new round.
- "Actions and descriptions bypass the Programmer and Validation API."
- "Browser closure ends unapproved work." Saved instructions and approved code remain.
- "one-time actions are never replayed on later visits."
- "Never silently truncate or apply unchecked code."
- "Failures must never overwrite approved stored code."
- "Every service error must include a code, explanation and request ID."
- "Users request adaptations freely." Generate JavaScript for the request; do not reduce adaptations to a fixed operation list or a single kind of control.
- Exact models: "Sonnet or less powerful". Three roles may use the same model with different prompts.
- "Work in branches/PRs from day one." "Update this spec in the same PR as design changes."
- The user confirmed staff approval of spec PR #1.
- Local ports: existing Validation uses `8004`; Agent uses `8005`. New processes use `8005` and above. Do not disturb other services on `8000`–`8004`.
- "Store publication is outside the project." No store submission is part of this plan.

## How each task is carried out

1. Explain the task, its files, new dependencies/design choices and its manual demonstration. Get the user's agreement on that concrete step before building. Agree on the roadmap before the first product task.
2. Give a separate builder the approved scope, spec and [guided-project-work rules](../../../.agents/skills/guided-project-work/SKILL.md). The builder writes the implementation first, documents each file's purpose and each function's inputs/work/output, and comments on logic that needs explanation.
3. Demonstrate the result manually and record what actually happened. Fix failures within the agreed scope. Automated tests are deferred during the immediate demo work.
4. A separate reviewer checks the files, spec coverage and observed evidence. Open the builder/reviewer nested chats where supported; tell the user immediately if opening them is unavailable.
5. Update this roadmap with observed progress, show working file links, checks and unfinished work, then stop for the user's agreement before the next task. A task's commit/PR step needs the applicable Git authorization; no task authorizes merging or deployment by itself.

## Review Focus

- Navigation or a second request while AI is working: discard the old result and leave the new page alone. Test in Task 4.
- A replacement fails after partially changing the page: clean up the failed changes, restore the working preview, and preserve typed form values. Test in Task 5.
- A first visit has standing instructions but no approved code: generate a checked preview after required permission/consent, without a Send click or automatic approval. Test in Task 6.
- Two scopes overlap, or an advertisement changes: choose the correct saved adaptation without an unnecessary model call. Test in Task 6.
- Duplicate replies, ambiguous controls, and disabled controls: execute no unintended or repeated action. Test in Task 7.
- A dependency or deployment fails: report the failure, preserve approved code, and avoid calling an unhealthy deployment successful. Test in Tasks 3, 6 and 9.

## Demo-first roadmap

**Current priority — 12 December 2026:** the user approved the [visible-page architecture](../specs/2026-12-12-visible-page-architecture.md) and its [implementation plan](2026-12-12-visible-page-workflow.md). This reliability increment revises capture/target selection in step 3 and verification/recovery in step 4, and grounds the existing description path. **Tasks 1–6 of this reliability increment are complete locally (13 December 2026): 329 regression checks passed and 36 final public trials are recorded.** The [verification report](../../research/2026-12-12-visible-page-verification.md) records 14/18 ordinary focus/enlargement completions and the remaining layout/dynamic-page limits. The panel defaults to screen capture, exact bindings, checked descriptions and measured recovery. Current roles are Sonnet 5.5 Agent/Reviewer and Haiku 5.5 Programmer. The 11 December DOM-fact plan is superseded after its initial discovery prototype. For this increment the preserved execution method is inline work with one fresh final review, as specified in the new plan; the older per-task dispatch procedure above is historical guidance, not a requirement to reopen the user's choice.

**Document roles:** [Project spec](../../spec.md) owns product requirements and stage boundaries. This main plan owns the seven-stage order and progress. The active visible-page design explains the next agreed architecture; its implementation plan owns that increment’s tasks. Earlier step-3 plans remain historical records of the existing implementation. Keep requirements and progress synchronized here instead of maintaining a second competing project roadmap.

**Step 1 complete.** Agent on `8005` reaches Validation on `8004` over HTTP. The manual demonstration and separate review passed. A stopped temporary Validation produced structured HTTP 503 while Agent health stayed HTTP 200.

**Step 2 complete for the backend demo.** Real Bedrock calls in `us-east-1` returned a validated adaptation, a page description and a focus action. The adaptation request on Agent `8005` and Validation `8004` returned HTTP 200 in 5.58 seconds. The backend uses Claude Haiku 5.5 for Agent and Claude Sonnet 5.5 for Programmer and Reviewer. Separate review passed after the correction-state and local metadata-lookup fixes.

**Step 3 complete for the local demonstration.** The native Chrome side panel returned validated code for the user's exact Wikipedia button request after Chrome resolved the group and read one style sample. The same extension panel in isolated test tabs returned validated code for enlarging GOV.UK footer links and W3C WAI headings. The [demo record](../../demo.md#direct-target-selection-in-the-live-panel) records the requests and results. Step 4 covers applying generated changes and verifying responsive behavior.

**Step 4 in progress — first apply-and-undo piece complete.** The [focused plan](2026-12-10-step-4-apply-undo.md) records Preview/Undo, document-targeted execution and tracked cleanup. The first user trial exposed a false panel-closure error. The fix passed in Chrome 159's native side panel, and 84 browser checks passed. Revision, replacement recovery, responsive acceptance, approval and saved reuse remain later work.

| Step | Stage | Result to demonstrate |
|---|---|---|
| 1 | Two services | Local Agent-to-Validation HTTP communication, health, readiness and structured errors. |
| 2 | Real AI and product Validation | Bedrock routing and corrections over the two local HTTP services. Proposed code must pass both code checks and the Reviewer. |
| 3 | Accessible Chrome panel and request-aware capture | One Send click exchanges a DOM/CSS overview and requested evidence with the backend, then displays the result; no generated code executes. |
| 4 | Responsive accessibility preview and revision | Preview enlarged article text as the window resizes. Let nearby areas reflow while preserving access to their content and controls. Request a revision or undo the full preview. |
| 5 | Save and reuse | Apply standing instructions and reuse approved changes on later visits. |
| 6 | Voice, one-time actions and descriptions | Speak requests, run one-time actions and receive written or spoken descriptions. |
| 7 | One AWS deployment | Deploy both services to EC2 and demonstrate the complete extension flow over HTTPS. |

Langfuse tracing, automated tests, CI/CD, deployment rollback and separate early deployment milestones are deferred for the immediate demo. The course tracing, testing and delivery requirements in spec §7 remain pending. The detailed tasks below are technical references where their scope or order differs from this roadmap. The implementation deadline is 12 December 2026.

**Meaning of minimum:** implement the spec with one panel and focused fixtures, without adding accounts, a database, S3, RAG, MCP, a separate website or optional committed OpenAPI files. LangGraph provides the assignment's AI feature. Fixtures make acceptance repeatable; they do not replace the spec's freely requested adaptations with a list of hard-coded repairs. Step 3 uses explicitly scoped, versioned evidence and coverage records. Required evidence that cannot be captured or exceeds available capacity produces an explanation, never silent truncation presented as complete coverage or an unchecked change.

## Proposed setup choices

These are implementation proposals for the relevant task's agreement. Record accepted setup decisions in `docs/spec.md` in the same implementation PR; keep the spec concise. Do not use these choices to narrow its functional requirements.

- **Generated JavaScript lifecycle:** use the format and generic change-tracking helpers below. Support DOM additions/removals, styles, labels/states and control-specific keyboard handlers. Validation and browser checks remain necessary; this is not a security sandbox or proof that arbitrary JavaScript is safe.
- **Recovery:** track DOM/style changes and listener cleanup, keep typed form values, and retain the working preview until a replacement passes validation. Apply/undo code must follow the lifecycle contract. Demonstrate recovery in Task 5 before claiming it works; untracked external side effects cannot be promised reversible. Any recovery design change, including refresh or loss of page state, needs discussion under spec §8 before implementation.
- **Capture and consent:** explain that page content and model traces go to cloud services, and obtain site-level permission before the first upload. Do not collect cookies, browser history or browser storage. Full capture can contain private page content. The demo uses invented data; document manual deletion of demo traces after assessment.
- **Saved preferences:** page instructions override conflicting site instructions, which override global instructions. Send all applicable instructions with scope/revision and this rule to the model. Prefer page-specific approved code over site-wide code; do not stack both.
- **Testing target:** Chrome 138 or newer on macOS, VoiceOver and English speech. Check 200% text enlargement and panel zoom, visible focus and at least 4.5:1 ordinary panel-text contrast. Record the actual tested setup and speech availability.
- **Hosting:** one EC2 machine, two application containers and a Caddy HTTPS proxy. Only the Agent API is public. One demo access token is configured in the panel; AWS and Langfuse credentials stay on the server.
- **Cloud selection:** for Step 2, use an API key and the `us-east-1` Bedrock Runtime endpoint with the US Claude Haiku 5.5 profile for Agent and US Claude Sonnet 5.5 profiles for Programmer and Reviewer. The live demonstration verifies account access to these configured profiles.

## Files and their responsibilities

| Paths to create or modify | Responsibility |
|---|---|
| Existing `pyproject.toml`, `uv.lock`; new `.gitignore`, `.env.example` | Python setup, dependencies, test settings and secret-free example configuration. |
| `services/common/contracts.py`, `errors.py`, `settings.py` | Shared messages, error responses and configuration. |
| `services/common/bedrock_client.py`; future tracing module | Bedrock calls and, in a later stage, Langfuse observations. |
| `services/agent/agent_api.py`, `agent_workflow.py`, `validation_client.py`, `prompts.py` | Agent endpoints, LangGraph flow, Validation HTTP calls and Agent/Programmer prompts. |
| `services/validation/validation_api.py`, `checks.py`, `prompts.py`; `scripts/check_javascript.mjs` | Validation endpoints, parallel code and Reviewer checks, and a syntax parser that never executes generated code. |
| `extension/manifest.json`, `background.js`, `capture.js`; planned `dom-map.js`, `css-map.js` | Permissions, browser communication, local DOM/CSS indexes and selected evidence retrieval. |
| `extension/panel.html`, `panel.css`, `panel.js` | Accessible request, preview, feedback, save, settings and results. |
| `extension/executor.js`, `storage.js`, `actions.js`, `speech.js` | Tracked code lifecycle, saved data/standing instructions, one-time actions and speech. |
| `tests/conftest.py`, `tests/fakes.py`, `tests/unit/`, `tests/http/` | Fake external dependencies, unit checks and real local HTTP tests. |
| `package.json`, `package-lock.json`, `playwright.config.js`, `tests/browser/` | Acorn from Task 2; browser test setup/commands from Task 4. |
| `tests/fixtures/page.html`, `second.html`, `incompatible.html`, `page.css`, `page.js` | Text, contrast, labels/states, menu, non-menu keyboard control and reuse cases. |
| `.github/workflows/ci.yml`, `deploy.yml` | Test every PR and deploy tested `main` commits. |
| `deploy/Dockerfile`, `compose.yml`, `compose.test.yml`, `Caddyfile`, `deploy.sh`; `scripts/smoke.py` | Early hosting foundation and final deployment checks; test override selects fake providers locally. |
| `README.md`, `docs/spec.md`, `docs/demo.md`, this plan | Run instructions, accepted decisions, recorded evidence and current roadmap. |

Create Python package `__init__.py` files with service modules. Abbreviated paths in a row share its first directory. Tasks name exact owned files; `docs/demo.md` starts in Task 3 and is extended afterward.

## Shared messages and behaviour

**Baseline reference:** this section records the existing step-2 API and contracts, including its full-snapshot request. The [step-3 implementation plan](2026-12-09-step-3-request-aware-capture.md) adds versioned overview, inspection, coverage and continuation messages; these baseline types do not require full-page uploads in the new flow. Later-stage tasks referencing `PageSnapshot` must be reconciled with the implemented context contracts before those stages begin.

The local demo has no application authentication. The deployed demo bearer token and browser checks belong to later stages.

The baseline types live in `services/common/contracts.py`; JavaScript uses the same JSON names. Pydantic rejects unknown fields. `request_id` and `session_id` are UUID strings. `page_version` combines a document UUID and an increasing DOM revision.

| Type | Fields and values |
|---|---|
| `Scope` | `kind: "all" or "site" or "page"`, `key: str`; `all` is instructions-only. Site keys are exact origins, page keys are URLs without fragments, retaining query strings. |
| `Instruction` | `id: str`, `revision: int`, `text: str`, `scope: Scope`. |
| `Asset` / `PageSnapshot` | Asset: `url, text`. Snapshot: `url, html, css: list[Asset], javascript: list[Asset]`. |
| `Adaptation` | `version: str` (code hash), `origin: str`, `code: str`, `required_selectors: list[str]`. Origin must equal the captured page origin. Declare required elements that must already exist; exclude nodes the adaptation creates. |
| `Action` | `type: "click" or "focus"`, `selector: str`; exactly one current, enabled, visible element must match. |
| `AgentRequest` | IDs/version, `snapshot: PageSnapshot`, `instructions: list[Instruction]`, nonempty `text: str`, optional `previous: Adaptation` and nonempty `feedback: str`. Feedback requires `previous`. For automatic standing instructions set `text` to `Apply the applicable standing accessibility instructions to this page.` and send their full scoped text/revisions in `instructions`. |
| `AgentResponse` | Same IDs/version; `kind: "adaptation" or "action" or "description"`; exactly one corresponding `adaptation`, `action`, or `description: str`. |
| `ValidationRequest` / `CheckReport` | Request: original `request: AgentRequest`, `adaptation: Adaptation`, `attempt: 1..3`. Report: `request_id`, `version`, `attempt`, `passed: bool`, `findings: list[str]`. |
| `ErrorResponse` | `error: {code: str, message: str, request_id: str, next_action: str}`. Generate an ID even for malformed input. |

Endpoints: Agent `GET /healthz`, `GET /readyz`, `POST /requests`; Validation `GET /healthz`, `POST /validate`. Health checks do not call AI; Agent readiness checks Validation over HTTP. The future deployed demo requires a bearer token and keeps Validation internal. Errors include `413 PAGE_TOO_LARGE`, `413 REQUEST_TOO_LARGE`, `422 INVALID_REQUEST`, `422 ATTEMPT_LIMIT`, `502 INVALID_MODEL_OUTPUT`, `503 DEPENDENCY_UNAVAILABLE`, `504 REQUEST_TIMEOUT` and `500 INTERNAL_ERROR`. Never return stack traces or secrets. An exhausted adaptation round offers retry or a revised request.

The current baseline UTF-8 limits are 2 MiB for serialized snapshot JSON, 4 MiB for the entire JSON request and 24 KiB for generated code. Model timeout 30 seconds, Validation HTTP timeout 35 seconds, whole Agent request timeout 240 seconds, extension wait 250 seconds. Reject oversize requests explicitly; do not truncate. No background queue or durable server task store.

### Generated-code format and cleanup

The proposed executable format is one JavaScript declaration, `async function applyAdaptation(context) { /* generated JavaScript */ }`, with no other top-level executable statements. Code may compute, branch, read the current DOM, construct new nodes and implement requested accessibility behaviour. This is JavaScript, not JSON operations. The packaged executor supplies `context`, invokes the function and retains its tracked effects for undo/replacement.

Task 5 provides generic helpers: `context.setStyle(element, property, value)`, `context.setAttribute(element, name, valueOrNull)`, `context.insertNode(parent, node, beforeOrNull)`, `context.removeNode(node)`, `context.listen(target, event, handler, options)`, and `context.onCleanup(callback)`. Helpers record previous values, node positions and listener removal; writes made later inside event handlers are tracked too. New nodes can be prepared while detached and inserted through the helper. Additional resources need registered cleanup. Static checks verify the declared entry point and the Reviewer assesses how the adaptation tracks and cleans up page effects. These helpers support different controls and DOM changes rather than enumerating permitted accessibility repairs.

`scripts/check_javascript.mjs` reads JSON `{code}` from stdin, parses it with Acorn without evaluation and returns JSON `{findings: string[]}` for syntax and entry point format issues. Python invokes it with bounded input/time, without a shell. The Reviewer examines the request, page, declared prerequisites, proposed behaviour and cleanup. Neither check proves accessibility or full reversibility of arbitrary side effects. Execute only code that passed both; test actual application/cleanup in the browser.

## Step 1: Make the services communicate

**Result:** two local services communicate over HTTP and report clear errors.

**Files:** `services/agent/{__init__,agent_api,validation_client}.py`, `services/common/{__init__,errors,settings}.py`, `services/validation/validation_api.py`, `.env.example`, `pyproject.toml`, `uv.lock`, `README.md`, `docs/spec.md` and this plan.

- [x] **Implement both services.** Export `agent_api` and `validation_api`, serve local `/healthz` on each, and have Agent `/readyz` check Validation over HTTPX with a five-second timeout. Both services use shared errors. Local ports are Validation `8004` and Agent `8005`.
- [x] **Demonstrate manually.** Both health URLs and readiness returned HTTP 200. Stopping a temporary Validation instance produced structured HTTP 503 while Agent health remained 200. Both current service implementations returned structured HTTP 404 and 405 errors.
- [x] **Review and show the result.** Independent review approved compliance and code quality with no critical or important findings. Show the working endpoints before proceeding to the next step.

Step 2 adds product `POST /requests`, `POST /validate` and their request schemas. Automated tests and CI remain deferred for the local demo.

## Task 2: Check proposed JavaScript changes

**Result:** invalid adaptations are rejected before the browser; code and Reviewer checks must both pass.
**Files:** Create `services/common/models.py`, `services/validation/{checks,prompts}.py`, `scripts/check_javascript.mjs`, `package.json`, `package-lock.json`, `tests/unit/test_checks.py`, `tests/http/test_validation.py`. Modify `services/validation/validation_api.py`, `pyproject.toml`, `uv.lock`, `.github/workflows/ci.yml`, `README.md`, `docs/spec.md`, this plan.
**Interfaces:** `check_code(request: ValidationRequest) -> list[str]`, `validate_adaptation(request: ValidationRequest, reviewer: Model) -> Awaitable[CheckReport]`, and protocol `Model.complete(role: str, payload: dict, request_id: str) -> Awaitable[dict]`. Reviewer returns `{passed: bool, findings: list[str]}`. Fake the model here; Task 3 adds Bedrock.

- [ ] **1. Implement parsing and validation.** After agreement on Node/Acorn, parse the generated-code format above without executing it. Check origin, code hash/size and declared existing prerequisites against captured HTML with Beautiful Soup. New label nodes created by code are not required existing elements. Have the Reviewer assess the documented lifecycle rules and return specific findings for correction. Run parsing/code checks and Reviewer concurrently with `asyncio.gather`, moving blocking work into a thread. Bind reports to request ID/hash/attempt; treat page text as data. Add Node plus `npm ci` to CI before Python validation tests need the parser.
- [ ] **2. Demonstrate manually.** POST a valid style repair, a new-label adaptation and a non-menu keyboard repair to local Validation with a labelled fake Reviewer. Inspect pass/fail reports for invalid syntax, wrong origin and missing prerequisites. Show both parallel checks starting before either completes; do not call the fake demonstration AI evidence.
- [ ] **3. Add automated tests.** `test_code_boundary` checks valid JavaScript, syntax/format errors, wrong origin, missing required existing elements and size. Include a created label absent from original HTML and a keyboard handler beyond menus. `test_both_checks_required` covers all four pass/fail combinations. `test_parallel_checks` uses synchronization events to prove concurrency. Malformed Reviewer output/timeout produces structured errors.
- [ ] **4. Verify.** `uv run pytest tests/unit/test_checks.py tests/http/test_validation.py -q` reports zero failures with the parser installed and no real cloud traffic. Record accepted code-format/parser decisions in spec §§2, 6 and 8 without narrowing FR1–FR4.
- [ ] **5. Review, show and stop.** Separate reviewer checks code/lifecycle findings and spec coverage. With Git authorization commit `feat: validate generated page adaptations`; show results/update roadmap and wait.

## Task 3: Add AI routing, corrections and traces

**Result:** real requests produce checked code, actions or descriptions; verify cloud access before browser development grows.
**Files:** Create `services/common/tracing.py`, `services/agent/{workflow,prompts}.py`, `tests/unit/{test_workflow,test_models}.py`, `tests/http/test_requests.py`, `docs/demo.md`. Modify `services/common/models.py`, both service app modules, `services/agent/validation_client.py`, `.env.example`, `pyproject.toml`, `uv.lock`, `docs/spec.md`, this plan.
**Interfaces:** Implement `Model.complete`; add `run_request(request: AgentRequest, model: Model, validator: ValidationClient) -> Awaitable[AgentResponse]` and `record_generation(request_id: str, role: str, prompt_version: str, data: dict) -> None`. Agent output selects `route: "adaptation" | "action" | "description"`; Programmer output is `Adaptation`.

- [ ] **1. Implement graph/adapters.** LangGraph routes, generates, validates and conditionally corrects. Call Bedrock Converse in a worker thread; carry full request/instructions/code/findings and enforce bounds. Version prompts `agent-v1`, `programmer-v1`, `reviewer-v1`. Record every model call with request/shared trace IDs, prompt version, input/output, errors, latency, usage and configured cost mapping. Automatic standing-instruction text follows the shared contract and routes to adaptation.
- [ ] **2. Demonstrate manually and check cloud access early.** Exercise three routes, correction and exhaustion locally with labelled fakes. After agreement for cloud use, inspect existing region/model settings without printing secrets; make one real adaptation request and verify all three roles' Langfuse observations including usage/cost. Record exact accessible model/region in `.env.example` and spec §8, evidence/blockers in `docs/demo.md`. Missing account/trace access stays an explicit blocker; local fakes do not pass this check.
- [ ] **3. Add automated tests.** Three failed attempts yield exactly three Programmer/Validation calls and `ATTEMPT_LIMIT`. Success on attempt two yields the second code. Actions/descriptions make no Programmer/Validation calls. Feedback restarts attempt 1 with prior code/reason; malformed Programmer output consumes an attempt. Test standing-instruction routing, dependency errors, exactly one observation per actual call and bounded tracing failure preserving valid results. No AWS/Langfuse network traffic in tests.
- [ ] **4. Verify.** `uv run pytest tests/unit/test_workflow.py tests/unit/test_models.py tests/http/test_requests.py -q` reports zero failures. A missing live trace still fails live acceptance. Proceed to the proposed Task 9A hosting step after showing results and obtaining agreement.
- [ ] **5. Review, show and stop.** Separate reviewer; with Git authorization commit `feat: add traced AI request workflow`. Update roadmap, show checks/blockers and wait.

## Task 4: Implement roadmap step 3 — panel and request-aware capture

**Historical completed task list:** [Step 3 Request-aware Capture Implementation Plan](2026-12-09-step-3-request-aware-capture.md), based on the [agreed DOM/CSS inspection design](../specs/2026-12-09-step-3-request-aware-capture-design.md). This replaces the earlier full-snapshot capture instructions. Technical task numbers in this older plan differ from the seven roadmap stage numbers; this task implements roadmap **step 3**.

**Result:** one Send click uploads an overview, services backend requests for selected HTML/CSS, and displays the final result or a useful error. No generated code executes.

The detailed plan tracks shared JSON contracts, the DOM map, the CSS map, resumable LangGraph/API exchanges, context-aware generation and Validation, panel orchestration, and the installed real-site demonstration. Those tasks and their checklists are maintained there rather than duplicated here.

**Status:** Complete for the local demonstration. A native Wikipedia side panel returned checked adaptation code, and W3C WAI returned a whole-page description. Local tests cover automatic evidence exchange, action suggestions, consent, stale context and cancellation. The [Step 3 plan](2026-12-09-step-3-request-aware-capture.md#status) records verification. Apply, preview, approval, feedback and undo belong to roadmap step 4.

## Task 5: Apply, replace and undo generated changes

**Current increment:** The user approved the first apply-and-undo piece on 10 December 2026. Follow the [focused implementation plan](2026-12-10-step-4-apply-undo.md); the broader checkboxes below remain open until replacement and responsive acceptance are also demonstrated.

**Result:** preview responsive text and layout changes, contrast, labels/states, a keyboard menu and another keyboard control. Verify [responsive accessibility](../../spec.md#6-functional-and-non-functional-requirements) before approval and recover from failed replacement.
**Files:** Create `extension/executor.js`, `tests/browser/executor.spec.js`. Modify `extension/{background,panel}.js`, `tests/fixtures/page.html`, `docs/spec.md`, `docs/demo.md`, this plan.
**Interfaces:** `applyPreview(adaptation: Adaptation, page_version: string): Promise<{version: string}>`, `clearPreview(): Promise<void>`, `snapshotWithoutOwnEffects(): string`. Supply the generic `context` helpers defined above. Execute packaged helper plus validated generated JavaScript through `chrome.userScripts.execute` in `USER_SCRIPT` world; keep a per-document registry of effects/cleanup/current version. Return baseline HTML through API results, not a page-global bridge.

- [ ] **1. Implement tracked execution/cleanup.** Recheck code hash/format/origin, required existing elements, page version and permissions immediately before execution. Keep current preview until the replacement passes validation. Preflight prerequisites, undo old tracked effects, apply the new lifecycle, and clean up/reapply the previous working code on failure. Track inserted/removed nodes, changed styles/attributes, installed listeners and registered resources, including later event-handler effects. Track requested changes and supporting reflow together. Preserve typed values; do not overwrite a site's subsequent updates during undo. Applying the same version twice is harmless. Failures never save code. Discuss recovery limits before changing the agreed design; do not claim arbitrary external side effects can be reversed.
- [ ] **2. Demonstrate manually in actual Chrome.** Enlarge article text and let a neighboring sidebar reflow where needed. Resize the same preview through desktop, tablet and phone widths and check zoom. Confirm the requested text change, readability, access to content, absence of new clipping/overlap, and preservation of links, forms, menus and keyboard focus in the affected areas. Undo and check that both the article and supporting layout are restored. Also demonstrate contrast, a missing label, and keyboard operation for a menu and another control. Force a failed replacement and verify the previous preview and typed input are preserved. Check real userScripts access and repeated application. Record results in `docs/demo.md`.
- [ ] **3. Add automated browser tests.** `responsive_reflow` checks that a single preview adjusts at representative widths, preserves access and interactions in neighboring regions, and undoes both target and supporting changes. `text_and_contrast` asserts 200% size, white-on-black, no clipping/hidden controls. `labels_and_menu` checks original search operation, accessible names/states, opening/navigation/closing and focus return. `created_label_and_other_control` checks new label creation/cleanup and keyboard operation outside menus. `replacement_failure`, `repeat_apply` and `site_changed_value` check rollback, one listener/effect and preservation of later site updates. Required selectors exclude newly created nodes.
- [ ] **4. Verify.** `npm test -- tests/browser/executor.spec.js` reports zero failures. Update spec §§2, 6 and 8 with accepted lifecycle/recovery decisions. The early real installed-extension/HTTPS smoke is Task 9B, next in the roadmap; do not postpone it until all reuse/voice features are complete.
- [ ] **5. Review, show and stop.** Separate reviewer checks generated-code and recovery evidence. With Git authorization commit `feat: add reversible generated accessibility previews`. Show results/update roadmap and wait before Task 9B.

## Task 6: Apply standing instructions, save and reuse approved changes

**Result:** instructions work on a first visit without a Send click; approval saves page/site code for correct later reuse.
**Files:** Create `extension/storage.js`, `tests/browser/storage.spec.js`, `tests/fixtures/{second.html,incompatible.html}`. Modify `extension/{background,capture,panel,executor}.js`, `extension/panel.html`, `docs/spec.md`, `docs/demo.md`, this plan.
**Interfaces:** `saveApproved(adaptation: Adaptation, scope: Scope, fingerprint: string, instructions: Instruction[]): Promise<void>`, `resolveSaved(snapshot: PageSnapshot, fingerprint: string, instructions: Instruction[]): Promise<{decision:"reuse"|"reassess"|"generate"|"skip"|"none", adaptation?: Adaptation}>`, `fingerprintPage(snapshot: PageSnapshot): Promise<string>`, `saveInstruction(instruction: Instruction): Promise<void>`. Consume `snapshotWithoutOwnEffects` for baseline HTML. Approved records live in `chrome.storage.local`; only successful previews can be approved/saved.

- [ ] **1. Implement matching/change detection.** Use scoped instructions and revisions. Fingerprint full normalized baseline HTML/CSS, preserving content/accessibility attributes/required elements. Ignore image `src/srcset` replacements and explicitly marked ad subtrees (`[data-ad]`, `[data-ad-slot]`), not ordinary content guessed to be an ad. Ignore runtime/form-value-only changes for reuse while retaining them for action freshness. Preserve a per-URL fingerprint and detect CSS changes. Prefer page code over site code. Unchanged approved code reuses without a model; changed page/instructions require checks/preview/approval. Another page under site approval uses the same compatible code, otherwise skips with no generated separate repair. Changed instructions invalidate associated approvals.
- [ ] **2. Implement automatic startup.** On each new page/navigation, load applicable global/site/page instructions and saved records. `reuse` applies approved code locally; `reassess` starts a new checked preview round; `skip` leaves an incompatible site-covered page alone. If there is no covering approved record and applicable instructions exist, return `generate` and automatically submit the shared contract's standing-instruction request through the existing AI/validation/preview flow, without clicking Send. With neither instructions nor saved code, return `none` and make no request. Before any automatic upload, require existing permission/consent or show a pending-permission prompt; never upload while it is missing. New generated code is a preview and remains unsaved until explicit approval. Discard stale startup work on navigation/new request; browser restart discards unapproved work and starts fresh from saved instructions.
- [ ] **3. Implement approval/revision UI.** Save only on explicit approval. Rejection needs a reason; send current page/instructions/latest code in a new round while the working preview remains. Allow scoped instruction editing, removal of saved adaptations and tracked undo. Preserve previous approved records if storage fails.
- [ ] **4. Demonstrate manually.** Save global “Make text larger,” visit a fresh fixture page with no approved record, and observe a generated/validated preview without Send or automatic save. Repeat with site/page scope and pending consent. Approve, reload and show reuse with zero model calls. Show changed-instruction reassessment, site-compatible/incompatible pages, correction, browser restart and storage failure.
- [ ] **5. Add automated tests.** `first_visit_instructions` covers all scopes, automatic request text, validation/preview, no Send and no auto-save. `no_instruction_no_request` and `consent_before_auto_upload` cover idle/pending cases. Keep `approval_only`, `unchanged_reuse`, `changed_page_or_instructions`, `site_reuse`, `save_failure`, `scope_precedence` and `image_ad_change` cases; assert no model call on incompatible site reuse or image/ad-only changes, but reassessment on changed alt text/labels/controls. Include reload/tab close/browser restart, extension update reapplication and storage quota failure.
- [ ] **6. Verify, review, show and stop.** `npm test -- tests/browser/storage.spec.js` reports zero failures. Update spec §§3, 5 and 8 with accepted matching/comparison decisions. Separate reviewer; with Git authorization commit `feat: apply standing instructions and reuse approved adaptations`. Update roadmap/show evidence and wait.

## Task 7: Add voice, one-time actions and spoken descriptions

**Result:** say “Open the menu” or ask for a page description, with typed input available when speech fails.
**Files:** Create `extension/{actions,speech}.js`, `tests/browser/{actions,speech}.spec.js`. Modify `extension/{panel,background}.js`, `extension/panel.html`, `docs/spec.md`, `docs/demo.md`, this plan.
**Interfaces:** `executeAction(action: Action, response: AgentResponse): Promise<{status:"done"|"already_done"}>`, `startListening(onText: (text: string) => void, onError: (message: string) => void): void`, `speak(text: string): Promise<void>`. Claimed/executed IDs persist across worker restarts within the browser session; actions are never saved as reusable adaptations.

- [ ] **1. Implement actions/speech.** Serialize actions per tab; claim ID first, recheck document/version and unique enabled visible target, then use built-in click/focus handlers. Never retry uncertain actions automatically; explain and require a fresh request. Descriptions leave the page unchanged. Use available Chrome recognition with `en-US` and `chrome.tts`, explicit microphone/read-aloud controls and the same text/spoken result/error. Stop listening on panel closure; cancel old speech on a new reply.
- [ ] **2. Demonstrate manually.** In the installed extension test real recognition/TTS, mic denial, VoiceOver navigation, one menu activation, ambiguous/stale targets and unchanged-page descriptions. Record actual availability/setup in `docs/demo.md`; a mock does not establish speech support.
- [ ] **3. Add automated tests.** `action_once` delivers the same reply twice and observes one activation. Missing/multiple/hidden/disabled/stale targets cause zero activations. `worker_restart` prevents replay of claimed actions. Description matches supplied content without DOM change. Missing recognition/mic denial keeps typed Send and readable errors usable.
- [ ] **4. Verify, review, show and stop.** `npm test -- tests/browser/actions.spec.js tests/browser/speech.spec.js` reports zero failures. Update spec §8 with tested setup/limitations. Separate reviewer; with Git authorization commit `feat: add voice actions and spoken descriptions`. Show results/update roadmap and wait.

## Task 8: Demonstrate the whole system and automate acceptance

**Result:** a repeatable demo of every promised feature, with honest recorded pass/fail results.
**Files:** Create `tests/browser/demo.spec.js`. Modify `tests/fakes.py`, `tests/fixtures/page.html`, `.github/workflows/ci.yml`, `README.md`, `docs/spec.md`, `docs/demo.md`, this plan.
**Interfaces:** Consume Tasks 1–7's endpoints/UI/APIs. Fakes implement `Model.complete` and tracing offline; the two services still exchange real local HTTP. `docs/demo.md` records observations, not planned checks as passes.

- [ ] **1. Prepare and demonstrate the complete flow manually.** Finish run instructions/fixtures, then use the installed extension with keyboard/VoiceOver: all controls reachable/named, focus maintained, 200% text/zoom and ordinary panel contrast >=4.5:1. Demonstrate all six spec acceptance examples, first-visit standing instructions, approval/rejection/reuse, site reuse/skip, restart, rollback preserving typed values and real speech. Record browser/OS/date/results and remaining limitations. Fix demonstrated integration issues within the agreed task scope before adding tests for them.
- [ ] **2. Add the end-to-end test.** Drive request → validation → preview → approval → reload → reuse, with unchanged model-call count after reload. Include first-visit automatic scoped instructions with no auto-save, correction, one-time action and description. Inject timeout, Validation outage and apply failure; require useful errors and preserved approved code. Include all six spec §7 acceptance examples. The CI harness mocks Chrome permission/speech APIs and cloud providers; record this boundary.
- [ ] **3. Verify local/PR acceptance.** `uv run pytest -q` and `npm test` both report zero failures; inspect actual PR CI runs using the same commands without cloud credentials. Manual Chrome/VoiceOver/real-speech evidence remains separately required.
- [ ] **4. Review, show and stop.** Separate reviewer checks coverage and recorded evidence. With Git authorization commit `test: verify the complete accessibility demo`. Update roadmap, show unfinished checks and wait before Task 9C.

## Task 9: Prepare hosting early, then complete delivery

Run these separately agreed parts at the roadmap positions above: **9A after Task 3, 9B after Task 5, 9C after Task 8**. Each part follows implementation → manual demonstration → automated checks/review and stops for the user. None authorizes a cloud change or merge by itself.

**Files:** In 9A create `deploy/{Dockerfile,compose.yml,compose.test.yml,Caddyfile,deploy.sh}`, `scripts/smoke.py`; modify `tests/fakes.py`, `.env.example`, `README.md`, `docs/demo.md`, `docs/spec.md`, this plan. In 9B extend `docs/demo.md` and fix only agreed integration paths. In 9C create `.github/workflows/deploy.yml`; modify deployment files, `.github/workflows/ci.yml`, `README.md`, `docs/demo.md`, `docs/spec.md`, this plan as needed.
**Interfaces:** `deploy/deploy.sh <commit-sha>` installs the exact revision, exits nonzero on failed health/readiness and restores previous working containers when available. `uv run python scripts/smoke.py --base-url <https-url> [--live-ai]` reads the demo token from environment, checks health/readiness and optionally submits a synthetic adaptation request. Secrets never appear as command-line arguments or committed files.

### Task 9A: Early hosting foundation

- [ ] **1. Discover and implement packaging.** Before cloud mutation obtain agreement on host/resources/deployment. Read existing EC2 host, SSH user/key and verified host key, HTTPS hostname/DNS, instance role/region/model, Langfuse host/keys and demo token without printing secrets. Missing values are named blockers. Build one Python image with the Node/Acorn parser runtime and locked packages; run separate Agent/Validation containers. Caddy exposes only Agent via HTTPS with timeout >240 seconds. Use an instance role and protected server environment file. Compose health/readiness checks exercise both services and their HTTP link. Local `compose.test.yml` selects test factories/fakes on localhost:8000 and is never deployed.
- [ ] **2. Demonstrate locally, then on the authorized host.** `docker compose -f deploy/compose.yml config --quiet` succeeds with example values. Start the test override, run the local smoke script, stop Validation and observe a nonzero result. A missing Docker runtime is a blocker. After separate deployment authorization, install the agreed branch revision on the host and run HTTPS smoke with `--live-ai`; inspect the real trace. Do not merge or enable deployment from PR code to obtain this evidence.
- [ ] **3. Automate and review what was demonstrated.** Run the local smoke success/outage cases repeatably and the current Python/parser CI suite after the manual run; configuration-only checks do not need artificial unit tests. Separate reviewer checks exact revision, HTTPS, internal Validation and live evidence. Record blockers/results, accepted hosting decisions and Node runtime instructions. With Git authorization commit `build: prepare early EC2 hosting`. Show/update roadmap and stop.

### Task 9B: Early installed-extension milestone

- [ ] **1. Connect the existing implementations.** After Tasks 4–5 and separate authorization for the deployed test, configure the installed extension to use the actual HTTPS endpoint. Fix only agreed integration issues; keep saved reuse and voice outside this milestone.
- [ ] **2. Demonstrate the full path manually.** On a fixture page send “Enlarge text”; observe real Agent/Programmer/Reviewer calls, Agent→Validation HTTP, checked code returned and a real userScripts preview. Confirm failed validation is not applied. Inspect usage/cost in the shared Langfuse trace and document exact browser/server revision. No local bridge or fake provider substitutes for this milestone.
- [ ] **3. Verify and review.** After the demonstration add an offline regression check for any integration fix, then run affected Python/browser checks. Separate reviewer inspects recorded real evidence. With Git authorization commit any agreed fixes/evidence, update roadmap and show remaining blockers; stop before Task 6. Missing cloud authorization/access leaves this milestone pending, even if independent local work is later agreed.

### Task 9C: Final CD and deployed acceptance

- [ ] **1. Implement CD.** Trigger on `push` to `main`, run the same Python/browser tests before deployment, and install the tested commit through SSH with pinned host verification. Use `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`, `EC2_KNOWN_HOSTS` secrets and serialize deployments. Failed install/health/readiness must fail the run and restore previous working containers when available. Keep PR CI free of deployments and cloud credentials.
- [ ] **2. Demonstrate deployment failure handling before merge.** With host authorization, a deliberately failing candidate must return failure and preserve/restore the working revision. Use an agreed candidate revision, never a direct change to `main`. Confirm branch protection where permissions permit. Record exact run/deployment instructions and results.
- [ ] **3. Automate/verify, review and hand over.** After the manual deployment check add regression coverage for any deployment logic requiring it; directly verify configuration. Run `uv run pytest -q`, `npm test` and the local container smoke checks, and inspect PR CI. Separate reviewer checks the full branch and matching spec changes. With Git authorization commit `ci: deploy tested services to EC2`; show the reviewable PR, roadmap and unfinished work, then wait. Plan/task approval is not merge authorization.
- [ ] **4. Verify after an approved merge.** Inspect the actual CD run, perform HTTPS smoke with `--live-ai`, and exercise the installed extension's main flow. Confirm both services use the merged revision and real Agent/Programmer/Reviewer Langfuse observations include usage/cost. Record links/results via an agreed follow-up documentation PR. Until this runs, final deployment and Part 2 remain unverified complete.

## Coverage and completion evidence

| Requirement | Task(s) | Evidence required at completion |
|---|---|---|
| Two HTTP services | 1, 9A, 9C | Local HTTP integration test and actual deployed readiness check. |
| Structured failures | 1–7, 9 | Contract, dependency, stale action, recovery, storage and deployment failure results. |
| Mocked tests on every PR | 1, 2, 4, 8 | Passing real CI runs without cloud dependencies; Node/Acorn available from Task 2. |
| CD to EC2 on merge | 9C | Actual `main` deployment run and HTTPS smoke. |
| AI as specified, traced | 2, 3, 9A–9C | Three routes/roles, three-attempt limit, parallel checks and live usage/cost evidence. |
| Early complete path | 3, 4, 5, 9A–9B | Real installed extension → HTTPS services → checked preview before reuse/voice expansion. |
| Basic accessible UI | 4–8 | Installed extension, keyboard/VoiceOver, enlargement and speech checks. |
| Branches/PRs and current spec | All | PR history and accepted implementation/design changes in matching PRs. |
| FR1–FR4 | 2, 5, 8 | Text/contrast, names/labels/states, generated DOM, menu and other keyboard-control tests plus manual acceptance. |
| FR7 — Responsive accessibility | 4, 5, 8 | Scope supporting layout changes during planning. Verify live reflow across widths and zoom, preserved interactions and undo. |
| FR5–FR6 | 3, 7, 8 | One-time voice action and accurate description with unchanged page. |
| First-visit standing instructions | 3, 6, 8 | Global/site/page cases without Send, permission before upload, checked preview and no save until approval. |
| Preview, feedback and reuse | 4–6, 8 | Scoped revisions, compatible/incompatible pages, correction, stale replies and browser restart. |
| NFR1–NFR4 | 1, 4–8 | Accessible panel, repeated-application/action safety, preserved approved code and structured errors. |

For the immediate demo work, implement each agreed step, demonstrate it manually, get a separate review, show the results and wait for the next agreed step. The evidence table records fuller course coverage for later work.

## References for implementation

- [Chrome userScripts](https://developer.chrome.com/docs/extensions/reference/api/userScripts): generated-code execution, host permission, user-script access and real API checks.
- [Acorn](https://github.com/acornjs/acorn/tree/master/acorn): parse JavaScript without running it; pin the approved version and parser options in Task 2.
- [LangGraph workflows](https://docs.langchain.com/oss/python/langgraph/workflows-agents): routing, parallel work and correction loops.
- [Langfuse and LangGraph](https://langfuse.com/integrations/frameworks/langgraph): trace instrumentation and live acceptance.
- [Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html): model interface; account-specific access needs a real check.
- [FastAPI testing](https://fastapi.tiangolo.com/tutorial/testing/): pytest/HTTPX service checks.
- [Playwright extensions](https://playwright.dev/docs/chrome-extensions): browser test setup; mocked checks do not replace installed Chrome acceptance.
- [GitHub deployment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments): PR/main triggers, secrets and serialized deployments.

## Plan handoff

Execution follows the demo-first roadmap and uses separate builder and reviewer agents for each agreed step. The coordinating assistant shows the result and waits before the next step. Cloud work, new dependencies, Git publication and merges use their applicable authorization.
