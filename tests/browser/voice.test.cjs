// Run the real speech controller and setup page against simulated Chrome speech events.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");

const voiceScript = readFileSync(resolve(__dirname, "../../extension/voice.js"), "utf8");
const setupScript = readFileSync(resolve(__dirname, "../../extension/microphone.js"), "utf8");

function speech({ voices = [{ voiceName: "English", lang: "en-US", eventTypes: ["end"] }], getVoices } = {}) {
  const recognizers = [];
  const utterances = [];
  const statuses = [];
  const transcripts = [];
  let stopped = 0;
  const context = vm.createContext({
    webkitSpeechRecognition: class {
      start() { recognizers.push(this); this.onstart(); }
      stop() { this.stopping = true; }
      abort() { this.aborted = true; }
    },
    chrome: { tts: {
      getVoices: getVoices ?? (async () => voices),
      async speak(text, options) { utterances.push({ text, ...options }); },
      stop() { stopped++; },
    } },
  });
  vm.runInContext(voiceScript, context);
  const voice = context.ozVoice.create({
    onStatus: state => statuses.push(state), onTranscript: transcript => transcripts.push(transcript),
  });
  return { voice, recognizers, utterances, statuses, transcripts, stopped: () => stopped };
}

/** Deliver a final or interim Web Speech result from the browser boundary. */
function result(transcript, isFinal = true) {
  return Object.assign([{ transcript, confidence: 0.9 }], { isFinal });
}

test("dictation emits each finalized part once, including the last part after Stop", () => {
  const app = speech();
  app.voice.startDictation("he-IL");
  const recognition = app.recognizers[0];
  assert.equal(recognition.lang, "he-IL");
  assert.equal(app.statuses.at(-1).phase, "listening");
  recognition.onresult({ resultIndex: 0, results: [result("שלום", false)] });
  assert.deepEqual(app.transcripts, []);
  recognition.onresult({ resultIndex: 0, results: [result("שלום")] });
  app.voice.stopDictation();
  assert.equal(recognition.stopping, true);
  assert.equal(app.statuses.at(-1).phase, "finishing");
  recognition.onresult({ resultIndex: 0, results: [result("שלום"), result("לכולם")] });
  recognition.onend();
  assert.deepEqual(app.transcripts, ["שלום", "לכולם"]);
  assert.equal(app.statuses.at(-1).phase, "idle");
});

test("late results and errors cannot replace a restarted or disposed microphone session", () => {
  const app = speech();
  app.voice.startDictation("en-US");
  const first = app.recognizers[0];
  app.voice.startDictation("en-US");
  const second = app.recognizers[1];
  assert.equal(first.aborted, true);
  first.onresult({ resultIndex: 0, results: [result("old audio")] });
  first.onerror({ error: "not-allowed" });
  first.onend();
  assert.equal(app.statuses.at(-1).phase, "listening");
  second.onresult({ resultIndex: 0, results: [result("current audio")] });
  app.voice.dispose();
  assert.equal(second.aborted, true);
  second.onresult({ resultIndex: 1, results: [result("current audio"), result("very late")] });
  app.voice.startDictation("en-US");
  assert.deepEqual(app.transcripts, ["current audio"]);
  assert.equal(app.recognizers.length, 2);
});

test("microphone permission errors offer setup and a later attempt can listen", () => {
  const app = speech();
  app.voice.startDictation("en-US");
  app.recognizers[0].onerror({ error: "not-allowed" });
  app.recognizers[0].onend();
  assert.equal(app.statuses.at(-1).phase, "idle");
  assert.equal(app.statuses.at(-1).setup, true);
  app.voice.startDictation("en-US");
  assert.equal(app.statuses.at(-1).phase, "listening");
  app.recognizers[1].onerror({ error: "network" });
  assert.equal(app.statuses.at(-1).setup, false);
  assert.match(app.statuses.at(-1).message, /could not connect/);
});

