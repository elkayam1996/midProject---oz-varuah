# Real website checks: visible capture and exact binding

Date: 12–13 December 2026. This checks Task 2 of the [visible-page plan](../superpowers/plans/2026-12-12-visible-page-workflow.md). The new screen route is still being integrated. These results establish capture, mapping and binding behavior on the tested views; they do not establish completed adaptations or system-wide reliability.

The runner loaded the actual unpacked extension in native Chrome for Testing, opened public sites, granted toolbar access, and called the production mapper, `tabs.captureVisibleTab`, redaction and target-binding code. Expected targets were recorded separately from the map. Chrome used real window dimensions and browser zoom. The page viewport is smaller than the window because the side panel is open. The MoMA cases explicitly scrolled before the request; capture itself never scrolls.

| Final trial | Observed result | Capture and redaction | Target evidence |
|---|---|---:|---:|
| [WAI](https://www.w3.org/WAI/), evaluation link | Exact visible link bound | 112 ms | 33 ms |
| [MoMA](https://www.moma.org/), welcome heading, 854 CSS px viewport | Exact heading bound | 357 ms | 115 ms |
| [OpenStreetMap](https://www.openstreetmap.org/), search field | Exact visible field bound; another field shares its HTML ID | 278 ms | 77 ms |
| MoMA, 414 CSS px viewport | Heading covered by the sticky header; binding explicitly rejected | 171 ms | 20 ms to reject |
| WAI, 125% browser zoom | Exact visible link bound; image/map scale verified at approximately 2.5 | 108 ms | 33 ms |

Four cases produced exact bindings. One was blocked and did not complete. No preview, focus action or Undo was claimed by this stage. Screenshots were visually inspected for the target locations, masking and sticky-header obstruction.

## Problems found and corrected

- Text visibility sampled the full paragraph box. An overlay over empty space incorrectly reduced the text's visibility. Exposure now samples rendered text rectangles, and nested overflow is included when reading visible text.
- Chrome device emulation produced screenshot dimensions that did not match the mapped viewport. Proportional scaling alone would have placed masks incorrectly. Capture now verifies physical pixel dimensions against the viewport, device scale and visual zoom, and rejects mismatches. Public acceptance uses real Chrome window sizes and browser zoom.
- A control's own overflow clipping reduced its reported border box. The map now preserves the control's actual outer rectangle while still clipping its text correctly.
- The independent OSM test initially compared against the first `#query`, which was hidden. It now compares against the independently observed visible member. The browser's unique selector correctly identified that member.
- ARIA-hidden fields can still have visible pixels. The screenshot mask now follows physical field rectangles independently of accessibility-tree flags. A regression observed three masks where four were required before the fix, and four afterward.
- Source field values in the later selected-region HTML are also redacted for this new path. The original documented legacy source-copy behavior remains unchanged.

The complete attempt history is retained in [structured evidence](evidence/2026-12-13-visible-screen-stage.json): 18 public capture attempts across four development rounds. Initial captures with incorrect image coordinates are invalid trials, not successful captures. The early OSM comparison failure is retained. The final round uses the source hashes recorded in that file.

## Model probe and limits

A separate probe sent the third round's actual extension screenshot and visible map to the configured Sonnet 5.5 Agent through the production image adapter. It selected the expected IDs in all five cases, taking 1.92–4.00 seconds. However, the probe required an ID and Sonnet also selected the covered MoMA heading. The production selection validator rejected that selection, and the browser refused its binding. This shows why a matching model answer is insufficient to authorize an effect. It is not five completed requests.

Final automated verification: 146 unit, 24 HTTP, 103 Node/browser and 11 native Chrome tests passed (284 total, zero skips). The six new native screen tests cover rendered geometry, clipping, replaced targets, changed context, exact binding, field masks, screenshot coordinates, retrying one moving view and rejecting a switched tab.

Still required: screen-aware request/continuation integration, checked descriptions, preserving bindings through preview/recovery, and the repeated complete panel-to-model-to-effect-to-Undo public matrix. These checks must use the final integrated revision before reporting overall reliability or a speed improvement.

Reproduce with `tests/live/visible-screen.mjs` and `CHROME_FOR_TESTING_BIN` pointing to native Chrome for Testing. Redacted screenshots and detailed page evidence stay in temporary local storage; the saved evidence contains metadata, outcomes and timings, not image data.
