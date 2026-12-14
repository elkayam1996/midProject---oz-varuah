// Exercise the real panel script with Chrome and HTTP boundary fixtures.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");

const panelScript = readFileSync(resolve(__dirname, "../../extension/panel.js"), "utf8");
const voiceScript = readFileSync(resolve(__dirname, "../../extension/voice.js"), "utf8");
const loadWorker = require("./load-worker.cjs");
const previewPort = require("./preview-port.cjs");
const protocol_version = "context-v1";
const sessionId = "e471d519-0a57-4f05-8f00-308625633247";
const initialPage = { tabId: 10, documentId: "document", chromeDocumentId: "chrome-document",
  pageVersion: "document:1", observationVersion: "document:inspection:1", url: "https://example.test/article" };
const nextArticle = { ...initialPage, documentId: "other", chromeDocumentId: "other-chrome",
  pageVersion: "other:0", observationVersion: "other:inspection:1", url: "https://example.test/another" };
const otherOrigin = { ...nextArticle, url: "https://example.test:8443/another" };
const siteKey = "page-sharing:v3:https://example.test";
const otherSiteKey = "page-sharing:v3:https://example.test:8443";
const coverage = { covered: ["article"], pending: [], unavailable: [] };
const html = { operation: "inspect_html", region_id: "article" };
const styles = { operation: "inspect_styles", element_id: "heading", properties: ["font-size"], include_layout: false };

/** Expose the event subscriptions and text fields the panel uses. */
function event() {
  let callback;
  return { addListener(fn) { callback = fn; }, emit(...args) { return callback?.(...args); } };
}

function element() {
  const handlers = new Map();
  const attributes = new Set();
  return { value: "", textContent: "", attributes, children: [],
    replaceChildren(...children) { this.children = children; },
    addEventListener(name, listener) { handlers.set(name, listener); },
    emit(name) { handlers.get(name)?.({ preventDefault() {} }); },
    setAttribute(name) { attributes.add(name); },
    removeAttribute(name) { attributes.delete(name); },
    toggleAttribute(name, enabled) { if (enabled) attributes.add(name); else attributes.delete(name); },
    focus() {},
  };
}

/** Allow pending asynchronous real-panel state changes to settle. */
async function waitFor(check) {
  for (let tick = 0; tick < 25; tick++) {
    if (check()) return;
    await new Promise(setImmediate);
  }
  assert.fail("The expected panel state was not reached.");
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

/** Build matching responses from the submitted protocol IDs. */
function identity(payload) {
  return { request_id: payload.request_id, session_id: payload.session_id,
    document_id: payload.overview.document_id, page_version: payload.overview.page_version };
}

function need(payload, requests, stage = "agent") {
  return { protocol_version, status: "need_context", requests,
    continuation: { ...identity(payload), continuation_id: randomUUID(), resume_stage: stage } };
}

function description(payload, text) {
  // A screen description carries its lines; an unnamed message line is shown as just its intro, so the text is exact.
  const screen=payload.screen_observation;
  return { protocol_version, status: "complete", kind: "description", description: text,
    coverage, ...identity(payload), ...(screen?{screen_view_id:screen.view_id,description_language:'en',
      description_lines:[{part:'message',intro:text,items:[{element_id:screen.elements[0].element_id,name:null}]}]}:{}) };
}

/** Pretend the browser found every item in the lines still true, at the middle centre of the window. */
const allStillTrue = ({ lines }) => ({ items: lines.flatMap(line => line.items).map(({ element_id }) =>
  ({ element_id, vertical: 'middle', horizontal: 'center' })) });

/** Run panel.js against just the Chrome/HTTP calls a side panel can make. */
async function panel({
  respond = () => assert.fail("Unexpected POST"), storage = {}, detail,
  capabilities = () => ({ protocol_version, measured_text_scale: true, structured_clarifications: true }),
  previewState = { version: null }, previewOperation, previewStatus, screen, screenTargets, screenDetail, screenFresh = allStillTrue,
  textPreflight = () => ({ preview: { eligible: true }, reading: { eligible: true }, excerpts: ["Selected paragraph"] }),
  initial = initialPage, ready = true, overviewFields = {}, beforeRead, beforeWrite, beforeOverview, inspect = (page) => page,
  speechRecognition, tts,
} = {}) {
  // Older behavioral fixtures specify the semantic reply only. Supply the new browser-binding
  // exchange at this mocked HTTP boundary; explicit screen tests own every transport message.
  const automaticScreen = screen === undefined;
  const boundReplies = new Map();
  const fields = new Proxy({}, { get(items, key) { return items[key] ??= element(); } });
  const openedTabs = [];
  const tabs = { onActivated: event(), onUpdated: event(),
    async create(options) { openedTabs.push(structuredClone(options)); } };
  const onChanged = event();
  const windowEvents = new Map();
  const calls = [];
  const transportCalls = [];
  const messages = [];
  const ports = [];
  const log = [];
  const timers = [];
  let page = { ...initial };
  let poll;
  let now = Date.now();
  const context = vm.createContext({
    document: { querySelector: (selector) => fields[selector.slice(1)], createElement: () => element() },
    window: { addEventListener(name, listener) { windowEvents.set(name, listener); } },
    SpeechRecognition: speechRecognition,
    crypto: { randomUUID }, AbortController, TextEncoder, URL, clearTimeout,
    setTimeout(callback, delay) { const handle = setTimeout(callback, delay); timers.push({ callback, delay }); return handle; },
    Date: { now: () => now },
    setInterval: (callback) => { poll = callback; },
    console: { error: (error) => log.push(error), info() {} },
    fetch: async (url, options) => {
      const request = { url, ...options, payload: options.body && JSON.parse(options.body) };
      if (options.method === "GET") {
        assert.equal(new URL(url).pathname, "/inspection-capabilities");
        let reply = await capabilities();
        if(automaticScreen&&reply&&!reply.error)reply={screen_observation_v1:true,...reply};
        return { ok: Boolean(reply && !reply.error), json: async () => reply };
      }
      transportCalls.push(request);
      const pending=automaticScreen&&options.method==='POST'&&url.endsWith('/screen-targets')&&boundReplies.get(request.payload.continuation.request_id);
      if(!pending)calls.push(request);
      let reply = pending ? {...pending.reply,screen_binding:pending.binding} : options.method === "POST" ? await respond(request) : null;
      if(automaticScreen&&!pending&&reply?.status==='complete'&&['adaptation','action'].includes(reply.kind)){
        const targetIds=reply.adaptation?.text_scale?.element_ids??[reply.focus_target_id??'heading'];
        const binding={document_id:reply.document_id,page_version:reply.page_version,view_id:'visible-view',binding_id:'binding-'+reply.request_id,
          targets:targetIds.map(id=>({element_id:id,selector:reply.adaptation?.text_scale?.selector??reply.action?.selector??'#heading',owner_region_id:'article'}))};
        boundReplies.set(reply.request_id,{reply,binding});
        reply={protocol_version,status:'need_screen_targets',view_id:'visible-view',target_ids:targetIds,outcome:'Requested outcome',
          continuation:{request_id:reply.request_id,session_id:reply.session_id,document_id:reply.document_id,page_version:reply.page_version,continuation_id:randomUUID(),resume_stage:'agent'}};
      }
      return { ok: !reply?.error, json: async () => reply };
    },
    chrome: { tabs, tts, windows: { getCurrent: async () => ({ id: 7 }) },
      storage: { onChanged, session: {
        set: async (item) => {
          await beforeWrite?.(item);
          const changes = Object.fromEntries(Object.entries(item)
            .map(([key, newValue]) => [key, { oldValue: storage[key], newValue }]));
          Object.assign(storage, structuredClone(item));
          onChanged.emit(changes, "session");
        },
        get: async (keys) => {
          const records = Object.fromEntries(keys.map((key) => [key, structuredClone(storage[key])]));
          await beforeRead?.(keys);
          return records;
        },
      } },
      runtime: { getURL: path => `chrome-extension://test-extension/${path}`, connect({ name }) {
        assert.ok(['preview_apply','preview_recover','focus_target','read_target'].includes(name));
        const pair = previewPort(name);
        ports.push(pair);
        pair.worker.onMessage.addListener(async (message) => {
          messages.push(message);
          let result;
          if (previewOperation) result = await previewOperation(message, previewState);
          else {
            previewState.version = message.adaptation.version;
            result = { ...previewState };
          }
          if (!pair.closed) pair.worker.postMessage(result);
        });
        return pair.panel;
      }, sendMessage: async (data) => {
        const message = structuredClone(data);
        messages.push(message);
        if (data.type === "inspect") return inspect({ ...page });
        if (data.type === "preview_status") return previewStatus ? previewStatus(message,previewState) : { ...previewState };
        if (data.type === "text_target_summary") return textPreflight(message);
        if (data.type === "describe_focus_target") return { name: "Elevator status", role: "link" };
        if (data.type === "preview_undo") {
          if (previewOperation) return previewOperation(message, previewState);
          previewState.version = null;
          return { ...previewState };
        }
        if (data.type === "inspection_screen") {
          await beforeOverview?.();
          const observation={document_id:page.documentId,page_version:page.observationVersion};
          return {sessionId,overview:{...observation,url:page.url,viewport:{width:600,height:400},regions:[],stylesheets:[],coverage,...overviewFields},
            screen_observation:screen??{...observation,view_id:'visible-view',image:{data:'REDACTED_IMAGE_FIXTURE'},
              elements:['heading','title','description','p','quick','document:quick','document:help'].map(element_id=>({element_id,visibility:'visible'}))}};
        }
        if (data.type === "inspection_screen_targets") {
          if(screenTargets)return screenTargets(message);
          const binding=[...boundReplies.values()].at(-1).binding;
          return {binding,regions:[],evidence:{document_id:page.documentId,page_version:page.observationVersion,results:[]}};
        }
        if (data.type === "inspection_screen_check") return screenFresh(message);
        if (data.type === "inspection_screen_detail") return screenDetail ? screenDetail(message) : assert.fail('Unexpected detail image capture');
        if (data.type === "inspection_overview") await beforeOverview?.();
        const observation = { document_id: page.documentId, page_version: page.observationVersion };
        if (data.type === "inspection_overview") return { sessionId, overview: { ...observation,
          url: page.url, viewport: { width: 600, height: 400 }, regions: [], stylesheets: [], coverage, ...overviewFields,
        } };
        if (data.type === "inspection_detail") return detail ? detail(message, observation) : { ...observation,
          results: message.requests.map((request) => ({ ...observation, request, status: "complete", coverage,
            evidence: request.operation === "inspect_html"
              ? { operation: "inspect_html", html: "<article>Field notes</article>", element_ids: ["heading"] }
              : { operation: "inspect_styles", computed: { "font-size": "16px" }, elements: [], rules: [],
                dependency_rule_ids: [], stylesheets: [], unavailable_sources: [], limitations: [] },
          })) };
        assert.fail(`Unexpected extension message ${data.type}`);
      } },
    },
  });
  vm.runInContext(voiceScript, context);
  vm.runInContext(panelScript, context);
  if (ready) await waitFor(() => fields.page.textContent === initial.url);
  return { fields, storage, calls, transportCalls, messages, ports, log, context, timers, openedTabs,
    edit(text) { fields.request.value = text; fields.request.emit("input"); },
    send() { fields["request-form"].emit("submit"); },
    grantInAnotherPanel(key) {
      storage[key] = true;
      onChanged.emit({ [key]: { newValue: true } }, "session");
    },
    change(replacement, type) {
      page = replacement;
      if (type === "navigation") tabs.onUpdated.emit(page.tabId, { url: page.url }, { active: true, windowId: 7 });
      if (type === "loading") tabs.onUpdated.emit(page.tabId, { status: "loading" }, { active: true, windowId: 7 });
      if (type === "poll") {
        now += 3_000;
        poll();
      }
    },
    close() { windowEvents.get("pagehide")(); },
  };
}

test("opening and typing allow local page identity without recording consent or uploading", async () => {
  const app = await panel();
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.fields["consent-site"].textContent, "https://example.test");
  app.edit("Describe this page");
  await waitFor(() => app.storage["page:10"]?.draft === "Describe this page");
  assert.deepEqual(app.messages.map(({ type }) => type), ["inspect", "preview_status"]);
  assert.equal(app.calls.length, 0);
  assert.equal(app.storage[siteKey], undefined);
});

