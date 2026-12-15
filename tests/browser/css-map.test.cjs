// Exercise CSS selection, inspection identity and acquisition with focused browser API mocks.
const test = require("node:test");
const assert = require("node:assert/strict");
const loadWorker = require("./load-worker.cjs");
const { buildCssMap } = require("../../extension/css-map.js");
const { buildDomMap } = require("../../extension/dom-map.js");

// Supply the CSSOM property list, values, priorities and serialized declarations.
function declaration(values = {}, text = null) {
  const entries = Object.entries(values);
  return Object.assign(entries.map(([property]) => property), {
    cssText: text ?? entries.map(([property, value]) => `${property}: ${value};`).join(" "),
    visibility: "visible",
    getPropertyValue: (property) => (values[property] ?? "").replace(/\s*!important$/, ""),
    getPropertyPriority: (property) => values[property]?.endsWith("!important") ? "important" : "",
  });
}

// Create sheet types and grouping rules with the same readable boundary as Chrome.
const style = (selectorText, entries, text) => {
  const properties = declaration(entries, text);
  return { selectorText, style: properties, get cssText() { return `${this.selectorText} { ${this.style.cssText} }`; } };
};
const sheet = (cssRules, href = null) => ({ cssRules, href, media: { mediaText: "" } });
const group = (name, header, cssRules, extra = {}) => ({
  constructor: { name }, cssRules, ...extra, get cssText() {
    return `${header} { ${this.cssRules.map((rule) => rule.cssText).join(" ")} }`;
  },
});
function restricted(href) {
  return { href, media: { mediaText: "" }, get cssRules() { throw new Error("SecurityError"); } };
}

// Build only the light-DOM, selector and layout operations used by these tests.
function fixture(t, acquire) {
  const elements = [];
  const updates = [];
  const view = {
    MutationObserver: class {
      observe() {}
      takeRecords() { return updates.splice(0); }
      disconnect() {}
    },
    CSS: { supports: (query) => query === "(display: grid)" },
    CSSStyleSheet: class {
      replaceSync(text) {
        if (text === "cannot parse") throw new Error("SyntaxError");
        this.cssRules = text.includes("color") ? [style(".shared", { color: "#abc" })] : [];
      }
    },
    getComputedStyle: (element) => element.computed,
    innerWidth: 1000, innerHeight: 700, scrollX: 0, scrollY: 0,
    matchMedia: (query) => ({ matches: query.includes("500px") ? view.innerWidth >= 500 : view.prefersDark }),
    addEventListener() {},
    removeEventListener() {},
  };
  const document = {
    defaultView: view, styleSheets: [], adoptedStyleSheets: [], URL: "https://example.test/page",
    baseURI: "https://example.test/page", hasFocus: () => true, title: "CSS",
    querySelectorAll: (selector) => elements.filter((node) => node.matches(selector)),
    createElement: () => {
      const style = [];
      Object.defineProperty(style, "cssText", { set() { this.length = 0; } });
      style.setProperty = (name) => style.push(...(name === "font" ? ["font-size", "font-family"] : [name]));
      return { style };
    },
  };
  function element(localName, parentElement, id = "", classes = [], attributes = {}) {
    const children = [];
    const allAttributes = { id, ...attributes };
    const node = {
      localName, parentElement, id, children, childNodes: children, style: declaration(), computed: declaration(),
      getRootNode: () => document,
      getBoundingClientRect: () => ({ x: 6, y: 7, width: 100, height: 40 }),
      getAttribute: (name) => allAttributes[name] ?? null,
      matches(selector) {
        return selector.split(",").some((part) => {
          const name = part.trim().replace(/:is\(\*\)/g, "");
          if (name === ":hover") return this.hovered;
          if (name === ":active") return this.active;
          if (name.endsWith(":hover")) return this.hovered && this.matches(name.slice(0, -6));
          if (name.endsWith(":active")) return this.active && this.matches(name.slice(0, -7));
          if (name === ":root") return localName === "html";
          if (name.startsWith("#")) return id === name.slice(1);
          if (name.startsWith(".")) return classes.includes(name.slice(1));
          return localName === name;
        });
      },
      querySelectorAll: () => [],
    };
    parentElement?.children.push(node);
    elements.push(node);
    return node;
  }
  document.documentElement = element("html", null);
  document.body = element("body", document.documentElement);
  const article = element("article", document.body, "first", ["shared"]);
  const aside = element("aside", document.body, "second", ["shared"]);
  document.activeElement = document.body;
  const css = buildCssMap(document, acquire);
  const dom = buildDomMap(document, css.overview);
  t.after(() => { css.dispose(); dom.dispose(); });
  function inspect(node, fields = {}, expectedVersion) {
    return css.inspect({ operation: "inspect_styles", element_id: dom.elementId(node), ...fields }, dom, expectedVersion);
  }
  return { document, view, article, aside, css, dom, inspect };
}

