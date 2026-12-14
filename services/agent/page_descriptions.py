"""Keep only orientation claims supported by the original visible map, and word them."""
from services.common.screen_contracts import ScreenDescriptionDecision, ScreenObservation


def _bounds(element):
    return (min(r.x for r in element.rects), min(r.y for r in element.rects),
            max(r.x + r.width for r in element.rects), max(r.y + r.height for r in element.rects))


def _issued(observation):
    """Input: an observation. Work: index its items by ID. Output: a dict from element ID to item."""
    return {item.element_id: item for item in observation.elements}


def _visible(issued, ref):
    """Input: the issued items and one element ID. Work: require a visible or partial item in the window.
    Output: that item; raises ValueError otherwise."""
    item = issued.get(ref)
    if item is None or not item.in_viewport or item.visibility not in ('visible', 'partial'):
        raise ValueError('The description requires unavailable visible evidence.')
    return item


def _claim_supported(claim, issued):
    """Input: one claim and the issued items. Work: check that its items are visible and its relation holds
    by the visible geometry and grouping (contains also needs group ancestry). Output: True or False."""
    try:
        subject = _visible(issued, claim.subject_id)
        if claim.relation == 'present':
            return True
        other = _visible(issued, claim.object_id)
    except ValueError:
        return False
    left, top, right, bottom = _bounds(subject)
    ol, ot, oright, ob = _bounds(other)
    if claim.relation == 'contains':
        parent, visited = other.group_id, set()
        while parent and parent != subject.element_id and parent not in visited:
            visited.add(parent)
            parent = issued[parent].group_id if parent in issued else None
        return (subject.kind == 'group' and parent == subject.element_id
                and left <= ol and top <= ot and right >= oright and bottom >= ob)
    return {'above': bottom <= ot, 'below': top >= ob,
            'left_of': right <= ol, 'right_of': left >= oright}[claim.relation]


def supported_claims(decision: ScreenDescriptionDecision, observation: ScreenObservation) -> list:
    """Input: the model's decision and the original observation. Work: reject a wrong view ID, then check each
    claim on its own. Output: the supported claims in their original order (possibly none)."""
    if decision.view_id != observation.view_id:
        raise ValueError('The description refers to a different view.')
    issued = _issued(observation)
    return [claim for claim in decision.claims if _claim_supported(claim, issued)]


def render_description(decision: ScreenDescriptionDecision, observation: ScreenObservation) -> str:
    """Input: a decision whose claims were already checked by supported_claims, and the observation.
    Work: supply fixed English/Hebrew prose from safe observed labels. Output: the description text."""
    issued = _issued(observation)
    hebrew = decision.language == 'he'

    def label(item):
        if item.kind == 'control' and not item.label_complete:
            role = item.role or 'control'
            return f'פקד מסוג {role} (שם לא זמין)' if hebrew else f'The {role} control (name unavailable)'
        value = '“' + item.label + '”'
        if not item.label_complete:
            value += ' (טקסט חלקי)' if hebrew else ' (partial text)'
        return value

    sentences = []
    for claim in decision.claims:
        subject = _visible(issued, claim.subject_id)
        if claim.relation == 'present':
            sentences.append(f'{label(subject)} מופיע במסך.' if hebrew else f'{label(subject)} is visible on the screen.')
            continue
        other = _visible(issued, claim.object_id)
        terms = ({'contains': 'מכיל את', 'above': 'מעל', 'below': 'מתחת',
                  'left_of': 'משמאל ל־', 'right_of': 'מימין ל־'} if hebrew else
                 {'contains': 'contains', 'above': 'is above', 'below': 'is below',
                  'left_of': 'is to the left of', 'right_of': 'is to the right of'})
        sentences.append(f'{label(subject)} {terms[claim.relation]} {label(other)}.')
    if not sentences:
        return 'אין מספיק מידע גלוי לתיאור.' if hebrew else 'There is not enough visible evidence to describe this screen.'
    if not observation.coverage.complete:
        prefix = ('התיאור מתייחס רק לחלק מהמסך שניתן היה לבדוק. ' if hebrew
                  else 'This describes only the part of the screen that could be checked. ')
        gaps = '; '.join(dict.fromkeys(gap.reason for gap in observation.coverage.gaps))
        sentences.insert(0, prefix + gaps + '.')
    return ' '.join(sentences)