test("an empty draft never saves a grant or uploads page evidence", async () => {
  const app = await panel();
  app.edit("   ");
  app.send();
  await waitFor(() => /Enter a request/.test(app.fields.status.textContent));
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.storage[siteKey], undefined);
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);
});

test("the microphone keeps typed text editable and shares the draft only after Send", async () => {
  let recognition;
  const app = await panel({
    speechRecognition: class { start() { recognition = this; this.onstart(); } abort() {} },
    respond: ({ payload }) => description(payload, "Page described."),
  });
  app.edit("Draft line:\n");
  app.fields["start-microphone"].emit("click");
  recognition.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: "read the page" }], { isFinal: true })] });
  await waitFor(() => app.storage["page:10"]?.draft === "Draft line:\nread the page");
  assert.equal(app.fields.request.value, "Draft line:\nread the page");
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.storage[siteKey], undefined);
  assert.equal(app.transportCalls.length, 0);
  assert.equal(app.messages.some(({ type }) => type.startsWith("inspection_")), false);
  app.edit("Describe the page in one sentence");
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "Page described.");
  assert.equal(app.calls[0].payload.text, "Describe the page in one sentence");
  assert.equal(app.storage[siteKey], true);
});

test("permission denial opens the setup tab only when asked", async () => {
  const app = await panel({ speechRecognition: class {
    start() { this.onerror({ error: "not-allowed" }); this.onend(); }
  } });
  app.edit("Keep my draft");
  app.fields["start-microphone"].emit("click");
  assert.equal(app.fields["setup-microphone"].hidden, false);
  assert.deepEqual(app.openedTabs, []);
  app.fields["setup-microphone"].emit("click");
  assert.deepEqual(app.openedTabs, [{ url: "chrome-extension://test-extension/microphone.html", windowId: 7 }]);
  assert.equal(app.fields.request.value, "Keep my draft");
  assert.equal(app.storage[siteKey], undefined);
});

test("navigation abandons a microphone session before its late transcript can affect the next page", async () => {
  let recognition;
  const app = await panel({ speechRecognition: class {
    start() { recognition = this; this.onstart(); }
    abort() { this.aborted = true; }
  } });
  app.edit("Original page draft");
  app.fields["start-microphone"].emit("click");
  app.change(nextArticle, "navigation");
  assert.equal(recognition.aborted, true);
  await waitFor(() => app.fields.page.textContent === nextArticle.url);
  app.edit("New page draft");
  recognition.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: "obsolete speech" }], { isFinal: true })] });
  assert.equal(app.fields.request.value, "New page draft");
});

test("an incompatible Validation service stops Send before capture or upload", async () => {
  const app = await panel({ capabilities: () => ({ error: { code: "INCOMPATIBLE_VALIDATION" } }) });
  app.edit("Double the lead headline text");
  app.send();
  await waitFor(() => /Validation service is unavailable or outdated/.test(app.fields.status.textContent));
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);
  assert.equal(app.storage[siteKey], undefined);
});

test("the panel retains a short homepage answer and its question on the same document", async () => {
  const original = "I am struggling to read the main article text. Can you make it bigger?";
  const answer = "The first one.";
  const question = "Do you mean the lead headline and summary on this page, or the body text after opening the story?";
  const app = await panel({ respond({ payload }) {
    if (!payload.clarifications.length) return { ...identity(payload), protocol_version, status: "needs_clarification",
      question, topic: "homepage_article" };
    return description(payload, "Confirmed");
  } });
  app.edit(original);
  app.send();
  await waitFor(() => app.fields.send.textContent === "Send answer");
  assert.equal(app.fields.request.value, "");
  assert.equal(app.fields["homepage-answers"].hidden, false);
  app.edit(answer);
  app.change(initialPage, "loading");
  await waitFor(() => app.storage["page:10"]?.draft === answer);
  app.close();

  const reopened = await panel({ storage: app.storage, respond({ payload }) { return description(payload, "Confirmed"); } });
  await waitFor(() => reopened.fields.send.textContent === "Send answer");
  assert.equal(reopened.fields.request.value, answer);
  reopened.send();
  await waitFor(() => reopened.fields["result-text"].textContent === "Confirmed");
  const payload = reopened.calls[0].payload;
  assert.equal(payload.text, original);
  assert.deepEqual(payload.clarifications, [{ question, answer, topic: "homepage_article" }]);
  assert.equal(payload.structured_clarifications, true);
  assert.notEqual(payload.request_id, app.calls[0].payload.request_id);
});

test("a failed homepage answer can be sent again without losing or duplicating the exchange", async () => {
  const original = "The writing in the main article is too small";
  const question = "Do you mean the headline here or the story body?";
  let answered = false;
  const app = await panel({ respond({ payload }) {
    if (!payload.clarifications.length) return { ...identity(payload), protocol_version, status: "needs_clarification",
      question, topic: "homepage_article" };
    if (!answered) {
      answered = true;
      return { error: { request_id: payload.request_id, message: "The Agent timed out.", next_action: "Retry your answer." } };
    }
    return description(payload, "Confirmed");
  } });
  app.edit(original);
  app.send();
  await waitFor(() => !app.fields["homepage-answers"].hidden);
  app.fields["answer-story"].emit("click");
  await waitFor(() => /Retry your answer/.test(app.fields.status.textContent));
  const answer = app.fields["answer-story"].textContent;
  assert.equal(app.fields.request.value, answer);
  assert.equal(app.fields.send.textContent, "Send answer");
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "Confirmed");
  const answers = app.calls.filter(({ method }) => method === "POST").slice(1);
  assert.equal(answers.length, 2);
  for (const { payload } of answers) {
    assert.equal(payload.text, original);
    assert.deepEqual(payload.clarifications, [{ question, answer, topic: "homepage_article" }]);
  }
});

test("a repeated Agent question ends clarification rather than clearing the user's answer", async () => {
  const app = await panel({ respond({ payload }) {
    return { ...identity(payload), protocol_version, status: "needs_clarification",
      question: payload.clarifications.length ? "Which  story?" : "Which story?" };
  } });
  app.edit("Make the text easier to read");
  app.send();
  await waitFor(() => app.fields.send.textContent === "Send answer");
  app.edit("The story about science");
  app.send();
  await waitFor(() => app.fields["result-title"].textContent === "Page target unclear");
  assert.equal(app.fields.request.value, "The story about science");
  assert.equal(app.fields.send.textContent, "Send");
});

test("a fresh request after a failed screen preview preserves the original question and answer", async () => {
  const original = "Make the article text bigger";
  const question = "Do you mean the headline on this page or the story body?";
  const answer = "The first one.";
  const app = await panel({
    respond({ payload }) {
      if (!payload.clarifications.length) return { ...identity(payload), protocol_version, status: "needs_clarification",
        question, topic: "homepage_article" };
      return { ...identity(payload), protocol_version, status: "complete", kind: "adaptation", coverage,
        adaptation: { version: "a".repeat(64), origin: "https://example.test", code: "async function applyAdaptation() {}",
          required_selectors: [], text_scale: { factor: 1.5, selector: "h1", wrap: false, element_ids: ["title"] } } };
    },
    previewOperation() { return { version: null, code: "TEXT_CLIPPED", error: "The enlarged words are clipped.",
      diagnosis:{reason:'insufficient_space',actions:['refresh','read'],smaller_factors:[],message:'The enlarged words are clipped.'} }; },
  });
  app.edit(original);
  app.send();
  await waitFor(() => app.fields.send.textContent === "Send answer");
  app.edit(answer);
  app.send();
  await waitFor(() => !app.fields.preview.hidden && !app.fields.preview.disabled);
  app.fields.preview.emit("click");
  await waitFor(() => /clipped/.test(app.fields["preview-status"].textContent));
  app.send();
  await waitFor(() => app.calls.filter(({ method }) => method === "POST").length === 3);
  const payload = app.calls.filter(({ method }) => method === "POST").at(-1).payload;
  assert.equal(payload.text, original);
  assert.deepEqual(payload.clarifications, [{ question, answer, topic: "homepage_article" }]);
  assert.equal(payload.preview_feedback, undefined);
  await waitFor(() => !app.fields.preview.hidden);
});

test("first send maps the current document despite edits before and during mapping", async () => {
  const releaseOverview = deferred();
  const draft = "Describe the article";
  const app = await panel({ beforeOverview: () => releaseOverview.promise,
    respond: ({ payload }) => description(payload, draft) });
  const beforeSend = { ...initialPage, pageVersion: "document:2" };
  const duringMap = { ...beforeSend, pageVersion: "document:3", observationVersion: "document:inspection:2" };
  app.edit(draft);
  app.change(beforeSend);
  app.send();
  await waitFor(() => app.messages.some(({ type }) => type === "inspection_screen"));
  assert.deepEqual(app.messages.find(({ type }) => type === "inspection_screen").page, initialPage);
  app.change(duringMap, "poll");
  await new Promise(setImmediate);
  assert.match(app.fields.status.textContent, /Mapping the current page/);
  assert.equal(app.calls.length, 0);

  releaseOverview.resolve();
  await waitFor(() => app.fields["result-text"].textContent === draft);
  assert.equal(app.storage[siteKey], true);
  assert.equal(app.calls[0].payload.overview.page_version, duringMap.observationVersion);
  assert.equal(app.storage["page:10"].observation, duringMap.observationVersion);
});

test("the worker accepts document edits but rejects a replaced inspection, URL or Chrome document", async () => {
  const current = { ...initialPage, pageVersion: "document:2", observationVersion: "document:inspection:2" };
  const sessionLookup = deferred();
  let waitingForSession = false;
  let active = current;
  let replacement;
  let changeDuringProbe;
  let listener;
  let captures = 0;
  const onMessage = { addListener(callback) { listener = callback; } };
  const chrome = {
    runtime: { id: "extension", onInstalled: event(), onStartup: event(), onConnect: event(), onMessage,
      getURL: (path) => `chrome-extension://extension/${path}` },
    action: { onClicked: event() },
    tabs: { onRemoved: event(), onActivated: event(), onUpdated: event(),
      query: async () => [{ id: active.tabId, url: active.tabUrl ?? active.url, status: active.status }] },
    storage: { session: { get: async () => {
      waitingForSession = true;
      return sessionLookup.promise;
    } } },
    scripting: { async executeScript(injection) {
      const { chromeDocumentId, ...page } = active;
      if (injection.files) {
        if (changeDuringProbe) active = { ...active, ...changeDuringProbe };
        changeDuringProbe = undefined;
        return [{ documentId: chromeDocumentId, result: page }];
      }
      captures++;
      assert.equal(injection.target.documentIds[0], chromeDocumentId);
      if (replacement) active = replacement;
      return [{ documentId: chromeDocumentId, result: {
        document_id: page.documentId, page_version: page.observationVersion, url: page.url,
      } }];
    } },
  };
  loadWorker({ chrome, URL, TextEncoder });
  function send(type, fields = {}) {
    return new Promise((resolve) => {
      assert.equal(listener({ type, windowId: 7, page: initialPage, ...fields }, {
        id: "extension", url: "chrome-extension://extension/panel.html",
      }, resolve), true);
    });
  }

  const waiting = send("inspection_overview");
  await waitFor(() => waitingForSession);
  active = { ...current, observationVersion: "document:inspection:3" };
  sessionLookup.resolve({ sessionId });
  assert.match((await waiting).error, /newer inspection replaced/);

  active = current;
  const mapped = await send("inspection_overview");
  assert.equal(mapped.overview.page_version, current.observationVersion);
  const stale = await send("inspection_detail", { pageVersion: initialPage.observationVersion, requests: [html] });
  assert.match(stale.error, /newer inspection replaced/);
  assert.equal(captures, 2);

  active = { ...current, pageVersion: "document:3" };
  const detail = await send("inspection_detail", { pageVersion: current.observationVersion, requests: [html] });
  assert.equal(detail.page_version, current.observationVersion);
  assert.equal(captures, 3);

  for (const navigation of [{ url: nextArticle.url }, { chromeDocumentId: nextArticle.chromeDocumentId }]) {
    active = current;
    replacement = { ...current, ...navigation };
    const interrupted = await send("inspection_overview");
    assert.match(interrupted.error, /page or active tab changed/);
    assert.equal(interrupted.overview, undefined);
  }

  for (const change of [{ url: nextArticle.url }, { url: undefined }, { status: "loading" }]) {
    active = current;
    changeDuringProbe = change;
    assert.match((await send("inspect")).error, /page or active tab changed/);
  }
  active = { ...current, status: "loading", readyState: "interactive" };
  assert.equal((await send("inspect")).url, current.url);
  active = { ...current, tabUrl: `${current.url}#:~:text=article` };
  assert.equal((await send("inspect")).url, current.url);
});

