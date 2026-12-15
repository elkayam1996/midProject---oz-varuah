// Exercise the worker with real hashing, the packaged parser and the generated USER_SCRIPT command.
const assert = require("node:assert/strict");
const test = require("node:test");
const { createHash, webcrypto } = require("node:crypto");
const loadWorker = require("./load-worker.cjs");
const previewPort = require("./preview-port.cjs");
const vm = require("node:vm");
const page = { tabId: 4, documentId: "document", chromeDocumentId: "chrome-document",
  url: "https://example.org/article", observationVersion: "inspection:4" };
const version = (code) => createHash("sha256").update(code).digest("hex");
const code = "async function applyAdaptation(context) { context.record(); } // a trailing comment";
const adaptation = { version: version(code), origin: "https://example.org", code, required_selectors: ["article"] };

/** Load the complete worker against a selectable Chrome tab and an isolated test user-script world. */
function worker() {
  const state = { page: { ...page }, matches: 1, applies: 0, version: null, tabQueries: 0, bindingChecks: [], injected: [] };
  const on = { addListener() {} };
  const userWorld = { ozPreview: {
    status: () => ({ version: state.version }),
    prepareBinding(bindingId, selectors) {
      state.prepared = {bindingId, selectors: [...selectors]};
      return Object.hasOwn(state, 'prepareResult') ? state.prepareResult : true;
    },
    async apply(identity, entry) {
      assert.equal(identity.url, page.url);
      state.appliedIdentity = identity;
      state.cancelled=false;
      const cancelled=new Promise(resolve=>{state.cancelApply=resolve;});
      if(state.beforeEntry)await Promise.race([state.beforeEntry(),cancelled]);
      if(state.cancelled)return {version:null};
      await entry({ record: () => state.applies++ });
      state.version = identity.version;
      return { version: state.version };
    },
    async cancel(operationId){
      state.cancels=(state.cancels??0)+1;
      if(state.appliedIdentity?.operation_id===operationId){state.cancelled=true;state.version=null;state.cancelApply?.();}
      return {version:state.version};
    },
    async undo() { state.version = null; return { version: null }; },
  } };
  let listener;
  let onConnect;
  const chrome = { action: { onClicked: on }, tabs: { onRemoved: on,
    onActivated: { addListener(fn) { state.activated = fn; } },
    onUpdated: { addListener(fn) { state.updated = fn; } },
    query: async () => {
      state.tabQueries++;
      await state.beforeTabResult?.(state.tabQueries);
      return [{ id: state.page.tabId, url: state.page.url }];
    } },
    runtime: { id: "test", onInstalled: on, onStartup: on, onMessage: { addListener(fn) { listener = fn; } },
      onConnect: { addListener(fn) { onConnect = fn; } },
      getURL: (path) => "chrome-extension://test/" + path },
    scripting: { async executeScript({ target, args = [], files, func }) {
      const documentId = state.page.chromeDocumentId;
      if (files) { state.injected.push(...files); return [{ documentId, result: { ...state.page } }]; }
      assert.deepEqual([...target.documentIds], [documentId]);
      if (args[0] === null) throw new Error("Fixture stopped after the new inspection superseded apply.");
      const world = { args, location: { href: state.page.url },
        document: { querySelectorAll: () => ({ length: state.matches }) },
        ozPageCapture: { identity: () => state.page,
          observeItems: query => ({ page_version: state.page.observationVersion, items: [{ n: 1, name: query }], sources: [] }),
          requireScreenBinding(binding, allowLayoutChange) {
          state.bindingChecks.push({binding, allowLayoutChange});
          if (state.bindingError) throw new Error(state.bindingError);
          return binding;
        },
          checkedTargetNodes(binding) {
          state.bindingChecks.push({binding});
          if (state.bindingError) throw new Error(state.bindingError);
          return (state.checkedNodes = [{ element_id: "document:help" }]);
        } },
        ozTextScale: { apply: options => { state.scale=options.text_scale;state.version=options.version;return {version:state.version}; } },
        ozSpotlight: { show: options => { state.spotlight = options; return state.receipt ?? { shown: true, element_id: "document:help" }; },
          clear: () => { state.spotlightClears = (state.spotlightClears ?? 0) + 1; return { shown: false }; } } };
      const result = vm.runInNewContext(`(${func.toString()})(...args)`, world);
      return [{ documentId, result: result?.then ? await result : result }];
    } },
    userScripts: { async execute({ world, target, js }) {
      assert.equal(world, "USER_SCRIPT");
      assert.deepEqual([...target.documentIds], [page.chromeDocumentId]);
      assert.deepEqual(Array.from(js.filter(item=>item.file),item=>item.file), ["effect-coverage.js", "executor.js"]);
      if (state.denied) throw new Error("Permission denied.");
      return [{ documentId: page.chromeDocumentId, result: await vm.runInNewContext(js.find(item=>item.code).code, userWorld) }];
    } },
  };
  // The timers let a page capture, which this fake cannot complete, fail with a handled error.
  loadWorker({ chrome, TextEncoder, URL, crypto: webcrypto, setTimeout, clearTimeout });
  // Chrome's native side panel reports its extension id and URL without a documentId.
  const sender = { id: "test", url: "chrome-extension://test/panel.html" };
  const request = (type, fields = {}) => ({ type, windowId: 1, page, pageVersion: page.observationVersion,
    adaptation, ...fields });
  function connect(source = sender) {
    const pair = previewPort("preview_apply", source);
    const result = Promise.withResolvers();
    pair.panel.onMessage.addListener(result.resolve);
    pair.panel.onDisconnect.addListener(() => result.resolve({ disconnected: true }));
    onConnect(pair.worker);
    return { pair, reply: result.promise };
  }
  function send(type, fields = {}) {
    if (type === "preview_apply") {
      const { pair, reply } = connect();
      pair.panel.postMessage(request(type, fields));
      return reply;
    }
    return new Promise((reply) => listener(request(type, fields), sender, reply));
  }
  return { state, chrome, send, connect, request, direct: (type) => listener(request(type), sender, () => {}) };
}

