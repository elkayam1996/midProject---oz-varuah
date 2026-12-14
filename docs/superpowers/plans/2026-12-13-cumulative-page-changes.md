# Cumulative Page Changes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Use separate builder and reviewer agents as required by the project skill. Steps use checkbox (`- [ ]`) syntax. The project's implementation → manual demonstration → automated regression order overrides the skill's default test-first order.

**Goal:** Support N successive changes on the currently loaded page, preserve their cumulative effects, and provide one Reset all changes control.

**Architecture:** Keep private per-request journals in the existing packaged `ISOLATED` and generated `USER_SCRIPT` runtimes, coordinated by a document-owned session ledger. Small synchronous DOM metadata orders mutations and gives later requests ownership of the properties they change; Reset restores both worlds in reverse mutation order. Existing models receive fresh current-page evidence and concise applied-request context.

**Tech Stack:** Chrome MV3 JavaScript, existing native Chrome harness, Python/Pydantic/FastAPI/LangGraph, Amazon Bedrock. No new dependencies or permissions.

**Spec:** [Cumulative changes design](../specs/2026-12-13-cumulative-page-changes-design.md)

## Global Constraints

- N successive changes; no preset request-count cap.
- One public **Reset all changes** control; no stepwise Undo or history editor.
- Current loaded document only; no persistence or replay after refresh/navigation.
- Preserve the three model roles, ordinary-language interpretation and permissive beta appearance warnings.
- Preserve existing **15-second capture**, **240-second active processing per request**, **five generation attempts**, and **five shared selection/effect corrections per logical request**.
- Preserve the packaged text path without requiring user scripts. Do not introduce website-specific branches or regenerate all earlier adaptations for each request.
- Keep references, values, code and cleanup closures private in their existing execution world. Shared DOM coordination data contains identifiers/counters/ownership only and never grants scope.
- Do not serialize old screenshots, raw HTML, journals or field values into applied-request history.
- The user subsequently authorized implementing the Task 4 viewport-targeting fix first. The remaining cumulative-change work still awaits plan review. Do not commit/push unless authorized.
- Existing local `.agents/` and `.vscode/` files remain outside this feature's changes.

## Review Focus

- Identical generated code for distinct user requests must execute twice; redelivery of one attempt must not. Covered by Tasks 2 and 4.
- An older live callback must retain unrelated behavior but not overwrite a newer same-value or different-value property claim. Covered by Tasks 1–3.
- Reset across mixed worlds must follow actual mutation order and stop at a failed restoration before older dependent actions. Covered by Tasks 2–3 and 6.
- Reset, panel closure or worker restart between reservation, write and acknowledgement must not lose cleanup or allow late reapplication. Covered by Tasks 3 and 5–6.
- A prior section title moving offscreen or a sticky header temporarily covering an unchanged node must not prevent styling its still-rendered descendants. Covered by Tasks 4 and 6. The current exposure veto is confirmed in source; the exact reported Geektime request still needs end-to-end reproduction.

---

## File responsibilities

| File | Responsibility |
|---|---|
| New `extension/change-coordination.js` | Synchronous opaque node tokens, generation, mutation sequence and per-slot ownership shared by both worlds |
| New `extension/change-session.js` | Isolated document ledger, mutation reservations, applied-request summaries and reconciliation state |
| `extension/executor.js` | Private per-change records, tracked helpers, owner-aware writes and individual journal-action restoration |
| `extension/effect-coverage.js` | Per-change baseline lifetime and current/historical effect receipts |
| `extension/text-scale.js` | Packaged operations using change identities; measurements that do not undo later requests |
| `extension/preview.js`, `background.js` | Cross-world dispatch, reservation/acknowledgement, correction and global Reset orchestration |
| `extension/capture.js`, `dom-map.js`, `visible-map.js` | Current modified-page capture plus metadata exclusion and session snapshot |
| `services/common/context_contracts.py`, `services/agent/screen_workflow.py`, `context_workflow.py`, prompts | Typed concise applied-request context and latest-request interpretation |
| `extension/panel.js`, `panel.html` | N-change status, Preview, Reset all, pending-work cancellation and reopen behavior |
| Browser/unit/HTTP/live tests and verification report | Independent cumulative-result and complete-reset evidence |

