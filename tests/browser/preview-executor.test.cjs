// Check the packaged executor's journal in a fresh simulated USER_SCRIPT world per test.
const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { resolve } = require("node:path");
const { tmpdir } = require("node:os");
const { pathToFileURL } = require("node:url");
const { spawnSync } = require("node:child_process");
const vm = require("node:vm");
const source = readFileSync(resolve(__dirname, "../../extension/executor.js"), "utf8");
const location = { href: "https://example.org/article", origin: "https://example.org" };
const identity = { version: "checked", url: location.href, origin: location.origin, required_selectors: ["article"] };

/** Model the inline longhands and priorities exposed when the browser expands a padding shorthand. */
class Style {
  values = new Map();
  get length() { return this.values.size; }
  // The mock only needs a lossless serialization. The Chrome case below uses the real CSSOM.
  get cssText() { return this.length ? JSON.stringify([...this.values]) : ""; }
  set cssText(value) { this.values = new Map(value ? JSON.parse(value) : []); }
  [Symbol.iterator]() { return this.values.keys(); }
  getPropertyValue(name) { return this.values.get(name)?.[0] ?? ""; }
  getPropertyPriority(name) { return this.values.get(name)?.[1] ?? ""; }
  removeProperty(name) { this.values.delete(name); }
  setProperty(name, value, priority = "") {
    if (name === "padding") {
      for (const side of ["top", "bottom", "left", "right"]) this.setProperty("padding-" + side, value, priority);
    } else this.values.set(name, [value, priority]);
  }
}

/** Model the sibling positions, attributes and native EventTarget behavior used in the journal. */
class Element extends EventTarget {
  attributes = new Map();
  style = new Style();
  ownerDocument = { createElement: () => new Element() };
  childNodes = [];
  nodeType = 1;
  parentNode = null;
  get previousSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) - 1] ?? null; }
  get nextSibling() { return this.parentNode?.childNodes[this.parentNode.childNodes.indexOf(this) + 1] ?? null; }
  getAttribute(name) { return (name === "style" && this.style.cssText) || this.attributes.get(name) || null; }
  hasAttribute(name) { return this.attributes.has(name); }
  setAttribute(name, value) {
    if (name === "style") this.style.cssText = value;
    this.attributes.set(name, String(value));
  }
  removeAttribute(name) {
    if (name === "style") this.style.cssText = "";
    this.attributes.delete(name);
  }
  appendChild(node) { this.insertBefore(node, null); }
  insertBefore(node, next) {
    if (node === next) return;
    node.remove();
    const i = next ? this.childNodes.indexOf(next) : this.childNodes.length;
    if (i < 0) throw new Error("Reference child is absent");
    this.childNodes.splice(i, 0, node);
    node.parentNode = this;
  }
  removeChild(node) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
  }
  remove() { this.parentNode?.removeChild(this); }
  contains(node) { return node === this || this.childNodes.some(child => child.contains(node)); }
  compareDocumentPosition(other) {
    const siblings = this.parentNode.childNodes;
    return siblings.indexOf(this) < siblings.indexOf(other) ? 4 : 2;
  }
}

/** Load the real executor in an isolated context with a configurable live selector count. */
function fixture() {
  const state = { matches: 1 };
  const world = vm.createContext({ location, Node: { DOCUMENT_FRAGMENT_NODE: 11, DOCUMENT_POSITION_FOLLOWING: 4,
    DOCUMENT_POSITION_PRECEDING: 2 }, document: { querySelectorAll: () => ({ length: state.matches }) } });
  vm.runInContext(source, world);
  return { state, preview: world.ozPreview, reinstall: () => vm.runInContext(source, world) };
}

