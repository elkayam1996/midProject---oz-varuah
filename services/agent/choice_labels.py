"""Name screen choices from the observed page while retaining each original target ID."""

import re
from collections import defaultdict
from types import SimpleNamespace

from services.common.screen_contracts import ScreenChoice, ScreenObservation, ScreenRect, ScreenViewport, VisibleElement


_GENERIC_LABEL = re.compile(
    r'^(?:div|span|p|h[1-6]|section|article|main|header|footer|nav|aside|form|dialog|ul|ol|dl|'
    r'li|dd|dt|table|td|th|fieldset|group|region|navigation|complementary|banner|contentinfo|'
    r'list|listitem|radiogroup|tree|grid|button|input|select|textarea|a|img|summary|generic|'
    r'card|container)$', re.I,
)
_CUSTOM_TAG = re.compile(r'[a-z][a-z\d]*(?:-[a-z\d]+)+')
_CODE_LABEL = re.compile(
    r'<[/!?]?[a-z][^>]*>|[{}]|=>|\b(?:document|window)\.[a-z]+|'
    r'^(?:[.#][\w-]+(?:\b|$)|\[[\w-]+(?:[=\]]|\s)|'
    r'(?:div|section|article|a|p|span|main|nav|li|h[1-6])[.#:\[]\S+)|\s[>+~]\s', re.I,
)
_GROUP_NAMES = {
    'article': ('Article', 'כתבה'), 'main': ('Main content', 'תוכן ראשי'),
    'header': ('Page header', 'כותרת העמוד'), 'banner': ('Page header', 'כותרת העמוד'),
    'footer': ('Page footer', 'תחתית העמוד'), 'contentinfo': ('Page footer', 'תחתית העמוד'),
    'nav': ('Navigation', 'ניווט'), 'navigation': ('Navigation', 'ניווט'),
    'aside': ('Sidebar', 'אזור צדדי'), 'complementary': ('Sidebar', 'אזור צדדי'),
    'form': ('Form', 'טופס'), 'dialog': ('Dialog', 'תיבת דו־שיח'),
    'table': ('Table', 'טבלה'), 'li': ('List item', 'פריט ברשימה'), 'listitem': ('List item', 'פריט ברשימה'),
}
_FALLBACK_NAMES = {
    'heading': ('Heading', 'כותרת'), 'text': ('Text', 'טקסט'), 'group': ('Section', 'אזור בעמוד'),
    'control': ('Page control', 'פקד בעמוד'), 'media': ('Image', 'תמונה'),
}


def _observed_name(item: VisibleElement) -> str:
    """Return a short excerpt of usable observed text, excluding selectors and tag descriptors."""
    if item.visibility not in ('visible', 'partial') or (item.kind in ('control', 'group') and not item.label_complete):
        return ''
    name = ' '.join(item.label.split())
    if _CODE_LABEL.search(name) or (item.kind == 'group' and (
        _GENERIC_LABEL.fullmatch(name) or _CUSTOM_TAG.fullmatch(name) or name.casefold() == (item.role or '').casefold()
    )):
        return ''
    if len(name) > 110:
        return (name[:110].rsplit(' ', 1)[0] or name[:110]) + '…'
    return name + ('…' if not item.label_complete and not name.endswith('…') else '')


def _position(item: VisibleElement) -> tuple[float, float]:
    """Keep the top and horizontal center of a target for plain-language location hints."""
    rects = [rect for rect in item.rects if rect.width > 0 and rect.height > 0]
    return min(rect.y for rect in rects), (min(rect.x for rect in rects) + max(rect.x + rect.width for rect in rects)) / 2


