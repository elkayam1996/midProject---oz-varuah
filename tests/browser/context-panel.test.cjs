// Exercise the real panel script with Chrome and HTTP boundary fixtures.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");

const panelScript = readFileSync(resolve(__dirname, "../../extension/panel.js"), "utf8");
const voiceScript = readFileSync(resolve(__dirname, "../../extension/voice.js"), "utf8");
const conversationScript = readFileSync(resolve(__dirname, "../../extension/conversation.js"), "utf8");
const itemMemoryScript = readFileSync(resolve(__dirname, "../../extension/item-memory.js"), "utf8");
const loadWorker = require("./load-worker.cjs");
const { shortList } = require("../../extension/item-list.js");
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
  previewState = { version: null }, previewOperation, previewStatus, screen, screenTargets, screenDetail, screenFresh = allStillTrue, items,
  textPreflight = () => ({ preview: { eligible: true }, reading: { eligible: true }, excerpts: ["Selected paragraph"] }),
  initial = initialPage, ready = true, overviewFields = {}, beforeRead, beforeWrite, beforeOverview, inspect = (page) => page,
  speechRecognition, tts,
  locate = () => ({ shown: true, element_id: 'document:help', scrolled: false, covered: false, enlarged: false,
    position: { vertical: 'top', horizontal: 'right' } }),
  clearLocate = () => ({ shown: false }),
  // Chrome's site access: the patterns it holds, and the answer to its question. null is a question Chrome refuses to
  // ask, as it does for a send made by a script.
  allowed = new Set(), agree = null,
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
  const permissionCalls = [];
  /** Note one permission call and how many worker messages had been sent by then. */
  const permissionCall = (name, argument) =>
    permissionCalls.push({ name, argument: structuredClone(argument), after: messages.length });
  const timers = [];
  let page = { ...initial };
  tabs.get = async () => ({ url: page.url, title: page.title });
  tabs.query = async () => [{ id: page.tabId, ...await tabs.get() }];
  let poll;
  let now = Date.now();
  const context = vm.createContext({
    document: { querySelector: (selector) => fields[selector.slice(1)], createElement: () => element() },
    window: { addEventListener(name, listener) { windowEvents.set(name, listener); } },
    SpeechRecognition: speechRecognition,
    crypto: { randomUUID }, AbortController, AbortSignal, TextEncoder, URL, clearTimeout,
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
      permissions: {
        async contains(argument) {
          permissionCall("contains", argument);
          return argument.origins.every((pattern) => allowed.has(pattern));
        },
        async request(argument) {
          permissionCall("request", argument);
          if (agree === null) throw new Error("This function must be called during a user gesture");
          if (agree) argument.origins.forEach((pattern) => allowed.add(pattern));
          return agree;
        },
        async remove(argument) {
          permissionCall("remove", argument);
          argument.origins.forEach((pattern) => allowed.delete(pattern));
          return true;
        },
      },
      storage: { onChanged, session: {
        remove: async (keys) => {
          const changes = Object.fromEntries([keys].flat().filter((key) => key in storage)
            .map((key) => [key, { oldValue: storage[key] }]));
          for (const key of Object.keys(changes)) delete storage[key];
          onChanged.emit(changes, "session");
        },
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
        if (data.type === "locate_target") return locate(message);
        if (data.type === "clear_locate") return clearLocate(message);
        if (data.type === "preview_undo") {
          if (previewOperation) return previewOperation(message, previewState);
          previewState.version = null;
          return { ...previewState };
        }
        if (data.type === "inspection_items") return items ? items(message) : assert.fail('Unexpected list capture');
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
  vm.runInContext(conversationScript, context);
  vm.runInContext(itemMemoryScript, context);
  vm.runInContext(panelScript, context);
  if (ready) await waitFor(() => fields.page.textContent === initial.url);
  return { fields, storage, calls, transportCalls, messages, ports, log, context, timers, openedTabs, permissionCalls,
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
      if (type === "switch") tabs.onActivated.emit({ tabId: page.tabId, windowId: 7 });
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

const sitePatterns = { origins: ["https://example.test/*"] };
/** Input: a worker message. Output: true when it reads the page for a request. */
const pageCapture = ({ type }) => type === "inspection_items" || type === "inspection_screen";

test('the first send asks Chrome for this site only, and the site stays allowed', async () => {
  const allowed = new Set();
  const respond = ({ payload }) => description(payload, "Page described.");
  const app = await panel({ allowed, agree: true, respond });
  app.edit("Describe this page");
  app.send();
  await waitFor(() => app.fields["result-text"].textContent === "Page described.");
  const asked = app.permissionCalls.filter(({ name }) => name === "request");
  assert.deepEqual(asked.map(({ argument }) => argument), [sitePatterns]);
  assert.equal(app.messages.slice(0, asked[0].after).some(pageCapture), false);
  assert.equal(app.messages.some(pageCapture), true);

  const later = await panel({ allowed, agree: true, respond }); // a new browser session: nothing in storage
  assert.equal(later.fields.send.textContent, "Send");
  later.edit("Describe this page");
  later.send();
  await waitFor(() => later.fields["result-text"].textContent === "Page described.");
  assert.equal(later.permissionCalls.some(({ name }) => name === "request"), false);
});

test('saying no still answers the request and does not ask again in this session', async () => {
  const app = await panel({ agree: false, respond: ({ payload }) => description(payload, payload.text) });
  for (const text of ["Describe this page", "Describe it again"]) {
    app.edit(text);
    app.send();
    await waitFor(() => app.fields["result-text"].textContent === text);
  }
  assert.equal(app.calls.length, 2);
  assert.equal(app.permissionCalls.filter(({ name }) => name === "request").length, 1);
  assert.equal(app.fields["site-note"].textContent,
    "The site was not allowed. The helper works only in this tab, and only until you leave the site.");
  assert.equal(app.fields["stop-site"].hidden, true);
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

test("a request that could not be done gets one plain line, never internal reasons", async () => {
  const app = await panel({ respond: ({ payload }) => ({ ...identity(payload), protocol_version,
    status: 'context_unavailable', kind: 'adaptation', coverage,
    missing: ['The selector matches surrounding page content.'] }) });
  app.edit('Enlarge the article body'); app.send();
  await waitFor(() => app.fields.status.textContent === "I couldn't do that. Try again.");
  assert.equal(app.fields.result.hidden, true);
  assert.equal(app.fields['retry-task'].hidden, false);
  // A sentence the service wrote for the person is shown in place of "Try again."; the internal reason still is not.
  const hinted = await panel({ respond: ({ payload }) => ({ ...identity(payload), protocol_version,
    status: 'context_unavailable', kind: 'adaptation', coverage,
    missing: ['The selector matches surrounding page content.'], hint: 'Try naming something on the screen.' }) });
  hinted.edit('Enlarge the article body'); hinted.send();
  await waitFor(() => hinted.fields.status.textContent === "I couldn't do that. Try naming something on the screen.");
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

const helpBinding={document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',
  binding_id:'binding',targets:[{element_id:'document:help',selector:'#help',owner_region_id:'article'}]};
/** Answer a locate exchange for the Help link; `intent`, `targetId` and `binding` can be changed per test. */
function locateExchange({intent='locate',targetId='document:help',binding=helpBinding,
  located={label:'Help',kind:'control',role:'link'}}={}){
  let initial;
  return request=>{
    if(request.url.endsWith('/inspection-requests')){initial=request.payload;
      return {protocol_version,status:'need_screen_targets',intent,view_id:'visible-view',target_ids:[targetId],outcome:'Show Help',
        continuation:{...identity(initial),continuation_id:randomUUID(),resume_stage:'agent'}};}
    return {...identity(initial),protocol_version,status:'complete',kind:'locate',coverage,
      locate:{element_id:targetId,...located},screen_binding:binding};
  };
}
const boundHelp=()=>({binding:helpBinding,regions:[],evidence:{document_id:initialPage.documentId,page_version:initialPage.observationVersion,results:[]}});

test('a locate reply highlights the element without another click, says where it is, and can be removed',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),
  screenTargets(message){assert.equal(message.intent,'locate');return boundHelp();}});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['result-title'].textContent,'Found it');
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the top of the page, on the right. It is highlighted on the page.');
 const shown=app.messages.filter(message=>message.type==='locate_target');
 assert.equal(shown.length,1);assert.equal(shown[0].screenBinding.binding_id,'binding');assert.equal(shown[0].label,'Help');assert.equal(shown[0].kind,'Link');
 assert.equal(app.ports.length,0); // no focus, preview or reading operation was started
 assert.equal(app.fields['clear-highlight'].hidden,false);
 app.fields['clear-highlight'].emit('click');
 await waitFor(()=>app.fields['clear-highlight'].hidden===true);
 assert.ok(app.messages.some(message=>message.type==='clear_locate'));
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the top of the page, on the right. The highlight is removed.');
});

test('locate may name an element that is not on screen; an action may not',async()=>{
 const screen={...screenFixture,elements:[...screenFixture.elements,
  {element_id:'document:footer',kind:'control',label:'Contact',visibility:'uncertain',in_viewport:false}]};
 const footer={...helpBinding,targets:[{element_id:'document:footer',selector:'#contact',owner_region_id:'article'}]};
 const asked=await panel({capabilities:screenCapabilities,screen,respond:locateExchange({targetId:'document:footer',binding:footer}),
  screenTargets:()=>({...boundHelp(),binding:footer})});
 asked.edit('Where do I contact you?');asked.send();
 await waitFor(()=>asked.messages.some(message=>message.type==='inspection_screen_targets'));
 const refused=await panel({capabilities:screenCapabilities,screen,respond:locateExchange({intent:'action',targetId:'document:footer'})});
 refused.edit('Move focus to Contact');refused.send();
 await waitFor(()=>/invalid or mismatched/.test(refused.fields.status.textContent));
 assert.equal(refused.messages.some(message=>message.type==='inspection_screen_targets'),false);
});

test('a covered element is not outlined and the panel says what to do',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  locate:()=>({shown:false,element_id:'document:help',scrolled:false,covered:true,enlarged:false,position:{vertical:'bottom',horizontal:'center'}})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/under the site/.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['result-text'].textContent,"It's under the site's message. Close the message, then ask again.");
 assert.equal(app.fields['clear-highlight'].hidden,true);
});

test('a highlight that cannot be shown says so and offers no remove button',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  locate:()=>({error:'The highlighted item changed. Send the request again.'})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/could not be highlighted/.test(app.fields['result-text'].textContent));
 assert.match(app.fields.status.textContent,/highlighted item changed/);
 assert.equal(app.fields['clear-highlight'].hidden,true);
});