test("speech selects a matching local voice and gives a useful message when none matches", async () => {
  const app = speech({ voices: [
    { voiceName: "Online", lang: "he-IL", remote: true, eventTypes: ["end"] },
    { voiceName: "UK English", lang: "en-GB", eventTypes: ["end"] },
    { voiceName: "US English", lang: "en-US", eventTypes: ["end"] },
    { voiceName: "Local Hebrew", lang: "iw-IL", eventTypes: ["end"] },
  ] });
  await app.voice.speak("Page description", "en-US");
  assert.equal(app.utterances[0].voiceName, "US English");
  app.utterances[0].onEvent({ type: "end" });
  await app.voice.speak("תיאור העמוד", "he-IL");
  assert.equal(app.utterances[1].voiceName, "Local Hebrew");
  app.utterances[1].onEvent({ type: "end" });

  const englishOnly = speech();
  await englishOnly.voice.speak("תיאור העמוד", "he-IL");
  assert.equal(englishOnly.utterances.length, 0);
  assert.match(englishOnly.statuses.at(-1).message, /no Hebrew voice/);
  assert.equal(englishOnly.statuses.at(-1).error, true);
});

test("long playback advances by bounded chunks, and Stop and Replay invalidate old events", async () => {
  const app = speech();
  const text = "🌳".repeat(2_500);
  await app.voice.speak(text, "en-US");
  assert.equal(app.utterances.length, 1);
  const first = app.utterances[0];
  first.onEvent({ type: "end" });
  app.voice.stopPlayback();
  assert.equal(app.stopped(), 1);
  app.utterances[1].onEvent({ type: "end" });
  assert.equal(app.utterances.length, 2);

  await app.voice.speak(text, "en-US");
  for (let index = 2; index < app.utterances.length; index++) {
    const { text: chunk, onEvent } = app.utterances[index];
    assert.ok(chunk.length <= 2_400 && !/\p{Surrogate}/u.test(chunk));
    onEvent({ type: "end" });
  }
  assert.ok(app.utterances.length > 3);
  assert.equal(app.utterances.slice(2).map(utterance => utterance.text).join(""), text);
  assert.match(app.statuses.at(-1).message, /Finished/);
});

test("starting the microphone cancels a pending voice lookup and reading aborts the microphone", async () => {
  let resolveVoices;
  const voices = new Promise(resolve => { resolveVoices = resolve; });
  const app = speech({ getVoices: () => voices });
  const pending = app.voice.speak("Obsolete reply", "en-US");
  app.voice.startDictation("en-US");
  resolveVoices([{ voiceName: "English", lang: "en-US", eventTypes: ["end"] }]);
  await pending;
  assert.equal(app.utterances.length, 0);
  await app.voice.speak("Current reply", "en-US");
  assert.equal(app.recognizers[0].aborted, true);
  assert.equal(app.utterances[0].text, "Current reply");
  app.voice.startDictation("en-US");
  assert.equal(app.stopped(), 1);
  assert.equal(app.statuses.at(-1).phase, "listening");
});

test("setup asks for audio only on click, allows retry after denial, and stops every granted track", async () => {
  let click;
  let calls = 0;
  let stopped = 0;
  const allow = { addEventListener(_name, listener) { click = listener; } };
  const status = { textContent: "", setAttribute() {}, removeAttribute() {} };
  const context = vm.createContext({
    document: { querySelector: selector => selector === "#allow-microphone" ? allow : status },
    navigator: { mediaDevices: { async getUserMedia(options) {
      assert.deepEqual(JSON.parse(JSON.stringify(options)), { audio: true });
      if (++calls === 1) throw Object.assign(new Error(), { name: "NotAllowedError" });
      return { getTracks: () => [0, 1].map(() => ({ stop() { stopped++; } })) };
    } } },
  });
  vm.runInContext(setupScript, context);
  assert.equal(calls, 0);
  await click();
  assert.match(status.textContent, /blocked/);
  assert.equal(allow.disabled, false);
  await click();
  assert.equal(calls, 2);
  assert.equal(stopped, 2);
  assert.match(status.textContent, /Microphone access is ready/);
});