test("CSS selects typography, ordered conditions, layers and transitive root dependencies", async (t) => {
  const { document, article, aside, inspect, dom } = fixture(t);
  const root = style(":root", { "--base": "20px", "--size": "var(/**/ --base)", "--unused": "90px" });
  const inherited = style("body", { "font-family": "system-ui" });
  const selected = style(".shared", { "font-size": "var(--size) !important" });
  const inactive = style(".shared:hover", { "font-size": "30px" });
  const dark = style(".shared", { "font-size": "31px" });
  const irrelevant = style(".shared", { "outline-width": "2px" });
  const imported = sheet([selected, inactive], "https://example.test/imported.css");
  const importRule = {
    type: 3, layerName: "typography", href: "imported.css", styleSheet: imported,
    cssText: '@import "imported.css" layer(typography) supports(display: grid);', supportsText: "display: grid",
  };
  document.styleSheets = [sheet([importRule, root, inherited, irrelevant,
    group("CSSMediaRule", "@media (prefers-color-scheme: dark)", [dark],
      { type: 4, media: { mediaText: "(prefers-color-scheme: dark)" } })])];
  document.adoptedStyleSheets = [sheet([style(".shared", { "font-weight": "600" })])];
  for (const node of [article, aside]) {
    node.computed = declaration({ "font-size": "20px", "font-family": "system-ui", "--size": "20px", "--base": "20px" });
  }
  article.style = declaration({ "font-family": "system-ui", margin: "1rem" });

  const overview = dom.overview();
  const fields = { properties: ["font-size", "font-family", "font-weight"], include_layout: true };
  const [first, second] = await Promise.all([inspect(article, fields), inspect(aside, fields)]);
  const { evidence } = first;
  const find = ({ cssText }) => evidence.rules.find(({ css_text }) => css_text === cssText);
  assert.equal(first.page_version, overview.page_version);
  assert.equal(first.status, "complete");
  assert.equal(evidence.computed["font-size"], "20px");
  assert.equal(evidence.computed["--base"], "20px");
  assert.equal(evidence.computed["--unused"], undefined);
  assert.deepEqual(evidence.elements[0].inline.map(({ property }) => property), ["font-family"]);
  assert.equal(evidence.elements[0].bounds.width, 100);
  assert.equal(evidence.elements[1].bounds.height, 40);
  assert.equal(find(irrelevant), undefined);
  assert.equal(find(selected).declarations[0].important, true);
  assert.deepEqual(find(selected).conditions, [{ text: "@supports display: grid", state: "active" }]);
  assert.match(find(selected).enclosing_rules.join(" "), /@import imported\.css @layer typography/);
  assert.equal(find(dark).condition_state, "inactive");
  assert.deepEqual(evidence.elements[0].inactive_rule_ids, [find(inactive).rule_id, find(dark).rule_id]);
  const rootEvidence = evidence.rules.find(({ selector }) => selector === ":root");
  assert.deepEqual(evidence.dependency_rule_ids, [rootEvidence.rule_id]);
  assert.deepEqual(rootEvidence.declarations.map(({ property }) => property), ["--base", "--size"]);
  assert.equal(rootEvidence.projected, true);
  assert.equal(evidence.stylesheets[1].parent_stylesheet_id, evidence.stylesheets[0].stylesheet_id);
  assert.equal(evidence.stylesheets[2].source_kind, "adopted");
  assert.equal(evidence.rules[0].structural_kind, "layer_order");
  assert.ok(evidence.rules.every(({ source_order }, index, all) => !index || source_order > all[index - 1].source_order));
  assert.equal(new Set(evidence.rules.map(({ rule_id }) => rule_id)).size, evidence.rules.length);
  assert.ok(second.evidence.elements[0].candidate_rule_ids.includes(find(selected).rule_id));
  assert.ok(evidence.elements[1].candidate_rule_ids.includes(find(inherited).rule_id));
  assert.ok((await inspect(aside, { properties: ["color"], rule_ids: [find(inherited).rule_id] }))
    .evidence.rules.some(({ rule_id }) => rule_id === find(inherited).rule_id));
});