test("worker verifies identity, hash and function before dispatch and rejects access or prerequisite failures", async () => {
  const { state, send } = worker();
  for (const [fields, pattern] of [
    [{ adaptation: { ...adaptation, version: "0".repeat(64) } }, /version/],
    [{ adaptation: { ...adaptation, origin: "https://another.org" } }, /match this page/],
    [{ adaptation: { ...adaptation, code: "run()", version: version("run()") } }, /one async function/],
    [{ pageVersion: "old" }, /inspection replaced/],
    [{ page: { ...page, chromeDocumentId: "old" } }, /page or active tab changed/],
    [{ page: { ...page, url: page.url + "?other=1" } }, /page or active tab changed/],
  ]) assert.match((await send("preview_apply", fields)).error, pattern);
  for (const count of [0, 2]) {
    state.matches = count;
    assert.match((await send("preview_apply")).error, /missing or ambiguous/);
  }
  state.matches = 1;
  state.denied = true;
  assert.match((await send("preview_apply")).error, /Allow user scripts/);
  assert.equal(state.applies, 0);
});

test("worker serializes concurrent clicks, repeats after prerequisite removal, and undoes after a new inspection", async () => {
  const { state, send } = worker();
  const results = await Promise.all([send("preview_apply"), send("preview_apply")]);
  results.forEach((result) => assert.equal(result.version, adaptation.version));
  state.matches = 0;
  assert.equal((await send("preview_apply")).version, adaptation.version);
  assert.equal(state.applies, 1);
  const otherCode = code + " updated";
  assert.match((await send("preview_apply", { adaptation: { ...adaptation, code: otherCode, version: version(otherCode) } })).error, /Undo/);
  state.page.observationVersion = "inspection:5";
  assert.equal((await send("preview_status")).version, adaptation.version);
  assert.equal((await send("preview_undo")).version, null);
});

test("a switch or navigation during preparation cancels the old document's preview", async () => {
  for (const transition of ["switched", "activation event pending", "switched back", "navigation"]) {
    const { state, send } = worker();
    state.beforeTabResult = (query) => {
      if (query !== 5) return;
      if (transition === "navigation") {
        state.updated(page.tabId, { status: "loading" });
      } else if (transition === "switched back") {
        state.activated({ windowId: 1, tabId: 5 });
        state.activated({ windowId: 1, tabId: page.tabId });
      } else {
        state.page.tabId = 5;
        if (transition !== "activation event pending") state.activated({ windowId: 1, tabId: 5 });
      }
    };
    assert.match((await send("preview_apply")).error, /page or active tab changed/);
    assert.equal(state.applies, 0);
  }
});

test('disconnect and Undo preempt an already-dispatched awaited application; normal response disconnect preserves success',async()=>{
  for(const cancellation of ['disconnect','undo','navigation']){
    const {state,connect,request,send}=worker();
    const entered=Promise.withResolvers(),release=Promise.withResolvers();
    state.beforeEntry=()=>{entered.resolve();return release.promise;};
    const pending=connect();pending.pair.panel.postMessage(request('preview_apply'));
    await entered.promise;
    let undo;
    if(cancellation==='disconnect')pending.pair.panel.disconnect();
    else if(cancellation==='undo')undo=send('preview_undo');
    else state.updated(page.tabId,{status:'loading'});
    await new Promise(setImmediate);
    assert.equal(state.cancels,1,cancellation);
    if(undo)assert.equal((await undo).version,null);
    release.resolve();
    if(cancellation!=='disconnect')await pending.reply;
    assert.equal((await send('preview_status')).version,null);
    assert.equal(state.applies,0,cancellation);
  }
  const {state,send}=worker();
  assert.equal((await send('preview_apply')).version,adaptation.version);
  await new Promise(setImmediate);
  assert.equal(state.cancels??0,0);
  assert.equal((await send('preview_status')).version,adaptation.version);
});

