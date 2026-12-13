# Full-page observation and requested-effect coverage

Approved in conversation on 2026-12-13, including the two Walla color requests. This implements research recommendations 1 and 2 together with full-page capture. The aim is useful, reliable interpretation of ordinary language, not requiring technical wording, extra confirmations, or appearance guarantees.

## Design

Keep Sonnet Agent → exact browser binding → Haiku Programmer → Sonnet Reviewer → Preview/Undo. Initial evidence contains a redacted full-page overview, a readable viewport image, and a hierarchical map. Readable region images can be requested through inspection. Use Chrome debugger Page.getLayoutMetrics/captureScreenshot with document clips; attach only during capture and detach in finally. Current viewport capture remains fallback. Preserve actual viewport identity; page adaptations may select rendered offscreen content without describing it as currently on screen. Do not scroll/resize the user's page. Unloaded/virtualized content is an explicit gap.

Retain semantic containers independently from painted rectangles. Boxless ancestors derive labeled geometry from descendants; preserve group ancestry when summarizing candidates. Inspect child details on demand rather than silently removing structural roots. Keep the original live nodes. Identify article headlines separately from introductory labels, summaries and metadata using the observed structure, text and visual evidence, without site-name conditions.

The initial Agent selection also carries requested obligations: source phrase, observed region IDs, extent, relevant contents, and desired effects. The browser inventories original contents independently of generated selectors. Reviewer checks intent/selection coverage against the original request. A missing region goes back to the Agent and requires refreshed binding; Programmer does not silently widen its own scope.

For ordinary-language scope ambiguity, the Agent chooses a reasonable interpretation and the user may refine it. For example, “the whole article” can reasonably include or exclude its contents sidebar unless the request specifies it. Do not block solely on that ambiguity or count a defensible interpretation as an execution failure. Explicitly requested regions still need coverage, and measurements must verify the effects on the selected original contents.

Before the first Preview write, capture property baselines for the independently inventoried owners. Deduplicate overlapping owners/effects. Measure text size/effective zoom, line height, text/background color and link decoration per obligation. Already satisfied counts as satisfied; unknown evidence remains unknown. Other changes remain allowed and unmeasured. Preserve useful partial changes and Undo; clipping, overlap and incomplete appearance are advisory.

Allow up to five automatic coverage corrections per logical request, shared across selection/effect repair, with a bounded active-processing deadline. User time before pressing Preview is not processing time. Keep a request-correlated receipt/resume handoff after artifact generation. During correction retain the partial preview; when replacement is ready, verified Undo/reapply uses original baselines. Undo/new request/navigation/cancel invalidates any late replacement. If a replacement fails, retain/reapply the last useful artifact where cleanup permits. No unlimited correction loop.

Update sharing disclosure for full-page data. Mask field values and uninspectable surfaces before upload; raw pixels remain ephemeral. Image bounds/scale establish document coordinates. Unrelated ticker/ad changes do not demand whole-page equality. No new model, dependency, fixed action whitelist, website-specific selector branch, or universal reliability claim.

User steering during implementation: remove broad masking caused merely by uncertain protected-area boundaries. Keep identified form-field and explicit embedded-surface rectangles masked; uncertainty alone must not gray ordinary content or the entire document. This replaces earlier conservative whole-area masking behavior. The user prioritizes useful beta operation and ordinary-language requests over speculative restrictions.

## Interfaces

Backward-compatible ScreenObservation retains `image` for viewport; adds optional `page_image` and `document_bounds`. ScreenImage adds optional document-CSS `bounds`. VisibleElement adds `in_viewport` (legacy default true), `geometry_source` (`own` or `descendants`). Existing rects stay layout-viewport CSS coordinates; offscreen values are permitted. Bindings/selection receive adaptation intent separately from action/description eligibility.

`obligations` is an optional list carried through selection, binding request, ScopePlan, VerifiedScope and CompleteReply. Each has `obligation_id`, `target_ids`, `source_phrase`, `extent` (`visible`/`subtree`), `subject` (`text`/`headlines`/`links`/`elements`), and `effects` (`property`, `value` string or number, `mode` `set`/`multiply`). This classification chooses a measurement inventory, not an action allowlist. Effects not understood by measurements remain allowed/unmeasured. Empty obligations maintain old-client behavior, not an invented completion score.

Browser outcomes include per-obligation/per-property expected, satisfied, unsatisfied, unavailable, unknown, measurement method and bounded diagnostic samples. Local measurement must inspect actual text owners rather than parent declarations alone. A general tracked text-style helper may write explicit descendant properties so inherited parent styling does not falsely appear successful. Original request and obligations survive corrections.

## Acceptance

Real loaded sites: MDN whole article with display:contents; Geektime three cards/multiple properties; Wikipedia article + Contents + Appearance; GOV.UK whole results and link underline; Ynet/Walla constrained layouts. Walla: all article headlines red (actual headlines, not kickers); all text in the three cards beneath the main story yellow, main story unchanged. Independent expected-node sets before requests; verify every requested property, unrelated-region preservation, Undo and stage timings. Retain failures as evidence.

Capture: scrolled pages, sticky headers, below-fold inputs/iframes, long pages, dynamic ads, capture cancellation/fallback, lazy/virtualized and nested scrolling gaps. Compatibility: narrow actions and descriptions still use actual viewport facts. Cancel/Undo during correction cannot cause late reapplication.

## Approach and scope

Chosen: scaled full-page overview + readable viewport + on-demand detail images, semantic map and independent outcomes in existing calls. Sending every full-resolution page tile adds unnecessary payload/latency. Prompt-only corrections cannot supply missing roots or measure actual effects. Model-output repair and claim-local description improvements remain separate research items; preserve existing behavior when integrating the new coordinate/map contract.

## Approved beta limits update

The user approved raising the initial detailed map budget to 2,000 entries, the overview image edge to 4,000 pixels, detail image edge to 6,000 pixels, and image sampling to 8 million pixels. All structural groups remain retained. Images exceeding the provider byte capacity are rescaled as a complete image with new coordinate scales and repainted masks; no document area is cropped. Browser capture stages allow 15 seconds. Overall processing remains 240 seconds, excluding human waits; code generation permits five attempts and the shared selection/effect correction budget permits five corrections. Each changed replacement receives a fresh one-use continuation. Repeated artifacts preserve the latest useful preview rather than cycling backward.

The user also requested stronger styling overrides: both general and descendant styling helpers now apply inline important priority by default, retaining original values and priorities for Undo. This does not replace descendant selection or outcome measurement.

The user accepts the current provider input-capacity limit for the Walla all-headlines request. Further context compression for that case is deferred; retain the failure in the verification report.

Debugger capture also supports a window covered by another application: native proof retained exact document coordinates and the overview pixels while visibilityState was hidden. Viewport settling uses a timer/frame race because hidden documents suspend animation frames. The fallback captureVisibleTab path retains its visible-page requirement. Both paths retain original active-tab, document and coordinate checks.
