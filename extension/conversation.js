// Keeps the conversation of one tab: what was asked, what the helper answered and which page it was on. Lives in the browser's session storage; holds words only, never a picture or anything typed into a page.
(() => {
  // The most turns kept, the most sent with a request, and the longest text sent, in whole characters.
  const KEPT = 20, SENT = 6, LENGTH = 200;
  let writes = Promise.resolve();

  /** Input: a tab. Output: the storage key of its conversation. */
  const keyOf = (tabId) => `conversation:${tabId}`;

  /** Input: a tab. Output: its stored record, or null. */
  async function read(tabId) {
    const key = keyOf(tabId);
    return (await chrome.storage.session.get([key]))[key] ?? null;
  }

  /** Input: work that reads and writes the storage. Work: start it when every earlier one has ended, also a failed
   *  one, so that two entries that arrive together cannot overwrite each other. Output: its result. */
  function inTurn(work) {
    const done = writes.then(work);
    writes = done.catch(() => {});
    return done;
  }

  /** Input: a tab and its record. Work: drop the oldest turns over the limit and store it. Output: the record. */
  async function write(tabId, record) {
    record.turns = record.turns.slice(-KEPT);
    await chrome.storage.session.set({ [keyOf(tabId)]: record });
    return record;
  }

  /** Input: a page {url, title}. Work: keep only the origin and path of its address, so nothing after "?" or "#".
   *  Output: the page as it is stored. */
  function kept({ url, title }) {
    const { origin, pathname } = new URL(url);
    return { url: `${origin}${pathname}`, title };
  }

  /** Input: a tab. Output: its record after every write that was already asked for, or null. */
  function load(tabId) {
    return writes.then(() => read(tabId));
  }

  /** Input: a tab and a turn {page, asked, answer, item?, again?}. Work: add it, starting a record when there is none; the
   *  first request's text stays as the task. Output: the record. */
  function addRequest(tabId, turn) {
    return inTurn(async () => {
      const record = await read(tabId) ?? { task: turn.asked, turns: [] };
      record.turns.push({ kind: "request", ...turn, page: kept(turn.page) });
      return write(tabId, record);
    });
  }

  /** Input: a tab and the page it is on. Work: add the page when its address or title differs from the last turn's.
   *  A page alone starts no conversation. Output: the record, or null when there is none. */
  function addPage(tabId, page) {
    return inTurn(async () => {
      const record = await read(tabId);
      if (!record) return null;
      const next = kept(page), last = record.turns.at(-1)?.page;
      if (last?.url === next.url && last.title === next.title) return record;
      record.turns.push({ kind: "page", page: next });
      return write(tabId, record);
    });
  }

  /** Input: a text, or nothing. Work: trim it, replace half of a two-part character and keep 200 whole characters,
   *  as the service counts them. Output: the text, or '' when the service would count it as empty. */
  function short(value) {
    const text = Array.from(String(value ?? "").trim().toWellFormed()).slice(0, LENGTH).join("");
    return /\P{White_Space}/u.test(text) ? text : "";
  }

  /** Input: a record, or null. Work: write each turn as the service takes it, leaving out empty texts, addresses and
   *  a page turn with no title. Output: at most the last 6, oldest first. */
  function recent(record) {
    const turns = (record?.turns ?? []).map((turn) => {
      const fields = turn.kind === "page" ? { page_title: turn.page.title }
        : { asked: turn.asked, answer: turn.answer.text, item_name: turn.item?.name, item_type: turn.item?.type,
          item_section: turn.item?.sections?.[0], page_title: turn.page.title };
      const texts = Object.entries(fields).map(([name, value]) => [name, short(value)]).filter(([, text]) => text);
      return { kind: turn.kind, ...Object.fromEntries(texts) };
    });
    return turns.filter((turn) => turn.kind !== "page" || turn.page_title).slice(-SENT);
  }

  /** Inputs: a record and one of its request turns. Work: go back to where that request began: the questions asked about
   *  it, and the earlier turns of a request that "Show it again" repeated (marked `again`). Output: the record with only
   *  the turns before it. */
  function before(record, turn) {
    let start = record.turns.indexOf(turn);
    for (let index = start - 1; index >= 0; index--) {
      const earlier = record.turns[index], first = record.turns[start];
      if (earlier.kind === "page") continue;
      if (earlier.asked !== first.asked || !(earlier.answer.kind === "question" || first.again)) break;
      start = index;
    }
    return { ...record, turns: record.turns.slice(0, start) };
  }

  /** Input: a tab. Work: remove its conversation. Output: none. */
  function end(tabId) {
    return inTurn(() => chrome.storage.session.remove([keyOf(tabId)]));
  }

  globalThis.ozConversation = { load, addRequest, addPage, recent, before, end };
  if (typeof module !== "undefined") module.exports = globalThis.ozConversation;
})();