test('the panel does not say the highlight was removed when the page did not confirm it',async()=>{
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  inspect:page=>({...page,highlight:'binding'}),clearLocate:()=>({error:'Chrome could not finish the page request.'})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 app.fields['clear-highlight'].emit('click');
 await waitFor(()=>/couldn't remove/.test(app.fields.status.textContent));
 assert.match(app.fields['result-text'].textContent,/It is highlighted on the page\./);
 assert.equal(app.fields['clear-highlight'].hidden,false);
});

test('the panel stops saying highlighted once the page no longer shows that highlight',async()=>{
 let onPage='binding'; // which highlight the page reports when the panel next reads it
 const app=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange(),screenTargets:boundHelp,
  inspect:page=>({...page,highlight:onPage})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 app.change(initialPage,'poll');
 for(let tick=0;tick<5;tick++)await new Promise(setImmediate);
 assert.match(app.fields['result-text'].textContent,/It is highlighted on the page\./); // still showing, so nothing changes
 onPage=null; // Escape, a press on the page, or the page hiding the item
 app.change(initialPage,'poll');
 await waitFor(()=>/The highlight is removed\./.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['clear-highlight'].hidden,true);
});

test("Stop helping on this site cleans the page before it gives up the access", async () => {
  const allowed = new Set(sitePatterns.origins), noAccess = "Chrome hasn’t granted access to this tab.";
  const notAllowed = "The helper is not allowed on example.test yet.";
  let clicked = false; // the toolbar button was clicked on this tab, so the page can be read without the permission
  // As in a tab whose toolbar button was never clicked: without the permission the page cannot be read.
  const app = await panel({ allowed, inspect: (page) => allowed.size || clicked ? page : { error: noAccess, noAccess: true },
    capabilities: screenCapabilities, screen: screenFixture, respond: locateExchange(), screenTargets: boundHelp });
  app.edit("Where is the help page?");
  app.send();
  await waitFor(() => /highlighted/.test(app.fields["result-text"].textContent));
  await waitFor(() => app.storage["conversation:10"] && app.fields["cancel-request"].hidden === true);
  app.fields["stop-site"].emit("click");
  await waitFor(() => app.fields.status.textContent === notAllowed);
  assert.equal(app.storage["conversation:10"], undefined);
  assert.equal(app.fields.send.textContent, "Allow and send");
  // No request can be sent from here, so the line does not ask for one.
  assert.equal(app.fields["continue-here"].hidden, false);
  assert.equal(app.fields["site-note"].textContent, "The helper stopped on this site.");
  const removed = app.permissionCalls.filter(({ name }) => name === "remove");
  assert.deepEqual(removed.map(({ argument }) => argument), [sitePatterns]);
  assert.equal(app.messages.slice(0, removed[0].after).some(({ type }) => type === "clear_locate"), true);
  clicked = true;
  app.change(initialPage, "poll");
  await waitFor(() => app.fields.page.textContent === initialPage.url);
  assert.equal(app.fields["site-note"].textContent, "The helper stopped on this site. Send a request to start again.");
  clicked = false;
  app.change(initialPage, "switch");
  await waitFor(() => app.fields.status.textContent === notAllowed);
  assert.equal(app.fields["site-note"].textContent, "");
});

const quickCapabilities=()=>({...screenCapabilities(),quick_requests_v1:true,conversation_v1:true});
const quickList=()=>({document_id:initialPage.documentId,page_version:initialPage.observationVersion,view_id:'visible-view',sessionId,cut:false,
  items:[{n:1,type:'group',name:'Support',inside:null,place:'screen'},{n:2,type:'link',name:'Help',inside:1,place:'screen'},
         {n:3,type:'link',name:'Contact',inside:1,place:'scroll'}],
  sources:[{element_id:'document:support',kind:'group',role:null,label:'Support'},
           {element_id:'document:help',kind:'control',role:'link',label:'Help'},
           {element_id:'document:contact',kind:'control',role:'link',label:'Contact'}]});
/** Answer the quick request with `reply`, and hand any other request to `full`. */
const quick=(reply,full=()=>assert.fail('Unexpected full request'))=>request=>request.url.endsWith('/quick-requests')
  ?{protocol_version:'quick-v1',request_id:request.payload.request_id,...reply}:full(request);
/** A panel whose services have the quick route; the full path, when used, finds the Help link. */
const quickPanel=options=>panel({capabilities:quickCapabilities,items:quickList,screen:screenFixture,screenTargets:boundHelp,...options});
const sentTo=app=>app.calls.filter(call=>call.method==='POST').map(call=>new URL(call.url).pathname);
const sent=(app,type)=>app.messages.filter(message=>message.type===type);

test('a quick answer highlights the item with its name from the page and takes no picture',async()=>{
 const app=await quickPanel({respond:quick({status:'found',item:2})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 assert.equal(app.fields['result-text'].textContent,'“Help” (link) is near the top of the page, on the right. It is highlighted on the page.');
 assert.deepEqual(sentTo(app),['/quick-requests']);
 const body=app.calls[0].payload;
 assert.equal(body.items.length,3);assert.equal(body.screen_observation,undefined);
 assert.ok(!JSON.stringify(body).includes('document:'),'element IDs stay in the browser');
 assert.equal(sent(app,'inspection_screen').length,0);
 const [confirmed]=sent(app,'inspection_screen_targets');
 assert.deepEqual(confirmed.targetIds,['document:help']);assert.equal(confirmed.intent,'locate');
 const shown=sent(app,'locate_target');
 assert.equal(shown.length,1);assert.equal(shown[0].label,'Help');assert.equal(shown[0].kind,'Link');
});

test('missing and other send the full request',async()=>{
 for(const status of ['missing','other']){
  const app=await quickPanel({respond:quick({status},locateExchange())});
  app.edit('Where is the help page?');app.send();
  await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
  assert.equal(sent(app,'inspection_screen').length,1);
  assert.deepEqual(sentTo(app).slice(0,2),['/quick-requests','/inspection-requests']);
 }
});

test('a quick question offers the items; choosing one highlights it without asking again',async()=>{
 const app=await quickPanel({respond:quick({status:'ask',question:'Help or Contact?',choices:[2,3]}),
  screenTargets:message=>({...boundHelp(),binding:{...helpBinding,targets:[{...helpBinding.targets[0],element_id:message.targetIds[0]}]}})});
 app.edit('Where is the support page?');app.send();
 await waitFor(()=>app.fields['choice-answers'].children.length===2);
 assert.equal(app.fields['result-text'].textContent,'Help or Contact?');
 const buttons=app.fields['choice-answers'].children;
 assert.deepEqual(buttons.map(button=>button.children.map(part=>part.textContent)),[['Help','Support'],['Contact','Support']]);
 await waitFor(()=>app.storage['page:10']?.result?.clarification);
 assert.ok(!JSON.stringify(app.storage['page:10']).includes('"items"'));
 await waitFor(()=>app.fields['cancel-request'].hidden===true);
 buttons[1].emit('click');
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 assert.deepEqual(sent(app,'inspection_screen_targets')[0].targetIds,['document:contact']);
 assert.equal(sent(app,'locate_target')[0].label,'Contact');
 assert.deepEqual(sentTo(app),['/quick-requests']);
});

test('while a chosen item is being shown the buttons wait and the status says so',async()=>{
 let answer;
 const app=await quickPanel({respond:quick({status:'ask',question:'Help or Contact?',choices:[2,3]}),
  screenTargets:()=>new Promise(resolve=>{answer=resolve;})});
 app.edit('Where is the support page?');app.send();
 await waitFor(()=>app.fields['choice-answers'].children.length===2&&app.fields['cancel-request'].hidden===true);
 const buttons=app.fields['choice-answers'].children;
 buttons[0].emit('click');
 await waitFor(()=>answer);
 assert.equal(app.fields.status.textContent,'Finding it…');
 assert.deepEqual(buttons.map(button=>button.disabled),[true,true]);
 buttons[1].emit('click');
 for(let tick=0;tick<5;tick++)await new Promise(setImmediate);
 assert.equal(sent(app,'inspection_screen_targets').length,1);
 // A failure gives the question back.
 answer({error:'That item changed on the page before I could use it. Send the request again.'});
 await waitFor(()=>/That item changed/.test(app.fields.status.textContent));
 assert.deepEqual(buttons.map(button=>button.disabled),[false,false]);
});

test('a quick answer that cannot be used sends the full request',async()=>{
 const unusable=request=>({error:{code:'INVALID_MODEL_OUTPUT',message:'Bedrock returned an unusable agent response.',
  next_action:'Retry or revise the request.',request_id:request.payload.request_id}});
 const refused=()=>{const full=locateExchange();return request=>request.url.endsWith('/quick-requests')?unusable(request):full(request);};
 // Two lines that would be two buttons with the same name in the same section.
 const alike=()=>{const list=quickList();list.items[2].name=list.sources[2].label='Help';return list;};
 for(const options of [{respond:quick({status:'found',item:9},locateExchange())},{respond:refused()},
  {respond:quick({status:'ask',question:'Which help?',choices:[2,3]},locateExchange()),items:alike},
  {respond:locateExchange(),items:()=>({error:'TypeError: x is not a function'})}]){
  const app=await quickPanel(options);
  app.edit('Where is the help page?');app.send();
  await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
  assert.ok(sentTo(app).includes('/inspection-requests'));
  assert.equal(sent(app,'locate_target').length,1);
  assert.equal(app.fields['choice-answers'].children.length,0);
  assert.doesNotMatch(app.fields.status.textContent,/TypeError/);
 }
});

test('an item that cannot be confirmed shows the page code\'s own sentence and nothing else',async()=>{
 const sentence='I found it, but the page is not showing it right now. Scroll to the top of the page, or open the menu that holds it, then ask again.';
 const app=await quickPanel({respond:quick({status:'found',item:2}),screenTargets:()=>({error:sentence})});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>app.fields.status.textContent===sentence);
 assert.equal(sent(app,'locate_target').length,0);
 assert.equal(app.fields['clear-highlight'].hidden,true);
 assert.doesNotMatch(app.fields.status.textContent,/changed/);
});

test('a quick attempt that gave up leaves the request as if it had not run',async()=>{
 let app;
 app=await quickPanel({respond:quick({status:'missing'}),beforeOverview:()=>app.fields['cancel-request'].emit('click')});
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>app.fields.status.textContent==='Request canceled.');
 for(let tick=0;tick<5;tick++)await new Promise(setImmediate);
 assert.equal(app.fields.status.textContent,'Request canceled.');
 assert.equal(app.transportCalls.some(call=>call.method==='DELETE'),false);
 assert.deepEqual(app.log,[]);
});

test('a quick answer names and types an item as the full request does',async()=>{
 // A combobox the user types into, with a name longer than a line of the list (80) and than a shown name (110).
 const label='Search for a benefit, a form, a tax code, a passport office or any other government service by its name or by its number';
 const {items,sources}=shortList([{element_id:'document:help',kind:'control',role:'combobox',typing:'text',label,
  label_complete:true,in_viewport:true,visibility:'visible'}]);
 // What the service makes of the same element (plain_name and used_role).
 const located={label:'Search for a benefit, a form, a tax code, a passport office or any other government service by its name or by…',
  kind:'control',role:'textbox'};
 const quickly=await quickPanel({items:()=>({...quickList(),items,sources}),respond:quick({status:'found',item:1})});
 const fully=await panel({capabilities:screenCapabilities,screen:screenFixture,respond:locateExchange({located}),screenTargets:boundHelp});
 const seen=[];
 for(const app of [quickly,fully]){
  app.edit('Where do I search?');app.send();
  await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
  const [card]=sent(app,'locate_target');
  seen.push({sentence:app.fields['result-text'].textContent,name:card.label,kind:card.kind});
 }
 assert.deepEqual(seen[0],seen[1]);
 assert.equal(seen[0].kind,'Text field');
 assert.equal(quickly.calls[0].payload.items[0].name,`${label.slice(0,77)}...`,'the model gets the same line as before');
});

test('a quick question does not come back with buttons once the page was looked at again',async()=>{
 let looks=0,storedWhileLooking,app;
 app=await quickPanel({respond:quick({status:'ask',question:'Help or Contact?',choices:[2,3]}),items:()=>{
  // The second look is the typed answer's: note what a panel closing now would restore, then cancel.
  if(++looks===2){storedWhileLooking=structuredClone(app.storage['page:10']);app.fields['cancel-request'].emit('click');}
  return quickList();
 }});
 app.edit('Where is the support page?');app.send();
 await waitFor(()=>app.fields['choice-answers'].children.length===2&&app.fields['cancel-request'].hidden===true);
 app.edit('the second one');app.send();
 await waitFor(()=>app.fields.status.textContent==='Request canceled.');
 assert.equal(app.fields['result-text'].textContent,'Help or Contact?');
 assert.equal(app.fields['choice-answers'].children.length,0);
 assert.equal(app.fields['request-label'].textContent,'Your answer');
 assert.equal(storedWhileLooking.result.clarification.choices,undefined);
 assert.equal(app.storage['page:10'].result.clarification.choices,undefined);
});

/** What a later request says about the found Help link. */
const helpItem={item_name:'Help',item_type:'link',item_section:'Support'};
/** A quick panel that reads its list from whichever page is shown. The first request finds the Help link; later ones
 *  are answered with a question. */
async function conversationPanel(){
 const app=await quickPanel({initial:{...initialPage,title:'Page A'},
  items:({page})=>({...quickList(),document_id:page.documentId,page_version:page.observationVersion}),
  respond:request=>quick(app.calls.length===1?{status:'found',item:2}
   :{status:'ask',question:'Help or Contact?',choices:[2,3]})(request)});
 return app;
}
/** Send one request and wait until its answer is in the tab's conversation and the run is over. */
async function askAndRemember(app,text,tabId=10){
 const turns=()=>app.storage[`conversation:${tabId}`]?.turns.filter(turn=>turn.kind==='request').length??0;
 const before=turns();
 app.edit(text);app.send();
 await waitFor(()=>turns()===before+1&&app.fields['cancel-request'].hidden===true);
}

test('a follow-up on the next page carries the earlier question, its answer and the new page',async()=>{
 const app=await conversationPanel();
 await askAndRemember(app,'Where is the help page?');
 const answer=app.fields['result-text'].textContent;
 app.change({...nextArticle,title:'Page B'},'navigation');
 await waitFor(()=>app.fields.page.textContent===nextArticle.url&&app.fields['task-line'].hidden===false);
 await askAndRemember(app,'And the other one?');
 const [first,second]=app.calls.map(call=>call.payload);
 assert.equal(first.recent,undefined);
 assert.deepEqual(second.recent,[{kind:'request',asked:'Where is the help page?',answer,...helpItem,page_title:'Page A'},
  {kind:'page',page_title:'Page B'}]);
 assert.ok(!JSON.stringify(second.recent).includes('example.test'),'no address is sent');
 assert.equal(app.fields['task-name'].textContent,'Where is the help page?');
});

test('Start new request ends the conversation',async()=>{
 const app=await conversationPanel();
 await askAndRemember(app,'Where is the help page?');
 assert.equal(app.fields['new-request'].hidden,false);
 app.fields['new-request'].emit('click');
 await waitFor(()=>!app.storage['conversation:10']);
 assert.equal(sent(app,'clear_locate').length,1);
 assert.equal(app.fields['task-line'].hidden,true);
 await askAndRemember(app,'Where is the contact page?');
 assert.equal(app.calls[1].payload.recent,undefined);
});

test('each tab has its own conversation',async()=>{
 const app=await conversationPanel();
 await askAndRemember(app,'Where is the help page?');
 app.change({...nextArticle,tabId:11},'switch');
 await waitFor(()=>app.fields.page.textContent===nextArticle.url);
 assert.equal(app.fields['task-line'].hidden,true);
 await askAndRemember(app,'Where is the contact page?',11);
 assert.equal(app.calls[1].payload.recent,undefined);
 assert.equal(app.storage['conversation:10'].task,'Where is the help page?');
 assert.equal(app.storage['conversation:11'].task,'Where is the contact page?');
});

const payPage={...nextArticle,url:'https://pay.test/checkout',title:'Pay'};
const refused={error:'Chrome hasn’t granted access to this tab.',noAccess:true};
/** A quick panel with one answered request on the first, allowed, website. pay.test can be read only while it is
 *  allowed. Then move the tab there; `before` counts the worker messages sent until the move. */
async function movedPanel({agree=null,readable=false}={}){
 const allowed=new Set(['https://example.test/*',...(readable?['https://pay.test/*']:[])]);
 const held={}; // set held.answer to make every page check answer with it
 const app=await quickPanel({allowed,agree,initial:{...initialPage,title:'Page A'},
  inspect:page=>held.answer??(page.url===payPage.url&&!allowed.has('https://pay.test/*')?refused:page),
  items:({page})=>({...quickList(),document_id:page.documentId,page_version:page.observationVersion}),
  respond:request=>quick(app.calls.length===1?{status:'found',item:2}
   :{status:'ask',question:'Help or Contact?',choices:[2,3]})(request)});
 await askAndRemember(app,'Where is the help page?');
 const before=app.messages.length;
 app.change(payPage,'navigation');
 await waitFor(()=>!app.storage['conversation:10']&&(readable?app.fields.page.textContent===payPage.url
  :app.fields.status.textContent==='The helper is not allowed on pay.test yet.'));
 return {app,before,held};
}
const readSince=(app,before)=>app.messages.slice(before).filter(({type})=>type.startsWith('inspection_'));

test('another website ends the conversation, also one the helper is not allowed on',async()=>{
 for(const readable of [true,false]){
  const {app,before}=await movedPanel({readable,agree:true});
  assert.equal(app.fields['task-line'].hidden,true);
  if(!readable){
   assert.equal(app.fields['continue-here'].hidden,false);
   assert.deepEqual(readSince(app,before),[],'nothing is read before the user agrees');
   app.fields['continue-here'].emit('click');
   await waitFor(()=>app.fields.page.textContent===payPage.url);
   assert.deepEqual(app.permissionCalls.filter(({name})=>name==='request').map(({argument})=>argument),
    [{origins:['https://pay.test/*']}]);
   assert.equal(app.fields['continue-here'].hidden,true);
  }
  await askAndRemember(app,'And here?');
  assert.equal(app.calls.at(-1).payload.recent,undefined);
  // Going back starts fresh too.
  app.change(initialPage,'navigation');
  await waitFor(()=>app.fields.page.textContent===initialPage.url&&app.fields['task-line'].hidden===true);
  await askAndRemember(app,'Where is the contact page?');
  assert.equal(app.calls.at(-1).payload.recent,undefined);
 }
});

test('an answer that arrives after the move starts no conversation on the new website',async()=>{
 const app=await quickPanel({respond:quick({status:'found',item:2})});
 const get=app.context.chrome.tabs.get,title=deferred();
 let waiting=false;
 // Hold the look at the tab that comes just before the answer is added; a query of the active tab is not held.
 app.context.chrome.tabs.get=async id=>{if(id){waiting=true;await title.promise;}return get();};
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>waiting);
 app.change(otherOrigin,'navigation');
 await waitFor(()=>app.fields.page.textContent===otherOrigin.url);
 title.resolve();
 for(let tick=0;tick<10;tick++)await new Promise(setImmediate);
 assert.equal(app.storage['conversation:10'],undefined);
 assert.equal(app.fields['task-line'].hidden,true);
});