## Shared interface decisions

These names are the contract between tasks. Keep runtime-only references and closures out of the serializable types.

```ts
type RuntimeKind = 'packaged_text' | 'generated';
type ChangeTicket = {
  document_id: string; generation: number; base_revision: number;
  change_id: string; change_order: number; attempt_id: string;
  request_id: string; artifact_version: string; runtime: RuntimeKind;
  mode: 'append' | 'replace';
};
type JournalHead = {
  change_id: string; attempt_id: string; runtime: RuntimeKind;
  mutation_sequence: number;
};
type OwnershipClaim = {
  node_token: string; allowed: string[]; mutation_sequence: number;
  previous_owners: Array<{slot:string; owner_token:string|null}>;
};
type AppliedChangeSummary = {
  change_id: string; request_id: string; request: string;
  outcome: string; targets: string[];
};
type ChangeSessionState = {
  document_id: string; generation: number; revision: number;
  applied_count: number;
  phase: 'idle' | 'applying' | 'replacing' | 'resetting' | 'cleanup_pending';
  pending: ChangeTicket | null; changes: AppliedChangeSummary[];
};
type RuntimeChangeState = {
  change_id: string; attempt_id: string; artifact_version: string;
  state: 'applying' | 'applied' | 'cleanup_pending' | 'restored';
  head: JournalHead | null; effect_receipt?: EffectReceipt;
};
```

`EffectReceipt` is the existing serialized effect-coverage receipt. `document_id` is the existing browser observation document ID. Chrome dispatch also retains the existing `chromeDocumentId`; a URL alone never identifies a session. Browser-created UUIDs identify changes/attempts. A replacement preserves `change_id`, `change_order` and the logical request's first-write baseline; it changes `attempt_id` and may change the artifact hash. The same ticket is idempotent.

Session revisions describe accepted extension transitions, not every website mutation. Every new inspection saves its generation/revision; every apply/reset/replace checks those values at the document write boundary. A completed reset creates a fresh generation with empty records/history.

### Task 1: Shared coordination and the document session

**Files:** Create `extension/change-coordination.js`, `extension/change-session.js`; modify metadata-copy/filter paths in `extension/dom-map.js`, `visible-map.js`, `capture.js`; create `tests/browser/change-session.test.cjs` and metadata cases in `tests/browser/dom-map.test.cjs`.

**Interfaces:**
- `ozChangeCoordination.ensure(documentId): {generation:number}` initializes or reconciles the existing namespaced coordination node; it does not authorize execution.
- `ozChangeCoordination.claim(ticket, node, slots: string[]): OwnershipClaim` synchronously allocates an action sequence and claims permitted slots; slots are `style:<canonical-longhand>`, `attribute:<name>` or `structure`.
- `ozChangeCoordination.restoreClaim(ticket, claim: OwnershipClaim): void` restores only still-owned metadata for a private recorded failed/reverted action. `advanceGeneration(): number` invalidates prior tickets for new writes. Recorded restoration remains possible after revocation; reset never uses the normal claim/write path.
- `ozChangeSession.read(): ChangeSessionState`; `reserve(ticket, summary): ChangeSessionState`; `finish(ticket, runtimeState): ChangeSessionState`; `beginReset(): ChangeSessionState`; `finishReset(): ChangeSessionState`.
- Session methods keep private reference-bearing data private and reject a second reservation or stale generation/revision. Missing public coordination metadata cannot erase a private ledger or create wider authority.

- [ ] Implement shared opaque tokens/ownership and the isolated ledger. Preserve previous marker attributes if a name collision exists; initialize all state from the current document, not a prior URL's storage entry. Canonicalize shorthand slot ownership and treat same-value writes as claims.
- [ ] Add `stripChangeMetadata(original, clone)` to the coordination module and call it for every exported HTML clone. Ignore only extension-owned metadata mutations when updating map bookkeeping; retain real style/DOM changes in current evidence.
- [ ] Demonstrate two native execution worlds claiming different slots of the same element and show a current-page HTML/map export without coordination metadata. Keep the demonstration under `/tmp`, with values and DOM references absent from shared metadata.
- [ ] Add regressions named `same_value_newer_claim_owns_slot`, `older_owner_keeps_unrelated_slot`, `metadata_does_not_authorize_targets`, `metadata_missing_reconciles_without_new_session`, and `capture_excludes_only_coordination_metadata`. Assert old color writes are skipped while old padding writes remain possible; cloned marker IDs never supply target authority.
- [ ] Run `node --test tests/browser/change-session.test.cjs tests/browser/dom-map.test.cjs`; require no failures. Obtain independent review before Task 2.