test("one Send posts exact continuations and keeps generated code behind a disclosure and out of speech", async () => {
  const pauses = [];
  const code = "globalThis.executed = true;";
  const utterances = [];
  let request;
  const app = await panel({ tts: {
    getVoices: async () => [{ lang: "en-US", voiceName: "English", eventTypes: ["end"] }],
    async speak(text) { utterances.push(text); },
  }, respond({ payload }) {
    if (!request) {
      request = payload;
      return pauses[0] = need(request, [html]);
    }
    if (payload.continuation.resume_stage === "agent") return pauses[1] = need(request, [styles], "reviewer");
    return { protocol_version, status: "complete", kind: "adaptation", coverage, ...identity(request),
      adaptation: { version: "f".repeat(64), origin: "https://example.test", code, required_selectors: [] } };
  } });
  app.edit("Make the article easier to read");
  app.send();
  await waitFor(() => app.fields.result.hidden === false);
  assert.deepEqual(app.calls.map(({ url, credentials }) => [new URL(url).pathname, credentials]), [
    ["/inspection-requests", "omit"],
    [`/inspection-requests/${request.request_id}/context`, "omit"],
    [`/inspection-requests/${request.request_id}/context`, "omit"],
  ]);
  assert.deepEqual(Object.keys(request).sort(), ["clarifications", "instructions", "overview", "protocol_version",
    "request_id", "screen_observation", "session_id", "structured_clarifications", "text"]);
  assert.deepEqual(request.instructions, []);
  const detail = app.messages.filter(({ type }) => type === "inspection_detail");
  for (const [index, operation] of [html, styles].entries()) {
    assert.deepEqual(detail[index].page, initialPage);
    assert.equal(detail[index].pageVersion, initialPage.observationVersion);
    assert.deepEqual(detail[index].requests, [operation]);
    assert.deepEqual(app.calls[index + 1].payload.continuation, pauses[index].continuation);
    assert.deepEqual(app.calls[index + 1].payload.evidence.results[0].request, operation);
  }
  assert.match(app.fields["result-text"].textContent, /Preview/);
  assert.equal(app.fields["generated-code"].textContent, code);
  assert.equal(app.fields["generated-details"].open, false);
  assert.deepEqual(utterances, []);
  app.fields["read-aloud"].emit("click");
  await waitFor(() => utterances.length === 1);
  assert.equal(utterances[0], app.fields["result-text"].textContent);
  assert.doesNotMatch(utterances[0], /globalThis/);
  assert.equal(app.context.executed, undefined);
  assert.equal(app.fields.send.textContent, "Send");
});

test("bad correlation, unsupported operations, and malformed reply fields never collect evidence", async (t) => {
  const cases = [
    ["wrong session", (reply) => { reply.continuation.session_id = randomUUID(); }],
    ["wrong document revision", (reply) => { reply.continuation.page_version = "changed"; }],
    ["unknown stage", (reply) => { reply.continuation.resume_stage = "execute"; }],
    ["unknown operation", (reply) => { reply.requests[0] = { operation: "click", selector: "button" }; }],
    ["unexpected operation field", (reply) => { reply.requests[0] = { ...html, code: "alert(1)" }; }],
  ];
  for (const [name, tamper] of cases) await t.test(name, async () => {
    const app = await panel({ respond({ payload }) {
      const reply = need(payload, [html]);
      tamper(reply);
      return reply;
    } });
    app.edit("Describe the article");
    app.send();
    await waitFor(() => app.calls.some(({ method }) => method === "DELETE"));
    assert.equal(app.messages.some(({ type }) => type === "inspection_detail"), false);
    assert.equal(app.fields.result.hidden, true);
    assert.match(app.fields.status.textContent, /invalid or mismatched/);
  });
});

test("an already used continuation or reissued operation cannot collect twice", async (t) => {
  for (const freshId of [false, true]) await t.test(freshId ? "fresh ID repeats operation" : "used continuation ID", async () => {
    let first;
    const app = await panel({ respond({ payload }) {
      if (!first) return first = need(payload, [html]);
      return { ...first, requests: freshId ? [html] : [styles], continuation: {
        ...first.continuation, continuation_id: freshId ? randomUUID() : first.continuation.continuation_id,
      } };
    } });
    app.edit("Describe the article");
    app.send();
    await waitFor(() => app.calls.some(({ method }) => method === "DELETE"));
    assert.equal(app.messages.filter(({ type }) => type === "inspection_detail").length, 1);
    assert.equal(app.calls.filter(({ method }) => method === "POST").length, 2);
    assert.equal(app.fields.result.hidden, true);
  });
});

test("mismatched browser evidence is discarded before the continuation upload", async () => {
  const app = await panel({ respond: ({ payload }) => need(payload, [html]),
    detail: (_message, observation) => ({ ...observation, results: [{
      ...observation, request: { ...html, region_id: "sidebar" },
    }] }),
  });
  app.edit("Describe the article");
  app.send();
  await waitFor(() => app.calls.some(({ method }) => method === "DELETE"));
  assert.deepEqual(app.calls.map(({ method }) => method), ["POST", "DELETE"]);
  assert.match(app.fields.status.textContent, /collected page details did not match/);
});

test("a replacement Send reuses consent, cancels earlier work and suppresses a late reply", async () => {
  const late = deferred();
  const app = await panel({ respond({ payload }) {
    if (payload.text === "Old request") return late.promise;
    return description(payload, "New response");
  } });
  app.edit("Old request");
  app.send();
  await waitFor(() => app.calls.length > 0);
  const first = app.calls[0];
  app.edit("New request");
  await new Promise(setImmediate);
  assert.equal(app.fields.send.textContent, "Send");
  assert.equal(app.calls.length, 1);
  app.send();
  await waitFor(() => app.fields.result.hidden === false);
  assert.equal(first.signal.aborted, true);
  assert.equal(app.calls[1].method, "DELETE");
  assert.match(app.calls[1].url, new RegExp(`${first.payload.request_id}\\?session_id=${sessionId}$`));
  assert.notEqual(app.calls[2].payload.request_id, first.payload.request_id);
  late.resolve(need(first.payload, [html]));
  await new Promise(setImmediate);
  assert.equal(app.messages.some(({ type }) => type === "inspection_detail"), false);
  assert.equal(app.fields["result-text"].textContent, "New response");
  assert.equal(app.fields.request.value, "New request");
});

test("navigation cancels the old request and a late terminal result cannot appear on the new document", async () => {
  const late = deferred();
  const app = await panel({ respond: () => late.promise });
  app.edit("Old request");
  app.send();
  await waitFor(() => app.calls.length > 0);
  const destination = { ...initialPage, documentId: "new", chromeDocumentId: "new-chrome",
    pageVersion: "new:0", observationVersion: "new:inspection:1", url: "https://example.test/new" };
  app.change(destination, "navigation");
  await waitFor(() => app.fields.page.textContent === destination.url);
  late.resolve(description(app.calls[0].payload, "Stale result"));
  await new Promise(setImmediate);
  assert.equal(app.calls[0].signal.aborted, true);
  assert.equal(app.calls[1].method, "DELETE");
  assert.equal(app.fields.result.hidden, true);
  assert.equal(app.fields.request.value, "");
  assert.equal(app.fields.send.textContent, "Send");
  assert.equal(app.storage[siteKey], true);
  assert.match(app.storage["page:10"].message, /page or active tab changed/);
});

test("same-document edits during an inspection preserve a large, well-formed continuation", async () => {
  const late = deferred();
  let start;
  const app = await panel({ respond({ payload }) {
    if (start) return description(start, "Details received.");
    start = payload;
    return need(payload, [html]);
  }, detail: () => late.promise });
  app.edit("Describe the article");
  app.send();
  await waitFor(() => app.messages.some(({ type }) => type === "inspection_detail"));
  app.change({ ...initialPage, pageVersion: "document:2" }, "poll");
  const observation = { document_id: initialPage.documentId, page_version: initialPage.observationVersion };
  const capturedHtml = `<article>${"x".repeat(4 * 1024 * 1024)}</article>`;
  late.resolve({ ...observation, results: [{ ...observation, request: html, status: "complete", coverage,
    evidence: { operation: "inspect_html", html: capturedHtml, element_ids: ["heading"] } }] });
  await waitFor(() => app.fields["result-text"].textContent === "Details received.");
  assert.equal(app.calls.length, 2);
  assert.equal(app.calls[0].signal.aborted, false);
  assert.equal(app.calls[1].payload.evidence.results[0].evidence.html.length, capturedHtml.length);
});

test("a newer inspection during evidence collection prevents mixing messages", async () => {
  const late = deferred();
  const app = await panel({ respond: ({ payload }) => need(payload, [html]), detail: () => late.promise });
  app.edit("Describe the article");
  app.send();
  await waitFor(() => app.messages.some(({ type }) => type === "inspection_detail"));
  app.change({ ...initialPage, observationVersion: "document:inspection:2" }, "poll");
  await waitFor(() => app.calls.some(({ method }) => method === "DELETE"));
  late.resolve({ document_id: "document", page_version: initialPage.observationVersion, results: [{
    document_id: "document", page_version: initialPage.observationVersion, request: html,
  }] });
  await new Promise(setImmediate);
  assert.equal(app.calls.filter(({ method }) => method === "POST").length, 1);
  assert.equal(app.fields.request.value, "Describe the article");
  assert.equal(app.fields.result.hidden, true);
  assert.match(app.fields.status.textContent, /newer inspection replaced/);
});

test("an obsolete malformed or HTTP error reply is discarded if a newer inspection went unpolled", async (t) => {
  for (const type of ["malformed", "HTTP error"]) {
    await t.test(type, async () => {
      const response = deferred();
      const app = await panel({ respond: () => response.promise });
      app.edit("Describe this page");
      app.send();
      await waitFor(() => app.calls.length > 0);
      const { request_id } = app.calls[0].payload;
      app.change({ ...initialPage, observationVersion: "document:inspection:2" });
      response.resolve(type === "malformed" ? {} : { error: { request_id, message: "Agent failed.", next_action: "Retry." } });
      await waitFor(() => /newer inspection replaced/.test(app.fields.status.textContent));
      assert.equal(app.calls[0].signal.aborted, true);
      assert.equal(app.calls[1].method, "DELETE");
      assert.equal(app.fields.request.value, "Describe this page");
    });
  }
});

test("reopening checks an observation again after the storage read before showing the saved result", async () => {
  const read = deferred();
  let reading = false;
  const storage = { [siteKey]: true, "page:10": { documentId: initialPage.documentId, url: initialPage.url,
    pageVersion: initialPage.pageVersion, observation: initialPage.observationVersion, draft: "Saved draft",
    message: "Agent response ready.", result: { heading: "Page description", text: "Old result" } } };
  const app = await panel({ ready: false, storage, beforeRead() {
    reading = true;
    return read.promise;
  } });
  await waitFor(() => reading);
  app.change({ ...initialPage, observationVersion: "document:inspection:2" });
  read.resolve();
  await waitFor(() => app.fields.page.textContent === initialPage.url);
  assert.equal(app.fields.result.hidden, true);
  assert.match(app.fields.status.textContent, /newer inspection replaced/);
  assert.equal(app.fields.request.value, "Saved draft");
  assert.equal(app.fields.send.textContent, "Send");
  assert.equal(app.calls.length, 0);
});