test('saying no keeps saying that the site cannot be seen',async()=>{
 const {app,before,held}=await movedPanel({agree:false});
 const line='The helper cannot see this site.';
 assert.equal(app.fields.status.attributes.has('data-error'),false);
 app.fields['continue-here'].emit('click');
 await waitFor(()=>app.fields.status.textContent===line);
 assert.equal(app.fields.status.attributes.has('data-error'),false);
 app.change(payPage,'poll');
 // The line is right before the check too, so wait until the whole check has run.
 for(let tick=0;tick<25;tick++)await new Promise(setImmediate);
 assert.equal(app.fields.status.textContent,line);
 // A check that fails for another reason, as while a link loads, and then the refusal again.
 const loading='The current page is loading. Wait for it to finish.';
 held.answer={error:loading};
 app.change(payPage,'poll');
 await waitFor(()=>app.fields.status.textContent===loading);
 delete held.answer;
 app.change(payPage,'poll');
 await waitFor(()=>app.fields.status.textContent!==loading);
 assert.equal(app.fields.status.textContent,line);
 // To another tab and back.
 app.change({...nextArticle,tabId:11},'switch');
 await waitFor(()=>app.fields.page.textContent===nextArticle.url);
 app.change(payPage,'switch');
 await waitFor(()=>app.fields['continue-here'].hidden===false);
 assert.equal(app.fields.status.textContent,line);
 assert.deepEqual(readSince(app,before),[]);
});

