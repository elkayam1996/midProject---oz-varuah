# Visible-page architecture

> **13 December behavior update:** The user requested removal of appearance-based blocks. Text changes stay applied with warnings and Undo; dynamic capture checks viewport/privacy instead of whole-map equality. The [updated design](2026-12-13-keep-enlarged-text-design.md) supersedes visual rollback and new-preview geometry restrictions in this original architecture document.

**Status:** Architecture approved in conversation on 12 December 2026. The user gave the implementation cue on 12 December 2026 after updating model assignments. **Tasks 1–6 are complete locally. Independent review fixes and all 329 regression checks passed; two final runs covered 36 public trials. The default panel requires the screen capability.** See the [final results and limitations](../../research/2026-12-12-visible-page-verification.md).

This is the active design for the next reliability increment. It replaces the [11 December DOM-first proposal](2026-12-11-grounded-page-workflow.md). The [project specification](../../spec.md) owns product requirements; the [main roadmap](../plans/2026-12-08-part-2-minimum.md) owns project progress; the [implementation plan](../plans/2026-12-12-visible-page-workflow.md) owns this increment's tasks.

## 1. Purpose and current state

When a user refers to something on screen, identify it from the current rendered viewport before investigating its implementation. Connect visual evidence to exact DOM elements; inspect the selected elements and relevant layout dependencies; apply a reviewed change; measure the result.

The extension has current-viewport image capture, local redaction, visible DOM facts, exact bindings, selective code/CSS inspection, checked descriptions, measured text previews, structured recovery and Undo. The superseded DOM-fact prototype has been removed from the default workflow. Existing legacy snapshot and selective-inspection API callers remain supported. The final public report distinguishes completed requests from refused changes and access/site blocks.

## 2. Decision and boundaries

Use **a screenshot and a visible-element map together in the initial Agent call**. A screenshot supplies appearance and visual arrangement; the map supplies observed text, roles, positions and exact browser references. Neither alone establishes both meaning and an editable target.

**Model assignment — user update, 12 December 2026:** Agent `us.anthropic.claude-sonnet-5-5`; Programmer `us.anthropic.claude-haiku-5-5`; Reviewer `us.anthropic.claude-sonnet-5-5`. Use these roles for live verification and preserve the three-role architecture.

Keep the extension and the two Python services. Keep Agent, Programmer and Reviewer roles. No additional planning model is introduced. The initial Agent call selects a route and target; subsequent browser inspection supplies the implementation evidence needed by the existing generation/validation path.

For ordinary screen-relative requests, offscreen or hidden content is not a substitute target. An explicit whole-page request, navigation to another area, or reference to offscreen content may request additional read-only discovery. That is labeled as expanded scope and retains the original request. Do not silently scroll the page, open a menu, close a dialog or select a different target to manufacture a match. Reading and keyboard navigation retain their existing accessibility behavior; a mouse picker is optional future UI, not a requirement for blind users.

## 3. Flow

```mermaid
flowchart TD
    U[User request and standing instructions] --> S[Extension captures screen observation]
    S --> A[Agent selects observed targets and route]
    A --> Q[Clarify or request explicit additional discovery]
    A --> D[Validate description claims against screen facts]
    A --> B[Browser confirms exact targets]
    B --> F[Existing checked focus or action path]
    B --> I[Read target markup, styles and layout dependencies]
    I --> P[Programmer proposes scoped change]
    P --> V[Static checks and Reviewer]
    V --> E[Browser rechecks targets and applies reversible preview]
    E --> R[Measure rendered outcome and protected content]
    R --> K[Verified preview and Undo]
    R --> X[Restore and return specific recovery choices]
```

## 4. Screen observation contract

`ScreenObservation` belongs to one `document_id`, existing inspection `page_version`, and new opaque `view_id`. It contains:

- **Viewport:** current scroll, CSS-pixel dimensions, visual viewport offset/scale, device-pixel ratio and captured image dimensions. Explicit image-to-viewport coordinate conversion prevents zoom or scaling from pointing at a neighboring element.
- **Image:** one PNG screenshot of the active tab's visible area, with redacted rectangles and capture status. It is temporary request evidence, not a saved adaptation or a log attachment.
- **Visible elements:** `element_id`, safe observed label/text, role or kind, individual rendered rectangles, visibility state (`visible`, `partial`, `covered`, `uncertain`), and available group/heading relationships. References resolve to actual live nodes retained locally. CSS display, clipping, viewport intersection and hit tests inform visibility; a hit test alone is not proof that every pixel is visible. Visible controls remain mapped even when a safe accessible name is unavailable; report that gap rather than dropping their geometry. Editable values stay excluded. For partially visible text, distinguish visible fragments from the full element text; do not label clipped or offscreen lines as currently visible.
- **Coverage:** inspected viewport regions, omitted/unbound surfaces and reasons, and whether the candidate map is complete within its declared scope. Do not use the old 40-control cap to silently exclude visible targets. If capacity requires a partial map, expose the omitted area and offer scoped follow-up; do not claim complete orientation or ordinal position.
- **Visibility and deadlines:** the browser checks that the document is visible before capture; an occluded window can stall Chrome’s screenshot API. Each capture read is bounded by 12 seconds and a timeout releases the screenshot queue. A mid-capture visibility change still requires the timeout/freshness checks.
- **Capture consistency:** timestamps and a fingerprint of relevant visible labels, rectangles, scroll/zoom and document state before and after screenshot capture. If they disagree, retry capture once; continued changes return `VIEW_UNSTABLE` without a model call. This detects mismatches; it is not an atomic browser snapshot guarantee.

