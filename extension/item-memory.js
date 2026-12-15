// Describes a found item by its type, name and sections so it can be found again after the page reloads, and finds it in a fresh short list. When it is not sure, it says so and never picks.
(() => {
  const SECTIONS = 3; // the most section names a description keeps

  /** Input: a name. Output: the form two names are compared in: NFKC, trimmed, single spaces, lower case. */
  const plain = (name) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

  /** Inputs: the lines of a short list and one of them. Work: follow `inside` upward. Output: the names of the
   *  sections around the line, nearest first, at most 3. */
  function sectionsOf(items, line) {
    const names = [];
    for (let section = items[line.inside - 1]; section && names.length < SECTIONS; section = items[section.inside - 1]) {
      names.push(section.name);
    }
    return names;
  }

  /** Inputs: the lines of a short list and a description. Output: the lines with the same type, the same name and the
   *  same nearest section, or no section on both sides. */
  function matching(items, { type, name, sections }) {
    const nearest = (names) => (names.length ? plain(names[0]) : null);
    return items.filter((line) => line.type === type && plain(line.name) === plain(name)
      && nearest(sectionsOf(items, line)) === nearest(sections));
  }

  /** Inputs: the lines of a short list, the number of the found line and the page's address. Work: keep the line's type,
   *  name and sections and the page's site and path. A line that had a twin is marked: after a reload, the one left
   *  could be the other. Output: {type, name, sections, page: {site, path}, twin?}. */
  function describe(items, n, pageUrl) {
    const line = items[n - 1];
    const { origin, pathname } = new URL(pageUrl);
    const description = { type: line.type, name: line.name, sections: sectionsOf(items, line),
      page: { site: origin, path: pathname } };
    return matching(items, description).length > 1 ? { ...description, twin: true } : description;
  }

  /** Inputs: the lines of a fresh short list and a description. Output: the number of the only line that matches, or
   *  null when the item had a twin, or none or several lines match. */
  function findAgain(items, description) {
    const found = description.twin ? [] : matching(items, description);
    return found.length === 1 ? found[0].n : null;
  }

  globalThis.ozItemMemory = { describe, findAgain };
  if (typeof module !== 'undefined') module.exports = globalThis.ozItemMemory;
})();