test("undo restores changed longhands and priorities while preserving later site styles and attributes", async () => {
  const { preview } = fixture();
  const article = new Element();
  article.style.setProperty("padding-left", "4px", "important");
  article.setAttribute("aria-label", "Original");
  await preview.apply(identity, async (context) => {
    context.setStyle(article, "padding", "20px");
    assert.equal(article.style.getPropertyPriority('padding-top'),'important');
    context.setAttribute(article, "aria-label", "Preview");
    context.setAttribute(article, "data-added", "temporary");
  });
  article.style.setProperty("padding-right", "12px", "important");
  article.style.setProperty("color", "purple");
  article.setAttribute("aria-label", "Updated by site");
  await preview.undo();
  assert.deepEqual(article.style.values.get("padding-left"), ["4px", "important"]);
  assert.deepEqual(article.style.values.get("padding-right"), ["12px", "important"]);
  assert.equal(article.style.getPropertyValue("padding-top"), "");
  assert.equal(article.style.getPropertyValue("padding-bottom"), "");
  assert.equal(article.style.getPropertyValue("color"), "purple");
  assert.equal(article.getAttribute("aria-label"), "Updated by site");
  assert.equal(article.hasAttribute("data-added"), false);
});

test("executor restores actual removed and moved nodes with typed state, retaining site-owned moves", async () => {
  const { preview } = fixture();
  const parent = new Element(), other = new Element();
  const input = new Element(), control = new Element(), end = new Element(), inserted = new Element();
  for (const node of [control, input, end]) parent.appendChild(node);
  input.value = "typed";
  await preview.apply(identity, async (context) => {
    context.removeNode(input);
    context.insertNode(other, control);
    context.insertNode(parent, inserted, end);
  });
  other.appendChild(inserted); // The site has taken ownership of the inserted node's position.
  await preview.undo();
  assert.deepEqual(parent.childNodes, [control, input, end]);
  assert.equal(parent.childNodes[1], input);
  assert.equal(input.value, "typed");
  assert.equal(inserted.parentNode, other);
});

test("repeat and reinjection preserve one listener; cleanup deactivates delayed helper writes", async () => {
  const { preview, reinstall, state } = fixture();
  const target = new Element();
  let late, runs = 0, clicks = 0;
  const entry = async (context) => {
    runs++;
    late = () => context.setAttribute(target, "data-click", "yes");
    context.listen(target, "click", () => { clicks++; late(); });
  };
  await preview.apply(identity, entry);
  reinstall();
  state.matches = 0;
  await preview.apply(identity, entry);
  await assert.rejects(() => preview.apply({ ...identity, version: "different" }, entry), /Undo/);
  target.dispatchEvent(new Event("click"));
  assert.equal(target.getAttribute("data-click"), "yes");
  assert.equal(clicks, 1);
  assert.equal(runs, 1);
  await preview.undo();
  late();
  target.dispatchEvent(new Event("click"));
  assert.equal(clicks, 1);
  assert.equal(target.getAttribute("data-click"), null);
  assert.equal(preview.status().version, null);
});

test('Undo cancels an awaited application, reverses earlier writes and disables all late helpers', async () => {
  const { preview } = fixture();
  const article = new Element();
  const held = Promise.withResolvers();
  let clicks = 0;
  const pending = preview.apply({ ...identity, operation_id: 'pending-click' }, async context => {
    context.setStyle(article, 'color', 'yellow');
    context.listen(article, 'click', () => { clicks++; });
    await held.promise;
    context.setStyle(article, 'color', 'red');
    context.setAttribute(article, 'data-late', 'yes');
    context.listen(article, 'click', () => { clicks++; });
  });
  const rejected = assert.rejects(pending, /cancel/i);
  assert.equal((await preview.undo()).version, null);
  assert.equal(article.getAttribute('style'), null);
  held.resolve();
  await rejected;
  await Promise.resolve();
  article.dispatchEvent(new Event('click'));
  assert.equal(article.getAttribute('style'), null);
  assert.equal(article.getAttribute('data-late'), null);
  assert.equal(clicks, 0);
  assert.equal(preview.status().version, null);
});