test("CSS projects wide declarations and retrieves full source only for an explicit issued rule", async (t) => {
  const { document, article, inspect } = fixture(t);
  const wide = Object.fromEntries(Array.from({ length: 1000 }, (_, index) => [`--unrelated-${index}`, `${index}px`]));
  const root = style(":root", { "--needed": "var(--actual)", "--actual": "19px", ...wide });
  const selected = style(".shared", { "font-size": "var(--needed)", "outline-width": "var(--unsent)", ...wide });
  article.computed = declaration({ "font-size": "19px", "--needed": "19px", "--actual": "19px" });
  article.style = declaration({ "font-family": "system-ui", padding: "var(--unrelated-1)", ...wide });
  document.styleSheets = [sheet([root, selected])];

  const filtered = await inspect(article, { properties: ["font"] });
  const { evidence } = filtered;
  const selectedRule = evidence.rules.find(({ selector }) => selector === ".shared");
  assert.equal(selectedRule.css_text, ".shared { font-size: var(--needed); }");
  assert.equal(selectedRule.projected, true);
  assert.deepEqual(selectedRule.variable_names, ["--needed"]);
  assert.deepEqual(evidence.rules[0].declarations.map(({ property }) => property), ["--needed", "--actual"]);
  assert.deepEqual(evidence.elements[0].inline.map(({ property }) => property), ["font-family"]);
  assert.deepEqual(evidence.computed, { font: "", "--needed": "19px", "--actual": "19px" });
  assert.doesNotMatch(JSON.stringify(filtered), /--unrelated-|--unsent/);

  const replay = await inspect(article, { rule_ids: [selectedRule.rule_id], properties: ["font"] });
  const full = replay.evidence.rules.find(({ rule_id }) => rule_id === selectedRule.rule_id);
  assert.equal(full.projected, undefined);
  assert.equal(full.css_text, selected.cssText);
  assert.ok(full.declarations.length > 1000);
});

test("CSS resolves only issued download refs and reports detached responses and failures", async (t) => {
  let finish;
  let requested;
  let calls = 0;
  const pending = new Promise((resolve) => { finish = resolve; });
  const { document, article, aside, css, dom, inspect } = fixture(t, (version, ids) => {
    calls++;
    requested = { version, ids };
    return pending;
  });
  article.computed = declaration({ color: "rgb(170, 187, 204)" });
  document.styleSheets = [restricted("https://cdn.test/present.css"), restricted("https://other.test/denied.css")];
  const before = dom.overview();
  const one = inspect(article, { properties: ["color"] });
  const two = inspect(aside, { properties: ["color"] });
  assert.equal(calls, 1);
  assert.equal(requested.version, before.page_version);
  assert.equal(css.stylesheetSources(dom.observe(), requested.version, ["forged"]), null);
  assert.equal(css.stylesheetSources(dom.observe(), "another-version", requested.ids), null);
  assert.deepEqual(css.stylesheetSources(dom.observe(), requested.version, requested.ids).map(({ url }) => url),
    ["https://cdn.test/present.css", "https://other.test/denied.css"]);
  finish({ sources: [
    { stylesheet_id: requested.ids[0], text: ".shared { color: #abc; }" },
    { stylesheet_id: requested.ids[1], unavailable_reason: "Existing permission is missing." },
  ] });
  const [first, second] = await Promise.all([one, two]);
  assert.equal(first.status, "partial");
  assert.equal(first.evidence.computed.color, "rgb(170, 187, 204)");
  assert.equal(first.evidence.stylesheets[0].acquisition, "fetched_text");
  assert.match(first.evidence.stylesheets[0].limitations[0], /Imports are not followed/);
  assert.equal(first.evidence.rules[0].condition_state, "unknown");
  assert.equal(first.evidence.unavailable_sources[0].unavailable_reason, "Existing permission is missing.");
  assert.equal(first.evidence.rules[0].rule_id, second.evidence.rules[0].rule_id);
  assert.equal(css.stylesheetSources(dom.observe(), requested.version, requested.ids), null);
});

