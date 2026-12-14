# Cumulative changes on the current page

## Approved behavior and purpose

The user wants to make several ordinary-language requests on the same loaded page and keep their effects together: change a title, enlarge article cards, change colors, and continue with further requests. Two changes were an example, not a limit.

Approved in conversation on 13 December 2026:

- Support N successive changes, with no preset request-count cap.
- Capture and inspect the currently modified page for every new request.
- Keep earlier successful changes unless a later instruction intentionally supersedes them.
- The latest instruction takes precedence for the property it changes.
- Provide one **Reset all changes** control. Do not expose stepwise Undo or a history editor.
- A failed new request or automatic correction must preserve earlier successful requests.
- Keep changes only on the current loaded page. Refreshing or leaving that document starts a new session; do not save or replay adaptations after navigation.
- Reset clears accumulated extension changes and their conversational history after restoration completes. Preserve unrelated site/user updates where the existing conditional restoration can do so.

The current Sonnet Agent → Haiku Programmer → Sonnet Reviewer workflow remains. No additional model role, dependency, permission, website-specific branch, appearance veto or fixed change-count limit is introduced. Existing capture timeout remains **15 seconds**; active processing remains **240 seconds per request**; generation permits **five attempts** and correction permits **five shared selection/effect corrections per logical request**.

This document and its implementation plan are proposed technical decisions for review. The user authorized planning, not product implementation or a new commit/push.

## Approaches

**Selected approach: keep each request's reversible changes and accumulate them in the current document.** This preserves completed work, permits failure cleanup of the latest request and gives Reset all an exact record of extension writes. Each fresh request sees the current result.

Regenerating a single combined adaptation after every request would repeat model work and could unexpectedly change earlier successful behavior. A single undifferentiated journal would simplify the reset button but could not reliably clean up a failed latest request or replace only its automatic correction. Neither is selected.

The browser currently executes packaged text changes in `ISOLATED` and generated changes in `USER_SCRIPT`. Keep both paths so simple text operations do not acquire a new user-scripts requirement. Use a single document session to coordinate them rather than moving all execution into one world.

## Current implementation being replaced

- `extension/executor.js` has one `active` record, one prepared binding and one cancellation marker. It rejects another active artifact and treats a matching code hash as a repeat.
- `extension/text-scale.js` has one monitored record. Resize can undo and reapply that record, and status checks can invalidate it.
- `extension/preview.js` selects one runtime for status/Undo and refuses a different artifact while one is active.
- `extension/panel.js` tracks one `activeVersion`; automatic correction uses the same Undo command as the public button.
- `extension/effect-coverage.js` retains one request baseline. Model requests do not carry earlier applied-request context.

These are implementation assumptions, not intended restrictions on cumulative changes.

## Browser session and execution records

The authoritative session lives in the current document's isolated runtime. It survives closing/reopening the panel and a service-worker restart while that document remains loaded. The worker orchestrates messages but is not the sole owner of the record. Actual undo closures and original DOM references remain private in the runtime that performed each write.

Each logical request gets a browser-issued `change_id`, a monotonically increasing `change_order`, and its own baselines and records. An automatic replacement keeps that logical ID but gets a new `attempt_id`. `artifact_version` remains the integrity hash of code, not the identity of a user request. Identical code from two distinct requests must execute twice; repeated delivery of the same attempt executes once.

The session has a `generation`, a `revision`, and one pending mutation reservation. Reset advances the generation immediately. Commit/replacement/reset transitions advance the revision. Every inspection remembers the generation/revision it observed; a late result cannot apply after Reset or after a different completed request changes that session. Read-only mapping and routine site animation do not themselves advance the session revision.

Session entries record runtime, logical request, attempt, artifact and state (`applying`, `applied`, `replacing`, or `cleanup_pending`). They also retain a concise user-request/target summary. Requests that failed before writing add no applied history. A failed application whose cleanup is unfinished remains represented until cleanup succeeds.

New requests bind targets against the current DOM, including content inserted or modified by earlier extension requests. An earlier request's original references are only for its restoration and bookkeeping; they do not become target authority for a later request.

## Synchronous ownership across the two worlds

Generated helpers and packaged style helpers are synchronous, so use a small inert namespaced DOM coordination node plus opaque tokens on touched elements. Both bundled runtimes can read/write this metadata synchronously. It carries only session/generation identifiers, counters, node/owner tokens and ownership slots. It must contain no code, page text, CSS values, form values, secrets, baselines or cleanup instructions.

Private bindings and runtime records remain the authority to execute. DOM metadata may deny an outdated write but must never grant a target or permission. Missing, inconsistent or replaced metadata is reconciled from the document ledger and private runtime status before further writes; it must not silently create a second session or discard reset records. Reset must remain available when reconciliation cannot finish.

Ownership is per affected slot: canonical CSS longhand, non-style attribute, or structural node/position. It is not ownership of an entire selected card. A newer change claims its intended slots even when its requested value equals the current value. An older live callback can still write its other properties; it skips slots superseded by later instructions. A structural operation must not remove or move a node/subtree whose newer changes it would destroy. CSS shorthand and `setAttribute('style', ...)` participate in the same ownership accounting. Capture ordinary tracked stylesheet insertion as an explicit mutation; test it alongside later inline overrides, without claiming general semantic analysis of arbitrary CSS.

Record every successful journal action with a shared monotonic `mutation_sequence`. Private entries retain the previous ownership needed for failed-attempt cleanup. Claiming, performing and journaling a synchronous operation must leave neither an orphaned claim nor an unrecorded write when the operation throws.