/** The same address in a new document, as after a reload. */
const reloaded={...initialPage,documentId:'again',chromeDocumentId:'again-chrome',observationVersion:'again:inspection:1'};
/** The list of another document: its lines and element IDs differ from the first one's. */
const laterList=(page,names)=>({...quickList(),document_id:page.documentId,page_version:page.observationVersion,
  items:[{n:1,type:'group',name:'News',inside:null,place:'screen'},{n:2,type:'group',name:'Support',inside:null,place:'screen'},
    ...names.map((name,index)=>({n:index+3,type:'link',name,inside:2,place:'screen'}))],
  sources:['News','Support',...names].map((label,index)=>({element_id:`${page.documentId}:${index}`,
    kind:index<2?'group':'control',role:index<2?null:'link',label}))});
/** Confirm whichever element of whichever list the panel asks for. */
const boundAny=({page,pageVersion,viewId,targetIds})=>({regions:[],
  binding:{document_id:page.documentId,page_version:pageVersion,view_id:viewId,binding_id:`binding-${page.documentId}`,
    targets:[{element_id:targetIds[0],selector:'#help',owner_region_id:'article'}]},
  evidence:{document_id:page.documentId,page_version:pageVersion,results:[]}});
/** Input: the later list's link names and the service's answers; `pressed` makes the first answer a question and
 *  presses "Help". Output: a panel whose first request on "Page A" found the Help link. */