Preserve existing exclusions when adding pixels: redact input/textarea/editable value regions and protected values locally before upload. Uninspectable frame/shadow surfaces are marked unbound and masked when their values cannot be inspected/redacted. Canvas or image content may be visually recognizable but is not thereby an editable text element. Do not invent a DOM target for it. Reuse an existing origin sharing approval only if it covers the new image disclosure. No raw screenshots or image base64 in telemetry, exceptions, persistent browser storage or saved replay fixtures.

Chrome provides [`tabs.captureVisibleTab`](https://developer.chrome.com/docs/extensions/reference/api/tabs#method-captureVisibleTab). Use the existing toolbar-granted access and verify the active tab/document before and after capture. A denied capture is an explicit access outcome; the screen-aware route must not quietly fall back to a DOM-only representation.

## 5. Selection and exact binding

`ScreenDecision` is a typed union of target selection, description claim selection, clarification and additional-discovery intent. An adaptation/action selection contains `view_id`, issued `target_ids`, the requested outcome and route-specific parameters. The Agent does not invent selectors or coordinate clicks. The backend validates membership and duplicates before issuing browser work.

The browser operation `inspect_screen_targets` first calls `bindScreenTargets(view_id, target_ids)`. It checks original node identity, visible text/name, role, relevant context, current visibility and the selected target's geometry. Replaced nodes, covered controls and conflicting page state cannot be treated as the original target. Unrelated changes elsewhere on the page do not alone invalidate a still-verifiable target.

A successful `ScreenTargetBinding` contains the observation IDs, an opaque `binding_id`, exact element IDs, browser-derived selectors and owner-region references. Coordinates explain the observation; element IDs and the binding authorize the target. The existing verified-scope rules still determine what may be modified.

Opening the side panel can resize a page. Capture the settled viewport that exists when Send is processed. Scrolling/resizing while the request is pending requires revalidation of the target and its spatial relationships; do not apply against stale screen coordinates. If revalidation fails, offer refresh with the original goal retained.

## 6. Targeted implementation evidence

After binding succeeds, the same `inspect_screen_targets` operation gathers target markup, computed and relevant source styles, inherited styles, and the ancestors/siblings needed to understand layout constraints. Reuse existing `inspect_html`, `inspect_styles`, relationship inspection and coverage contracts inside this operation. Return the binding and evidence in one browser response where possible.

The lightweight visible map does not require an initial full CSS-rule inventory. Initialize source-style inspection when a selected target needs it. Hidden ancestors may be inspected as layout dependencies; their presence does not make them requested targets or writable areas.

Translate the selected IDs and returned owner references into the existing `ScopePlan` and `VerifiedScope`. Programmer and Validation receive the same verified binding, original requested outcome and scoped evidence. Additional read-only inspection remains possible. Widening the write scope requires explicit supporting-layout evidence under the existing contract, not an inferred permission from a screenshot.

## 7. Descriptions and actions

The Agent selects typed claims rather than writing unchecked orientation prose. Initial claim types are `present`, `contains`, `above`, `below`, `left_of` and `right_of`; each references observed IDs. The service checks presence, membership and non-overlapping geometry, then renders a short description from observed labels and verified relations using English or Hebrew templates as requested. Overlapping/uncertain geometry cannot support a directional assertion. Multi-column layouts and right-to-left text do not change the meaning of physical left/right coordinates.

Document order remains useful implementation evidence but is never relabeled as visual order. The initial contract does not support an unqualified “first story” claim. Partial observations say “in the observed part of the screen” and report relevant omitted areas. Article interpretation or claims about text embedded only in images are outside this deterministic description contract; return the actual limitation or request more evidence rather than adding unsupported prose.

Descriptions and one-time actions still bypass Programmer and the adaptation Validation API. Descriptions have deterministic fact checks in the Agent service; actions have exact browser binding and existing action-specific checks. This is not an additional model review call.

## 8. Preview, verification and recovery

Keep the current proposal checks, protected-content checks, measured text execution and journal. Before Preview, recheck the original target binding. An already active measured preview may rebaseline after resize/zoom while retaining original nodes, meaning and visibility; this does not relax stale-screen checks for a new Preview. After Preview, measure the requested change, clipping, overlap, scroll and nearby interactions. Capture updated target geometry and, where visual evidence is needed, a fresh redacted screen observation. Pixel differences alone are not a pass/fail rule because live pages can change independently.

`ExecutionReceipt` records request/observation/binding IDs, exact target IDs, requested and actual outcome, verified checks, unavailable checks, and restoration status. Never report a visual property as verified when its required check is unavailable.

`RecoveryDiagnosis` distinguishes `target_changed`, `hidden_target`, `blocking_dialog`, `unsupported_structure`, `insufficient_space`, `size_mismatch`, `protected_content_changed` and `cleanup_incomplete`. Include measured evidence when available and only currently eligible recovery actions:

- Reading view uses the same bound readable text and excludes hidden/protected content.
- A smaller supported enlargement is an explicit user choice, keeps the original goal/target binding, and runs through the same measurement and rollback path. Do not repeat a failed or larger factor.
- A stale observation offers refresh. A blocking dialog explains the blocker; it does not automatically close it.
- Failed cleanup permits Undo recovery before any new change. Arbitrary ancestor edits and menu opening are not introduced by this increment.

## 9. Components and interfaces

| Component | Change |
|---|---|
| `extension/visible-map.js` (new) | Compute visible candidate rectangles, groups, coverage, local bindings and revalidation. Reuse IDs and safe-name helpers from the DOM index. |
| `extension/screen-capture.js` (new worker helper) | Coordinate active-tab capture, image metadata, local redaction and before/after consistency. |
| `extension/capture.js`, `background.js`, `panel.js` | Negotiate `screen_observation_v1`, send request plus observation once, preserve request/target state, and explain selection/recovery outcomes. |
| `extension/dom-map.js`, `css-map.js` | Remain the detailed local evidence providers; separate light discovery from deferred source-style collection. |
| `services/common/screen_contracts.py` (new) | Define observations, decisions, exact bindings, claims and receipts without expanding the already large context-contract file unnecessarily. |
| `services/common/bedrock_client.py` | Add optional image content to the existing Agent call. Verify image plus Structured Outputs support for the configured model; keep text-only Programmer/Reviewer calls working. |
| `services/agent/screen_workflow.py` (new) | Validate the first decision and bridge binding/evidence into the current graph and verified scope. |
| `services/agent/page_descriptions.py` (new) | Check and render the bounded visual description claims. |
| `extension/text-scale.js`, `preview.js`, panel controls | Return structured execution/recovery results; reuse packaged measurement and Undo. |

Bedrock supports [image blocks](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ImageBlock.html), but that alone does not prove the configured model supports images and the current output schema together. Verify that combination during implementation before enabling the capability. Keep binary images outside model JSON and routine text-payload logging.

## 10. Constraints and migration

- Keep the extension, Agent service, Validation service and current three model roles; add no runtime dependency without a demonstrated need.
- Send the screenshot and visible-element map together in the initial Agent call; no separate vision-planning model call.
- Bind exact observed targets before detailed code inspection or any effect.
- Preserve cancellation, protected content, exact identities, scope checks, measured rollback and Undo.
- Never silently substitute hidden/offscreen content for a screen-relative target, or DOM order for visual order.
- Explicitly report incomplete or unavailable observation and verification.
- Keep screenshot values redacted and images out of logs, persistent storage and unsanitized test artifacts.
- Keep all work local; do not stage or commit existing untracked product code wholesale.
- Implementation waits for the user's explicit start cue; planning approval does not start implementation.

The unshipped `grounded_page`/`page_facts` prototype is replaced by `screen_observation_v1`/`screen_observation` when the new path is complete. Keep reusable ID/ranking utilities and behavioral regressions; remove the duplicate DOM-fact contracts, capability and prompts atomically with their replacement. Retain the existing legacy `/requests` endpoint for its documented callers and current generation/validation evidence contracts. Do not maintain two competing default capture paths.

## 11. Acceptance and performance

Verify targets against independently recorded visible labels/rectangles and exact nodes on real public websites. Cover zoom, scrolling, narrow/wide responsive layouts, duplicate controls, overlays, RTL, stale target replacement, hidden summaries, clipping, reading-only results and Undo. Controlled native-DOM regressions supplement public trials.

Use the same final source revision and browser/model settings for repeated public trials; record every attempt. Report direct completion, measured recovery, safe rejection, service failure and browser/site access blocks separately. A safe refusal is not a completed task. Retain latency and model-call counts by stage; compare matched requests with the prior implementation where reproducible. Image processing has a cost, so claim a speed improvement only from measured results.

This increment does not claim universal website support, complete screen-reader equivalence, participant validation, full article interpretation, saved reuse or deployment.
