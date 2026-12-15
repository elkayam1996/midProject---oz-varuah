// Check the conversation record of one tab against a small in-memory session storage.
const test = require("node:test");
const assert = require("node:assert/strict");

const stored = {};
/** Let other work run, so that two writes that were not put in turn would cross. */
const later = () => new Promise(setImmediate);
globalThis.chrome = { storage: { session: {
  async get(keys) {
    await later();
    return structuredClone(Object.fromEntries(keys.filter((key) => key in stored).map((key) => [key, stored[key]])));
  },
  async set(items) { await later(); Object.assign(stored, structuredClone(items)); },
  async remove(keys) { for (const key of keys) delete stored[key]; },
} } };
const conversation = require("../../extension/conversation.js");

test("a conversation keeps words only, in order, also when two entries arrive together", async () => {
  const answer = { kind: "found", text: "“Book” (link) is near the top." };
  const next = { url: "https://example.test/b", title: "B" };
  await Promise.all([
    conversation.addRequest(7, { page: { url: "https://example.test/a?token=1#x", title: "A" }, asked: "Where do I book?", answer }),
    conversation.addPage(7, next),
    conversation.addPage(7, next),
  ]);
  assert.deepEqual(await conversation.load(7), { task: "Where do I book?", turns: [
    { kind: "request", page: { url: "https://example.test/a", title: "A" }, asked: "Where do I book?", answer },
    { kind: "page", page: next },
  ] });
});

test("only the last 6 turns are sent, only 20 are kept, and no text can make the service refuse them", async () => {
  await conversation.end(7);
  const asked = (number) => `${String(number).padStart(199, "a")}😀 and more`;
  for (let number = 0; number < 25; number++) {
    await conversation.addRequest(7, { page: { url: "https://example.test/a", title: "" }, asked: asked(number),
      answer: { kind: "description", text: "  " } });
  }
  const record = await conversation.addPage(7, { url: "https://example.test/c", title: "" });
  assert.equal(record.turns.length, 20);
  assert.equal(record.task, asked(0));
  const sent = conversation.recent(record);
  assert.equal(sent.length, 6);
  assert.equal(sent.at(-1).asked, `${String(24).padStart(199, "a")}😀`);
  for (const turn of sent) {
    assert.equal(Array.from(turn.asked).length, 200);
    assert.ok(turn.asked.endsWith("😀") && turn.asked.isWellFormed());
    assert.ok(Object.values(turn).every((text) => /\S/.test(text)));
  }
});

test("a request that is asked again comes only after what was said before it was first asked", () => {
  const turn = (asked, kind, more = {}) => ({ kind: "request", asked, answer: { kind, text: kind }, ...more });
  const first = turn("Where is the help page?", "found"), other = { kind: "page", page: { title: "B" } };
  const turns = [first, other, turn("And the other one?", "question"), other, turn("And the other one?", "found"),
    turn("And the other one?", "found", { again: true })];
  for (const last of [turns[4], turns[5]]) {
    assert.deepEqual(conversation.before({ task: "t", turns }, last).turns, [first, other]);
  }
  // The same words typed again are a new request, with the earlier one before it.
  const typed = [turns[4], turn("And the other one?", "found")];
  assert.deepEqual(conversation.before({ task: "t", turns: typed }, typed[1]).turns, [typed[0]]);
});

test("ending a conversation removes it, and a page alone does not start one", async () => {
  await conversation.addRequest(7, { page: { url: "https://example.test/a", title: "A" }, asked: "Where?",
    answer: { kind: "found", text: "Here." } });
  await conversation.end(7);
  assert.equal(await conversation.addPage(7, { url: "https://example.test/b", title: "B" }), null);
  assert.equal(await conversation.load(7), null);
});