async function foundPanel({names,respond=quick({status:'found',item:2}),pressed=false}){
 // A full capture is only taken after the reload.
 const screen={...screenFixture,document_id:reloaded.documentId,page_version:reloaded.observationVersion};
 const app=await quickPanel({initial:{...initialPage,title:'Page A'},screen,screenTargets:boundAny,respond,
  items:({page})=>page.documentId===initialPage.documentId?quickList():laterList(page,names)});
 app.edit('Where is the help page?');app.send();
 if(pressed){
  await waitFor(()=>app.fields['choice-answers'].children.length===2&&app.fields['cancel-request'].hidden===true);
  app.fields['choice-answers'].children[0].emit('click');
 }
 await waitFor(()=>app.storage['conversation:10']?.turns.some(turn=>turn.answer?.kind==='found')
  &&app.fields['cancel-request'].hidden===true);
 assert.equal(app.fields['show-again'].hidden,true,'not offered while the highlight is shown');
 return app;
}
/** Show another document in the tab and wait until the panel offers to show the item again. */
async function showThen(app,next,type){
 app.change(next,type);
 await waitFor(()=>app.fields.status.textContent===''&&app.fields.result.hidden&&app.fields['show-again'].hidden===false);
}

test('Show it again after a reload highlights the same item without asking the service',async()=>{
 for(const pressed of [false,true]){
  const app=await foundPanel({names:['Contact','Help'],pressed,
   ...(pressed?{respond:quick({status:'ask',question:'Help or Contact?',choices:[2,3]})}:{})});
  await showThen(app,reloaded,'poll');
  const before=app.messages.length;
  app.fields['show-again'].emit('click');
  await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
  const after=app.messages.slice(before);
  assert.equal(after.filter(({type})=>type==='inspection_items').length,1);
  assert.deepEqual(after.filter(({type})=>type==='inspection_screen_targets').map(({targetIds})=>targetIds),[['again:3']]);
  assert.deepEqual(sentTo(app),['/quick-requests']);
  assert.match(app.fields['result-text'].textContent,/It is highlighted on the page\.$/);
  const shown=app.fields['result-text'].textContent;
  app.change(reloaded,'poll');
  for(let tick=0;tick<10;tick++)await new Promise(setImmediate);
  assert.equal(app.fields['result-text'].textContent,shown);
  assert.equal(app.fields.status.textContent,'I found it.');
 }
});