### Task 2: Per-change journals, ownership and baselines

**Files:** Modify `extension/executor.js`, `extension/effect-coverage.js`; create `tests/browser/cumulative-executor.test.cjs`; extend `tests/browser/native-effect-coverage.test.mjs` and create `tests/browser/native-cumulative-changes.test.mjs`.

**Interfaces:**
- Extend `ozPreview.prepareBinding(bindingId, selectors, options)` with `options.changeTicket`; prepared bindings are keyed by `attempt_id` rather than one global slot.
- Extend `ozPreview.apply(command, entry)` with `command.change_ticket: ChangeTicket`; return `RuntimeChangeState` for that attempt. Maintain an internal `Map<change_id, records>` instead of one `active` record.
- `ozPreview.listChanges(): RuntimeChangeState[]`; `ozPreview.revoke(changeId?: string): void`; `ozPreview.undoHead(head: JournalHead): Promise<RuntimeChangeState>` verifies that the requested head is that record's highest remaining private action and restores exactly it, or throws a retryable failure without discarding it.
- `ozEffectCoverage.baseline(inventory, correlation)` adds `change_id`; `releaseChange(changeId): void` frees a completed rollback/reset baseline. Corrections reuse it; independent changes do not.

- [ ] Convert apply/prepare/cancel/status to change/attempt identities while retaining code hash validation. Remove single-active refusal only after each attempt has its own binding, baseline, journal and cancellation state.
- [ ] Route all tracked style, attribute, structural, listener and cleanup actions through ownership and global mutation sequence allocation. Use original node references for restoration. An older helper skips only superseded slots; its unrelated behavior remains live. Restore any newly claimed metadata when a write throws before it can be journaled.
- [ ] Make `revoke` suppress future callbacks immediately. Make `undoHead` restore one latest journal action and stop on failure; do not continue into older dependencies. Keep the existing conditional restoration of later site/user changes and live control state.
- [ ] Demonstrate three overlapping requests locally: red title, blue title, and larger title. Show identical code in two different change IDs applying twice, repeated delivery of one attempt applying once, and old event callbacks respecting a newer same-value claim.
- [ ] Add assertions for `distinct_requests_with_same_hash_apply_twice`, `same_attempt_is_idempotent`, `new_request_relative_size_uses_current_value`, `correction_reuses_its_original_baseline`, `older_callback_cannot_override_newer_slot`, `later_change_can_edit_inserted_node`, and `failed_latest_attempt_preserves_prior_records`. Include CSS shorthand, `style` attribute replacement, tracked stylesheet insertion plus later inline override, and structural removal containing a newer-owned descendant.
- [ ] Run `node --test tests/browser/cumulative-executor.test.cjs tests/browser/preview-executor.test.cjs` and `CHROME_FOR_TESTING_BIN="$CHROME_FOR_TESTING_BIN" node --test --test-concurrency=1 tests/browser/native-effect-coverage.test.mjs tests/browser/native-cumulative-changes.test.mjs`. Require executed native tests, not a skip-only result; independently review journal/ownership behavior.

### Task 3: Mixed-world orchestration, correction and complete reset

**Files:** Modify `extension/preview.js`, `background.js`, `text-scale.js`, `capture.js`; extend `tests/browser/preview-worker.test.cjs`; create `tests/browser/cumulative-worker.test.cjs`; extend `tests/browser/native-cumulative-changes.test.mjs`.

**Interfaces:**
- Worker messages: `preview_apply` carries a reserved ticket; new internal `preview_replace` carries the current `change_id`, replacement artifact and expected session state; new public `preview_reset_all` has the current document identity.
- `preview_status` returns `{session:ChangeSessionState, latest:RuntimeChangeState|null}`. Keep a temporary adapter for existing single-change callers until Task 5 removes their singleton assumptions.
- Internal `readChangeSession(page)`, `reconcileChangeSession(page)`, `replaceChange(page, request)` and `resetAllChanges(page)` live in `preview.js`. Dispatch always addresses the originating browser document and recorded runtime.
- Packaged `ozTextScale.apply/status/recover/cancel` accept the same `ChangeTicket`. Its internal monitors are keyed by change ID and expose read-only measurements; they do not autonomously restore/reapply a previous change.

