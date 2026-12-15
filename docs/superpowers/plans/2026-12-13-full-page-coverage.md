# Full-page observation and coverage implementation plan

> **For agentic workers:** Use superpowers:executing-plans with the project's separate builder/reviewer requirement. Track progress below; do not commit unrelated existing work.

**Goal:** Interpret ordinary broad requests, select complete intended content and measure/repair requested effects using full-page visual context.

**Architecture:** Retain the existing three model roles and browser-owned original-node bindings. Extend observation and request-to-result contracts, then measure outcomes locally and use up to five correlated correction opportunities.

**Tech Stack:** Chrome MV3 JavaScript, CDP debugger, Python/Pydantic/FastAPI/LangGraph, Amazon Bedrock. No new dependencies.

**Spec:** ../specs/2026-12-13-full-page-coverage-design.md

## Global constraints

- User approved the complete scope and implementation; no repeated approval pauses within it.
- Preserve permissive beta Preview/Undo and ordinary-language understanding.
- No site-specific product branches, extra model role, appearance veto or hard limit on requested regions.
- Existing untracked project is the working baseline; stay in feature/bare-minimum-impl. Do not commit/reset/move it.
- Follow project verification order: implement, demonstrate manually, add automated regressions. Existing baseline tests may run first.
- Never print .env, secrets, image data or form values in diagnostics.

## Review focus

- Coordinate alignment/privacy below fold and while scrolled; tests in Task 1.
- Boxless/nested groups and summarized ancestors; tests in Task 1.
- Region overlap and actual child CSS overrides; tests in Task 3.
- Receipt correlation, stale navigation and Undo during correction; tests in Task 4.
- Natural-language broad intent with narrow actions/descriptions still correct; tests in Tasks 2 and 5.

## Task 1: Full-page capture and semantic mapping

Files: extension/manifest.json, screen-capture.js, visible-map.js, capture.js; capture/map browser regressions.

Consumes/produces: Spec observation fields; `observeScreen(query, options)` may accept full-page options. `observeScreenTargets(viewId,targetIds,obligations)` binds the registered original roots and returns independent inventory summary when available. Keep old call signatures valid. Readable region image inspection uses the existing discovery exchange with explicit coordinate bounds.

- [x] Implement debugger capture/fallback, masked overview/viewport/detail images and image metadata.
- [x] Preserve semantic ancestors/descendant geometry, actual viewport flags and offscreen adaptation binding.
- [x] Demonstrate native Chrome capture on real scrolled pages; inspect masks and field exclusion locally.
- [x] Add and run capture/map regressions; independently review privacy and geometry.

## Task 2: Requested obligations and service workflow

Files: services/common/screen_contracts.py, context_contracts.py, bedrock_client.py; services/agent/screen_workflow.py, context_workflow.py, prompts.py, agent_api.py; services/validation/prompts.py and contracts/checks as needed; unit/HTTP tests.

Consumes/produces: Exact optional fields in spec. NeedScreenTargetsReply/CompleteReply carries obligations. Initial Agent gets images plus structured map; original request and source phrases retained. Correction handoff correlated by existing session/document/request and a fresh one-use continuation per correction. Selection repair and effect repair share five allowances; don't charge user waiting time.

- [x] Implement image contracts/provider transport and selection obligations without per-page generated schema.
- [x] Carry obligations into verified scope, Programmer and Reviewer; return missing-intent selection to Agent with new binding.
- [x] Implement post-Preview receipt/correction continuation retaining previewable partial artifact.
- [x] Demonstrate model/contract path, then test legacy and new contracts, scope/correction/cancel semantics.

## Task 3: Independent browser inventory and outcome measurements

Files: new extension/effect-coverage.js, executor.js, preview.js; targeted browser regressions. Coordinate minimal capture injection integration with Task 1/controller.

Consumes: `obligations`, exact ScreenTargetBinding and original root DOM nodes. Produces `effectReceipt` per spec, per-effect actual result and correction evidence. Expose local `ozEffectCoverage` with inventory/baseline/measure helpers; keep provider selectors out of the expected denominator. Executor applies tracked helpers and returns receipt in status.

- [x] Inventory eligible original text/link/element owners independently of generated selectors; deduplicate overlaps.
- [x] Capture first-write baselines; measure requested common properties, distinguish unknown/unavailable and already satisfied.
- [x] Provide tracked descendant text styling where needed, preserving cleanup; arbitrary generic operations remain permitted.
- [x] Demonstrate child color override/three-region result and Undo, then add native/contract regressions.