test('cancellation before dispatch blocks that operation and an old cancellation cannot undo a newer preview', async () => {
  const { preview } = fixture();
  const article=new Element();
  await preview.cancel('old-click');
  await assert.rejects(preview.apply({...identity,operation_id:'old-click'},async context=>context.setStyle(article,'color','red')),/cancel/i);
  await preview.apply({...identity,operation_id:'new-click'},async context=>context.setStyle(article,'color','blue'));
  await preview.cancel('old-click');
  assert.equal(article.style.getPropertyValue('color'),'blue');
  assert.equal(preview.status().version,identity.version);
  await preview.undo();
  assert.equal(article.getAttribute('style'),null);
});

test("a failing initial apply reverses effects and continues past failing cleanup, allowing a retry", async () => {
  const { preview } = fixture();
  const article = new Element();
  let tries = 0, released = 0;
  await assert.rejects(() => preview.apply(identity, async (context) => {
    context.setAttribute(article, "role", "note");
    context.onCleanup(() => { released++; });
    context.onCleanup(async () => { if (++tries === 1) throw new Error("temporary error"); });
    throw new Error("failed preview");
  }), /need cleanup/);
  assert.equal(preview.status().cleanupPending, true);
  assert.equal(article.getAttribute("role"), null);
  assert.equal(released, 1);
  await preview.undo();
  assert.equal(tries, 2);
  assert.equal(released, 1);
  assert.equal(preview.status().version, null);
});

test("execution world rechecks page address and unique selectors before the function starts", async () => {
  const { preview, state } = fixture();
  let called = false;
  const entry = async () => { called = true; };
  await assert.rejects(() => preview.apply({ ...identity, url: location.href + "?changed=1" }, entry), /address changed/);
  for (const matches of [0, 2]) {
    state.matches = matches;
    await assert.rejects(() => preview.apply(identity, entry), /missing or ambiguous/);
  }
  assert.equal(called, false);
  assert.equal(preview.status().version, null);
});