- [ ] Load coordination/session scripts before capture and the relevant coordination script before either executor. Reserve before dispatch; acknowledge after the runtime result. Store pending reservations in the document so a worker restart can query the runtime and adopt a completed attempt without executing it again.
- [ ] Implement append and current-change replacement across either runtime. Revoke the replaced attempt, undo only that logical change's actions, then apply the candidate using its retained baseline. Restore a previous useful candidate only after replacement cleanup succeeds and existing original bindings permit it. Do not rewind earlier successful changes.
- [ ] Implement Reset all: invalidate pending work immediately, advance generation, revoke both runtimes, query their highest remaining journal heads, and restore the greatest `mutation_sequence` repeatedly. Stop at the first failure with `phase:cleanup_pending`; retain cursor and history. Clear records, baselines and metadata only after all heads are empty.
- [ ] Replace packaged resize/status auto-Undo with remeasurement and advisory state. Mark an earlier affected measurement as superseded by a later intentional change; no old monitor may roll back or reapply over the later request.
- [ ] Demonstrate packaged → generated → packaged changes on one document, then a late earlier listener write to an unrelated property and a full reset. Restart the worker between runtime completion and ledger acknowledgement; show no duplicated effect.
- [ ] Add `mixed_world_reset_uses_mutation_order`, `reset_retries_failed_head_before_older_actions`, `reset_revokes_delayed_dispatch`, `worker_restart_adopts_acknowledgement_once`, `latest_correction_preserves_earlier_changes`, `older_correction_cannot_replace_after_newer_commit`, and `resize_does_not_reapply_old_request` regressions. Assert reset remains usable if generated-script access disappears after a generated change; report incomplete restoration without clearing its record if that runtime cannot be reached.
- [ ] Run `node --test tests/browser/preview-worker.test.cjs tests/browser/cumulative-worker.test.cjs` and the native cumulative test file. Require no failures and separate review of interrupted reset/replacement.

### Task 4: Fresh evidence and applied-request context

**Files:** Modify `services/common/context_contracts.py`, `services/agent/screen_workflow.py`, `services/agent/context_workflow.py`, `services/agent/prompts.py`, `services/validation/prompts.py`, `services/agent/agent_api.py`; modify `extension/capture.js`, `visible-map.js` where needed; create `tests/unit/test_change_context.py` and `tests/http/test_cumulative_requests.py`; extend `tests/browser/native-screen-observation.test.mjs`.

**Interfaces:**
- Add Pydantic `AppliedChangeSummary` matching the serializable browser shape above and `AppliedChangeContext(document_id, generation, revision, applied_count, changes)`.
- Add optional `change_context: AppliedChangeContext | None` to `StartInspectionRequest` and `ScopedPageContext`; old requests without it keep working. Validate that its document matches the fresh observation, that count matches local summary entries, and that changes contain no duplicate logical IDs. Do not impose a fixed maximum number of entries.
- Advertise `cumulative_change_context: true`. New panel sends the optional field when supported; absence does not prevent ordinary fresh-page requests.
- Screen capture returns the fresh observation plus its captured session generation/revision. Applied summaries are read from `ozChangeSession`, never inferred from arbitrary page metadata.

