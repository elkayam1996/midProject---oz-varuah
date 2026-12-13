# Real website image capability check — 12 December 2026

The user selected Claude Sonnet 5.5 for Agent, Claude Haiku 5.5 for Programmer, and Sonnet 5.5 for Reviewer. The configured Agent accepted a real website screenshot and a visible candidate map in a single Bedrock Converse call with Structured Outputs.

| Public site | Requested target | Browser-grounded result | Provider latency |
|---|---|---|---|
| W3C WAI | Navigation for testing/evaluating accessibility | Exact Test & Evaluate link, e13 | 3.00 s |
| MoMA | Heading welcoming the user to the museum | Exact Welcome to MoMA h1, e86 | 2.50 s |
| OpenStreetMap | Box for entering an address | Exact Search input, e39 | 2.15 s |

The three screenshots were captured from public HTTPS sites in fresh native Chrome profiles at a 1240×900 viewport and visually inspected. MoMA was scrolled to its welcome heading before capture. Expected elements were selected independently by page selectors before calling the model. The model received no expected-target flag or expected ID; it received actual screenshot pixels and observed candidate IDs, labels, rectangles and center visibility. Each returned ID matched the independently recorded target and its visible label.

[Structured outcomes](evidence/2026-12-12-real-screen-model-probe.json) retain all three provider attempts. Raw public screenshots and temporary probe scripts are under `/tmp/oz-real-screen-probe/`, `/tmp/oz-real-screen-probe.mjs` and `/tmp/oz-real-screen-provider.py`; they are not committed image fixtures. An earlier sandbox-only capture failure and a network-restricted capability call were rerun with the required permission and are not website/model failures.

This is a selection-only capability check using a temporary harness, not the implemented screen workflow or an end-to-end accessibility test. No webpage changes or actions were executed. The model was not tested here on ambiguous/occluded targets, redaction, stale bindings, generated code, descriptions, recovery or Undo. Three successful examples do not establish general reliability or a speed improvement over the current system. The implementation plan still requires the repeated public-site matrix on the final revision.
