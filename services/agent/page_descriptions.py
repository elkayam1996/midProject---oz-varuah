"""Check the elements the model picked for a page description, name them, and write the description lines.

The model only picks observed element IDs. This file drops every pick the observation does not support,
turns the rest into short named items and groups them into fixed lines. The browser later adds positions.
Its naming rule also names the element found for a 'where is it' request."""
import re

from services.common.screen_contracts import DescriptionItem, DescriptionLine, ScreenDescriptionDecision, ScreenObservation

MAX_NAME = 110

# Fixed sentences in both languages; each line's text is its intro followed by its items.
INTROS = {
    'en': {'message': 'There is a message on the page:', 'message_unnamed': 'There is a message on the page.',
           'message_controls': 'In it you can choose:', 'main': 'The main thing on the screen is:',
           'details': 'Also on the screen:', 'controls': 'You can use:'},
    'he': {'message': 'יש הודעה בדף:', 'message_unnamed': 'יש הודעה בדף.',
           'message_controls': 'אפשר לבחור בה:', 'main': 'הנושא הראשי במסך:',
           'details': 'עוד במסך:', 'controls': 'אפשר להשתמש ב:'},
}
# Kind words by the control's role; any other role is called a control.
WORDS = {
    'en': {'button': 'button', 'link': 'link', 'textbox': 'text field', 'searchbox': 'search field',
           'listbox': 'list', 'checkbox': 'checkbox', 'radio': 'option', 'option': 'option', 'tab': 'tab',
           'menuitem': 'menu item', 'other': 'control'},
    'he': {'button': 'כפתור', 'link': 'קישור', 'textbox': 'שדה טקסט', 'searchbox': 'שדה חיפוש',
           'listbox': 'רשימה', 'checkbox': 'תיבת סימון', 'radio': 'אפשרות', 'option': 'אפשרות', 'tab': 'לשונית',
           'menuitem': 'פריט תפריט', 'other': 'פקד'},
}

# A label that is only one of these words describes the element's type, not its content.
TYPE_WORDS = {'div', 'span', 'section', 'header', 'footer', 'main', 'nav', 'navigation', 'region', 'article', 'ul', 'ol',
              'li', 'link', 'button', 'complementary', 'banner', 'aside', 'form', 'group', 'dialog', 'heading', 'list',
              'listitem', 'img', 'table', 'contentinfo'}
MESSAGE_ROLES = {'dialog', 'alertdialog', 'alert', 'status'}
LANDMARK_ROLES = {'main', 'navigation', 'banner', 'contentinfo', 'search', 'form'}
CSS_MEASURE = re.compile(r'^-?\d*\.?\d+(?:px|rem|em|%|vh|vw|pt|ch)$', re.I)
# One token (no spaces) that looks like a code identifier: has an underscore or is camelCase with two or more words.
IDENTIFIER = re.compile(r'^(?:[A-Za-z0-9-]*_[A-Za-z0-9_-]*|[a-z]+(?:[A-Z][a-z0-9]+){2,})$')
# Whole label is markup, a CSS rule or declarations, or a JavaScript statement or call.
CODE = [re.compile(pattern, re.S) for pattern in (
    r'^\s*<.*>\s*$',
    r'^[^{}]*\{.*\}\s*$',
    r'^\s*(?:[a-z-]+\s*:\s*[^;{}]+;\s*)+$',
    r'^\s*function\s*[\w$]*\s*\(',
    r'^\s*(?:var|let|const)\s+[\w$]+\s*[=;]',
    r'^\s*(?:if|for|while)\s*\(.*[{;]',
    r'^\s*return\s+.*;\s*$',
    r'^[\w$]+(?:\.[\w$]+)*\(\)\s*;?\s*$',
    r'^[\w$]+(?:\.[\w$]+)*\(.*[\'"=;].*\)\s*;?\s*$|^[\w$]+(?:\.[\w$]+)+\(.*\)\s*;?\s*$',
    r'^[\w$.\[\]]+\s*=[^=].*;\s*$',
    r'^\s*\(?[\w, ]*\)?\s*=>',
)]


def _issued(observation):
    """Input: an observation. Work: index its items by ID. Output: a dict from element ID to item."""
    return {item.element_id: item for item in observation.elements}


def _inside(issued, item, group_id):
    """Input: the issued items, one item and a group ID. Work: follow the item's group chain upward.
    Output: True if the group is one of its ancestors."""
    parent, visited = item.group_id, set()
    while parent and parent not in visited:
        if parent == group_id:
            return True
        visited.add(parent)
        parent = issued[parent].group_id if parent in issued else None
    return False


def is_message(group):
    """Input: a picked group. Work: accept a dialog, alert or status role, or a group with a real name that is
    not one of the page's own landmarks. Output: True if it can be called a message on the page."""
    if group.role in MESSAGE_ROLES:
        return True
    return group.label_complete and group.role not in LANDMARK_ROLES


def _cut(text, limit):
    """Input: a text longer than the limit. Work: cut it back to the last whole word within the limit.
    Output: the shortened text ending with an ellipsis."""
    head = text[:limit]
    # Cut back to the last whole word, unless the cut already falls exactly between two words.
    if text[limit] != ' ' and ' ' in head:
        head = head.rsplit(' ', 1)[0]
    return head.rstrip() + '…'


def used_role(item):
    """Input: an observed item. Work: a combobox is a search or text field if the user types into it (the map's
    typing value), otherwise a list; any other role stays. Output: the role that says how the item is used."""
    return {'search': 'searchbox', 'text': 'textbox'}.get(item.typing, 'listbox') if item.role == 'combobox' else item.role