test("reopening preserves an unsent draft after a document edit without asking to send again", async () => {
  const initial = { ...initialPage, pageVersion: "document:2" };
  const storage = { "page:10": { documentId: initialPage.documentId, pageVersion: initialPage.pageVersion,
    draft: "Unsent draft", message: "" } };
  const app = await panel({ initial, storage });
  assert.equal(app.fields.request.value, "Unsent draft");
  assert.equal(app.fields.status.textContent, "");
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.calls.length, 0);
});

test("a failed page probe shows the worker's error without saving site consent", async () => {
  let workerError;
  const app = await panel({ inspect: (page) => workerError ? { error: workerError } : page });
  app.edit("Saved before the probe");
  workerError = "Chrome could not check this page. Click the extension’s toolbar button on the page and try again.";
  app.send();
  await waitFor(() => app.fields.page.textContent === "Unavailable");
  assert.equal(app.fields.status.textContent, workerError);
  assert.equal(app.storage[siteKey], undefined);
  assert.equal(app.storage["page:10"].draft, "Saved before the probe");
  assert.equal(app.calls.length, 0);
});

test("panel close cancels correlated work and reopening restores the draft and its site grant", async () => {
  const late = deferred();
  const app = await panel({ respond: () => late.promise });
  app.edit("Draft before closing");
  app.send();
  await waitFor(() => app.calls.length > 0);
  app.close();
  assert.equal(app.calls[0].signal.aborted, true);
  assert.equal(app.calls[1].method, "DELETE");
  assert.equal(app.calls[1].keepalive, true);
  late.resolve(description(app.calls[0].payload, "Canceled result"));
  const reopened = await panel({ storage: app.storage });
  assert.equal(reopened.fields.request.value, "Draft before closing");
  assert.match(reopened.fields.status.textContent, /closed during a request/);
  assert.equal(reopened.fields.send.textContent, "Send");
  assert.equal(reopened.calls.length, 0);
  assert.equal(reopened.fields.result.hidden, true);
  assert.equal(app.fields.result.hidden, true);
});

test("first Allow and send records one grant and later Send on that origin reuses it", async () => {
  const grants = [];
  const app = await panel({
    respond: ({ payload }) => description(payload, payload.text),
    beforeWrite(item) { if (siteKey in item) grants.push(structuredClone(item)); },
  });
  app.edit("First request");
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "First request");
  assert.equal(app.fields.send.textContent, "Send");
  assert.deepEqual(grants, [{ [siteKey]: true }]);
  app.edit("Second request");
  assert.equal(app.calls.length, 1);
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "Second request");
  assert.equal(grants.length, 1);
  assert.equal(app.calls.length, 2);
});

test("same-origin navigation keeps consent without starting a request", async () => {
  const app = await panel({ storage: { [siteKey]: true } });
  app.change(nextArticle, "navigation");
  await waitFor(() => app.fields.page.textContent === nextArticle.url);
  assert.equal(app.fields.send.textContent, "Send");
  assert.equal(app.fields["consent-site"].textContent, "https://example.test");
  assert.equal(app.calls.length, 0);
  const reopened = await panel({ storage: app.storage, initial: nextArticle });
  assert.equal(reopened.fields.send.textContent, "Send");
  assert.equal(reopened.calls.length, 0);
});

test("a different port or scheme and a fresh session need their own click", async () => {
  const app = await panel({ storage: { [siteKey]: true }, respond: ({ payload }) => description(payload, payload.text) });
  app.change(otherOrigin, "navigation");
  await waitFor(() => app.fields.page.textContent === otherOrigin.url);
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.fields["consent-site"].textContent, "https://example.test:8443");
  assert.equal(app.calls.length, 0);
  app.edit("Other origin request");
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "Other origin request");
  assert.equal(app.storage[siteKey], true);
  assert.equal(app.storage[otherSiteKey], true);
  const insecureArticle = { ...initialPage, url: "http://example.test/article" };
  const differentScheme = await panel({ storage: app.storage, initial: insecureArticle });
  assert.equal(differentScheme.fields.send.textContent, "Allow and send");
  const fresh = await panel();
  assert.equal(fresh.fields.send.textContent, "Allow and send");
  assert.equal(fresh.calls.length, 0);
});

test("navigation during the first grant write cannot upload old or new page evidence", async () => {
  const pending = deferred();
  let writing = false;
  const app = await panel({ beforeWrite(item) {
    if (!(siteKey in item)) return;
    writing = true;
    return pending.promise;
  } });
  app.edit("Request before navigating");
  app.send();
  await waitFor(() => writing);
  app.change(otherOrigin, "navigation");
  await waitFor(() => app.fields.page.textContent === otherOrigin.url);
  pending.resolve();
  await waitFor(() => app.storage[siteKey] === true);
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.storage[otherSiteKey], undefined);
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);
});

test("a delayed grant read from the old URL cannot authorize the displayed new site", async () => {
  const pending = deferred();
  let reading = false;
  const app = await panel({ ready: false, storage: { [siteKey]: true }, beforeRead(keys) {
    if (!keys.includes(siteKey)) return;
    reading = true;
    return pending.promise;
  } });
  await waitFor(() => reading);
  app.change(otherOrigin, "navigation");
  await waitFor(() => app.fields.page.textContent === otherOrigin.url);
  pending.resolve();
  await new Promise(setImmediate);
  assert.equal(app.fields.page.textContent, otherOrigin.url);
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.calls.length, 0);
});

test("an old origin's grant cannot authorize a page installed during its write", async () => {
  const read = deferred();
  const write = deferred();
  let readingOtherSite = false;
  let writingOriginalGrant = false;
  const otherDraft = "Draft for the second site";
  const app = await panel({
    storage: { "page:10": { documentId: otherOrigin.documentId, pageVersion: otherOrigin.pageVersion, draft: otherDraft, message: "" } },
    respond: ({ payload }) => description(payload, payload.text),
    beforeRead(keys) {
      if (!keys.includes(otherSiteKey) || readingOtherSite) return;
      readingOtherSite = true;
      return read.promise;
    },
    beforeWrite(item) {
      if (!(siteKey in item)) return;
      writingOriginalGrant = true;
      return write.promise;
    },
  });

  app.change(otherOrigin, "poll");
  await waitFor(() => readingOtherSite);
  app.change(initialPage);
  app.edit("Request for the first site");
  app.send();
  await waitFor(() => writingOriginalGrant);

  app.change(otherOrigin);
  read.resolve();
  await waitFor(() => app.fields.page.textContent === otherOrigin.url);
  assert.equal(app.fields.request.value, otherDraft);
  write.resolve();
  await waitFor(() => app.storage[siteKey] === true);
  await new Promise(setImmediate);

  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.fields.request.value, otherDraft);
  assert.equal(app.storage["page:10"].draft, otherDraft);
  assert.equal(app.storage[otherSiteKey], undefined);
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);

  app.send();
  await waitFor(() => app.fields["result-text"].textContent === otherDraft);
  assert.equal(app.storage[otherSiteKey], true);
  assert.equal(app.calls[0].payload.overview.url, otherOrigin.url);
});

test("a late storage read cannot hide a grant made from another panel", async () => {
  const pending = deferred();
  let reading = false;
  const app = await panel({ ready: false, beforeRead(keys) {
    if (!keys.includes(siteKey) || reading) return;
    reading = true;
    return pending.promise;
  } });
  await waitFor(() => reading);
  app.grantInAnotherPanel(siteKey);
  pending.resolve();
  await waitFor(() => app.fields.page.textContent === initialPage.url);
  assert.equal(app.fields.send.textContent, "Send");
  assert.equal(app.calls.length, 0);
});

test("a stale first click is checked against the current URL before saving consent", async () => {
  const app = await panel();
  app.edit("Request on initial page");
  app.change(otherOrigin); // Chrome has changed the URL before the panel receives the tab event.
  app.send();
  await waitFor(() => app.fields.page.textContent === otherOrigin.url);
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.storage[siteKey], undefined);
  assert.equal(app.storage[otherSiteKey], undefined);
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);
});

test("a failed grant write keeps the explicit label and stops before capture", async () => {
  const app = await panel({ beforeWrite(item) {
    if (siteKey in item) throw new Error("Storage write rejected");
  } });
  app.edit("Describe this page");
  app.send();
  await waitFor(() => /could not remember sharing permission/.test(app.fields.status.textContent));
  assert.equal(app.fields.send.textContent, "Allow and send");
  assert.equal(app.fields.send.disabled, false);
  assert.equal(app.fields.request.value, "Describe this page");
  assert.equal(app.storage[siteKey], undefined);
  assert.equal(app.messages.some(({ type }) => type === "inspection_screen"), false);
  assert.equal(app.calls.length, 0);
});

test("Preview requires a click with complete checked metadata; Undo survives reopening and a new inspection", async () => {
  const previewState = { version: null };
  const adaptation = { version: "a".repeat(64), origin: "https://example.test",
    code: "async function applyAdaptation(context) {}", required_selectors: ["article"] };
  const app = await panel({ previewState, respond: ({ payload }) => ({
    protocol_version, status: "complete", kind: "adaptation", coverage, ...identity(payload), adaptation,
  }) });
  app.edit("Preview article changes");
  app.send();
  await waitFor(() => !app.fields.preview.hidden);
  assert.deepEqual(app.storage["page:10"].result.adaptation, adaptation);
  assert.equal(app.messages.some(({ type }) => type === "preview_apply"), false);
  app.fields.preview.emit("click");
  await waitFor(() => !app.fields["undo-preview"].hidden);
  const command = app.messages.find(({ type }) => type === "preview_apply");
  assert.deepEqual(command.adaptation, adaptation);
  assert.equal(command.pageVersion, initialPage.observationVersion);
  assert.deepEqual(command.page, initialPage);
  assert.equal(app.ports.length, 1);
  assert.equal(app.ports[0].closed, true);
  app.close();

  const reopened = await panel({ previewState, storage: app.storage,
    initial: { ...initialPage, observationVersion: "new inspection" } });
  await waitFor(() => !reopened.fields["undo-preview"].hidden);
  assert.equal(reopened.fields.preview.hidden, true);
  reopened.fields["undo-preview"].emit("click");
  await waitFor(() => reopened.fields["preview-status"].textContent === "Preview undone.");
  assert.equal(reopened.fields["undo-preview"].hidden, true);
  assert.equal(reopened.calls.length, 0);
});

test("a late preview result cannot appear on the newly selected document", async () => {
  const result = deferred();
  const app = await panel({ previewState: { version: "active" }, previewOperation: () => result.promise });
  await waitFor(() => !app.fields["undo-preview"].hidden);
  app.fields["undo-preview"].emit("click");
  app.change(nextArticle, "navigation");
  await waitFor(() => app.fields.page.textContent === nextArticle.url);
  result.resolve({ version: null });
  await new Promise(setImmediate);
  assert.notEqual(app.fields["preview-status"].textContent, "Preview undone.");
});

test("leaving the page or closing the panel disconnects its pending Apply port and suppresses late feedback", async () => {
  for (const transition of ["navigate", "close", "worker disconnect"]) {
    const pending = deferred();
    const adaptation = { version: "a".repeat(64), origin: "https://example.test",
      code: "async function applyAdaptation(context) {}", required_selectors: ["article"] };
    const app = await panel({ previewOperation: () => pending.promise,
      respond: ({ payload }) => ({ protocol_version, status: "complete", kind: "adaptation",
        coverage, ...identity(payload), adaptation }) });
    app.edit("Preview the article");
    app.send();
    await waitFor(() => !app.fields.preview.hidden);
    app.fields.preview.emit("click");
    await waitFor(() => app.messages.some(({ type }) => type === "preview_apply"));
    const [port] = app.ports;
    if (transition === "navigate") {
      app.change(nextArticle, "navigation");
      await waitFor(() => app.fields.page.textContent === nextArticle.url);
    } else if (transition === "close") app.close();
    else {
      port.worker.disconnect();
      await waitFor(() => /connection closed/.test(app.fields["preview-status"].textContent));
      assert.equal(app.fields.preview.disabled, false);
    }
    assert.equal(port.closed, true);
    pending.resolve({ version: adaptation.version });
    await new Promise(setImmediate);
    assert.notEqual(app.fields["preview-status"].textContent, "Preview is active.");
  }
});