test('Show it again asks the service when the code is not sure, and never picks',async()=>{
 let app,asks=0,atPost;
 app=await foundPanel({names:['Help','Help'],respond:request=>{
  if(!request.url.endsWith('/quick-requests'))return description(request.payload,'A help page.');
  if(request.payload.text==='What is this page?')return quick({status:'other'})(request);
  if(++asks===3)atPost=sent(app,'locate_target').length;
  return quick({status:'found',item:asks<3?2:4})(request);
 }});
 // A follow-up finds the link too. It is this one that is shown again.
 app.fields['clear-highlight'].emit('click');
 await askAndRemember(app,'And the other one?');
 await showThen(app,reloaded,'poll');
 // Something else is asked in between. It is about no item, so the follow-up's item is still the one to show.
 await askAndRemember(app,'What is this page?');
 app.fields['show-again'].emit('click');
 await waitFor(()=>asks===3&&/highlighted/.test(app.fields['result-text'].textContent));
 assert.equal(atPost,2,'nothing was highlighted before the service was asked');
 const posts=()=>app.calls.map(call=>call.payload).filter(body=>body.text==='And the other one?');
 const [first,again]=posts();
 assert.deepEqual(again.recent,first.recent);
 assert.deepEqual(first.recent.map(turn=>turn.asked),['Where is the help page?']);
 // Also the next time, when the conversation holds the repeated request as well.
 await waitFor(()=>app.fields['cancel-request'].hidden===true);
 await showThen(app,{...reloaded,documentId:'third',chromeDocumentId:'third-chrome',observationVersion:'third:inspection:1'},'poll');
 app.fields['show-again'].emit('click');
 await waitFor(()=>asks===4);
 assert.deepEqual(posts()[2].recent,first.recent);
});

