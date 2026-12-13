# Reliable Browser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Preserve intent through clarification, expose only eligible browser actions, and prove bounded, observable recovery for the recorded journeys.

**Architecture:** Keep the existing model planner and packaged executor. Resume server-owned clarification against its original browser observation; use exact local bindings and a shared read-only text preflight. Track document, route and layout separately and bound the whole active turn.

**Tech Stack:** Python >=3.12, FastAPI, LangGraph, Chrome extension JavaScript, Node test runner, native Chrome/CDP.

**Spec:** `docs/superpowers/specs/2026-12-10-reliable-browser-design.md`

## Global Constraints

- No new runtime dependencies.
- Preserve consent, exact document targeting, original content, form state, protected interactions, rollback, and undo.
- Existing inspection budget: 240 seconds across all continuation rounds; an answer starts a new active turn.
- Keep all changes local; preserve pre-existing untracked implementation and review against `/tmp/oz-reliability-baseline` instead of committing it.
- Distinguish measured fixture reliability, public-site results, safe rejection, and reading recovery.

## Review Focus

- A previously offered control is replaced or its name, destination or enclosing context changes while a question is pending; no substitute receives focus (Task 2).
- Two answer submissions race, or the service restarts; only one live question token can resume, and expiry is explicit (Task 2).
- A same-document route replaces content without a reload; only fragment changes can preserve task applicability (Task 3).
- Preflight finishes after a newer request or while the panel closes; stale eligibility cannot enable controls (Task 4).
- Provider work stalls across several evidence rounds; one deadline cancels the task and late work cannot commit a result (Task 5).

---

### Task 1: Restore a trustworthy test baseline

**Files:** Modify `tests/browser/context-panel.test.cjs`, `tests/browser/dom-map.test.cjs`, `tests/browser/preview-worker.test.cjs`, `tests/unit/test_context_outcomes.py` only as needed to represent current browser APIs and semantic assertions.

**Interfaces:** Consumes current extension DOM and Chrome APIs; produces working regression harnesses without product changes.

- [x] Run `node --test tests/browser/*.test.cjs` and `.venv/bin/python -m unittest discover -s tests/unit -v`. Expected: reproduce recorded baseline failures.
- [x] Restore missing DOM methods/constructors and stale wording assertions; preserve behavioral assertions.
- [x] Run both commands and `.venv/bin/python -m unittest discover -s tests/http -v`. Expected: no failures; native tests may skip until Chrome is configured.
- [x] Record baseline fixes and counts; no commit of pre-existing work.

### Task 2: Resume exact clarification choices

**Files:** Modify `services/common/context_contracts.py`, `services/agent/context_workflow.py`, `services/agent/agent_api.py`, `services/agent/prompts.py`, `services/common/settings.py`, `extension/dom-map.js`, `extension/panel.js`, `extension/panel.html`; add `services/agent/clarification.py`, `tests/unit/test_reliable_clarification.py`; extend HTTP/panel/native fixtures.

**Interfaces:** Produces `ClarificationAnswerRequest(session_id, question_id, answer, choice_id=None)` and `POST /inspection-requests/{request_id}/answer`. `NeedsClarificationReply` supplies `question_id` and browser-derived `choices`. `Clarification.choice_element_ids` names at most eight observed controls. `ControlCandidate.location` provides bounded browser-derived context. `_Run` owns the original request and pending question.

- [x] Write tests for exact option, “The one in Quick links”, omitted later candidate sample, unknown token, duplicate answer, changed document/node/meaning, and a planner attempting a different option. Assert exact focus ID, zero planner calls after unique choice, and no effect on stale target.
- [x] Run `.venv/bin/python -m unittest discover -s tests/unit -p test_reliable_clarification.py -v`. Expected: failures for missing resumable question behavior.
- [x] Add typed server-owned question state, deterministic option resolution and target constraints. Reuse the original overview for answers. Preserve legacy questions, cap answers at two, and freeze original focus bindings in Chrome. Add accessible option buttons and answer transport to the panel.
- [x] Run Python unit/HTTP and JavaScript suites. Expected: all pass; panel sends answers without starting another overview.
- [x] Record exact test results and any interface decisions in the ledger.

### Task 3: Separate document identity from fragment changes

**Files:** Modify `extension/background.js`, `extension/panel.js`, `extension/preview.js`, `extension/text-scale.js`; extend `tests/browser/context-panel.test.cjs`, `tests/browser/preview-worker.test.cjs` and native tests.