test("a resumable exact choice answers the original question without another page sample", async () => {
  let original;
  const questionId = randomUUID();
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications: true, verified_focus: true, resumable_clarifications: true }),
    respond(request) {
      if (!original) {
        original = request.payload;
        return { ...identity(original), protocol_version, status: "needs_clarification", question_id: questionId,
          question: "Quick links or Footer?", choices: [
            { element_id: "quick", selector: "#quick", label: "Elevator status", role: "link", location: "Quick links" },
            { element_id: "footer", selector: "#footer", label: "Elevator status", role: "link", location: "Footer" },
          ] };
      }
      assert.equal(new URL(request.url).pathname, `/inspection-requests/${original.request_id}/answer`);
      assert.equal(request.payload.question_id, questionId);
      assert.equal(request.payload.choice_id, "quick");
      assert.equal(request.payload.document_id, original.overview.document_id);
      return description(original, "Exact choice retained.");
    },
  });
  app.edit("Move focus to elevator status.");
  app.send();
  await waitFor(() => app.fields["choice-answers"].children.length === 2);
  assert.deepEqual(app.fields["choice-answers"].children[0].children.map(child => child.textContent),
    ["Elevator status", "Quick links"]);
  app.fields["choice-answers"].children[0].emit("click");
  await waitFor(() => app.fields["result-text"].textContent === "Exact choice retained.");
  assert.equal(app.messages.filter(({ type }) => type === "inspection_screen").length, 1);
  assert.equal(app.calls.filter(({ method }) => method === "POST").length, 2);
});

test("screen questions speak recognizable choices and clicking one preserves its exact ID", async () => {
  let original;
  let stopped = false;
  const utterances = [];
  const questionId = randomUUID();
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications: true, verified_focus: true, resumable_clarifications: true }), tts: {
    getVoices: async () => [{ lang: "en-US", voiceName: "English", eventTypes: ["end"] }],
    async speak(text) { utterances.push(text); },
    stop() { stopped = true; },
  }, respond({ payload }) {
    if (!original) {
      original = payload;
      return { ...identity(original), protocol_version, status: "needs_clarification", question_id: questionId,
        question: "Which article do you mean?", screen_choices: [
          { element_id: "heading", label: "Community garden opens", location: "Near the top of the page" },
          { element_id: "title", label: "New bus routes", location: "Near the bottom of the page" },
        ] };
    }
    assert.equal(payload.question_id, questionId);
    assert.equal(payload.choice_id, "title");
    assert.equal(payload.answer, "New bus routes (Near the bottom of the page)");
    return description(original, "The bus routes article is selected.");
  } });
  app.edit("Describe the article");
  app.send();
  await waitFor(() => app.fields["choice-answers"].children.length === 2);
  const bus = app.fields["choice-answers"].children[1];
  assert.deepEqual(bus.children.map(child => child.textContent), ["New bus routes", "Near the bottom of the page"]);
  app.fields["read-aloud"].emit("click");
  await waitFor(() => utterances.length === 1);
  assert.match(utterances[0], /Which article do you mean\?\nCommunity garden opens\./);
  assert.match(utterances[0], /New bus routes\. Near the bottom of the page\./);
  bus.emit("click");
  await waitFor(() => app.fields["result-text"].textContent === "The bus routes article is selected.");
  assert.equal(stopped, true);
  assert.equal(app.messages.filter(({ type }) => type === "inspection_screen").length, 1);
});

test("a fragment update preserves a pending task but a same-document route change cancels it", async () => {
  const pending = deferred();
  const app = await panel({ respond: () => pending.promise });
  app.edit("Move focus to Search"); app.send();
  await waitFor(() => app.calls.length === 1);
  const original = app.calls[0];
  app.change({ ...initialPage, url: initialPage.url + '#map=8/42/4' }, "navigation");
  await new Promise(setImmediate);
  assert.equal(original.signal.aborted, false);
  pending.resolve(description(original.payload, "Search is available."));
  await waitFor(() => app.fields["result-text"].textContent === "Search is available.");
  app.change({ ...initialPage, url: 'https://example.test/other-story' }, "navigation");
  await waitFor(() => app.fields.result.hidden === true);
});

test("text buttons remain unavailable until browser preflight, and unreadable text never becomes ready", async () => {
  const preflight = deferred();
  const app = await panel({ textPreflight: () => preflight.promise, respond: ({ payload }) => ({
    ...identity(payload), protocol_version, status: 'complete', kind: 'adaptation', coverage,
    adaptation: { version: 'a'.repeat(64), origin: 'https://example.test',
      code: 'async function applyAdaptation(context) { context.scaleText(1.5); }', required_selectors: [],
      text_scale: { factor: 1.5, selector: '#description', wrap: false, element_ids: ['description'] } },
  }) });
  app.edit('Enlarge the description'); app.send();
  await waitFor(() => app.messages.some(({ type }) => type === 'text_target_summary'));
  assert.equal(app.fields.preview.disabled, true);
  assert.equal(app.fields['read-target'].disabled, true);
  assert.doesNotMatch(app.fields['result-title'].textContent, /ready to preview/);
  preflight.resolve({ preview: { eligible: false, reason: 'No readable description.' },
    reading: { eligible: false, reason: 'No readable description.' }, excerpts: [] });
  await waitFor(() => /No readable description/.test(app.fields['preview-status'].textContent));
  assert.equal(app.fields.preview.disabled, true);
  assert.equal(app.fields['read-target'].disabled, true);
});

test('panel offers the exact checked positive scale factor without preset rounding',async()=>{
  for(const factor of [0.8,1.75,3]){
    const app=await panel({respond:({payload})=>({...identity(payload),protocol_version,status:'complete',kind:'adaptation',coverage,
      adaptation:{version:'a'.repeat(64),origin:'https://example.test',
        code:`async function applyAdaptation(context) { context.scaleText(${factor}); }`,required_selectors:[],
        text_scale:{factor,selector:'#description',wrap:false,element_ids:['description']}}})});
    app.edit(`Scale the description by ${factor}`);app.send();
    await waitFor(()=>!app.fields.preview.hidden&&!app.fields.preview.disabled);
    app.fields.preview.emit('click');
    await waitFor(()=>app.messages.some(message=>message.type==='preview_apply'));
    assert.equal(app.messages.find(message=>message.type==='preview_apply').adaptation.text_scale.factor,factor);
    app.close();
  }
});

test("a late text preflight cannot replace a newer result", async () => {
  const old = deferred();
  const app = await panel({ textPreflight: () => old.promise, respond: ({ payload }) => payload.text === 'New request'
    ? description(payload, 'Current result') : ({ ...identity(payload), protocol_version, status: 'complete', kind: 'adaptation', coverage,
      adaptation: { version: 'a'.repeat(64), origin: 'https://example.test', code: 'async function applyAdaptation(context) { context.scaleText(1.5); }',
        required_selectors: [], text_scale: { factor: 1.5, selector: 'p', wrap: false, element_ids: ['p'] } } }) });
  app.edit('Enlarge text'); app.send();
  await waitFor(() => app.messages.some(({ type }) => type === 'text_target_summary'));
  app.edit('New request'); app.send();
  await waitFor(() => app.fields['result-text'].textContent === 'Current result');
  old.resolve({ preview: { eligible: true }, reading: { eligible: true }, excerpts: ['Old text'] });
  await new Promise(setImmediate);
  assert.equal(app.fields['result-text'].textContent, 'Current result');
  assert.equal(app.fields.preview.hidden, true);
});

test("the turn deadline includes stalled page capture before the first Agent call", async () => {
  const capture = deferred();
  const app = await panel({ beforeOverview: () => capture.promise });
  app.edit('Describe this page'); app.send();
  await waitFor(() => app.messages.some(({ type }) => type === 'inspection_screen'));
  const deadline = app.timers.find(({ delay }) => delay === 240_000);
  assert.ok(deadline, 'the whole-turn deadline must already be armed during capture');
  deadline.callback();
  await waitFor(() => /too long/.test(app.fields.status.textContent));
  assert.match(app.fields.status.textContent, /page capture/);
  capture.resolve();
  await new Promise(setImmediate);
  assert.equal(app.calls.length, 0);
  app.close();
});

test("unavailable results preserve the specific recovery reason", async () => {
  const app = await panel({ respond: ({ payload }) => ({ ...identity(payload), protocol_version,
    status: 'context_unavailable', kind: 'adaptation', coverage,
    missing: ['Open the story, then ask to enlarge the body text on the story page.'] }) });
  app.edit('Enlarge the article body'); app.send();
  await waitFor(() => !app.fields.result.hidden);
  assert.match(app.fields['result-text'].textContent, /Open the story/);
});

test("a verified focus action is enabled independently of text-reading eligibility", async () => {
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications: true, verified_focus: true }), respond: ({ payload }) => ({
      ...identity(payload), protocol_version, status: 'complete', kind: 'action', coverage,
      action: { type: 'focus', selector: '#quick' }, focus_target_id: initialPage.documentId + ':quick',
    }) });
  app.edit('Move focus to elevator status'); app.send();
  await waitFor(() => app.fields['focus-target'].textContent === 'Move focus to Elevator status');
  await new Promise(setImmediate);
  assert.equal(app.fields['focus-target'].disabled, false);
  assert.equal(app.fields['read-target'].hidden, true);
});


test("a rapid route transition and return invalidates pending work before asynchronous probes", async () => {
  const pending = deferred();
  const app = await panel({ respond: () => pending.promise });
  app.edit("Describe this page"); app.send();
  await waitFor(() => app.calls.length === 1);
  const original = app.calls[0];
  app.change({ ...initialPage, url: initialPage.url + '?other=1' }, 'navigation');
  app.change({ ...initialPage }, 'navigation');
  const aborted = original.signal.aborted;
  pending.resolve(description(original.payload, 'Obsolete result'));
  await new Promise(setImmediate);
  assert.equal(aborted, true);
  assert.notEqual(app.fields['result-text'].textContent, 'Obsolete result');
});

test("retrying an expired answer starts a fresh inspection with the original goal and answer", async () => {
  let original;
  const posts = [];
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications: true, verified_focus: true, resumable_clarifications: true }),
    respond({url, payload}) {
      posts.push(url);
      if (!original) {
        original = payload;
        return { ...identity(payload), protocol_version, status:'needs_clarification', question_id:randomUUID(),
          question:'Which location?', choices:[] };
      }
      if (url.endsWith('/answer')) return { error: { request_id:original.request_id, code:'INSPECTION_EXPIRED',
        message:'The inspection is no longer active.', next_action:'Start a new inspection.' } };
      assert.equal(payload.text, original.text);
      assert.equal(payload.clarifications[0].answer, 'Quick links');
      return description(payload, 'Fresh result');
    } });
  app.edit('Move focus to elevator status'); app.send();
  await waitFor(() => app.fields['result-text'].textContent === 'Which location?');
  app.edit('Quick links'); app.send();
  await waitFor(() => /no longer active/.test(app.fields.status.textContent));
  app.fields['retry-task'].emit('click');
  await waitFor(() => posts.length === 3);
  assert.equal(posts[2].endsWith('/answer'), false);
  await waitFor(() => app.fields['result-text'].textContent === 'Fresh result');
});