- [ ] Carry the compact history through selection, scoped generation and review. Include user request, outcome and safe target descriptions only; do not attach prior code, selectors as authority, screenshots, HTML or journals. Corrections update their logical entry instead of adding a new user request.
- [ ] Update prompts so the new request acts on current observed content, later explicit instructions supersede earlier ones, and prior requests are not reapplied. Resolve references such as “those cards” against the fresh map. Preserve the existing reasonable-scope behavior and rendered-offscreen adaptation support.
- [x] Separate adaptation eligibility from viewport exposure in the shared `screen_contracts.validate_selection` (used by `screen_workflow`) and `visible-map.bindScreenTargets`/`revalidate`. A still-rendered original node must not become uneditable solely because scrolling temporarily puts it under a sticky header. Retain document/node identity checks and current exposure facts for descriptions and direct interactions. Audit the dialog branch separately so an unrelated/offscreen dialog cannot turn temporary coverage into an adaptation veto. Reuse this behavior during automatic correction; no site-specific exception. Completed independently before the cumulative-change tasks, including panel ID transport and matching prompt guidance.
- [ ] Demonstrate two mocked service exchanges with distinct request/change IDs and identical artifact hashes, current modified computed values, and a short prior-target description. Demonstrate that resetting history sends an empty context on the next request.
- [ ] Add tests for fresh current-page selection, contextual pronouns, absent/legacy context, wrong-document context, no fixed change-count validator, correction keeping one history entry, and generated-code input excluding historical raw evidence. Add `adaptation_survives_heading_offscreen`, `adaptation_survives_sticky_header_coverage`, and `correction_after_scroll_preserves_original_node`: use the same paragraph exposed, under a fixed header and fully outside the viewport; assert selection/application/correction can address it in all three positions while a replaced original node is still detected. Keep description/focus exposure tests. Include an unrelated open dialog and use no Geektime-specific selector.
- [ ] Run `.venv/bin/python -m unittest discover -s tests/unit -p 'test_change_context.py' -v`, `.venv/bin/python -m unittest discover -s tests/http -p 'test_cumulative_requests.py' -v`, and the native screen-observation regression. Require no failures and review the context/authority distinction.

### Task 5: Panel behavior for N changes and one reset

**Files:** Modify `extension/panel.js`, `panel.html`, `panel.css` only if the existing layout needs a count label; extend `tests/browser/context-panel.test.cjs` and create `tests/browser/cumulative-panel.test.cjs`.

**Interfaces:**
- Replace `activeVersion` as the session source of truth with `ChangeSessionState`; retain the latest artifact only as the current Preview candidate.
- Label the existing undo control **Reset all changes** and send `preview_reset_all`. Display `"1 change applied"` or `"N changes applied"` from the browser session, not from a local click counter.
- Automatic correction uses `preview_replace`, never `preview_reset_all`. New inspection includes supported `change_context` and captured generation/revision.

- [ ] Remove the panel's different-active-version apply veto. Keep Send usable after a successful change, inspect the currently modified page, and let subsequent Preview append to its session. Repeated Preview of the same attempt does not increase the count.
- [ ] Make Reset cancel the active inspection/correction and page-effect connection immediately, then run global reset. Keep Reset available while a model request is waiting. A late reply from the old generation cannot restore effects or history.
- [ ] On panel reopen or tab return, query the live document session and recover the applied count/reset state. A fresh document begins empty; clear obsolete saved panel artifacts. On incomplete cleanup, keep count/history and the same reset control with an accurate retry message. Show Reset whenever there is an applied change, a pending attempt with writes, or incomplete cleanup—even if the first attempted change never committed and the applied count is zero.
- [ ] Demonstrate five sequential requests through the panel, including a failed sixth, and show one reset restoring the accumulated changes. Close/reopen the panel midway; verify the count and reset still work. Do not introduce a step list or individual Undo controls.
- [ ] Add `five_requests_accumulate_and_one_reset_clears`, `failed_new_request_keeps_count_and_effects`, `reset_while_model_waits_ignores_late_reply`, `reset_during_correction_never_reapplies`, `panel_reopen_reads_document_session`, `fresh_document_drops_old_history`, `partial_reset_retains_retry_state`, and `failed_first_apply_still_offers_reset` assertions.
- [ ] Run `node --test tests/browser/context-panel.test.cjs tests/browser/cumulative-panel.test.cjs`; require no failures and independent review of all pending-work/reset races.

### Task 6: N-change acceptance, real websites and final review

**Files:** Extend `tests/browser/native-cumulative-changes.test.mjs`; create `tests/live/cumulative-changes.mjs` using shared existing native-browser/live-audit helpers; create `docs/research/2026-12-13-cumulative-page-changes-verification.md`; update `README.md` and this plan's progress.