Coordination comments/attributes are excluded from candidate labels, semantic comparisons, map mutation bookkeeping and every exported HTML clone. Actual user-visible extension changes remain in the screenshot/map and selected HTML. No private metadata becomes an Agent target.

## Applying, correcting and monitoring

1. Start a fresh inspection of the currently modified document and include concise applied-request context.
2. Select and inspect current original nodes through the existing observation/binding path. Adaptations may cover rendered offscreen descendants; descriptions and direct focus retain their viewport semantics.
3. Reserve an append operation against the observed session generation/revision. Capture the new request's property baselines immediately before its first write.
4. Apply with per-slot ownership and record its mutations. Commit that change only after the runtime result is known. Keep the previewable beta behavior and appearance warnings.
5. A correction reserves a replacement of the current logical change. Revoke that attempt, restore only its mutations, and apply the replacement against that change's retained pre-request baseline. Earlier changes stay active. If replacement fails and cleanup completes, restore the previous useful artifact where the existing exact bindings permit it.

A new user request cancels an older pending correction before taking its own observation. A correction may not replace a non-current change after a newer request has committed. This controls stale automatic work; it does not impose a user-visible change-count or target restriction.

Relative sizing uses the current page at the start of a new request. A second independent 1.25× request compounds the current size. Repeated delivery, retry or correction of that same request must not compound it again.

Older monitors must recognize later intentional changes as superseding their earlier measurements. Do not autonomously undo/reapply an old text change on resize or reinterpret a newer extension write as site damage. Remeasure the current change when useful; preserve earlier application-time receipts and mark superseded measurements as historical. Keep listeners for earlier behavior where they still own their affected slots. Reset revokes all listeners and pending callbacks before restoration.

## Reset all and failure recovery

Public **Reset all changes** cancels inspection/correction, advances the session generation, revokes pending dispatch and deactivates both runtimes before the first restoration. It is available while a model request is pending and is not disabled merely because another request is in progress.

Restore journal actions from both worlds in **reverse actual mutation sequence**, not just reverse request order. An older event handler may have made a later write; request order alone would restore that incorrectly. Use original nodes and the existing conditional style/attribute/position restoration to retain unrelated site/user updates where possible. Do not replace the page with saved HTML or recreate controls.

At the first cleanup failure, stop before older dependent actions. Retain the failing cursor, remaining entries and session history; report that reset is incomplete and let the same button retry it. Do not claim the original state is restored or clear the history early. On complete restoration, release journals, baselines, listener resources and metadata, clear applied-request history and leave the session ready for a new first change.

Internal latest-attempt rollback/replacement and public reset are separate commands. There is no user-facing Undo-one command.

## Restart, capture and navigation behavior

- Worker restart reconciles a pending reservation against both runtime statuses. Adopt an already-applied attempt once, or finish its cleanup; never rerun code just because the acknowledgement was lost.
- Panel reopening reads the document session, recovers the applied count and Reset control, and obtains history from that session rather than an old panel result.
- A different browser document gets a fresh session, even at the same URL. No stale code, nodes, ownership or history is replayed. In-document URL/route changes cancel pending work through existing route checks; preserve reset access for writes still owned by the same loaded document.
- Captures after each change show the actual cumulative page. Additional metadata must not create a whole-page stale-capture loop.
- The reported Geektime failure exposed an incomplete full-page integration: `visible-map.js` permits offscreen adaptation targets but still rejects `covered`/`uncertain` targets at binding/revalidation. Service selection also treats those exposure states as unavailable. Source inspection confirms that inconsistency; the exact user request has not yet been reproduced end to end. A real-site mapper probe accepted offscreen nodes but rejected a temporarily covered node through the separate dialog branch, so it does not prove the screenshot's exact error path. Separate a rendered node's identity and editability from its current viewport exposure for adaptation selection, initial application and correction. Preserve exposure facts for descriptions and interaction. Include the section-heading/offscreen/sticky-header cases as regression requirements without a Geektime-specific rule.

## Request context and UI

Send the latest request, fresh screenshot/map and compact rows of successful applied requests/target descriptions. Retain the full local rows and do not impose a fixed number of changes. Do not resend old screenshots, HTML, generated code or mutation journals as history. Existing provider input capacity remains a physical limit; avoid inventing another request-count limit.

History explains phrases such as “make those a little smaller.” It is context, not executable authority. The Agent must find current targets in fresh evidence, honor the latest instruction and avoid reproducing earlier changes. Corrections update their existing history entry. Reset clears this context after cleanup succeeds.

The panel keeps **Preview**, replaces **Undo preview** with **Reset all changes**, and shows a short count such as “3 changes applied.” Send remains available after an applied change. No step list, per-step reset, persistent presets or reload restoration is included.

## Acceptance

Local/native sequences cover N=10 and N=50, mixed execution worlds, repeated code hashes, relative resizing, overlapping properties, old listeners, inserted nodes, failed latest changes, correction, partial cleanup, cancellation, worker/panel restart and refresh. Test actual computed effects and original-node/control preservation; verify full reset against the session's pre-change state and unrelated site updates.

Run sequential model-driven requests on loaded Wikipedia, MDN, Geektime and GOV.UK pages; include Walla's supported three-card case if available. Establish an independent oracle before each sequence, wait for normal loading/consent, measure every intermediate cumulative result, and reset at the end. Retain failures and timings. The previously accepted Walla all-headlines capacity case is not an acceptance blocker for this increment.

The implementation order remains the project's agreed order: implement a task, demonstrate it manually, then add automated regressions and have a separate reviewer examine it. Product implementation starts only after the user reviews the plan.