test("older focus-capable services receive candidate fields from their negotiated contract", async () => {
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications:true, verified_focus:true }),
    overviewFields: {control_candidates:[{element_id:'quick',label:'Elevator status',role:'link',selector:'#quick',location:'Quick links'}]},
    respond({payload}) { return description(payload, 'Legacy result'); }
  });
  app.edit('Describe this page'); app.send();
  await waitFor(() => app.calls.length === 1);
  assert.deepEqual(app.calls[0].payload.overview.control_candidates,
    [{element_id:'quick',label:'Elevator status',role:'link',selector:'#quick'}]);
  await waitFor(() => app.fields['result-text'].textContent === 'Legacy result');
});

test('negotiated discovery uses the original request in the initial capture', async () => {
  const app = await panel({ capabilities: () => ({ protocol_version, measured_text_scale: true,
    structured_clarifications: true, verified_focus: true, screen_observation_v1: true }),
    respond: request => description(request.payload, 'Observed controls.') });
  app.edit('Find elevator outages in Quick links'); app.send();
  await waitFor(() => app.fields['result-text'].textContent === 'Observed controls.');
  assert.equal(app.messages.find(item => item.type === 'inspection_screen').query,
    'Find elevator outages in Quick links');
  assert.equal(app.calls.filter(item => item.method === 'POST').length, 1);
});


const screenCapabilities=()=>({protocol_version,measured_text_scale:true,structured_clarifications:true,
  screen_observation_v1:true,verified_focus:true,resumable_clarifications:true});
const screenFixture={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',
  elements:[{element_id:'document:help',kind:'control',label:'Help',visibility:'visible'}],image:{data:'PRIVATE_IMAGE_BASE64'}};

test('screen capture sends request and image once, then confirms exact IDs before posting target evidence',async()=>{
 let initial;
 const binding={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',
  binding_id:'binding',targets:[{element_id:'document:help',selector:'#help',owner_region_id:'article'}]};
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,
  screenTargets(message){assert.equal(message.viewId,'visible-view');assert.deepEqual(message.targetIds,['document:help']);
    return {binding,regions:[],evidence:{document_id:initialPage.documentId,page_version:initialPage.observationVersion,results:[]}};},
  respond(request){
    if(request.url.endsWith('/inspection-requests')){
      initial=request.payload;assert.equal(initial.text,'Move focus to Help');
      assert.deepEqual(initial.screen_observation,screenFixture);
      return {protocol_version,status:'need_screen_targets',continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'agent'},
        view_id:'visible-view',target_ids:['document:help'],outcome:'Focus Help'};
    }
    assert.ok(request.url.endsWith('/screen-targets'));
    assert.equal(request.payload.binding.binding_id,'binding');
    assert.ok(!JSON.stringify(request.payload).includes('PRIVATE_IMAGE_BASE64'));
    return {...identity(initial),protocol_version,status:'complete',kind:'action',coverage,
      action:{type:'focus',selector:'#help'},focus_target_id:'document:help',screen_binding:binding};
  }});
 app.edit('Move focus to Help');app.send();
 await waitFor(()=>app.fields['result-title'].textContent==='Page control');
 assert.equal(app.calls.filter(call=>call.method==='POST').length,2);
 assert.equal(app.messages.filter(message=>message.type==='inspection_screen').length,1);
 assert.equal(app.messages.some(message=>message.type==='inspection_overview'),false);
 assert.equal(app.messages.find(message=>message.type==='inspection_screen').query,'Move focus to Help');
 assert.ok(!JSON.stringify(app.storage).includes('PRIVATE_IMAGE_BASE64'));
 assert.equal(app.storage['page:10'].result.screenBinding.binding_id,'binding');
 app.close();
});

test('screen sharing requires a new consent version and explicitly unavailable capability does not capture',async()=>{
 const oldKey='page-sharing:v2:https://example.test';
 const app=await panel({storage:{[oldKey]:true},capabilities:()=>({...screenCapabilities(),screen_observation_v1:false})});
 assert.equal(app.fields.send.textContent,'Allow and send');
 app.edit('Describe this screen');app.send();
 await waitFor(()=>/screen|visible/i.test(app.fields.status.textContent));
 assert.equal(app.calls.length,0);
 assert.equal(app.messages.some(message=>message.type==='inspection_screen'||message.type==='inspection_overview'),false);
 assert.equal(app.storage[siteKey],undefined);
 const markup=readFileSync(resolve(__dirname,'../../extension/panel.html'),'utf8');
 assert.match(markup,/whole rendered page/i);
 assert.match(markup,/masked in every image/i);
 app.close();
});

test('a missing screen capability stops the current panel before any capture or upload',async()=>{
 const app=await panel({screen:screenFixture,capabilities:()=>({protocol_version,measured_text_scale:true,structured_clarifications:true})});
 app.edit('Describe what I can see');app.send();
 await waitFor(()=>/visible-screen/.test(app.fields.status.textContent));
 assert.equal(app.calls.length,0);assert.equal(app.messages.some(m=>m.type==='inspection_overview'||m.type==='inspection_screen'),false);
 app.close();
});

test('checked screen descriptions require the original view and a final browser freshness check',async()=>{
 for (const condition of ['fresh','stale','missing-view','null-items']) {
  const lines=[{part:'main',intro:'The main thing on the screen is:',items:[{element_id:'document:help',name:'“Help”'}]}];
  const app=await panel({capabilities:screenCapabilities,screen:screenFixture,
    screenFresh(message){assert.equal(message.viewId,'visible-view');
      assert.deepEqual(message.lines,lines);
      return condition==='null-items'?{items:null}:{items:condition==='stale'?[]:[{element_id:'document:help',vertical:'top',horizontal:'left'}]};},
    respond:({payload})=>({...description(payload,'x'),description_lines:lines,
      ...(condition==='missing-view'?{screen_view_id:undefined}:{})})});
  app.edit('Describe this screen');app.send();
  if(condition==='fresh'){
    await waitFor(()=>app.fields['result-text'].textContent==='The main thing on the screen is: “Help”.');
    assert.equal(app.messages.filter(m=>m.type==='inspection_screen_check').length,1);
  }else{
    await waitFor(()=>/changed|invalid/i.test(app.fields.status.textContent));
    assert.equal(app.fields['result-text'].textContent,'');
  }
  app.close();
 }
});

const describedScreen={...screenFixture,elements:['message','accept','reject','main','detail','search'].map(name=>
  ({element_id:`document:${name}`,kind:'control',label:name,visibility:'visible'}))};
const describedLines=language=>[
 {part:'message',intro:language==='he'?'יש הודעה בדף:':'There is a message on the page:',items:[{element_id:'document:message',name:'“Cookies”'}]},
 {part:'message_controls',intro:language==='he'?'אפשר לבחור בה:':'In it you can choose:',items:[
   {element_id:'document:accept',name:'“Accept”',word:language==='he'?'כפתור':'button'},
   {element_id:'document:reject',name:'“Reject”',word:language==='he'?'כפתור':'button'}]},
 {part:'main',intro:language==='he'?'הנושא הראשי במסך:':'The main thing on the screen is:',items:[{element_id:'document:main',name:'“Headline”'}]},
 {part:'details',intro:language==='he'?'עוד במסך:':'Also on the screen:',items:[{element_id:'document:detail',name:'“Story”'}]},
 {part:'controls',intro:language==='he'?'אפשר להשתמש ב:':'You can use:',items:[{element_id:'document:search',name:'“Search”',word:language==='he'?'שדה חיפוש':'search field'}]}];
const place=(name,vertical,horizontal)=>({element_id:`document:${name}`,vertical,horizontal});

/** Show one described screen with the items the browser reports, and return the panel and what the user sees. */
async function describeWith(language,items,{lines=describedLines(language),extra={},text='Describe this page'}={}){
 const spoken=[];
 const app=await panel({capabilities:screenCapabilities,screen:describedScreen,screenFresh:()=>({items}),
   tts:{getVoices:async()=>[{lang:language==='he'?'he-IL':'en-US',voiceName:'V',eventTypes:['end']}],async speak(words){spoken.push(words);}},
   respond:({payload})=>({...description(payload,'x'),description_lines:lines,description_language:language,...extra})});
 app.edit(text);app.send();
 return {app,spoken};
}

test('a checked description shows the lines with current positions, one row each, and reads the same text aloud',async()=>{
 const everything=[place('message','top','center'),place('accept','middle','left'),place('reject','middle','center'),
   place('main','top','left'),place('detail','middle','right'),place('search','bottom','right')];
 const {app,spoken}=await describeWith('en',everything);
 await waitFor(()=>app.fields['result-text'].textContent.length>0);
 const shown=app.fields['result-text'].textContent;
 assert.equal(shown,[
  'There is a message on the page: “Cookies”.',
  'In it you can choose: “Accept” (button, middle left), “Reject” (button, middle center).',
  'The main thing on the screen is: “Headline”.',
  'Also on the screen: “Story”.',
  'You can use: “Search” (search field, bottom right).'].join('\n'));
 assert.equal(app.fields['result-coverage'].hidden,true);
 app.fields['read-aloud'].emit('click');
 await waitFor(()=>spoken.length===1);
 assert.equal(spoken[0],shown);
 app.close();
});

test('a Hebrew description words its positions in Hebrew',async()=>{
 const {app}=await describeWith('he',[place('message','top','center'),place('accept','bottom','right'),place('reject','middle','left')]);
 await waitFor(()=>app.fields['result-text'].textContent.length>0);
 const rows=app.fields['result-text'].textContent.split('\n');
 assert.equal(rows[1],'אפשר לבחור בה: “Accept” (כפתור, למטה, בצד ימין), “Reject” (כפתור, באמצע, בצד שמאל).');
 app.close();
});

test('items that are no longer true are left out with one plain sentence, and a vanished message takes its controls',async()=>{
 const stillThere=[place('accept','middle','left'),place('main','top','left'),place('search','top','right')];
 const {app}=await describeWith('en',stillThere);
 await waitFor(()=>app.fields['result-text'].textContent.length>0);
 assert.equal(app.fields['result-text'].textContent,[
  'The main thing on the screen is: “Headline”.','You can use: “Search” (search field, top right).'].join('\n'));
 assert.equal(app.fields['result-coverage'].textContent,'Something on the page changed while I was reading it, so I left it out.');
 app.close();
 const second=await describeWith('en',[place('message','top','left'),place('main','top','left'),place('reject','top','left')]);
 await waitFor(()=>second.app.fields['result-text'].textContent.length>0);
 assert.equal(second.app.fields['result-text'].textContent.split('\n')[1],'In it you can choose: “Reject” (button, top left).');
 second.app.close();
 const third=await describeWith('he',[place('main','top','left')]);
 await waitFor(()=>third.app.fields['result-coverage'].textContent.length>0);
 assert.match(third.app.fields['result-coverage'].textContent,/^משהו בדף השתנה/);
 third.app.close();
});

test('an unnamed message shows only its introduction and the general coverage sentence is plain',async()=>{
 const lines=[{part:'message',intro:'There is a message on the page.',items:[{element_id:'document:message',name:null}]}];
 const {app}=await describeWith('en',[place('message','top','center')],{lines,
   extra:{coverage:{covered:[],pending:[],unavailable:[{region_id:'article',reason:'Frame contents are unbound and masked.'}]}}});
 await waitFor(()=>app.fields['result-text'].textContent.length>0);
 assert.equal(app.fields['result-text'].textContent,'There is a message on the page.');
 assert.equal(app.fields['result-coverage'].textContent,'Some parts of this page could not be checked.');
 assert.doesNotMatch(app.fields['result-coverage'].textContent,/Frame|unbound/);
 app.close();
});

test('a description with nothing left shows the visible-page-changed error',async()=>{
 const {app}=await describeWith('en',[]);
 await waitFor(()=>/changed/i.test(app.fields.status.textContent));
 assert.equal(app.fields['result-text'].textContent,'');
 app.close();
});