**Interfaces:**
- Live runner accepts named sequences and `OZ_LIVE_OUTPUT`/`OZ_LIVE_ROUND`, preserving the existing evidence-directory convention. Record source fingerprint, original node oracles, each request, applied IDs/count, intermediate computed results, reset result and timings.
- Sequence measurements use an independent original/current DOM oracle. Product-selected nodes do not define the expected test denominator.

- [ ] Demonstrate native N=10 and N=50 sequences alternating both execution paths. Include repeated same-hash requests, 16→20→25 px relative sizing, disjoint properties on one node, newer same-value ownership, event-handler writes, insertion/removal and unrelated user input. Reset must return to the first pre-change state for extension-owned effects and preserve unrelated subsequent site/user updates.
- [ ] Add native lifecycle assertions for failed latest apply, replacement failure/fallback, reset interruption/retry, worker restart, panel reopen, resize and a fresh document. Confirm no still-live callback or timer changes the page after completed reset. No N-count eviction may discard a required restoration record.
- [ ] Run loaded real-site sequences: Wikipedia title → article/Contents sizing → title color → another relative sizing; MDN title → body/contents styling → refinement; Geektime three cards → spacing/color → a refinement after the section heading scrolls outside the viewport; GOV.UK results/filter sizing → underline → refinement preserving fields. Run the supported Walla three-card color/refinement sequence if available. Use at least five successful requests in a representative sequence and reset once at its end. Wait for normal loading/fonts/consent; retain failures instead of rewriting the test oracle to fit the result.
- [ ] Record per-request first-pass/correction outcomes, cumulative intermediate correctness, outside changes, controls, reset completeness and timings in the verification report. Keep the accepted all-Walla-headlines provider-capacity case separate. Describe any currently diagnosed Geektime failure accurately; the planning report alone is not proof of its cause.
- [ ] Run the final relevant suites: `.venv/bin/python -m unittest discover -s tests/unit -q`, `.venv/bin/python -m unittest discover -s tests/http -q`, `node --test tests/browser/*.test.cjs`, and native cumulative/effect/screen-observation tests with `--test-concurrency=1`. Run `git diff --check`. Require no unexplained failures; report genuine environment/provider failures separately from feature passes.
- [ ] Obtain independent integration review, resolve substantial findings, and update README/plan with observed behavior and remaining gaps. Present the result to the user; do not commit/push or broaden into persistence after refresh without authorization.

## Progress

- [x] User behavior confirmed: N changes, one Reset all, current loaded document only.
- [x] Current execution, correction, capture and baseline paths inspected; design and implementation plan written for review.
- [x] Coordinator self-review completed against the design: requirement coverage, task interfaces, identity/ownership/reset races, viewport regression and verification scope checked.
- [x] User requested the standalone viewport-targeting fix before the cumulative-change implementation.
- [x] Standalone targeting fix: implemented, demonstrated in native Chrome, regression-tested and independently reviewed.
- [ ] User review of the implementation plan.
- [ ] Tasks 1–6 implemented and independently verified.

The standalone targeting fix is complete locally. Cumulative-change implementation has not started. No commit or push was made.

### Standalone targeting verification

- Native worker/packaged preview demonstration: the same original paragraph and binding support application and correction while exposed, with its heading offscreen, behind a fixed header, and fully offscreen. Undo restores its starting size. An unrelated offscreen dialog no longer vetoes adaptation; replaced nodes remain rejected.
- Panel and service regressions cover covered/uncertain adaptation targets while retaining exposure checks for actions and descriptions. Large-map revalidation retains the selected node through scrolling and detects changed heading context. Provably empty percentage inset clips remain unavailable.
- Final native screen-observation and full-page capture suites: **31 passed, zero failures/skips** in normal Chrome. Full Python unit suite: **207 passed**; HTTP: **31 passed**; browser unit suite: **157 passed**, with one optional native Undo test skipped because `CHROME_BIN` was unset. `git diff --check` passed. Independent review approved both the implementation and its follow-up corrections.
- A broader existing `native-text-scale.test.mjs` test still fails waiting for `could not confirm the requested size`. The same assertion at line 225 fails on clean HEAD `d3d39a7`, so it is a pre-existing test failure, not a passing check. Headless-only window/viewport failures passed when rerun in normal Chrome.
- This verification uses generic local fixtures. The exact reported Geektime interaction has not been rerun end to end.
