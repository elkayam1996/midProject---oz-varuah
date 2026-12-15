"""Resolve explicit answers within a frozen set of browser-issued control choices."""

import re
import unicodedata

from services.common.context_contracts import ControlCandidate, ScopePlan


def normalize(text: str) -> str:
    """Return case-insensitive words for conservative option matching."""
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", text).casefold()))


def selected_choice(choices: list[ControlCandidate], answer: str, choice_id: str | None) -> ControlCandidate | None:
    """Resolve an exact ID, ordinal or unique name/location; leave uncertain language to planning."""
    if choice_id is not None:
        return next((choice for choice in choices if choice.element_id == choice_id), None)
    words = normalize(answer)
    ordinals = {"1": 0, "one": 0, "first": 0, "the first one": 0, "the first": 0, "הראשון": 0,
                "2": 1, "two": 1, "second": 1, "the second one": 1, "the second": 1, "השני": 1}
    if words in ordinals:
        index = ordinals[words]
        return choices[index] if index < len(choices) else None
    # Only recognize complete affirmative answers. Mentioning a label inside a
    # longer sentence (especially a negation) is not choosing that label.
    matches = []
    for choice in choices:
        label = normalize(choice.label)
        location = normalize(choice.location or "")
        affirmative = {label}
        if location:
            affirmative.update({location, f"in {location}", f"the one in {location}",
                                f"{label} in {location}", f"the {label} in {location}"})
        if words in affirmative:
            matches.append(choice)
    return matches[0] if len(matches) == 1 else None


def focus_plan(choice: ControlCandidate) -> ScopePlan:
    """Build the existing exact-focus path without a new model interpretation."""
    return ScopePlan(status="plan", kind="action", scope="selected_regions", region_ids=[],
                     element_ids=[choice.element_id], context_requests=[], expected_outcomes=["Focus the chosen control."])