test('malformed description lines or language are refused before the browser is asked',async()=>{
 const good=describedLines('en');
 const cases={
  'unknown part':[{...good[2],part:'footer'}],'empty items':[{...good[2],items:[]}],'empty intro':[{...good[2],intro:' '}],
  'unissued id':[{...good[2],items:[{element_id:'document:invented',name:'“X”'}]}],
  'unnamed main':[{...good[2],items:[{element_id:'document:main',name:null}]}],
  'extra key':[{...good[2],items:[{element_id:'document:main',name:'“X”',selector:'#a'}]}],
  'no lines':[]};
 for(const [name,lines] of Object.entries(cases)){
  const {app}=await describeWith('en',[place('main','top','left')],{lines});
  await waitFor(()=>/invalid or mismatched/i.test(app.fields.status.textContent));
  assert.equal(app.messages.some(m=>m.type==='inspection_screen_check'),false,name);
  app.close();
 }
 for(const extra of [{description_language:'fr'},{description_language:undefined},{description_lines:undefined}]){
  const {app}=await describeWith('en',[place('main','top','left')],{extra});
  await waitFor(()=>/invalid or mismatched/i.test(app.fields.status.textContent));
  assert.equal(app.messages.some(m=>m.type==='inspection_screen_check'),false);
  app.close();
 }
});

test('covered screen IDs cannot be used for actions, intentless replies or visible items',async()=>{
 for (const replyType of ['action','intentless','description','clarification']) {
  const screen={...screenFixture,elements:screenFixture.elements.map(item=>({...item,visibility:'covered'}))};
  const app=await panel({capabilities:screenCapabilities,screen,
   respond({payload}){
    if(replyType==='description')return {...description(payload,'Help is visible.'),description_lines:[
      {part:'main',intro:'The main thing on the screen is:',items:[{element_id:'document:help',name:'“Help”'}]}]};
    if(replyType==='clarification')return {...identity(payload),protocol_version,status:'needs_clarification',
      question:'Do you mean Help?',question_id:randomUUID(),screen_choices:[{element_id:'document:help',label:'Help'}]};
    return {protocol_version,status:'need_screen_targets',view_id:screen.view_id,
      continuation:{...identity(payload),continuation_id:randomUUID(),resume_stage:'agent'},
      target_ids:['document:help'],outcome:'Confirm Help',...(replyType==='action'?{intent:'action'}:{})};
   }});
  try{
   app.edit('Check Help');app.send();
   await waitFor(()=>/invalid or mismatched/i.test(app.fields.status.textContent));
   assert.equal(app.messages.some(message=>['inspection_screen_targets','inspection_screen_check'].includes(message.type)),false);
  }finally{app.close();}
 }
});

test('screen preview carries its original binding and offers only explicit smaller recovery without a model request',async()=>{
 let initial;
 const binding={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',
   binding_id:'binding',targets:[{element_id:'document:help',selector:'#help',owner_region_id:'article'}]};
 const receipt={request_id:null,document_id:initialPage.documentId,page_version:initialPage.observationVersion,
   view_id:'visible-view',binding_id:'binding',target_ids:['document:help'],expected:{factor:2},actual:{factor:null},
   outcome:'not_applied',checked:[],unavailable:[],restoration:'restored'};
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,
   screenTargets:()=>({binding,regions:[],evidence:{document_id:initialPage.documentId,page_version:initialPage.observationVersion,results:[]}}),
   respond({payload,url}){
     if(!url.endsWith('/screen-targets')){
       initial=payload;receipt.request_id=payload.request_id;
       return {protocol_version,status:'need_screen_targets',continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'agent'},
         view_id:'visible-view',target_ids:['document:help'],outcome:'Double the text'};
     }
     return {...identity(initial),protocol_version,status:'complete',kind:'adaptation',coverage,screen_binding:binding,
       adaptation:{version:'a'.repeat(64),origin:'https://example.test',code:'async function applyAdaptation(context) { context.scaleText(2); }',
         required_selectors:[],text_scale:{factor:2,selector:'#help',element_ids:['document:help'],wrap:false}}};
   },
   previewOperation(message){
     assert.deepEqual(message.screenBinding,binding);assert.equal(message.requestId,initial.request_id);
     if(message.type==='preview_apply')return {version:null,code:'TEXT_CLIPPED',error:'The larger text is clipped.',receipt,
       diagnosis:{reason:'insufficient_space',actions:['refresh','read','smaller'],smaller_factors:[1.25,1.5],message:'The text is clipped.'}};
     assert.equal(message.type,'preview_recover');assert.equal(message.factor,1.5);
     return {version:'smaller-version',verified:true,receipt:{...receipt,actual:{factor:1.5},outcome:'recovered',restoration:'active'}};
   }});
 app.edit('Double the visible text');app.send();
 await waitFor(()=>app.fields['result-title'].textContent==='Text adaptation ready to preview');
 app.fields.preview.emit('click');
 await waitFor(()=>app.fields['smaller-preview'].hidden===false);
 assert.equal(app.fields.preview.disabled,true);
 assert.match(app.fields['smaller-preview'].textContent,/1.5/);
 app.fields['smaller-preview'].emit('click');
 await waitFor(()=>/1.5/.test(app.fields['preview-status'].textContent));
 assert.equal(app.calls.filter(c=>c.method==='POST').length,2);
 assert.equal(app.fields['undo-preview'].hidden,false);
 app.close();
});

// Ordinary apply keeps appearance warnings and Undo visible without another confirmation.
test('automatic layout warnings survive polling and reopening without claiming unconfirmed size', async () => {
 for (const actualFactor of [2, null]) {
  const previewState = {version: null};
  const adaptation = {version: 'a'.repeat(64), origin: 'https://example.test',
    code: 'async function applyAdaptation(context) { context.scaleText(2); }', required_selectors: [],
    text_scale: {factor: 2, selector: '#heading', element_ids: ['heading'], wrap: false}};
  const app = await panel({previewState, respond: ({payload}) => ({
    protocol_version, status: 'complete', kind: 'adaptation', coverage, ...identity(payload), adaptation,
  }), previewOperation(message) {
    assert.equal(message.type, 'preview_apply');
    Object.assign(previewState, {version: adaptation.version, acceptedWithWarnings: true,
      receipt: {actual: {factor: actualFactor}, expected: {factor: 2}, outcome: 'accepted_with_warnings',
        warnings: actualFactor ? ['clipping'] : ['font_size'], restoration: 'active'}});
    return {...previewState};
  }});
  app.edit('Double the selected text'); app.send();
  await waitFor(() => !app.fields.preview.hidden);
  app.fields.preview.emit('click');
  await waitFor(() => !app.fields['undo-preview'].hidden);
  assert.equal(app.messages.filter(message => message.type.startsWith('preview_') && message.type !== 'preview_status').length, 1);
  const expected = actualFactor ? /2×.*clipped/i : /could not confirm the requested size/i;
  assert.match(app.fields['preview-status'].textContent, expected);
  assert.doesNotMatch(app.fields['preview-status'].textContent, /verified|fits/i);
  app.change({...initialPage, textScaleState: previewState}, 'poll');
  await waitFor(() => app.messages.filter(message => message.type === 'inspect').length > 2);
  assert.match(app.fields['preview-status'].textContent, expected);
  app.close();
  const reopened = await panel({previewState, storage: app.storage,
    initial: {...initialPage, textScaleState: previewState}, previewOperation(message) {
      assert.equal(message.type, 'preview_undo');
      for (const key of Object.keys(previewState)) delete previewState[key];
      previewState.version = null;
      return {...previewState};
    }});
  await waitFor(() => !reopened.fields['undo-preview'].hidden);
  assert.match(reopened.fields['preview-status'].textContent, expected);
  assert.equal(reopened.calls.length, 0);
  reopened.fields['undo-preview'].emit('click');
  await waitFor(() => reopened.fields['undo-preview'].hidden);
  reopened.close();
 }
});

/** Supply a real bound request and one held correction, exposing only the browser/service boundaries. */
async function coveragePanel({previewOperation,previewStatus,respondRepair,respondTargets,visibility='visible',
    initialWarnings=[],continuation=true,correctedComplete=true}={}) {
  let initial;
  const repair=deferred(), versions=[];
  const previewState={version:null};
  const binding={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'coverage-view',binding_id:'coverage-binding',
    targets:[{element_id:'document:card',selector:'#card',owner_region_id:'article'}]};
  const obligations=[{obligation_id:'yellow-cards',target_ids:['document:card'],source_phrase:'Make all card text yellow',extent:'subtree',subject:'text',
    effects:[{property:'color',value:'yellow',mode:'set'}]}];
  function complete(letter,{warnings=[],canCorrect=false}={}) {
    return {...identity(initial),protocol_version,status:'complete',kind:'adaptation',coverage,screen_binding:binding,obligations,
      ...(warnings.length?{effect_warnings:warnings}:{}),
      ...(canCorrect?{effect_continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'programmer'}}:{}),
      adaptation:{version:letter.repeat(64),origin:'https://example.test',code:'async function applyAdaptation(context) {}',required_selectors:['#card']}};
  }
  function receipt(version,complete=version.startsWith('b')&&correctedComplete) {
    return {request_id:initial.request_id,document_id:binding.document_id,page_version:binding.page_version,view_id:binding.view_id,
      binding_id:binding.binding_id,artifact_version:version,complete,has_gaps:!complete,
      obligations:[{obligation_id:'yellow-cards',target_ids:['document:card'],effects:[{property:'color',value:'yellow',mode:'set',
        expected:2,satisfied:complete?2:1,unsatisfied:complete?0:1,unavailable:0,unknown:0,method:'effective-text-color',samples:[]}]}]};
  }
  const app=await panel({previewState,previewStatus,capabilities:screenCapabilities,
    screen:{document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'coverage-view',
      image:{data:'MASKED_COVERAGE_IMAGE'},elements:[{element_id:'document:card',visibility}]},
    screenTargets:()=>({binding,regions:[],evidence:{document_id:binding.document_id,page_version:binding.page_version,results:[]}}),
    respond(request){
      if(request.url.endsWith('/inspection-requests')){
        initial=request.payload;
        return {protocol_version,status:'need_screen_targets',view_id:binding.view_id,target_ids:['document:card'],outcome:'Yellow card text',intent:'adaptation',obligations,
          continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'agent'}};
      }
      if(request.url.endsWith('/screen-targets'))return respondTargets?.(request,complete)
        ??complete('a',{warnings:initialWarnings,canCorrect:continuation});
      if(request.url.endsWith('/effect-receipt'))return respondRepair?respondRepair(request,complete):repair.promise;
      assert.fail('Unexpected coverage request '+request.url);
    },
    async previewOperation(message,state){
      if(message.type==='preview_apply')versions.push(message.adaptation.version[0]);
      if(previewOperation){
        const supplied=await previewOperation(message,state,receipt);
        if(supplied!==undefined)return supplied;
      }
      if(message.type==='preview_undo'){
        for(const key of Object.keys(state))delete state[key];
        state.version=null;return {...state};
      }
      state.version=message.adaptation.version;
      state.effectReceipt=receipt(state.version);
      return {...state};
    }});
  app.edit('Make all card text yellow');app.send();
  await waitFor(()=>app.fields['result-title'].textContent==='Page change ready');
  return {app,repair,versions,previewState,binding,obligations,complete,receipt};
}

/** Apply the first artifact and wait for its independently measured correction request. */
async function startCoverageRepair(fixture){
  fixture.app.fields.preview.emit('click');
  await waitFor(()=>fixture.app.calls.some(call=>call.url.endsWith('/effect-receipt')));
}

test('covered adaptation IDs reach exact binding during selection and automatic correction',async()=>{
  let correction;
  const fixture=await coveragePanel({visibility:'covered',respondRepair({payload}){
    correction={...payload.continuation,continuation_id:randomUUID(),resume_stage:'agent'};
    return {protocol_version,status:'need_screen_targets',view_id:'coverage-view',continuation:correction,
      target_ids:['document:card'],outcome:'Finish yellow card text',intent:'adaptation'};
  },respondTargets({payload},complete){
    if(payload.continuation.continuation_id===correction?.continuation_id)return complete('b');
  }});
  try{
    await startCoverageRepair(fixture);
    await waitFor(()=>fixture.app.fields.status.textContent==='The requested changes were completed.');
    const bindings=fixture.app.messages.filter(message=>message.type==='inspection_screen_targets');
    assert.deepEqual(bindings.map(({targetIds,intent})=>({targetIds,intent})),[
      {targetIds:['document:card'],intent:'adaptation'},{targetIds:['document:card'],intent:'adaptation'},
    ]);
    assert.deepEqual(fixture.versions,['a','b']);
  }finally{fixture.app.close();}
});