test('a press of Show it again that finds nothing sends no full request, also on Try again',async()=>{
 const gone="I couldn't find it on this page.",unseen="I couldn't show it again. Ask your question again.";
 // The last answer is unusable, so nothing was searched to the end.
 for(const [answer,line] of [[{status:'missing'},gone],[{status:'other'},gone],[{status:'found',item:99},unseen]]){
  let asks=0;
  const app=await foundPanel({names:['Contact'],respond:request=>quick(++asks===1?{status:'found',item:2}:answer)(request)});
  await showThen(app,reloaded,'poll');
  for(const [press,expected] of [['show-again',2],['retry-task',3]]){
   app.fields[press].emit('click');
   await waitFor(()=>asks===expected&&app.fields['cancel-request'].hidden===true);
   assert.equal(app.fields.status.textContent,line);
  }
  assert.deepEqual(sentTo(app),Array(3).fill('/quick-requests'));
  assert.equal(sent(app,'inspection_screen').length,0);
  assert.equal(sent(app,'locate_target').length,1,'only the first find highlighted something');
 }
});

test('Stop waits for a chosen item to be shown, and nothing is started while Stop runs',async()=>{
 const target=deferred(),access=deferred();
 let removes=0;
 const app=await quickPanel({allowed:new Set(sitePatterns.origins),screenTargets:()=>target.promise,
  respond:quick({status:'ask',question:'Help or Contact?',choices:[2,3]})});
 const remove=app.context.chrome.permissions.remove;
 app.context.chrome.permissions.remove=async argument=>{removes++;await access.promise;return remove(argument);};
 await askAndRemember(app,'Where is the support page?');
 app.fields['choice-answers'].children[0].emit('click');
 assert.equal(app.fields['stop-site'].disabled,true);
 app.fields['stop-site'].emit('click');
 for(let tick=0;tick<10;tick++)await new Promise(setImmediate);
 assert.equal(removes,0);
 target.resolve(boundHelp());
 await waitFor(()=>app.storage['conversation:10'].turns.length===2&&app.fields['stop-site'].disabled===false);
 app.fields['stop-site'].emit('click');
 await waitFor(()=>removes===1);
 assert.equal(app.fields.send.disabled,true);
 app.edit('Where is the contact page?');app.send();
 app.fields['stop-site'].emit('click');
 access.resolve();
 await waitFor(()=>app.fields['stop-site'].hidden===true);
 for(let tick=0;tick<10;tick++)await new Promise(setImmediate);
 assert.equal(removes,1);
 assert.deepEqual(sentTo(app),['/quick-requests']);
 assert.equal(app.storage['conversation:10'],undefined);
 assert.equal(app.fields['task-line'].hidden,true);
});