test("Chrome preserves live input and logical/physical CSS declaration order on Undo and rollback", {
  skip: process.env.CHROME_BIN ? false : "Set CHROME_BIN to run the real DOM fixture.",
}, (t) => {
  const profile = mkdtempSync(resolve(tmpdir(), "oz-preview-test-"));
  t.after(() => rmSync(profile, { recursive: true, force: true, maxRetries: 3 }));
  const fixture = resolve(__dirname, "../fixtures/preview-undo.html");
  const run = spawnSync(process.env.CHROME_BIN, ["--headless", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--user-data-dir=" + profile, "--dump-dom", pathToFileURL(fixture).href],
  { encoding: "utf8", timeout: 40_000 });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  const data = /<output id="result">([^<]*)<\/output>/.exec(run.stdout)?.[1];
  assert.ok(data, "Chrome should return the completed fixture measurements");
  const result = JSON.parse(data);
  assert.deepEqual(result.during, ["number", "", "40px"]);
  assert.deepEqual(result.undone, ["text", "Text entered before preview", "20px"]);
  assert.deepEqual(result.rolledBack, result.undone);
  assert.deepEqual(result.edited, ["text", "27", "30px"]);
  assert.equal(result.unrelatedColor, "purple");
});

test("execution accepts a harmless fragment update in the same route", async () => {
  const { preview } = fixture();
  let applied = 0;
  await preview.apply({ ...identity, url: location.href + '#map=8/42/4' }, async () => { applied++; });
  assert.equal(applied, 1);
  await preview.undo();
});

test('generic screen execution retains prepared original nodes across dispatch and asynchronous writes',async()=>{
 const original=new Element();original.isConnected=true;
 const replacement=new Element();replacement.isConnected=true;
 let current=original;
 const world=vm.createContext({location,Node:{DOCUMENT_FRAGMENT_NODE:11},document:{querySelectorAll:()=>[current]}});
 vm.runInContext(source,world);const preview=world.ozPreview;
 assert.equal(preview.prepareBinding('screen-binding',['article']),true);
 current=replacement;original.isConnected=false;
 await assert.rejects(preview.apply({...identity,binding_id:'screen-binding'},async context=>context.setStyle(current,'color','red')),/changed|original/i);
 assert.equal(replacement.style.cssText,'');
 current=original;original.isConnected=true;
 preview.prepareBinding('screen-binding',['article']);
 await assert.rejects(preview.apply({...identity,binding_id:'screen-binding'},async context=>{
   context.setStyle(original,'color','red');await Promise.resolve();
   current=replacement;original.isConnected=false;context.setStyle(current,'color','blue');
 }),/changed|original/i);
 assert.equal(replacement.style.cssText,'');assert.equal(original.style.cssText,'');
 current=original;original.isConnected=true;preview.prepareBinding('screen-binding',['article']);
 await preview.apply({...identity,binding_id:'screen-binding'},async context=>context.setStyle(original,'color','red'));
 assert.equal(original.style.getPropertyValue('color'),'red');await preview.undo();assert.equal(original.style.cssText,'');
});

/** Bind an original container with independently selectable descendants in the execution world. */
function boundFixture() {
  const root = new Element(), child = new Element(), outside = new Element();
  root.isConnected = child.isConnected = outside.isConnected = true;
  root.appendChild(child);
  const selectors = new Map([['article',[root]],['#mw-panel-toc',[root]],['#child',[child]],
    ['.inside',[root,child]],['.mixed',[child,outside]],['.outside',[outside]]]);
  const world = vm.createContext({location, Node:{DOCUMENT_FRAGMENT_NODE:11},
    window:{getComputedStyle:node=>({fontSize:node.style.getPropertyValue('font-size')})},
    document:{querySelector:selector=>selectors.get(selector)?.[0]??null,querySelectorAll:selector=>{
      if(selector==='[')throw new SyntaxError('Invalid selector');return selectors.get(selector)??[];
    }}});
  vm.runInContext(source,world);
  const preview=world.ozPreview;
  preview.prepareBinding('subtree',['article']);
  return {root,child,outside,preview,world,selectors,command:{...identity,binding_id:'subtree'}};
}

test('generic writes accept original descendants and incidental style changes with exact Undo',async()=>{
  const {root,child,preview,command}=boundFixture();
  root.setAttribute('class','layout-changed');root.style.setProperty('padding','40px');
  child.style.setProperty('font-size','16px');
  const original=child.style.cssText;
  await preview.apply(command,async context=>{
    context.setStyle(child,'font-size','28px');await Promise.resolve();
    root.style.setProperty('margin','10px');
    context.setStyle(child,'color','black');
  });
  assert.equal(child.style.getPropertyValue('font-size'),'28px');
  assert.equal(child.style.getPropertyValue('color'),'black');
  await preview.undo();
  assert.equal(child.style.cssText,original);
  assert.equal(root.style.getPropertyValue('margin'),'10px');
});

test('generic subtree authorization rejects outside, replacement and moved-out descendants',async()=>{
  for(const change of ['outside','replacement','moved']){
    const {root,child,outside,preview,command}=boundFixture();
    let target=outside;
    if(change==='replacement'){
      root.removeChild(child);target=new Element();target.isConnected=true;root.appendChild(target);
    }
    if(change==='moved'){outside.appendChild(child);target=child;}
    await assert.rejects(preview.apply(command,async context=>context.setStyle(target,'color','red')),/original selected subtree/);
    assert.equal(target.style.cssText,'');assert.equal(preview.status().version,null);
  }
});

test('generic subtree meaning checks reject changed control semantics and roll back earlier writes',async()=>{
  const {child,preview,command}=boundFixture();
  await assert.rejects(preview.apply(command,async context=>{
    context.setStyle(child,'font-size','28px');
    await Promise.resolve();child.setAttribute('aria-label','Different action');
    context.setStyle(child,'color','black');
  }),/descendant changed/);
  assert.equal(child.style.cssText,'');
  assert.equal(child.getAttribute('aria-label'),'Different action');
});

test('generic async completion refuses a written descendant moved outside after its last helper',async()=>{
  const {child,outside,preview,command}=boundFixture();
  await assert.rejects(preview.apply(command,async context=>{
    context.setStyle(child,'font-size','28px');await Promise.resolve();outside.appendChild(child);
  }),/descendant changed/);
  assert.equal(child.style.cssText,'');assert.equal(child.parentNode,outside);
});

test('an original descendant can be styled between tracked removal and reinsertion',async()=>{
  const {root,child,preview,command}=boundFixture();
  await preview.apply(command,async context=>{
    context.removeNode(child);child.isConnected=false;
    context.setStyle(child,'font-size','28px');
    context.insertNode(root,child);child.isConnected=true;
  });
  assert.equal(child.parentNode,root);assert.equal(child.style.getPropertyValue('font-size'),'28px');
  await preview.undo();assert.equal(child.parentNode,root);assert.equal(child.style.cssText,'');
});

test('the actual generated combined adaptation accepts selector arguments and restores exact styles',async()=>{
  const {root,preview,world,command}=boundFixture();
  root.style.setProperty('font-size','16px');const before=root.style.cssText;
  const entry=vm.runInContext(`(async function applyAdaptation(context) { const root = document.querySelector('#mw-panel-toc'); const size = parseFloat(window.getComputedStyle(root).fontSize); context.setStyle('#mw-panel-toc', 'font-size', (size * 1.5) + 'px'); context.setStyle('#mw-panel-toc', 'color', '#000'); context.setStyle('#mw-panel-toc', 'background-color', '#fff'); })`,world);
  await preview.apply(command,entry);
  assert.equal(root.style.getPropertyValue('font-size'),'24px');
  assert.equal(root.style.getPropertyValue('color'),'#000');
  assert.equal(root.style.getPropertyValue('background-color'),'#fff');
  await preview.undo();assert.equal(root.style.cssText,before);
});

test('selector helpers apply to every original match and remove their listeners on Undo',async()=>{
  const {root,child,preview,command}=boundFixture();let clicks=0;
  await preview.apply(command,async context=>{
    context.setStyle('.inside','color','black');context.setAttribute('.inside','data-preview','yes');
    context.listen('.inside','click',()=>clicks++);
  });
  for(const node of [root,child]){
    assert.equal(node.style.getPropertyValue('color'),'black');assert.equal(node.getAttribute('data-preview'),'yes');
    node.dispatchEvent(new Event('click'));
  }
  assert.equal(clicks,2);await preview.undo();
  for(const node of [root,child]){
    assert.equal(node.style.cssText,'');assert.equal(node.getAttribute('data-preview'),null);node.dispatchEvent(new Event('click'));
  }
  assert.equal(clicks,2);
});

test('selector operations validate all matches before any writes and explain invalid targets',async()=>{
  for(const target of ['.mixed','.outside','missing','[',null,17,{}]){
    const {child,outside,preview,command}=boundFixture();let writes=0;
    child.style.setProperty=()=>{writes++;};outside.style.setProperty=()=>{writes++;};
    await assert.rejects(preview.apply(command,async context=>context.setStyle(target,'color','red')),
      /outside the original|matched no elements|selector is invalid|DOM node or CSS selector/);
    assert.equal(writes,0);
  }
});

test('selector removal and a unique insertion parent preserve original nodes and exact Undo',async()=>{
  const {root,child,preview,command}=boundFixture();
  Object.defineProperty(child,'isConnected',{get(){return Boolean(this.parentNode);}});
  await preview.apply(command,async context=>{
    context.removeNode('#child');context.setStyle(child,'color','black');context.insertNode('article',child);
  });
  assert.equal(child.parentNode,root);assert.equal(child.style.getPropertyValue('color'),'black');
  await preview.undo();assert.equal(child.parentNode,root);assert.equal(child.style.cssText,'');
  const next=boundFixture();
  await assert.rejects(next.preview.apply(next.command,async context=>context.insertNode('.inside',new Element())),/exactly one target parent/);
});
