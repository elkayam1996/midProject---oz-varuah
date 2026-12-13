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

test("CSS keeps pending shorthand variables and marks scoped and nested matches unknown", async (t) => {
  const { document, article, inspect } = fixture(t);
  const fromShorthand = style(".shared", { "font-size": "", "font-family": "" }, "font: var(--font);");
  const nested = group("CSSStyleRule", ".shared", [style("& > strong", { "font-size": "13px" })], {
    selectorText: ".shared", style: declaration({ "font-size": "14px" }),
  });
  const container = group("CSSContainerRule", "@container (width > 100px)", [
    style(".shared", { "font-size": "40px" }),
  ]);
  document.styleSheets = [sheet([
    style(":root", { "--font": "19px system-ui" }), fromShorthand, nested, container,
    style(".shared", { all: "revert-layer" }),
  ])];
  const { evidence, status } = await inspect(article, { properties: ["font-size"] });
  assert.equal(status, "partial");
  assert.ok(evidence.rules.some(({ projected, selector, variable_names }) =>
    projected && selector === ".shared" && variable_names.includes("--font")));
  assert.ok(evidence.rules.some(({ declarations }) => declarations.some(({ property }) => property === "all")));
  assert.equal(evidence.dependency_rule_ids.length, 1);
  const [unresolved] = evidence.unresolved_selector_rule_ids;
  assert.equal(evidence.unresolved_selector_rule_ids.length, 1);
  assert.equal(evidence.rules.find(({ rule_id }) => rule_id === unresolved).selector, "& > strong");
  assert.ok(evidence.elements.length > 1);
  assert.ok(evidence.elements.every(({ candidate_rule_ids }) => !candidate_rule_ids.includes(unresolved)));
  assert.equal(evidence.elements[0].unknown_rule_ids.length, 1);
  assert.equal(evidence.elements[1].unknown_rule_ids.length, 0);
  assert.ok(evidence.limitations.some((summary) => summary.includes("nesting")));
  assert.ok(evidence.limitations.some((summary) => summary.includes("conditions")));
  assert.ok(evidence.limitations.some((summary) => summary.includes("unrelated names")));
  const parent = evidence.rules.find(({ css_text }) => css_text === ".shared { font-size: 14px; }");
  assert.ok(parent?.projected);
  const full = await inspect(article, { rule_ids: [parent.rule_id], properties: ["font-size"] });
  assert.equal(full.evidence.rules.find(({ rule_id }) => rule_id === parent.rule_id).css_text, nested.cssText);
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

test("CSS retains stylesheet-scoped selectors whose match cannot be decided by Element.matches", async (t) => {
  const { document, article, inspect } = fixture(t);
  const scopeHeader = '@scope (.scope-root[data-label="{"])';
  const selector = ":scope > .shared";
  const escapedScope = String.raw`:s\63 ope > .shared`;
  document.styleSheets = [sheet([
    group("CSSScopeRule", scopeHeader, [style(selector, { "font-size": "23px" })]),
    style(escapedScope, { "font-size": "21px" }),
    style('[data-label=":scope"]', { "font-size": "30px" }),
  ])];
  article.computed = declaration({ "font-size": "23px" });
  const { evidence, status } = await inspect(article, { properties: ["font-size"] });
  assert.equal(status, "partial");
  assert.equal(evidence.computed["font-size"], "23px");
  assert.deepEqual(evidence.rules.map((rule) => rule.selector), [selector, escapedScope]);
  assert.deepEqual(evidence.unresolved_selector_rule_ids, evidence.rules.map((rule) => rule.rule_id));
  assert.deepEqual(evidence.rules[0].enclosing_rules, [scopeHeader]);
  assert.deepEqual(evidence.rules[0].conditions, [{ text: scopeHeader, state: "unknown" }]);
  assert.deepEqual(evidence.elements[0].candidate_rule_ids, []);
});

test("CSS samples media and disabled state live while keeping rule references for one Send", async (t) => {
  const { document, article, view, dom, inspect } = fixture(t);
  const rule = style(".shared", { color: "blue" });
  const media = group("CSSMediaRule", "@media (min-width: 500px)", [rule],
    { type: 4, media: { mediaText: "(min-width: 500px)" } });
  const prefersColor = group("CSSMediaRule", "@media (prefers-color-scheme: dark)", [rule],
    { type: 4, media: { mediaText: "(prefers-color-scheme: dark)" } });
  const conditions = sheet([media, prefersColor]);
  const direct = sheet([rule]);
  direct.media.mediaText = "(min-width: 500px)";
  document.styleSheets = [conditions, direct];
  article.computed = declaration({ color: "blue" });
  const overview = dom.startOverview();
  const initial = await inspect(article, { properties: ["color"] }, overview.page_version);
  const initialRule = initial.evidence.rules[0].rule_id;
  assert.equal(initial.evidence.rules[0].condition_state, "active");
  assert.equal((await inspect(article, { cursor: "unissued" })).status, "unavailable");
  view.innerWidth = 300;
  const narrow = await inspect(article, { rule_ids: [initialRule], properties: ["color"] }, initial.page_version);
  assert.equal(narrow.page_version, initial.page_version);
  assert.equal(narrow.evidence.rules[0].rule_id, initialRule);
  assert.equal(narrow.evidence.rules[0].condition_state, "inactive");
  assert.equal(narrow.evidence.stylesheets[1].condition_state, "inactive");
  assert.ok(narrow.evidence.elements[0].inactive_rule_ids.includes(initialRule));
  view.prefersDark = true;
  const dark = await inspect(article);
  assert.equal(dark.page_version, initial.page_version);
  assert.equal(dark.evidence.rules[1].condition_state, "active");
  conditions.disabled = true;
  const disabled = await inspect(article);
  assert.equal(disabled.evidence.rules[1].condition_state, "inactive");
  assert.equal(disabled.evidence.stylesheets[0].condition_state, "inactive");

  rule.style = declaration({ color: "red" });
  article.computed = declaration({ color: "red" });
  const edited = await inspect(article, { properties: ["color"] });
  assert.equal(edited.page_version, initial.page_version);
  assert.equal(edited.evidence.computed.color, "red");
  assert.equal(edited.evidence.rules[0].rule_id, initialRule);
  assert.equal(edited.evidence.rules[0].declarations[0].value, "red");
  const next = dom.startOverview();
  assert.notEqual(next.page_version, initial.page_version);
  assert.equal((await inspect(article, { rule_ids: [initialRule] })).status, "unavailable");
  const refreshed = await inspect(article, {}, next.page_version);
  assert.match(refreshed.evidence.rules[0].css_text, /color: red;/);
});

test("CSS refreshes selectors, conditions and source order without reusing removed references", async (t) => {
  const { document, article, view, dom, inspect } = fixture(t);
  const removed = style(".shared", { color: "red" });
  const edited = style(".shared", { color: "blue", padding: "4px" });
  const media = group("CSSMediaRule", "@media (min-width: 500px)", [edited],
    { type: 4, media: { mediaText: "(min-width: 500px)" } });
  const originalSheet = sheet([removed, media]);
  document.styleSheets = [originalSheet];
  const overview = dom.startOverview();
  const version = overview.page_version;
  const fields = { properties: ["color"] };
  const initial = await inspect(article, fields, version);
  const [removedId, editedId] = initial.evidence.rules.map(({ rule_id }) => rule_id);
  const originalSourceId = overview.stylesheets[0].stylesheet_id;

  const newSheet = sheet([style(".shared", { color: "green" })]);
  document.styleSheets.unshift(newSheet);
  originalSheet.cssRules.unshift(style(".shared", { color: "yellow" }));
  edited.selectorText = "#first";
  media.media.mediaText = "(prefers-color-scheme: dark)";
  view.prefersDark = false;
  const latest = await inspect(article, fields, version);
  assert.equal(latest.page_version, version);
  const [newSource, retainedSource] = dom.overview().stylesheets;
  assert.notEqual(newSource.stylesheet_id, originalSourceId);
  assert.equal(retainedSource.stylesheet_id, originalSourceId);
  const [addedSheetRule, addedRule, retainedRule, updated] = latest.evidence.rules;
  assert.deepEqual(latest.evidence.rules.map(({ declarations }) => declarations[0].value), ["green", "yellow", "red", "blue"]);
  assert.deepEqual(latest.evidence.rules.map(({ source_order }) => source_order), [0, 1, 2, 3]);
  assert.notEqual(addedRule.rule_id, removedId);
  assert.equal(retainedRule.rule_id, removedId);
  assert.equal(updated.rule_id, editedId);
  assert.equal(updated.stylesheet_id, originalSourceId);
  assert.equal(updated.selector, "#first");
  assert.deepEqual(updated.conditions, [{ text: "@media (prefers-color-scheme: dark)", state: "inactive" }]);

  originalSheet.cssRules.splice(1, 1, style(".shared", { color: "red" }));
  document.styleSheets.shift();
  for (const rule_id of [removedId, addedSheetRule.rule_id]) {
    assert.equal((await inspect(article, { rule_ids: [rule_id] }, version)).status, "unavailable");
  }
  assert.deepEqual(dom.overview().stylesheets.map(({ stylesheet_id }) => stylesheet_id), [originalSourceId]);
  const explicit = await inspect(article, { rule_ids: [editedId] }, version);
  assert.equal(explicit.evidence.rules[0].rule_id, editedId);
  assert.equal(explicit.evidence.rules[0].css_text, edited.cssText);
});

test("CSS samples pointer rules live while pointer and window focus leave the observation current", async (t) => {
  const { document, article, dom, inspect } = fixture(t);
  let windowFocused = true;
  document.hasFocus = () => windowFocused;
  document.styleSheets = [sheet([style(".shared:hover", { color: "blue" }), style(".shared:active", { color: "red" })])];
  const fields = { properties: ["color"] };
  const initial = await inspect(article, fields);
  const [hoverRule, activeRule] = initial.evidence.rules.map(({ rule_id }) => rule_id);
  assert.deepEqual(initial.evidence.elements[0].inactive_rule_ids, [hoverRule, activeRule]);

  article.hovered = true;
  const hovered = await inspect(article, fields, initial.page_version);
  assert.equal(hovered.page_version, initial.page_version);
  assert.deepEqual(hovered.evidence.elements[0].inactive_rule_ids, [activeRule]);

  article.active = true;
  const active = await inspect(article, { ...fields, rule_ids: [activeRule] }, initial.page_version);
  assert.equal(active.page_version, initial.page_version);
  assert.deepEqual(active.evidence.elements[0].inactive_rule_ids, []);
  assert.deepEqual(active.evidence.elements[0].candidate_rule_ids, [hoverRule, activeRule]);

  windowFocused = false;
  assert.equal(dom.observe().page_version, initial.page_version);
  document.activeElement = article;
  assert.equal(dom.observe().page_version, initial.page_version);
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

test("CSS acquisition survives page activity and follows the active inspection and target", async (t) => {
  for (const scenario of ["same document", "newer inspection", "removed target"]) {
    await t.test(scenario, async (test) => {
      const { promise, resolve } = Promise.withResolvers();
      const { document, article, view, dom, inspect } = fixture(test, () => promise);
      document.styleSheets = [restricted("https://cdn.test/present.css")];
      const overview = dom.startOverview();
      const reading = inspect(article, {}, overview.page_version);
      view.innerWidth = 300;
      view.scrollY = 25;
      if (scenario === "newer inspection") dom.startOverview();
      if (scenario === "removed target") article.getRootNode = () => article;
      resolve({ sources: [{ stylesheet_id: overview.stylesheets[0].stylesheet_id, text: ".shared { color: #abc; }" }] });
      const result = await reading;
      assert.equal(result.page_version, overview.page_version);
      if (scenario === "same document") {
        assert.equal(result.status, "partial");
        assert.match(result.evidence.rules[0].css_text, /#abc/);
        return;
      }
      assert.equal(result.status, "unavailable");
      assert.equal(result.evidence, null);
      assert.match(result.coverage.unavailable[0].reason, scenario === "newer inspection" ? /newer inspection/ : /unknown or stale/);
    });
  }
});

test("CSS refreshes readable rules after a download and keeps the reply bound to its original source", async (t) => {
  const lookups = [];
  const { document, article, css, dom, inspect } = fixture(t, (version, ids) => {
    const { promise, resolve } = Promise.withResolvers();
    lookups.push({ version, ids, resolve });
    return promise;
  });
  const readable = style(".shared", { "font-size": "16px" });
  const readableSheet = sheet([readable]);
  const url = "https://cdn.test/present.css";
  document.styleSheets = [readableSheet, restricted(url)];
  const version = dom.startOverview().page_version;
  const fields = { properties: ["font-size", "color"] };
  const reading = inspect(article, fields, version);
  const concurrent = inspect(article, fields, version);
  assert.equal(lookups.length, 1);
  const [first] = lookups;

  readable.style = declaration({ "font-size": "32px" });
  article.computed = declaration({ "font-size": "32px" });
  document.styleSheets = [restricted(url), readableSheet];
  const [replacement] = dom.overview().stylesheets;
  assert.notEqual(replacement.stylesheet_id, first.ids[0]);
  assert.deepEqual(css.stylesheetSources(dom.observe(), version, first.ids), [{ stylesheet_id: first.ids[0], url }]);
  assert.equal(css.stylesheetSources(dom.observe(), version, [replacement.stylesheet_id]), null);
  first.resolve({ sources: [{ stylesheet_id: first.ids[0], text: ".shared { color: #abc; }" }] });
  const [result, sameResult] = await Promise.all([reading, concurrent]);
  assert.deepEqual(sameResult, result);
  assert.equal(result.page_version, version);
  assert.equal(result.status, "partial");
  assert.equal(result.evidence.computed["font-size"], "32px");
  assert.equal(result.evidence.rules.length, 1);
  assert.equal(result.evidence.rules[0].declarations[0].value, "32px");
  assert.equal(result.evidence.unavailable_sources[0].stylesheet_id, replacement.stylesheet_id);

  const next = inspect(article, fields, version);
  assert.equal(lookups.length, 2);
  const second = lookups[1];
  assert.deepEqual(second.ids, [replacement.stylesheet_id]);
  second.resolve({ sources: [{ stylesheet_id: second.ids[0], text: ".shared { color: #abc; }" }] });
  const refreshed = await next;
  const rule = refreshed.evidence.rules[0];
  assert.equal(rule.stylesheet_id, replacement.stylesheet_id);
  assert.equal(rule.condition_state, "unknown");
  const explicit = await inspect(article, { rule_ids: [rule.rule_id] }, version);
  assert.match(explicit.evidence.rules[0].css_text, /#abc/);
  assert.equal(lookups.length, 2);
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

test("CSS background returns complete permitted stylesheets beyond the old byte limit", async () => {
  const ids = ["version:sheet:0", "version:sheet:1"];
  const seen = [];
  const css = `/*${"x".repeat(2 * 1024 * 1024)}*/`;
  const { send } = background((refs) => ({
    url: "https://site.test/page", sources: refs.map((stylesheet_id, index) => ({
      stylesheet_id, url: `https://cdn.test/source${index}.css`,
    })),
  }), (href) => {
    seen.push(href);
    return new Response(css, { headers: { "Content-Type": "text/css" } });
  });
  const result = await send(ids);
  assert.deepEqual(seen, ["https://cdn.test/source0.css", "https://cdn.test/source1.css"]);
  assert.equal(result.sources.length, 2);
  assert.ok(result.sources.every(({ text }) => text === css));
});