// Load the actual service worker with fake Chrome and fetch APIs at the acquisition boundary.
function background(getSources, fetch, granted = () => true) {
  let listener;
  const injections = [];
  const worker = {
    URL, TextEncoder, TextDecoder, AbortController, setTimeout, clearTimeout, fetch,
    chrome: {
      runtime: {
        id: "extension", getURL: (path) => `chrome-extension://extension/${path}`,
        onInstalled: { addListener() {} }, onStartup: { addListener() {} }, onConnect: { addListener() {} },
        onMessage: { addListener: (callback) => { listener = callback; } },
      },
      action: { onClicked: { addListener() {} } },
      tabs: { onRemoved: { addListener() {} }, onActivated: { addListener() {} }, onUpdated: { addListener() {} } },
      scripting: { executeScript: (injection) => {
        injections.push(injection);
        return [{ documentId: "chrome-document", result: getSources(injection.args[1]) }];
      } },
      permissions: { contains: ({ origins: [pattern] }) => granted(pattern) },
    },
  };
  loadWorker(worker);
  const sender = { id: "extension", tab: { id: 42 }, frameId: 0, documentId: "chrome-document",
    documentLifecycle: "active", url: "https://site.test/page" };
  function send(stylesheet_ids, senderOverride = {}) {
    const response = Promise.withResolvers();
    const accepted = listener({ type: "acquire_inspection_css", page_version: "version", stylesheet_ids },
      { ...sender, ...senderOverride }, response.resolve);
    return accepted ? response.promise : null;
  }
  return { injections, send };
}

test("CSS background checks sender, current verified refs, origin and existing permission", async () => {
  const ids = Array.from({ length: 3 }, (_, index) => `version:sheet:${index}`);
  const seen = [];
  const { injections, send } = background((refs) => ({
    url: "https://site.test/page", sources: refs.map((stylesheet_id, index) => ({
      stylesheet_id, url: ["https://cdn.test/allowed.css", "https://other.test/denied.css", "http://127.0.0.2:8005/local.css"][index],
    })),
  }), (href, options) => {
    seen.push(href);
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.referrerPolicy, "no-referrer");
    return new Response("body { color: red; }", { headers: { "Content-Type": "text/css" } });
  }, (permission) => permission === "https://cdn.test/*");
  assert.equal(send(ids, { frameId: 1 }), null);
  assert.equal(send(ids, { documentLifecycle: "prerender" }), null);
  assert.equal(send(ids, { id: "unrelated" }), null);
  assert.equal(send(["https://cdn.test/requested-directly.css"]), null);
  assert.equal(injections.length, 0);
  const result = await send(ids);
  assert.equal(injections[0].target.tabId, 42);
  assert.equal(injections[0].target.documentIds[0], "chrome-document");
  assert.equal(injections[0].world, "ISOLATED");
  assert.deepEqual(seen, ["https://cdn.test/allowed.css"]);
  assert.match(result.sources[0].text, /color: red/);
  assert.match(result.sources[1].unavailable_reason, /host permission/);
  assert.match(result.sources[2].unavailable_reason, /protected local origin/);
});