## Task 4: Panel and end-to-end integration

Files: extension/background.js, panel.js, panel.html and integration adjustments; context-panel/preview tests.

Consumes all prior interfaces. Pass obligations through binding and Preview; handle images beyond viewport without claiming visibility. Show measured per-region effects. Send receipt on automatic failure-only correction; keep Undo usable, cancel stale work, verify Undo before replacement, preserve useful prior artifact when possible.

- [x] Update capture disclosure and protocol capability/shape checks.
- [x] Wire outcomes and correction lifecycle; preserve preview state across background correction.
- [x] Demonstrate actual panel correction/cancel/Undo; add regressions after demonstration.

## Task 5: Real-site acceptance and final review

Files: tests/live/beta-regression.mjs or dedicated full-page runner; docs/research/2026-12-13-full-page-coverage-verification.md; README and current roadmap.

- [x] Wait for page content/load readiness, handle already-authorized consent, establish independent expected nodes.
- [x] Run MDN, Geektime, Wikipedia, GOV.UK, Ynet, Walla broad requests and both Walla color cases; capture first-pass/repair results and timings. Walla all-headlines provider-capacity failure explicitly accepted for now.
- [x] Run narrow-request regressions, relevant Python/HTTP/Node/native suites and exact Undo checks.
- [x] Obtain fresh independent review, resolve substantial findings, document remaining gaps without claiming universal reliability. Description claim recovery remains separate work; its misleading stale-error reporting is fixed.

## Progress and rulings

- 2026-12-13: Design approved. Implementation started. Working in existing feature checkout because current extension/services and preexisting untracked work live here; a fresh git worktree would omit this baseline.
- Existing Node browser baseline passed. Python baseline in progress; full output /tmp/oz-fullpage-unit-baseline.log.
- Implementation is authorized for all five tasks. Separate builders/reviewers satisfy project skill; controller coordinates shared contracts and integration. No automatic commits.

### Implementation checkpoint

- Tasks 1–4 implemented and independently reviewed. Native demonstrations cover full-page/RTL capture, semantic containers, descendant effects, correction replacement/cancellation, and exact Undo.
- Final automated evidence: 205 Python unit + 31 HTTP tests; 155 Node tests passed with one native-only skip; 15 native effect tests. Capture-specific evidence: 18 unit and three focused covered-window/native geometry checks, plus earlier full-page/RTL checks. Logs: `/tmp/oz-fullpage-final-{unit,http,node}-v2.log`.
- First two real-site rounds retained under `/tmp/oz-beta-regression/fullpage-coverage{1,2}-*.json`. Round 2 fixed capture startup and MDN response failures; it also exposed unhelpful correction diagnostics, overcounted foreground owners, and incomplete broad selection. These are not counted as final acceptance passes.
- Correction feedback now carries original-root-relative owner paths and actual/expected CSS values. Text-property inventories measure text owners independently of background-surface inventories. Native demonstration: 16 text owners, 44 background owners, four true background misses, successful correction and exact Undo.
- The real-site harness now permits below-fold broad adaptation targets and checks effective font size plus actual glyph growth, rather than requiring rounded single-character boxes to scale exactly. It independently excludes ancestor-hidden content and retains omitted visible title/content as failures. Final real-site runs and report complete; reasonable scope differences are annotated without rewriting raw verdicts.
- User approved expanded map/image budgets, 15-second captures, five code attempts and five coverage corrections, retaining the cumulative 240-second processing budget. Implemented and verified.
- Round 4 passed Geektime's three cards/multiple properties, Walla's three yellow cards, GOV.UK's broad result-area changes and narrow focus, and Ynet enlargement with warnings. MDN changed all 500 selected title/body owners; the independent 512-owner oracle included a local navigation sidebar that the Agent reasonably excluded.
- Round 5 repaired the Wikipedia generic-helper mismatch and passed all 1,343 rendered text owners across article, Contents and Appearance, with exact Undo. Independent review also approved overlap/cancellation regressions and AP's honest error reporting.
- User accepted Walla input capacity and asked the Agent to decide minor article-scope ambiguity without blocking. These decisions are recorded in the design and verification report. No Walla-specific workaround was introduced.
