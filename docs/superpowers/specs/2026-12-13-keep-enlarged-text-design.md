# Apply changes without appearance-based blocks

The user explicitly requested removal of automatic blocks: “all blocks. it can look ugly for now.” This supersedes the initial optional-override design.

## Requested behavior

Normal Preview keeps the requested text enlargement even if it clips, overlaps, adds horizontal scrolling, affects nearby appearance, or fails to achieve the intended font size. These checks provide honest warnings; they do not automatically undo the edit. Keep Undo. No extra permission button or saved preference is required.

Retain original-node/request identity, genuine runtime/unsupported-operation errors, restoration integrity, and control semantic attributes. Appearance and control-hit geometry are not semantic changes. Do not report verified fit or achieved scaling when measurement disagrees. Report an accepted-with-warnings result and distinguish the actual measured factor from the requested factor.

Capture must not require equality of the whole visible map. Ads, tickers, nested scrolling and unrelated content changes may coexist with a usable main article. Keep screenshot coordinate agreement and actual top-level viewport revision checks, active document identity, and private-value masking. Capture safety snapshots must not replace the original issued element IDs. Mask pre/post private areas, including conservative movement envelopes. Allow the same selected node and meaning to move; never substitute a replacement node. Strict delayed-description fact checks can remain separate.

Occlusion measurement samples only actually paintable text fragments; clipped-away fragments must not be mislabeled as covered text.

## Approach

Use the existing local text executor, undo journal and browser-owned bindings. Separate appearance warnings from execution failures. Replace whole-map capture gating with viewport/mask checks. This is a bounded revision to current behavior, not a new provider, dependency or model workflow.
