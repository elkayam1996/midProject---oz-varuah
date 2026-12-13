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
  const state = { page: { ...page }, matches: 1, applies: 0, version: null, tabQueries: 0, bindingChecks: [] };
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
    scripting: { async executeScript({ target, args, files, func }) {
      const documentId = state.page.chromeDocumentId;
      if (files) return [{ documentId, result: { ...state.page } }];
      assert.deepEqual([...target.documentIds], [documentId]);
      if (args[0] === null) throw new Error("Fixture stopped after the new inspection superseded apply.");
      const world = { args, location: { href: state.page.url },
        document: { querySelectorAll: () => ({ length: state.matches }) },
        ozPageCapture: { identity: () => state.page, requireScreenBinding(binding, allowLayoutChange) {
          state.bindingChecks.push({binding, allowLayoutChange});
          if (state.bindingError) throw new Error(state.bindingError);
          return binding;
        } },
        ozTextScale: { apply: options => { state.scale=options.text_scale;state.version=options.version;return {version:state.version}; } } };
      return [{ documentId, result: vm.runInNewContext(`(${func.toString()})(...args)`, world) }];
    } },
    userScripts: { async execute({ world, target, js }) {
      assert.equal(world, "USER_SCRIPT");
      assert.deepEqual([...target.documentIds], [page.chromeDocumentId]);
      assert.deepEqual(Array.from(js.filter(item=>item.file),item=>item.file), ["effect-coverage.js", "executor.js"]);
      if (state.denied) throw new Error("Permission denied.");
      return [{ documentId: page.chromeDocumentId, result: await vm.runInNewContext(js.find(item=>item.code).code, userWorld) }];
    } },
  };
  loadWorker({ chrome, TextEncoder, URL, crypto: webcrypto });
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
  return { state, send, connect, request, direct: (type) => listener(request(type), sender, () => {}) };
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

test("an old measured failure cannot hide Undo for a later active legacy preview", async () => {
  const { state, send } = worker();
  state.page.textScaleState = { version: null, error: "The larger text is clipped.", code: "TEXT_CLIPPED" };
  assert.equal((await send("preview_status")).code, "TEXT_CLIPPED");
  assert.equal((await send("preview_apply")).version, adaptation.version);
  assert.equal((await send("preview_status")).version, adaptation.version);
  assert.equal((await send("preview_undo")).version, null);
});

test("a new inspection arriving during preparation cancels the queued apply", async () => {
  const { state, send } = worker();
  let entered;
  const checkingPanel = new Promise((resolve) => { entered = resolve; });
  let resume;
  state.beforeTabResult = (query) => {
    if (query === 5) { entered(); return new Promise((resolve) => { resume = resolve; }); }
  };
  const pending = send("preview_apply");
  await checkingPanel;
  const inspection = send("inspection_overview");
  resume();
  assert.match((await pending).error, /inspection replaced/);
  await inspection;
  assert.equal(state.applies, 0);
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

test("disconnected active and queued previews cannot borrow another open panel's connection", async () => {
  const { state, send, connect, request } = worker();
  const entered = Promise.withResolvers(), release = Promise.withResolvers();
  state.beforeTabResult = async (query) => {
    // Both document inspections query before and after injection. The fifth read protects dispatch.
    if (query === 5) { entered.resolve(); await release.promise; }
  };
  const active = connect(), queued = connect(), other = connect();
  active.pair.panel.postMessage(request("preview_apply"));
  await entered.promise;
  queued.pair.panel.postMessage(request("preview_apply"));
  queued.pair.panel.disconnect();
  active.pair.panel.disconnect();
  await new Promise(setImmediate);
  release.resolve();
  // A subsequent status read waits for both cancelled operations to finish.
  assert.equal((await send("preview_status")).version, null);
  assert.equal(state.applies, 0);
  other.pair.panel.postMessage(request("preview_apply"));
  assert.equal((await other.reply).version, adaptation.version);
  assert.equal(other.pair.closed, true);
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

test("a fragment update during preparation keeps the exact document preview", async () => {
  const { state, send } = worker();
  state.beforeTabResult = (query) => {
    if (query !== 5) return;
    state.page.url += '#map=8/42/4';
    state.updated(page.tabId, { url: state.page.url });
  };
  const reply = await send("preview_apply");
  assert.equal(reply.error, undefined);
  assert.equal(state.applies, 1);
});

test('worker accepts positive finite nonpreset factors and binds the exact reviewed value',async()=>{
  for(const factor of [0.8,1.75,3]){
    const {state,send}=worker();
    const code=`async function applyAdaptation(context) { context.scaleText(${factor}); }`;
    const text_scale={factor,selector:'article',element_ids:['article'],wrap:false};
    const artifact=JSON.stringify([code,adaptation.origin,[],factor,'article',['article'],false]);
    const checked={origin:adaptation.origin,code,required_selectors:[],text_scale,version:version(artifact)};
    const result=await send('preview_apply',{adaptation:checked});
    assert.equal(result.version,checked.version,JSON.stringify(result));
    assert.equal(state.scale.factor,factor);
    const {send:invalid}=worker();
    for(const value of [0,-1,Infinity,NaN,'1.75']){
      const rejected=await invalid('preview_apply',{adaptation:{...checked,text_scale:{...text_scale,factor:value}}});
      assert.match(rejected.error,/invalid target bindings/);
    }
  }
});

test('screen-bound generic preview accepts the boolean prepare acknowledgement before checked apply',async()=>{
  const {state,send}=worker();
  const screenBinding={binding_id:'original-binding',targets:[{selector:'article',element_id:'original'}]};
  const result=await send('preview_apply',{screenBinding});
  assert.equal(result.version,adaptation.version,JSON.stringify(result));
  assert.deepEqual(state.prepared,{bindingId:'original-binding',selectors:['article']});
  assert.equal(state.bindingChecks.length,1);
  assert.equal(state.bindingChecks[0].allowLayoutChange,true);
  assert.equal(state.appliedIdentity.binding_id,'original-binding');
  assert.equal(state.applies,1);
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
