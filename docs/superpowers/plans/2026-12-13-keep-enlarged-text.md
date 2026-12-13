# Apply Changes Without Appearance Blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Apply requested changes despite ugly layout and continue capture despite unrelated page activity.

**Architecture:** Browser text execution records appearance warnings while preserving its Undo journal. Capture checks document, viewport and privacy masks without demanding whole-map equality. Original node references remain authoritative.

**Tech Stack:** Existing Chrome extension JavaScript, Pydantic contracts, Node/native Chrome tests.

**Spec:** `docs/superpowers/specs/2026-12-13-keep-enlarged-text-design.md`

## Global Constraints

- No appearance-based automatic rollback or extra keep button.
- Keep Undo, original-node/request identity, runtime errors and semantic control attributes.
- Do not claim verified fit or achieved size when checks fail.
- Preserve private masking and screenshot coordinate checks; ignore unrelated map changes and nested scrolling.
- Work in the current local feature checkout; no commits, deployment or unrelated worktree moves.
- Focus validation on changed behavior and real Ynet/Walla requests. Avoid another full architecture review.

## Review Focus

- Warnings cannot hide the measured result or remove Undo.
- UI status polling and resize cannot quietly restore ugly previews.
- Replacement nodes cannot receive an old request.
- Moving private fields cannot escape image masks.
- Dynamic tickers/nested scrolling cannot trigger a whole-page failure.

### Task 1: Keep text changes and report warnings

**Files:** `extension/text-scale.js`, `extension/panel.js`, `extension/panel.html`, `extension/preview.js`, `extension/background.js`, `services/common/screen_contracts.py`, affected text/panel/unit tests.

**Interfaces:** Ordinary apply returns a reversible active preview. Appearance failures become structured warnings with an honest execution receipt; no `preview_keep_clipped` action remains.

- [x] Replace draft optional acceptance with automatic appearance warnings, retaining real semantic/runtime failures.
- [x] Remove draft override button/action and obsolete tests; retain clipping-aware occlusion measurement.
- [x] Verify ugly ordinary Preview remains active through polling/resize and Undo restores it; check original identity and honest size reporting.

### Task 2: Permit ordinary dynamic pages

**Files:** `extension/screen-capture.js`, `extension/visible-map.js`, `extension/capture.js`, `tests/browser/screen-capture.test.cjs`, a separate focused native test file.

**Interfaces:** A read-only capture-safety snapshot provides viewport identity/revision and privacy masks without changing issued observations. Capture uses this instead of whole-map equality. Target bindings allow layout movement while retaining node identity and meaning.

- [x] Diagnose Walla's mismatch categories using the real page.
- [x] Replace full-map capture rejection with viewport/mask checks; ignore nested scroll events and mask moving private areas conservatively.
- [x] Verify stable targets remain selectable through unrelated page activity, genuine viewport changes remain aligned, and private values remain masked.

### Final checks

- [x] Run actual panel/provider requests on loaded Ynet summary and Walla main article; record active change, warnings and Undo.
- [x] Obtain one independent scoped review of both changes; address material findings.
- [x] Update README and record focused test evidence and any remaining live-site failures.

## Execution notes

The user's clarification replaced the first opt-in draft during implementation. Prior trials are retained as development evidence, not evidence for the final behavior. Baseline copies under `/tmp/oz-keep-enlarged-baseline` isolate these edits from the previous architecture work.

Completed locally. See [verification and retained limitations](../../research/2026-12-13-appearance-warnings-and-dynamic-capture.md). The Walla full-request result was manually checked because its original oracle covered only the headline.
