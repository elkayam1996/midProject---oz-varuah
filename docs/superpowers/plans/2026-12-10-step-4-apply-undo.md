# Step 4 — Apply and Undo Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development with the project's guided-work order: implementation, local demonstration, then automated tests and independent review.

**Goal:** Let the user preview a validated adaptation on the current page and undo its tracked changes.

**Architecture:** The panel retains the complete checked adaptation. The background worker verifies its identity, hash, format, origin and prerequisites, then uses Chrome's `userScripts.execute` in `USER_SCRIPT` world. A packaged executor retains a per-document change journal and exposes the helpers already required by the Programmer prompt. Results return through Chrome's execution API.

**Stack:** Existing plain JavaScript extension and Acorn parser, Node browser tests, Python services. No new dependencies. Chrome's immediate user-script execution requires version 135 or newer and user-script access.

**Spec:** [Project spec](../../spec.md), [main roadmap and lifecycle contract](2026-12-08-part-2-minimum.md#generated-code-format-and-cleanup). The user approved starting the first apply-and-undo task on 10 December 2026.

## Scope and constraints

- Implement one active preview per document. Applying its same code version again is harmless. A different preview requires undo first in this initial task; replacement and feedback follow in the next agreed task.
- Provide only the Preview and Undo preview controls needed for this demonstration. Approval, saved reuse, feedback and responsive acceptance remain later work.
- Preserve the existing Send, consent, cancellation, action-suggestion and description paths. A page result alone never runs code.
- Use the existing lifecycle helpers: `setStyle`, `setAttribute`, `insertNode`, `removeNode`, `listen`, and `onCleanup`. Track changes made later through event handlers too. Deactivate helpers during cleanup so a late callback cannot restore an undone preview.
- Retain actual nodes when undoing removals or moves; do not restore a serialized page or refresh it. Preserve typed form state. Restore a value only when it still matches the value written by the preview, and keep unrelated site changes.
- Recheck the exact current document, URL and inspection before applying. Check prerequisites again in the execution world. Reject unavailable access, malformed code, a wrong hash/origin, missing or ambiguous prerequisites and stale requests without applying.
- A failed initial application cleans up its tracked effects and reports failure. Arbitrary JavaScript side effects outside the helper contract cannot be promised reversible; this executor is not a security sandbox.
- Keep the work local, preserve the current uncommitted checkout, and make no commits, external deployments or live model calls for this task.

## Task 1: Connect tracked execution and undo

**Files:** Create `extension/executor.js` for the lifecycle and, if needed, `extension/preview.js` for background coordination. Package the existing Acorn browser distribution and its license under `extension/vendor/` to recheck the entry point without executing it. Update `extension/background.js`, `manifest.json`, `panel.js`, `panel.html` and minimal panel styling. Extend the existing fixture only as needed. Add focused executor, background and panel checks under `tests/browser/`. Update the main roadmap, spec, demo record and local instructions with observed behavior.

**Interfaces:** Consume the existing adaptation `{version, origin, code, required_selectors}` and the panel's document/inspection identity. Worker operations apply a preview, undo it and read its current status. The executor accepts a checked function plus identity, retains its journal, and returns plain status data. No DOM/page-global messaging bridge and no generated script registration for later replay.

- [x] Implement tracked helpers, repeated-apply handling, cleanup after an exception, and cleanup that continues even if a registered callback fails.
- [x] Connect the worker's document-targeted execution and its preflight checks. Serialize conflicting operations and keep Undo available after panel closure/reopening or a new inspection on the same document.
- [x] Retain checked metadata in the panel and add accessible Preview/Undo controls with useful progress and failure messages.
- [x] Demonstrate in local Chrome: larger article text, repeat application without duplicate effects, and undo. Check styles/attributes, node insertion/removal, listener cleanup, event-handler writes, preserved typed input, later site edits, stale-document rejection and cleanup after an application error. Use a clearly identified checked local fixture adaptation.
- [x] Add automated regression tests for those behaviors after the demonstration. Run the existing browser, Python unit and HTTP suites.
- [x] Complete independent review, record evidence and remaining limits, and stop before the next Step 4 task.

## Review focus

- A navigation, new inspection or panel closure during preparation must not apply code to a replacement document or display an old success as current.
- Undo and repeated apply must remain correct across worker/panel restarts in the same browser session.
- Style shorthands, removed nodes with typed controls, and changes made by the site after preview must not lose unrelated state.
- Exceptions, cleanup failures and delayed event handlers must leave the preview's tracked state honest and recoverable.
- Chrome permissions and API availability must be tested through the actual extension path; mocks alone do not establish browser execution.

## Status

The first apply-and-undo piece is complete. Chrome 159 verified the actual extension panel (in an inactive test tab), checked fixture execution through the user-script API, repeat application, event tracking, reopening, undo, later site edits, failure cleanup and stale-document rejection. Additional Chrome checks verified native input sanitization, overlapping CSS declaration order, tab switching and panel closure during preparation. The Reviewer and Agent response used local stand-ins.

Initial verification passed 102 Python unit tests, 22 HTTP tests and 82 browser checks. Independent review approved the input, CSS-order and preparation-race fixes. The user's trial then exposed a native side-panel failure that the test tab missed. Preview now monitors a dedicated connection from the requesting panel, without depending on a document ID in native panel messages. Chrome 159 reproduced the original error and verified Preview, Undo and cancellation on closure after the fix. Actual service-worker suspension remains unverified. See the [demo record](../../demo.md#native-chrome-side-panel-follow-up).

Revision, replacement recovery, responsive acceptance, approval, saving and reuse remain outside this completed increment. Work stops here until the user approves the next part.

## Task 2: Verify free-form text enlargement in Chrome

The user approved the measured preview milestone following the [reliability investigation](../../research/2026-12-10-adaptation-reliability.md). They also requested real-site tests and emphasized that users describe what they need in ordinary language. The user can ask for slightly larger text, say the text is too small, or ask for it to be much larger. The Agent chooses a supported amount and asks a plain-language question when the intended text is unclear.

- [x] Gather a bounded set of candidate headings and summaries locally. Preserve the original request when the user replies to a clarification.
- [x] Have the Programmer generate checked calls for text enlargement and optional wrapping. Bind the reviewed code and operation to the exact browser matches. Keep the existing two corrections within backend review.
- [x] Execute the packaged operation, verify text size and reflow, protect nearby content and controls, and recover through Undo. Carry browser failures into a fresh proposal on explicit Send.
- [x] Detect an unavailable or incompatible API before sending a page overview. Allow the readable top document to be inspected while embedded resources continue loading.
- [x] Demonstrate with Hebrew news fixtures in the native side panel at wide and narrow widths and at browser zoom. Compare the outcome with the same native extension flow on real public pages. [Measured preview demo](../../demo.md#step-4--measured-text-preview)
