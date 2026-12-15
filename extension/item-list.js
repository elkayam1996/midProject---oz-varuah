// Turns a page map into the short list sent with a quick request: names only, no sizes, positions or pictures. This is the one place that decides what leaves the browser on the quick path.
(() => {
  if (globalThis.ozItemList) return;
  const LIMIT = 1200, NAME_LENGTH = 80;
  // The longest name the panel shows; the same as MAX_NAME of the full request (services/agent/page_descriptions.py).
  const SHOWN_LENGTH = 110;

  /** Input: a label from the page map. Work: make each run of white space one space, trim, replace half of a two-part
   *  character (the service refuses a whole request that carries one), cut a long name.
   *  Output: the name, at most 80 characters; '' when there is nothing to name. */
  function itemName(label) {
    const name = String(label ?? '').replace(/\s+/g, ' ').trim().toWellFormed();
    // Whole characters, as the service counts them: half of a two-part character, such as an emoji, is refused.
    const characters = Array.from(name);
    return characters.length > NAME_LENGTH ? `${characters.slice(0, NAME_LENGTH - 3).join('')}...` : name;
  }

  /** Input: a listed element. Work: write its name as the full request shows a found item (plain_name in
   *  services/agent/page_descriptions.py): whole words up to 110 characters, with "…" when cut or when the map did not
   *  read all of it. Output: the name. */
  function shownName(element) {
    const name = String(element.label).replace(/\s+/g, ' ').trim().toWellFormed();
    const characters = Array.from(name);
    if (characters.length <= SHOWN_LENGTH) return element.label_complete ? name : `${name}…`;
    let head = characters.slice(0, SHOWN_LENGTH).join('');
    // Cut back to the last whole word, unless the cut already falls exactly between two words.
    if (characters[SHOWN_LENGTH] !== ' ' && head.includes(' ')) head = head.slice(0, head.lastIndexOf(' '));
    return `${head.trimEnd()}…`;
  }

  /** Input: a listed element. Work: as used_role of the full request: a combobox is a search or text field if the user
   *  types into it (the map's typing value), otherwise a list; any other role stays. Output: the role, or null. */
  function usedRole(element) {
    if (element.role !== 'combobox') return element.role ?? null;
    return { search: 'searchbox', text: 'textbox' }[element.typing] ?? 'listbox';
  }

  /** Inputs: the elements of a full-page map, in page order, and the most lines to keep.
   *  Work: list every named heading and text, and every group, control or media that the page itself named. Over the
   *  limit, leave out text only: first text outside the window, then text in it, each from the end of the page.
   *  Output: {items, sources, cut}. items[i] = {n, type, name, inside, place} is what is sent; sources[i] =
   *  {element_id, kind, role, label} stays in the browser and is what the panel shows: the role as the item is used
   *  and the name as it is read. cut says whether the limit removed lines. */
  function shortList(elements, limit = LIMIT) {
    const listed = elements.filter(element => itemName(element.label)
      && (element.kind === 'heading' || element.kind === 'text' || element.label_complete));
    const dropped = new Set();
    for (const inViewport of [false, true]) {
      for (let index = listed.length - 1; index >= 0 && listed.length - dropped.size > limit; index--) {
        const element = listed[index];
        if (element.kind === 'text' && element.in_viewport === inViewport) dropped.add(element);
      }
    }
    const kept = listed.filter(element => !dropped.has(element));
    const numbers = new Map(kept.map((element, index) => [element.element_id, index + 1]));
    const byId = new Map(elements.map(element => [element.element_id, element]));

    /** Input: a listed element. Work: walk up its groups, past those that are not listed.
     *  Output: the number of the nearest listed group above it, or null. */
    function sectionOf(element) {
      let id = element.group_id;
      while (id && !numbers.has(id)) id = byId.get(id)?.group_id;
      return numbers.get(id) ?? null;
    }

    // Each field is named here on purpose: nothing else of an element may leave the browser.
    const items = kept.map((element, index) => ({
      n: index + 1,
      type: element.role ?? element.kind,
      name: itemName(element.label),
      inside: sectionOf(element),
      place: element.visibility === 'covered' ? 'covered' : element.in_viewport ? 'screen' : 'scroll',
    }));
    const sources = kept.map(element => ({ element_id: element.element_id, kind: element.kind,
      role: usedRole(element), label: shownName(element) }));
    return { items, sources, cut: dropped.size > 0 };
  }

  globalThis.ozItemList = { shortList };
  if (typeof module !== 'undefined') module.exports = globalThis.ozItemList;
})();
