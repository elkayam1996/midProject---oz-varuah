"""Render only orientation claims supported by the original visible map."""
from services.common.screen_contracts import ScreenDescriptionDecision, ScreenObservation


def _bounds(element):
    return (min(r.x for r in element.rects), min(r.y for r in element.rects),
            max(r.x + r.width for r in element.rects), max(r.y + r.height for r in element.rects))


def render_description(decision: ScreenDescriptionDecision, observation: ScreenObservation) -> str:
    """Reject unproved claims, then supply fixed English/Hebrew prose from safe observed labels."""
    if decision.view_id != observation.view_id:
        raise ValueError('The description refers to a different view.')
    issued = {item.element_id: item for item in observation.elements}
    hebrew = decision.language == 'he'

    def element(ref):
        item = issued.get(ref)
        if item is None or not item.in_viewport or item.visibility not in ('visible', 'partial'):
            raise ValueError('The description requires unavailable visible evidence.')
        return item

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
        subject = element(claim.subject_id)
        if claim.relation == 'present':
            sentences.append(f'{label(subject)} מופיע במסך.' if hebrew else f'{label(subject)} is visible on the screen.')
            continue
        other = element(claim.object_id)
        left, top, right, bottom = _bounds(subject)
        ol, ot, oright, ob = _bounds(other)
        if claim.relation == 'contains':
            parent, visited = other.group_id, set()
            while parent and parent != subject.element_id and parent not in visited:
                visited.add(parent)
                parent = issued[parent].group_id if parent in issued else None
            supported = (subject.kind == 'group' and parent == subject.element_id
                         and left <= ol and top <= ot and right >= oright and bottom >= ob)
        else:
            supported = {'above': bottom <= ot, 'below': top >= ob,
                         'left_of': right <= ol, 'right_of': left >= oright}[claim.relation]
        if not supported:
            raise ValueError('The requested relationship is not supported by the visible geometry and grouping.')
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