**Interfaces:** Consumes exact Chrome document IDs; produces route equality ignoring fragments only, while preserving path/query invalidation and target checks.

- [x] Add a pending-request hash update test expecting no cancellation; route changes and same-URL document replacement must still cancel. Add action preparation during a hash update.
- [x] Run `node --test tests/browser/context-panel.test.cjs tests/browser/preview-worker.test.cjs`. Expected: hash regressions fail.
- [x] Probe identity on URL events before invalidation; compare route independently from document. Keep document-targeted execution and live target checks.
- [x] Run the same command. Expected: all pass, including existing tab-switch/navigation races.
- [x] Record results in the ledger.

### Task 4: Gate text actions with shared browser preflight

**Files:** Modify `extension/text-scale.js`, `extension/preview.js`, `extension/panel.js`; extend panel tests and `tests/browser/native-text-scale.test.mjs`, `tests/fixtures/text-scale-home.html` or add a dedicated reliability fixture.

**Interfaces:** Produces `ozTextScale.preflight(command)` returning `{preview: {eligible, reason}, reading: {eligible, reason}, excerpts}` without effects. Worker `text_target_summary` carries this result. Panel eligibility is transient and tied to exact adaptation, observation and document.

- [x] Test empty/hidden description, a nearby label, supported paragraphs, readable but unsupported enlargement, stale preflight reply, and clipping recovery. Assert both actions disabled until preflight; invalid descriptions never advertise readiness.
- [x] Run panel tests and native regression. Expected: eligibility assertions fail before implementation.
- [x] Reuse the exact binding and text-run predicates for preflight and execution. Preserve independent reading eligibility and browser-measured fit/rollback.
- [x] Run panel and native suites. Expected: correct eligibility, exact excerpts, unchanged page before Preview, and successful undo/RTL reading recovery.
- [x] Record results in the ledger.

### Task 5: Bound and observe inspection work

**Files:** Modify `services/agent/context_workflow.py`, `services/agent/agent_api.py`, `services/common/bedrock_client.py`, `extension/panel.js`, and capture code only if reproduction establishes a producer defect; add focused Python and browser regressions.

**Interfaces:** Consumes `_Run.expires_at`; applies the remaining budget to every graph invocation. Produces safe stage/duration/count logs and panel-local stage attribution, with a bounded number of context exchanges and unchanged typed error envelope.

- [x] Add tests for a provider coroutine that never returns, several continuation rounds sharing one deadline, cancellation, repeated/no-progress evidence, and contradictory child counts. Assert no provider use of rejected evidence, bounded completion and explicit recovery.
- [x] Run focused tests. Expected: remaining-deadline regression fails on the old per-HTTP timeout behavior.
- [x] Enforce remaining deadline in the workflow, stop repeated exchanges, and log stage/time/count without prompts, page text or credentials. Keep the task on explicit fresh-inspection recovery. Repair a capture producer only if a failing reproduction identifies it.
- [x] Run all Python and JavaScript suites. Expected: pass; stalled and contradictory cases terminate at the correct stage.
- [x] Record results in the ledger.

### Task 6: Native acceptance, performance evidence and independent review

**Files:** Extend native tests/fixtures; write `docs/research/2026-12-11-reliability-verification.md`; update `README.md`, `docs/spec.md` and this plan with actual behavior and remaining limits.

**Interfaces:** Consumes all preceding contracts; produces reproducible commands, per-scenario outcomes and timings, and an independent defect-first review against the source baseline.

- [x] Run all Python unit/HTTP, Node browser tests and native Chrome journeys with no native skips. Repeat reliability fixtures at desktop/narrow widths and 125% zoom; measure exact focus, text, rollback and undo.
- [x] Repeat public journeys with live services/provider where available. Expected: report every attempted result, including failures; do not substitute fixture success for live-model reliability.
- [x] Generate a complete diff against `/tmp/oz-reliability-baseline` and dispatch one fresh reviewer with review-agent and the design/plan/ledger. Expected: every actionable regression reported, with no edits by reviewer.
- [x] Reproduce important findings with failing tests, fix in one pass, rerun relevant tests and the full suite. Record deferred minor findings and rulings.
- [x] Save evidence and a final self-contained report. Preserve source changes locally for user inspection.