test('successive correction continuations permit five replacements and retain Undo at the limit',async()=>{
  let corrections=0;
  const fixture=await coveragePanel({correctedComplete:false,respondRepair:(_request,complete)=>
    complete(String.fromCharCode(98+corrections++),{canCorrect:true})});
  try{
    await startCoverageRepair(fixture);
    await waitFor(()=>fixture.versions.length===6&&fixture.app.fields['cancel-request'].hidden);
    await new Promise(setImmediate);
    assert.equal(corrections,5);
    assert.deepEqual(fixture.versions,['a','b','c','d','e','f']);
    assert.equal(fixture.app.fields['undo-preview'].disabled,false);
    fixture.app.fields['undo-preview'].emit('click');
    await waitFor(()=>fixture.app.fields['preview-status'].textContent==='Preview undone.');
  }finally{fixture.app.close();}
});

test('Undo during the third correction prevents its replacement and later correction attempts',async()=>{
  let corrections=0;const third=deferred();
  const fixture=await coveragePanel({correctedComplete:false,respondRepair:(_request,complete)=>{
    corrections++;return corrections===3?third.promise:complete(String.fromCharCode(97+corrections),{canCorrect:true});
  }});
  try{
    await startCoverageRepair(fixture);await waitFor(()=>corrections===3);
    fixture.app.fields['undo-preview'].emit('click');
    await waitFor(()=>fixture.app.fields['preview-status'].textContent==='Preview undone.');
    third.resolve(fixture.complete('d',{canCorrect:true}));
    await new Promise(setImmediate);await new Promise(setImmediate);
    assert.deepEqual(fixture.versions,['a','b','c']);assert.equal(corrections,3);
  }finally{fixture.app.close();}
});

test('a correction returning an older artifact preserves the latest useful preview',async()=>{
  let corrections=0;
  const fixture=await coveragePanel({correctedComplete:false,respondRepair:(_request,complete)=>{
    corrections++;return complete(corrections===1?'b':'a',{canCorrect:corrections===1});
  }});
  try{
    await startCoverageRepair(fixture);
    await waitFor(()=>corrections===2&&fixture.app.fields['cancel-request'].hidden);
    assert.deepEqual(fixture.versions,['a','b']);assert.equal(fixture.previewState.version,'b'.repeat(64));
    assert.match(fixture.app.fields.status.textContent,/repeated an earlier change/);
  }finally{fixture.app.close();}
});

test('coverage correction keeps Undo available, uses the original receipt and replaces the artifact once',async()=>{
  for(const correctedComplete of [true,false]){
    const fixture=await coveragePanel({correctedComplete});
    const {app,repair,versions,binding,obligations}=fixture;
    try{
      await startCoverageRepair(fixture);
      assert.equal(app.fields['undo-preview'].disabled,false);
      assert.match(app.fields['result-coverage'].textContent,/1 of 2/);
      const sent=app.calls.find(call=>call.url.endsWith('/effect-receipt')).payload;
      assert.equal(sent.artifact_version,'a'.repeat(64));
      assert.equal(sent.receipt.binding_id,binding.binding_id);
      assert.equal(sent.receipt.artifact_version,sent.artifact_version);
      assert.equal(sent.receipt.obligations[0].effects[0].unsatisfied,1);
      repair.resolve(fixture.complete('b'));
      await waitFor(()=>app.fields['cancel-request'].hidden&&versions.length===2);
      assert.deepEqual(versions,['a','b']);
      assert.deepEqual(app.messages.filter(message=>message.type==='preview_apply').map(message=>message.obligations),[obligations,obligations]);
      assert.deepEqual(app.messages.filter(message=>message.type==='preview_apply'||message.type==='preview_undo').map(message=>message.type),
        ['preview_apply','preview_undo','preview_apply']);
      assert.equal(app.fields['undo-preview'].disabled,false);
      if(correctedComplete){
        assert.equal(app.fields.status.textContent,'The requested changes were completed.');
        assert.match(app.fields['result-coverage'].textContent,/2 of 2/);
      }else{
        assert.match(app.fields.status.textContent,/corrected preview is active/i);
        assert.match(app.fields['preview-status'].textContent,/incomplete|could not be measured/i);
        app.fields.preview.emit('click');
        await waitFor(()=>!app.fields.preview.disabled);
      }
      assert.equal(app.calls.filter(call=>call.url.endsWith('/effect-receipt')).length,1);
      app.fields['undo-preview'].emit('click');
      await waitFor(()=>app.fields['preview-status'].textContent==='Preview undone.');
    }finally{app.close();}
  }
});

test('Undo during a pending coverage correction aborts that request and ignores its late replacement',async()=>{
  const fixture=await coveragePanel();
  const {app,repair,versions}=fixture;
  try{
    await startCoverageRepair(fixture);
    const request=app.calls.find(call=>call.url.endsWith('/effect-receipt'));
    assert.equal(app.fields['undo-preview'].disabled,false);
    app.fields['undo-preview'].emit('click');
    await waitFor(()=>app.fields['preview-status'].textContent==='Preview undone.');
    assert.equal(request.signal.aborted,true);
    assert.ok(app.calls.some(call=>call.method==='DELETE'&&call.url.includes(request.payload.continuation.request_id)));
    repair.resolve(fixture.complete('b'));
    await new Promise(setImmediate);await new Promise(setImmediate);
    assert.deepEqual(versions,['a']);assert.equal(fixture.previewState.version,null);
    assert.equal(app.fields['undo-preview'].hidden,true);assert.equal(app.fields.send.disabled,false);
    assert.doesNotMatch(app.fields.status.textContent,/requested changes were completed/i);
  }finally{app.close();}
});

test('Cancel during replacement Undo releases the buttons and never applies the late replacement',async()=>{
  const undo=deferred();let undoStarted=false;
  const fixture=await coveragePanel({
    previewOperation:async(message,state)=>{
      if(message.type!=='preview_undo')return;
      undoStarted=true;
      await undo.promise;
      for(const key of Object.keys(state))delete state[key];state.version=null;
      return {...state};
    },
    previewStatus:async(_message,state)=>{if(undoStarted)await undo.promise;return {...state};},
  });
  const {app,repair,versions}=fixture;
  try{
    await startCoverageRepair(fixture);repair.resolve(fixture.complete('b'));
    await waitFor(()=>undoStarted);
    assert.equal(app.fields['undo-preview'].disabled,true);
    app.fields['cancel-request'].emit('click');
    await waitFor(()=>app.fields.status.textContent==='Request canceled.'&&app.fields.send.disabled===false);
    assert.equal(app.fields['retry-task'].disabled,false);
    undo.resolve();
    await waitFor(()=>app.fields['preview-status'].textContent==='Preview undone.');
    assert.deepEqual(versions,['a']);assert.equal(fixture.previewState.version,null);
    assert.equal(app.fields['undo-preview'].hidden,true);assert.equal(app.fields.send.disabled,false);
    assert.equal(app.fields['retry-task'].disabled,false);
  }finally{undo.resolve();app.close();}
});

test('a failed corrected artifact restores the useful previous preview only after cleanup is confirmed',async()=>{
  for(const cleanupPending of [false,true]){
    let replacementFailed=false;
    const fixture=await coveragePanel({previewOperation:(message,state)=>{
      if(message.type==='preview_apply'&&message.adaptation.version.startsWith('b')){
        replacementFailed=true;
        state.version=cleanupPending?message.adaptation.version:null;
        state.cleanupPending=cleanupPending;
        return {...state,error:'Replacement could not be applied.'};
      }
      if(message.type==='preview_undo'&&replacementFailed&&cleanupPending)return {...state,error:'Cleanup is incomplete.'};
    }});
    const {app,repair,versions}=fixture;
    try{
      await startCoverageRepair(fixture);repair.resolve(fixture.complete('b'));
      await waitFor(()=>app.fields['cancel-request'].hidden&&replacementFailed);
      assert.deepEqual(versions,cleanupPending?['a','b']:['a','b','a']);
      assert.equal(fixture.previewState.version,(cleanupPending?'b':'a').repeat(64));
      assert.equal(app.fields['undo-preview'].hidden,false);assert.equal(app.fields['undo-preview'].disabled,false);
      assert.match(app.fields.status.textContent,/current preview and Undo remain available/i);
      assert.equal(app.calls.filter(call=>call.url.endsWith('/effect-receipt')).length,1);
      if(!cleanupPending){
        assert.equal(app.storage['page:10'].result.adaptation.version,'a'.repeat(64));
        assert.match(app.fields['result-coverage'].textContent,/1 of 2/);
      }
    }finally{app.close();}
  }
});

test('effect warnings remain previewable and prevent a full-success claim even when selected owners satisfy their effects',async()=>{
  const warning='Another requested card could not be confirmed.';
  const fixture=await coveragePanel({initialWarnings:[warning],continuation:false,
    previewOperation:(message,state,receipt)=>{
      if(message.type!=='preview_apply')return;
      state.version=message.adaptation.version;state.effectReceipt=receipt(state.version,true);
      return {...state};
    }});
  const {app}=fixture;
  try{
    assert.equal(app.fields.preview.hidden,false);assert.equal(app.fields.preview.disabled,false);
    assert.match(app.fields['result-coverage'].textContent,/Another requested card/);
    app.fields.preview.emit('click');
    await waitFor(()=>app.fields['undo-preview'].hidden===false&&!app.fields['undo-preview'].disabled);
    assert.match(app.fields['result-coverage'].textContent,/2 of 2/);
    assert.match(app.fields['result-coverage'].textContent,/Another requested card/);
    assert.match(app.fields['preview-status'].textContent,/incomplete|could not be measured/i);
    assert.doesNotMatch(app.fields['preview-status'].textContent,/measured changes satisfy the request/i);
    assert.doesNotMatch(app.fields.status.textContent,/requested changes were completed/i);
    assert.equal(app.calls.some(call=>call.url.endsWith('/effect-receipt')),false);
    app.fields['undo-preview'].emit('click');await waitFor(()=>app.fields['preview-status'].textContent==='Preview undone.');
  }finally{app.close();}
});

test('an image-only context request captures its document bounds and resumes with empty structured results',async()=>{
  let initial;
  const bounds={x:20,y:900,width:500,height:250};
  const image={mime_type:'image/jpeg',data:'MASKED_REGION_IMAGE',width:500,height:250,scale_x:1,scale_y:1,bounds};
  const app=await panel({screen:screenFixture,capabilities:screenCapabilities,
    screenDetail:message=>{
      assert.equal(message.viewId,screenFixture.view_id);assert.deepEqual(message.bounds,bounds);
      return {image};
    },
    respond:request=>{
      if(request.url.endsWith('/inspection-requests')){
        initial=request.payload;
        return {...need(initial,[]),discovery_scope:'page',screen_detail:{view_id:screenFixture.view_id,bounds}};
      }
      assert.ok(request.url.endsWith('/context'));
      assert.deepEqual(request.payload.evidence.results,[]);
      assert.deepEqual(request.payload.evidence.screen_images,[image]);
      assert.equal(request.payload.evidence.document_id,initialPage.documentId);
      assert.equal(request.payload.evidence.page_version,initialPage.observationVersion);
      return description(initial,'The requested region is below the main story.');
    }});
  try{
    app.edit('Describe the section beneath the main story');app.send();
    await waitFor(()=>app.fields['result-text'].textContent==='The requested region is below the main story.');
    assert.equal(app.messages.filter(message=>message.type==='inspection_screen_detail').length,1);
    assert.equal(app.messages.some(message=>message.type==='inspection_detail'),false);
    assert.equal(app.calls.filter(call=>call.method==='POST').length,2);
    assert.ok(!JSON.stringify(app.storage).includes(image.data));
  }finally{app.close();}
});
