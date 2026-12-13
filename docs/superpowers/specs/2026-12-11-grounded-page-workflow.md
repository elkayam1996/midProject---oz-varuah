# Grounded page workflow — superseded

**Superseded on 12 December 2026. Do not implement this design.**

The user approved starting from the current rendered screen, using a screenshot plus visible-element map before detailed code inspection. The active design is [Visible-page architecture](2026-12-12-visible-page-architecture.md); the active task list is [Visible Page Workflow Implementation Plan](../plans/2026-12-12-visible-page-workflow.md). Implementation waits for the user's explicit start cue.

The earlier design started from request-ranked DOM facts. Only its initial discovery prototype was implemented: request words reach capture; controls are ranked by observed labels/context; bounded DOM facts retain IDs, document order and conservative heading/text relationships. This is retained source work, not a screen observation or evidence that the new architecture works.

The principles of exact target identity, checked descriptions, measured recovery and Undo remain in the replacement design. Its planned replacement removes duplicate DOM-fact contracts and capabilities after the screen path passes. Historical failure research and verification reports remain unchanged.