def _where(item: VisibleElement, viewport: ScreenViewport, bounds: ScreenRect | None, hebrew: bool) -> str:
    """Refer to the whole page when measured, otherwise to the observed view."""
    top, center = _position(item)
    if bounds and bounds.width > 0 and bounds.height > 0:
        x = (center + viewport.scroll_x - bounds.x) / bounds.width
        y = (top + viewport.scroll_y - bounds.y) / bounds.height
        place = 'העמוד' if hebrew else 'the page'
    else:
        x = (center - viewport.visual_offset_x) / viewport.visual_width
        y = (top - viewport.visual_offset_y) / viewport.visual_height
        place = 'התצוגה הנוכחית' if hebrew else 'this view'
        if not item.in_viewport and (y < 0 or y > 1):
            if hebrew:
                return 'מעל התצוגה הנוכחית' if y < 0 else 'מתחת לתצוגה הנוכחית'
            return f'{"Above" if y < 0 else "Below"} {place}'
    if hebrew:
        row = 'בחלק העליון של' if y < 1 / 3 else 'בתחתית' if y > 2 / 3 else 'באמצע'
        side = ', משמאל' if x < 1 / 3 else ', מימין' if x > 2 / 3 else ''
    else:
        row = 'Near the top of' if y < 1 / 3 else 'Near the bottom of' if y > 2 / 3 else 'Around the middle of'
        side = ', on the left' if x < 1 / 3 else ', on the right' if x > 2 / 3 else ''
    return f'{row} {place}{side}'


def screen_choices(observation: ScreenObservation | SimpleNamespace, choice_ids: list[str], language: str) -> list[ScreenChoice]:
    """Build names and location hints for the already-validated choices in their original order."""
    if not choice_ids:
        return []
    issued = {item.element_id: item for item in observation.elements}
    names = {ref: _observed_name(item) for ref, item in issued.items()}
    viewport = ScreenViewport.model_validate(observation.viewport)
    document_bounds = getattr(observation, 'document_bounds', None)
    bounds = ScreenRect.model_validate(document_bounds) if document_bounds else None
    hebrew = language == 'he'
    groups = {ref: [] for ref in issued}
    content = defaultdict(list)
    for ref, item in issued.items():
        parent = item.group_id
        seen = {ref}
        while parent in issued and parent not in seen:
            seen.add(parent)
            groups[ref].append(parent)
            if names[ref] and item.kind in ('heading', 'text'):
                content[parent].append((item, len(groups[ref])))
            parent = issued[parent].group_id

    result = []
    duplicates = defaultdict(list)
    for ref in choice_ids:
        item = issued[ref]
        fallback = _GROUP_NAMES.get(item.label.casefold()) if item.kind == 'group' else None
        fallback_name = (fallback or _FALLBACK_NAMES[item.kind])[hebrew]
        title = names[ref]
        if not title and item.kind == 'group':
            title = names.get(item.heading_id, '')
        if not title and item.kind == 'group':
            evidence = sorted(content[ref], key=lambda pair: (pair[0].kind != 'heading', pair[1], _position(pair[0])))
            if evidence:
                first, depth = evidence[0]
                sample = names[first.element_id]
                if first.kind == 'heading' and not any(child.kind == 'heading' and distance == depth
                                                      for child, distance in evidence[1:]):
                    title = sample
                else:
                    title = f'{fallback_name} עם ״{sample}״' if hebrew else f'{fallback_name} with “{sample}”'
        title = title or fallback_name
        context = next((names[parent] for parent in (item.heading_id, *groups[ref])
                        if names.get(parent) and names[parent].casefold() != title.casefold()), '')
        location = _where(item, viewport, bounds, hebrew)
        if context:
            location = f'באזור ״{context}״. {location}' if hebrew else f'In “{context}”. {location}'
        duplicates[(title.casefold(), location.casefold())].append(len(result))
        result.append(ScreenChoice(element_id=ref, label=title, location=location))

    for matches in duplicates.values():
        if len(matches) < 2:
            continue
        ordered = sorted(matches, key=lambda index: _position(issued[result[index].element_id]))
        for rank, index in enumerate(ordered, 1):
            suffix = f'אפשרות {rank} מתוך {len(matches)}' if hebrew else f'option {rank} of {len(matches)}'
            result[index] = result[index].model_copy(update={'location': f'{result[index].location}, {suffix}'})
    return result