test("Apply accepts one request per native panel port and rejects direct, malformed and untrusted requests", async () => {
  const { state, connect, send, request, direct } = worker();
  assert.equal(direct("preview_apply"), false);
  for (const source of [{ id: "different", url: "chrome-extension://test/panel.html" },
    { id: "test", url: "https://example.org/" }]) {
    assert.deepEqual(await connect(source).reply, { disconnected: true });
  }
  const { pair, reply } = connect();
  pair.panel.postMessage(request("preview_apply", { windowId: "1" }));
  pair.panel.postMessage(request("preview_apply"));
  assert.match((await reply).error, /invalid page request/);
  assert.equal((await send("preview_status")).version, null);
  assert.equal(state.applies, 0);
});

test('generic preview rejects malformed binding acknowledgements and final binding changes before writes',async()=>{
  const screenBinding={binding_id:'original-binding',targets:[{selector:'article',element_id:'original'}]};
  for(const prepareResult of [false,null,{version:null}]){
    const {state,send}=worker();state.prepareResult=prepareResult;
    assert.match((await send('preview_apply',{screenBinding})).error,/could not be retained/);
    assert.equal(state.applies,0);assert.equal(state.bindingChecks.length,0);
  }
  const {state,send}=worker();state.bindingError='The original target changed.';
  assert.match((await send('preview_apply',{screenBinding})).error,/original target changed/);
  assert.equal(state.applies,0);
});

test("locate_target checks the binding, loads the packaged spotlight and returns its receipt", async () => {
  const { state, send } = worker();
  const screenBinding = { document_id: "document", page_version: page.observationVersion, view_id: "view",
    binding_id: "binding", targets: [{ element_id: "document:help", selector: "#help", owner_region_id: "article" }] };
  const receipt = await send("locate_target", { screenBinding, label: "Help", kind: "Link" });
  assert.equal(receipt.shown, true);
  assert.ok(state.injected.includes("help-style.js") && state.injected.includes("spotlight.js"));
  // One check, and the highlight gets exactly the nodes that check handed over.
  assert.deepEqual(state.bindingChecks, [{ binding: screenBinding }]);
  assert.equal(state.spotlight.targets, state.checkedNodes);
  assert.equal(state.spotlight.bindingId, "binding");
  assert.equal(state.spotlight.label, "Help");
  assert.equal(state.spotlight.kind, "Link");
  state.bindingError = "The selected screen binding changed. Refresh the request.";
  assert.match((await send("locate_target", { screenBinding, label: "Help" })).error, /binding changed/);
});

test("clear_locate removes the highlight, and a new page capture removes it first", async () => {
  const { state, send } = worker();
  assert.equal((await send("clear_locate")).shown, false);
  assert.equal(state.spotlightClears, 1);
  await send("inspection_screen", { query: "Where is help?" });
  assert.equal(state.spotlightClears, 2);
});

test('the quick list is built without a debugger session or a screenshot', async () => {
  const { state, chrome, send } = worker();
  let attached = 0, captured = 0;
  chrome.debugger = { attach: async () => { attached++; } };
  chrome.tabs.captureVisibleTab = async () => { captured++; };
  chrome.storage = { session: { get: async () => ({}), set: async () => {} } };
  const reply = await send('inspection_items', { query: 'Where is help?' });
  assert.equal(reply.error, undefined);
  assert.equal(reply.items[0].name, 'Where is help?');
  assert.ok(Array.isArray(reply.sources) && reply.sessionId);
  assert.equal(reply.page_version, page.observationVersion);
  assert.deepEqual([attached, captured], [0, 0]);
  assert.ok(state.injected.includes('item-list.js'));
  // An enlarged item must not be read as part of the page.
  assert.equal(state.spotlightClears, 1);
});

test("a locate request for an older page observation is refused", async () => {
  const { state, send } = worker();
  const reply = await send("locate_target", { pageVersion: "inspection:3", screenBinding: {}, label: "Help" });
  assert.match(reply.error, /newer inspection replaced/i);
  assert.equal(state.spotlight, undefined);
});

test('only a page without access is marked as such', async () => {
  const { chrome, send } = worker();
  const refuse = (message) => { chrome.scripting.executeScript = async () => { throw new Error(message); }; };
  refuse('Cannot access contents of url "https://pay.test/". Extension manifest must request permission to access this host.');
  assert.equal((await send('inspect')).noAccess, true);
  refuse('Frame with ID 0 was removed.');
  const other = await send('inspect');
  assert.ok(other.error);
  assert.equal('noAccess' in other, false);
});