test('on another page the button is hidden and nothing is highlighted or sent',async()=>{
 const app=await foundPanel({names:['Contact','Help']});
 app.change({...nextArticle,title:'Page B'},'navigation');
 await waitFor(()=>app.fields.page.textContent===nextArticle.url&&app.fields.status.textContent===''&&app.fields.result.hidden);
 assert.equal(app.fields['show-again'].hidden,true);
 const before=app.messages.length;
 app.fields['show-again'].emit('click');
 for(let tick=0;tick<10;tick++)await new Promise(setImmediate);
 assert.deepEqual(app.messages.slice(before),[]);
 // A plain anchor is the same page; another route is not, also with no new document.
 await showThen(app,{...reloaded,url:`${initialPage.url}#details`},'navigation');
 app.change({...reloaded,url:`${initialPage.url}#/other`},'poll');
 await waitFor(()=>app.fields['show-again'].hidden===true);
 assert.deepEqual(sentTo(app),['/quick-requests']);
 assert.equal(sent(app,'locate_target').length,1);
});

test('a press after the address moved to another page highlights and sends nothing',async()=>{
 // Once where the code is sure of the line, once where it would ask the service.
 for(const names of [['Contact','Help'],['Help','Help']]){
  const app=await foundPanel({names});
  await showThen(app,reloaded,'poll');
  app.change({...reloaded,url:`${initialPage.url}#/other`}); // the panel has not looked at the page again yet
  app.fields['show-again'].emit('click');
  await waitFor(()=>/page or active tab changed/.test(app.fields.status.textContent)&&app.fields['cancel-request'].hidden===true);
  assert.equal(app.fields['show-again'].hidden,true);
  assert.deepEqual(sentTo(app),['/quick-requests']);
  assert.equal(sent(app,'locate_target').length,1);
 }
});

test('what follows a repeated request stays on the page of its item',async()=>{
 // The repeated request fails and "Try again" is pressed, or it asks a question and a choice is pressed.
 for(const answer of ['missing','ask']){
  let asks=0;
  const app=await foundPanel({names:['Help','Help','Contact'],respond:request=>{
   return quick(++asks===1?{status:'found',item:2}:answer==='missing'?{status:'missing'}
    :{status:'ask',question:'Help or Contact?',choices:[3,5]})(request);
  }});
  await showThen(app,reloaded,'poll');
  app.fields['show-again'].emit('click');
  await waitFor(()=>app.fields['cancel-request'].hidden===true&&(answer==='missing'
   ?app.fields['retry-task'].hidden===false:app.fields['choice-answers'].children.length===2));
  const posts=sentTo(app);
  app.change({...reloaded,url:`${initialPage.url}#/other`});
  if(answer==='missing')app.fields['retry-task'].emit('click');
  else app.fields['choice-answers'].children[0].emit('click');
  await waitFor(()=>/page or active tab changed/.test(app.fields.status.textContent)&&app.fields['cancel-request'].hidden===true);
  assert.deepEqual(sentTo(app),posts,'nothing more is sent');
  assert.equal(sent(app,'locate_target').length,1,'only the first find highlighted something');
 }
});

test('the same words typed on another page are a new request',async()=>{
 let asks=0;
 const app=await foundPanel({names:['Help','Help'],respond:request=>quick({status:'found',item:++asks===1?2:4})(request)});
 await showThen(app,reloaded,'poll');
 app.fields['show-again'].emit('click');
 await waitFor(()=>sentTo(app).length===2&&/highlighted/.test(app.fields['result-text'].textContent)
  &&app.fields['cancel-request'].hidden===true);
 // The site moves on without a new document; the panel keeps the request for "Try again".
 app.change({...reloaded,url:`${initialPage.url}?page=2`},'navigation');
 await waitFor(()=>app.fields.page.textContent.endsWith('?page=2')&&app.fields['retry-task'].hidden===false);
 app.edit('Where is the help page?');app.send();
 await waitFor(()=>/highlighted/.test(app.fields['result-text'].textContent));
 const third=app.calls[2].payload;
 assert.equal(third.text,'Where is the help page?');
 assert.deepEqual(third.recent.filter(turn=>turn.kind==='request').map(turn=>turn.asked),
  ['Where is the help page?','Where is the help page?'],'the whole conversation, as for any new request');
 assert.equal(sent(app,'locate_target').length,3);
});

test('a full answer whose name the list does not have is not remembered as that line',async()=>{
 for(const [label,kept] of [['Help',true],['Sign out',false]]){
  const full=locateExchange({located:{label,kind:'control',role:'link'}});
  const app=await quickPanel({respond:quick({status:'missing'},full)});
  await askAndRemember(app,'Where is the help page?');
  assert.equal(Boolean(app.storage['conversation:10'].turns[0].item),kept);
 }
});
