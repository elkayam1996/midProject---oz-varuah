"""Shared styling instructions for interpreting, generating and reviewing adaptations.

Informed by Impeccable's typography, layout and polish references:
https://github.com/pbakaus/impeccable/blob/main/skill/reference/typeset.md
https://github.com/pbakaus/impeccable/blob/main/skill/reference/layout.md
https://github.com/pbakaus/impeccable/blob/main/skill/reference/polish.md
"""

STYLING_GUIDANCE = """Styling guidance for adaptations only
Honor the user's explicit choices over styling defaults. Keep the requested scope and strength
of the change. Preserve the site's fonts, colors, shapes and icons except where the request calls
for a change. Use observed styles and nearby components as evidence for relative adjustments.
Preserve the site's visual hierarchy, component consistency and interaction states.
For a whole component, consider its text, icons, spacing and dimensions together. For clearer
search, consider its existing field, label and button, including readability, boundaries, contrast
and spacing. Use grouping and spacing to reduce crowding, and the site's own styles for emphasis.
These examples guide styling choices. Other requested changes remain supported.
Give changed content room to wrap or reflow where the scope and operation permit. Keep content
visible and accessible. Hide or truncate content to make it fit only when the user explicitly
requests it. Track scoped writes for Undo and preserve behavior, content and input values unless
the user explicitly requests a change to them.
Use available evidence and the existing inspection, correction and review rules. Styling preferences
alone do not justify extra inspection, correction attempts or withholding a preview. Claim a verified
visual result only when rendered evidence supports it."""