def code_like(text):
    """Input: a name with single spaces. Work: see whether it says nothing to a person: empty, only a type word, a
    CSS measurement, an identifier-like token or code. Output: True if it must not be shown."""
    return bool(not text or text.casefold() in TYPE_WORDS or CSS_MEASURE.match(text) or IDENTIFIER.match(text)
                or any(pattern.match(text) for pattern in CODE))


def plain_name(item):
    """Input: an observed item. Work: collapse spaces and reject a code-like label, or a control's or group's
    incomplete label; cut a long label at a word boundary and mark cut or incomplete text with an ellipsis.
    Output: the name without quotes, or None if it is unusable."""
    text = ' '.join(item.label.split())
    # A control's or group's label is a name only when the page gave it one; otherwise it is a tag or role descriptor.
    if item.kind in ('control', 'group') and not item.label_complete:
        return None
    if code_like(text):
        return None
    if len(text) > MAX_NAME:
        text = _cut(text, MAX_NAME)
    elif not item.label_complete:
        text += '…'
    return text


def usable_name(item):
    """Input: an observed item. Work: quote its name. Output: the name inside curly quotes, or None."""
    name = plain_name(item)
    return f'“{name}”' if name else None


def found_name(observation, item):
    """Input: the observation and the item a 'where is it' request found. Work: use the item's own name; for a
    group without one, the first named heading inside it, else the first three different names inside it, at
    most MAX_NAME long together. Output: the name without quotes, or None if there is nothing usable."""
    name = plain_name(item)
    if name or item.kind != 'group':
        return name
    issued = _issued(observation)
    inner = [(other.kind, plain_name(other)) for other in observation.elements
             if _inside(issued, other, item.element_id)]
    heading = next((name for kind, name in inner if kind == 'heading' and name), None)
    if heading:
        return heading
    joined = ' '.join(list(dict.fromkeys(name for _, name in inner if name))[:3])
    # One less than the limit leaves room for the ellipsis.
    return (_cut(joined, MAX_NAME - 1) if len(joined) > MAX_NAME else joined) or None


def describe_page(decision: ScreenDescriptionDecision, observation: ScreenObservation, language: str):
    """Input: the model's picks, the observation they refer to and the language ('en' or 'he', from the request). Work: check each pick on its own (issued,
    in the window, visible or partial, right kind, not a duplicate, usable name),
    keep main and details out of the message, make the first detail the main item if the main pick is
    dropped, and sort controls into the message or the page. Output: (lines, picked, dropped), the
    DescriptionLine list in reading order (empty if nothing is left), the number of picks, and how many were dropped."""
    if decision.view_id != observation.view_id:
        raise ValueError('The description refers to a different view.')
    issued, seen = _issued(observation), set()
    words = WORDS[language]

    def pick(ref, kinds):
        """Input: an element ID and its allowed kinds. Work: apply the per-pick checks. Output: the item or None."""
        item = issued.get(ref)
        if item is None or ref in seen or not item.is_exposed or item.kind not in kinds:
            return None
        seen.add(ref)
        return item

    message = pick(decision.message_id, ('group',)) if decision.message_id else None
    if message and not is_message(message):
        message = None
    outside = lambda item: item is not None and not (message and _inside(issued, item, message.element_id))
    main = pick(decision.main_id, ('heading', 'text')) if decision.main_id else None
    main = main if outside(main) and usable_name(main) else None
    details = [item for item in (pick(ref, ('heading', 'text')) for ref in decision.detail_ids)
               if outside(item) and usable_name(item)]
    if main is None and details:
        main = details.pop(0)
    controls = [item for item in (pick(ref, ('control',)) for ref in decision.control_ids) if item and usable_name(item)]
    in_message = [item for item in controls if message and _inside(issued, item, message.element_id)]
    others = [item for item in controls if item not in in_message]

    def word(item):
        """Input: a control. Work: pick its kind word by how it is used. Output: the word in the request's language."""
        return words.get(used_role(item) or '', words['other'])

    def entry(item, with_word=False):
        return DescriptionItem(element_id=item.element_id, name=usable_name(item),
                               word=word(item) if with_word else None)

    intros, lines = INTROS[language], []
    if message:
        name = usable_name(message)
        lines.append(DescriptionLine(part='message', intro=intros['message' if name else 'message_unnamed'],
                                     items=[DescriptionItem(element_id=message.element_id, name=name)]))
    for part, group, with_word in (('message_controls', in_message, True), ('main', [main] if main else [], False),
                                   ('details', details, False), ('controls', others, True)):
        if group:
            lines.append(DescriptionLine(part=part, intro=intros[part], items=[entry(item, with_word) for item in group]))
    picked = sum(bool(ref) for ref in (decision.message_id, decision.main_id)) + len(decision.detail_ids) + len(decision.control_ids)
    return lines, picked, picked - len({item.element_id for line in lines for item in line.items})


def plain_text(lines):
    """Input: the description lines. Work: write each line as its intro followed by its comma-separated
    items (name and kind word, no positions); a line whose items have no names is only its intro.
    Output: the lines joined by newlines."""
    rows = []
    for line in lines:
        items = [f'{item.name} ({item.word})' if item.word else item.name for item in line.items if item.name]
        rows.append(f'{line.intro} {", ".join(items)}.' if items else line.intro)
    return '\n'.join(rows)
