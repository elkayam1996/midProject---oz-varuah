// Verify DOM-index behavior with a small mock DOM. The Chrome demo covers platform behavior.
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildDomMap } = require("../../extension/dom-map.js");

// Represent only the element APIs this mock exercises. Selector support is deliberately narrow.
class Element {
  constructor(tag, attributes = {}, children = []) {
    this.localName = tag;
    this.attributes = { ...attributes };
    this.childNodes = children.map((child) => typeof child === "string" ? { nodeType: 3, data: child } : child);
    this.nodeType = 1;
    this.childNodes.forEach((child) => { child.parentElement = this; });
    this.value = attributes.value ?? "";
    this.checked = this.indeterminate = false;
  }

  get children() { return this.childNodes.filter((child) => child.nodeType === 1); }
  get ownerDocument() { return this.parentElement?.ownerDocument ?? this.document; }
  get id() { return this.getAttribute("id") ?? ""; }
  get type() { return this.getAttribute("type") ?? "text"; }
  get autocomplete() { return this.getAttribute("autocomplete") ?? ""; }
  get hidden() { return this.hasAttribute("hidden"); }
  get open() { return this.hasAttribute("open"); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
  removeAttribute(name) { delete this.attributes[name]; }
  setAttribute(name, value) { this.attributes[name] = value; }
  toggleAttribute(name, enabled) { if (enabled) this.setAttribute(name, ""); else this.removeAttribute(name); }
  getRootNode() { return this.parentElement ? this.parentElement.getRootNode() : this.document; }

  // Match the tag, ID, simple attributes, and comma lists used in these checks.
  matches(selector) {
    return selector.split(",").some((part) => {
      const name = part.trim();
      if (name === "*") return true;
      if (name.startsWith("#")) return this.id === name.slice(1);
      if (name.startsWith(":")) return name === ":hover" && this.hovered;
      if (name.endsWith(":hover")) return this.hovered && this.matches(name.slice(0, -6));
      const attribute = /^([a-z]*)\[([\w-]+)(?:(~=|=)'([^']*)'( i)?)?\](.*)$/.exec(name);
      if (!attribute) return this.localName === name;
      const [, tag, key, operator, expected, , remainder] = attribute;
      const actual = this.getAttribute(key);
      if (remainder || (tag && tag !== this.localName) || actual === null) return false;
      return operator === "~=" ? actual.split(/\s+/).includes(expected)
        : operator === "=" ? actual === expected : true;
    });
  }

  // Visit descendants. Inert template content is reachable only through .content.
  querySelectorAll(selector) {
    return this.children.flatMap((child) => [
      ...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector),
    ]);
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }

  contains(element) { return element === this || this.querySelectorAll("*").includes(element); }

  closest(selector) {
    return this.matches(selector) ? this : this.parentElement?.closest(selector) ?? null;
  }

  // Copy markup without carrying live state forward, as an inert import does for this mock.
  clone() {
    const clone = new Element(this.localName, this.attributes, this.childNodes.map((child) =>
      child.nodeType === 1 ? child.clone() : child.data));
    if (this.content) clone.content = this.content.clone();
    return clone;
  }

  get outerHTML() {
    const attributes = Object.entries(this.attributes).map(([name, value]) => ` ${name}="${value}"`).join("");
    const inner = (this.content?.childNodes ?? this.childNodes).map((child) =>
      child.nodeType === 1 ? child.outerHTML : child.data).join("");
    return `<${this.localName}${attributes}>${inner}</${this.localName}>`;
  }
}

const element = (tag, attributes, ...children) => new Element(tag, attributes, children);

function template(...children) {
  const node = element("template");
  node.content = element("fragment", {}, ...children);
  return node;
}

// Supply explicit observation records, viewport state, and computed styles.
function fixture(t) {
  const unnamed = element("button", { id: "unnamed", onclick: "return false" });
  const labeled = element("button", { id: "labeled", "aria-labelledby": "hidden-label" });
  const hidden = element("span", { id: "hidden-label", hidden: "" }, "Hidden name");
  const protectedInput = element("input", { type: "password", value: "PASSWORD_ATTRIBUTE" });
  protectedInput.value = "PASSWORD_LIVE";
  const file = element("input", { type: "file", value: "FILE_ATTRIBUTE" });
  file.value = "FILE_LIVE";
  const inertInput = element("input", { type: "password", value: "TEMPLATE_PASSWORD" });
  const innerTemplate = template(inertInput, element("input", { type: "file", value: "TEMPLATE_FILE" }));
  const regular = element("input", { value: "before" });
  const fallback = element("div", { id: "fallback" }, element("h3", {}, "Fallback group"), regular);
  const collapsed = element("details", {}, element("summary", {}, "More"), element("input"));
  const article = element("article", { id: "article" }, element("h1", {}, "Test article"),
    unnamed, labeled, hidden, protectedInput, file, template(innerTemplate),
    element("script", {}, "keepInlineScript()"), fallback, collapsed);
  const shadow = element("div");
  shadow.shadowRoot = {};
  const second = element("div", { id: "second" }, element("p", {}, "Nonsemantic region"), element("iframe"), shadow);
  const body = element("body", {}, article, second);
  const html = element("html", {}, element("head"), body);
  const records = [];
  const watched = new Set();
  let deliver;
  const document = {
    documentElement: html, body, title: "Fixture document", URL: "https://example.test/", styleSheets: [], activeElement: body,
    implementation: { createHTMLDocument: () => ({ importNode: (node) => node.clone() }) },
    hasFocus: () => true,
    getElementById: (id) => document.querySelectorAll("*").find((node) => node.id === id),
    querySelectorAll: (selector) => [
      ...(html.matches(selector) ? [html] : []), ...html.querySelectorAll(selector),
    ],
    // Binding tests use text-node identity; native Chrome tests verify actual rendered geometry.
    createTreeWalker(root) {
      const text = (node) => node.childNodes.flatMap(child => child.nodeType === 3 ? [child] : text(child));
      const nodes = text(root);
      let next = 0;
      return { nextNode: () => nodes[next++] ?? null };
    },
    createRange() {
      let node;
      return { selectNodeContents: value => { node = value; },
        getClientRects: () => node.parentElement.closest('[hidden]') ? [] : [{ width: 10, height: 10 }] };
    },
    defaultView: {
      HTMLElement: Element,
      NodeFilter: { SHOW_TEXT: 4 },
      MutationObserver: class {
        constructor(callback) { deliver = () => callback(records.splice(0)); }
        observe(root) { watched.add(root); }
        disconnect() { watched.clear(); }
        takeRecords() { return records.splice(0); }
      },
      innerWidth: 1024, innerHeight: 768, scrollX: 0, scrollY: 0,
      getComputedStyle: (node, pseudo) => ({
        visibility: "visible",
        display: node.display,
        contentVisibility: node.contentVisibility,
        content: pseudo === "::before" ? node.generatedContent : pseudo === "::marker" ? node.markerContent : null,
      }),
    },
  };
  html.document = document;
  const index = buildDomMap(document);
  t.after(() => index.dispose());
  return {
    index, document, article, body, unnamed, fallback, second, regular, protectedInput,
    inertInput, innerTemplate, watched, records, deliver: () => deliver(),
  };
}

function target(index, selector) {
  return index.inspect({ operation: "resolve_target", selector }).evidence.element_ids[0];
}

// Expand one sibling group and reuse it to find a region by its live reference.
function children(index, parent_id) {
  let cursor = null;
  const regions = [];
  do {
    const page = index.inspect({ operation: "list_regions", parent_id, cursor });
    regions.push(...page.evidence.regions);
    cursor = page.next_cursor;
  } while (cursor);
  return regions;
}

function bodyRegion(index) {
  const root = index.overview().regions[0];
  return children(index, root.region_id).find((region) => region.tag === "body");
}

function articleRegion(index) {
  const id = target(index, "#article");
  return children(index, bodyRegion(index).region_id).find((region) => region.element_id === id);
}

test("hover changes selector matches without replacing the inspection ID", (t) => {
  const { index, article, unnamed } = fixture(t);
  const hover = { operation: "resolve_target", selector: "button:hover" };
  const button = { operation: "resolve_target", selector: "button" };
  const initial = index.inspect(hover);
  assert.deepEqual(initial.evidence.element_ids, []);
  assert.equal(index.inspect(button).page_version, initial.page_version);

  article.hovered = true;
  assert.equal(index.observe().page_version, initial.page_version);
  unnamed.hovered = true;
  const matching = index.inspect(hover);
  assert.equal(matching.page_version, initial.page_version);
  assert.deepEqual(matching.evidence.element_ids, [index.elementId(unnamed)]);
  assert.equal(index.inspect(button).page_version, matching.page_version);
  unnamed.hovered = false;
  const clearedMatch = index.inspect(hover);
  assert.equal(clearedMatch.page_version, matching.page_version);
  assert.deepEqual(clearedMatch.evidence.element_ids, []);

  const fresh = index.startOverview();
  assert.notEqual(fresh.page_version, clearedMatch.page_version);
  unnamed.hovered = true;
  assert.equal(index.observe().page_version, fresh.page_version);
});

test("mock selector results preserve each match's owner", (t) => {
  const { index, article, second } = fixture(t);
  const articleOwner = articleRegion(index).region_id;
  const secondOwner = children(index, bodyRegion(index).region_id)
    .find((region) => region.element_id === index.elementId(second)).region_id;
  const headingId = index.elementId(article.querySelectorAll("h1")[0]);
  const paragraphId = index.elementId(second.querySelectorAll("p")[0]);

  const mixed = index.inspect({ operation: "resolve_target", selector: "h1, p" });
  assert.deepEqual(mixed.evidence.element_ids, [headingId, paragraphId]);
  assert.deepEqual(mixed.evidence.owner_region_ids, { [headingId]: articleOwner, [paragraphId]: secondOwner });
  assert.deepEqual(mixed.evidence.ancestor_element_ids, {
    [headingId]: [article, article.parentElement, article.parentElement.parentElement].map(node => index.elementId(node)),
    [paragraphId]: [second, second.parentElement, second.parentElement.parentElement].map(node => index.elementId(node)),
  });
  assert.deepEqual(mixed.coverage.covered, [articleOwner, secondOwner]);

  const empty = index.inspect({ operation: "resolve_target", selector: "#nonexistent" });
  assert.equal(empty.page_version, mixed.page_version);
  assert.deepEqual(empty.evidence.element_ids, []);
  assert.deepEqual(empty.evidence.owner_region_ids, {});
  assert.deepEqual(empty.coverage.covered, []);
});

test("compact examples prefer the naming heading, search field, and focused named control", (t) => {
  const { index, document, body, records } = fixture(t);
  const filter = element("button", {}, "Filter");
  const field = element("input", { type: "search", "aria-label": "Search Wikipedia", value: "PRIVATE_QUERY" });
  const heading = element("h2", { id: "search-heading" }, "Search options");
  addChildren(body, records, element("search", { "aria-labelledby": "search-heading" },
    element("h2", {}, "Earlier heading"),
    element("button", {}, "Search"), element("div", {}, heading, field),
    filter, element("button", { hidden: "" }, "Hidden")));
  const overview = () => index.overview().regions.find((region) => region.tag === "search");
  const search = overview();
  assert.equal(search.headings.length, 1);
  assert.equal(search.controls.length, 1);
  const owner = index.inspect({ operation: "resolve_target", selector: "input[type='search']" }).evidence.owner_region_ids;
  const headingOwner = index.inspect({ operation: "resolve_target", selector: "#search-heading" }).evidence.owner_region_ids;
  assert.deepEqual(search.headings[0], {
    element_id: index.elementId(heading), label: "Search options", role: "heading", hidden: false,
    owner_region_id: headingOwner[index.elementId(heading)],
  });
  assert.equal(search.controls[0].element_id, index.elementId(field));
  assert.equal(search.controls[0].role, "searchbox");
  assert.equal(search.controls[0].label, "Search Wikipedia");
  assert.equal(search.controls[0].owner_region_id, owner[index.elementId(field)]);
  assert.doesNotMatch(JSON.stringify(search), /PRIVATE_QUERY/);

  document.activeElement = filter;
  assert.equal(overview().controls[0].element_id, index.elementId(filter));
  assert.equal(overview().controls[0].label, "Filter");

  heading.setAttribute("hidden", "");
  assert.equal(overview().headings[0].element_id, index.elementId(heading));
  assert.equal(overview().headings[0].hidden, true);
});

test("role lookup reads all matching live nodes with normalized exact names and real owners", (t) => {
  const { index, article, second, records } = fixture(t);
  const shadowName = element("button", { id: "unknown-name" });
  shadowName.generatedContent = '"Open  menu"';
  addChildren(article, records,
    element("button", { id: "native-match" }, "Open  menu"),
    element("button", { hidden: "" }, "Open menu"),
    element("button", { inert: "" }, "Open menu"),
    element("button", {}, "Open menu settings"),
    element("a", { href: "/" }, "Open menu"),
    shadowName);
  addChildren(second, records,
    element("button", { id: "aria-match", "aria-labelledby": "name-for-lookup" }, "Ignored text"),
    element("span", { id: "name-for-lookup", hidden: "" }, "Open menu"),
    element("div", { id: "custom-match", role: "button", "aria-label": "Open menu" }));

  const operation = { operation: "find_by_role", role: "Button", name: "  open   MENU " };
  const found = index.inspect(operation);
  const selector = index.inspect({ operation: "resolve_target", selector: "#native-match, #aria-match, #custom-match" });
  assert.deepEqual(found.evidence.element_ids, selector.evidence.element_ids);
  assert.deepEqual(found.evidence.owner_region_ids, selector.evidence.owner_region_ids);
  assert.deepEqual(found.coverage.covered, selector.coverage.covered);
  assert.equal(found.evidence.element_ids.length, 3);
  assert.ok(found.coverage.unavailable.some((gap) => /Accessible names/.test(gap.reason)));

  const empty = index.inspect({ ...operation, role: "link", name: "missing" });
  assert.deepEqual(empty.evidence.element_ids, []);
  assert.deepEqual(empty.evidence.owner_region_ids, {});
  assert.throws(() => index.inspect({ operation: "find_by_role", role: "button" }), /Invalid fields/);
});

test("name lookup handles inline text, SVG icons and placeholders without exposing form values", (t) => {
  const { index, body, records } = fixture(t);
  function icon(attributes, child) {
    const node = element("svg", attributes, child);
    node.namespaceURI = "http://www.w3.org/2000/svg";
    return node;
  }
  const privateValue = element("input", { type: "text", role: "button", value: "PRIVATE_FIELD_VALUE" });
  const split = element("button", {}, element("span", {}, "Sub"), element("span", {}, "mit"));
  const broken = element("button", {}, "Open", element("br"), "menu");
  const decorative = element("button", {}, icon({}, element("path", { d: "M0 0" })), "Search inventory");
  const labeledIcon = element("button", {}, icon({ "aria-label": "Open file" }, element("use", { href: "#icon" })));
  const placeholder = element("input", { type: "search", placeholder: "Find nearby", value: "PRIVATE_QUERY" });
  addChildren(body, records, element("footer", {}, privateValue, split, broken, decorative, labeledIcon, placeholder));
  const overview = index.overview();
  const footer = overview.regions.find((region) => region.tag === "footer");
  assert.equal(footer.controls[0].element_id, index.elementId(split));
  assert.equal(footer.controls[0].label, "Submit");
  assert.doesNotMatch(JSON.stringify(overview), /PRIVATE_FIELD_VALUE|PRIVATE_QUERY/);

  for (const [role, name, node] of [
    ["button", "Submit", split],
    ["button", "Open menu", broken],
    ["button", "Search inventory", decorative],
    ["button", "Open file", labeledIcon],
    ["searchbox", "Find nearby", placeholder],
  ]) {
    const found = index.inspect({ operation: "find_by_role", role, name });
    assert.deepEqual(found.evidence.element_ids, [index.elementId(node)]);
  }
  const sensitive = index.inspect({ operation: "find_by_role", role: "button", name: "PRIVATE_FIELD_VALUE" });
  assert.deepEqual(sensitive.evidence.element_ids, []);
});

test("mock DOM keeps unchanged IDs and reports replaced element and region refs as stale", (t) => {
  const { index, article, body, unnamed, records } = fixture(t);
  const original = index.overview();
  const region = articleRegion(index);
  const first = target(index, "#unnamed");
  assert.equal(target(index, "#unnamed"), first);
  assert.equal(articleRegion(index).region_id, region.region_id);

  const replacement = article.clone();
  body.childNodes[0] = replacement;
  article.parentElement = null;
  replacement.parentElement = body;
  records.push({ type: "childList", target: body, addedNodes: [replacement] });
  assert.equal(unnamed.getRootNode(), undefined);
  assert.notEqual(target(index, "#unnamed"), first);
  assert.notEqual(articleRegion(index).region_id, region.region_id);
  assert.equal(index.overview().page_version, original.page_version);
  for (const request of [
    { operation: "lookup_relationships", element_id: first },
    { operation: "inspect_html", region_id: region.region_id },
  ]) {
    const stale = index.inspect(request);
    assert.equal(stale.status, "unavailable");
    assert.match(stale.coverage.unavailable[0].reason, /stale/);
  }
});

test("mock DOM keeps unnamed controls, collapsed state and a hidden referenced label", (t) => {
  const { index } = fixture(t);
  const region = articleRegion(index);
  const unnamed = region.controls.find((control) => control.element_id === target(index, "#unnamed"));
  assert.equal(unnamed.label, null);
  const labeled = region.controls.find((control) => control.element_id === target(index, "#labeled"));
  assert.equal(labeled.label, "Hidden name");
  const { evidence } = index.inspect({ operation: "lookup_relationships", element_id: labeled.element_id });
  assert.deepEqual(evidence.relationships.find((relation) => relation.kind === "label"), {
    kind: "label", element_id: labeled.label_ids[0], hidden: true, label: "Hidden name",
  });
  const first = index.inspect({ operation: "list_regions", parent_id: region.region_id });
  const next = index.inspect({ operation: "list_regions", parent_id: region.region_id, cursor: first.next_cursor });
  const details = next.evidence.regions[0];
  assert.equal(details.controls.find((control) => control.tag === "details").expanded, false);
  assert.equal(details.controls.find((control) => control.tag === "input").hidden, true);
});

test("mock DOM pages nonsemantic regions without dropping pending branches", (t) => {
  const { index } = fixture(t);
  const overview = index.overview();
  const root = overview.regions[0];
  const top = bodyRegion(index);
  const article = articleRegion(index);
  const div = children(index, top.region_id).find((region) => region.element_id === target(index, "#second"));
  assert.ok(overview.regions.some((region) => region.tag === "article"));
  assert.equal(root.label, "Fixture document");
  assert.deepEqual(root.controls, []);
  assert.ok(overview.coverage.pending.includes(root.region_id));
  assert.equal(top.child_region_count, 2);

  const request = { operation: "list_regions", parent_id: article.region_id };
  const first = index.inspect(request);
  const next = index.inspect({ ...request, cursor: first.next_cursor });
  assert.equal(first.status, "partial");
  assert.equal(first.evidence.regions[0].label, "Fallback group");
  assert.ok(first.coverage.pending.includes(article.region_id));
  assert.deepEqual(next.coverage.pending, []);
  assert.equal(next.next_cursor, null);
  assert.equal(article.child_region_count, first.coverage.covered.length + next.coverage.covered.length);
  const selected = index.inspect({ operation: "inspect_html", region_id: div.region_id });
  assert.match(selected.evidence.html, /Nonsemantic region/);
  assert.ok(selected.coverage.unavailable.some((item) => /Frame/.test(item.reason)));
  assert.equal(selected.coverage.unavailable.filter((item) => /Shadow trees/.test(item.reason)).length, 2);
});

test("mock DOM strips protected attribute and live values without changing scripts or handlers", (t) => {
  const { index, protectedInput, inertInput, innerTemplate, watched, records } = fixture(t);
  const region = articleRegion(index);
  const initialVersion = index.overview().page_version;
  assert.ok(watched.has(innerTemplate.content));
  for (const input of [protectedInput, inertInput]) {
    input.setAttribute("type", "text");
    records.push({ type: "attributes", attributeName: "type", oldValue: "password", target: input });
  }
  const result = index.inspect({ operation: "inspect_html", region_id: region.region_id });
  assert.equal(result.page_version, initialVersion);
  assert.equal(result.status, "partial");
  assert.ok(result.coverage.covered.includes(region.region_id));
  assert.doesNotMatch(JSON.stringify(result), /PASSWORD_|FILE_|TEMPLATE_/);
  assert.doesNotMatch(JSON.stringify(index.overview()), /PASSWORD_|FILE_|TEMPLATE_/);
  assert.match(result.evidence.html, /<script>keepInlineScript\(\)<\/script>/);
  assert.match(result.evidence.html, /onclick="return false"/);
  assert.equal(protectedInput.value, "PASSWORD_LIVE");
  assert.equal(inertInput.getAttribute("value"), "TEMPLATE_PASSWORD");
});

test("viewport, scroll, focus, control values and in-page edits keep one inspection ID", (t) => {
  const { index, document, article, regular, unnamed, records } = fixture(t);
  const legacy = index.current();
  const original = index.startOverview();
  assert.equal(legacy.documentId, original.document_id);
  const region_id = articleRegion(index).region_id;
  const request = { operation: "list_regions", parent_id: region_id };
  const first = index.inspect(request);
  document.activeElement = unnamed;
  document.defaultView.innerWidth = 900;
  document.defaultView.scrollX = 12;
  document.defaultView.scrollY = 50;
  const subsequent = index.overview();
  assert.equal(subsequent.page_version, original.page_version);
  assert.equal(subsequent.viewport.width, 900);
  assert.equal(subsequent.viewport.scroll_x, 12);
  assert.equal(subsequent.viewport.scroll_y, 50);
  assert.equal(subsequent.focused_element_id, target(index, "#unnamed"));
  assert.equal(index.current().pageVersion, legacy.pageVersion);
  assert.ok(index.inspect({ ...request, cursor: first.next_cursor }).evidence);

  regular.value = "after";
  assert.equal(index.observe().page_version, original.page_version);
  assert.match(index.copyMarkup(article).outerHTML, /value="after"/);
  article.setAttribute("title", "Current tooltip");
  records.push({ type: "attributes", target: article, attributeName: "title" });
  const live = index.inspect({ operation: "inspect_html", region_id });
  assert.equal(live.page_version, original.page_version);
  assert.match(live.evidence.html, /title="Current tooltip"/);
  assert.notEqual(index.current().pageVersion, legacy.pageVersion);

  assert.notEqual(index.startOverview().page_version, original.page_version);
  assert.match(index.inspect({ ...request, cursor: first.next_cursor }).coverage.unavailable[0].reason, /stale/);
});

test("mock DOM validates the inspection boundary and reports missing CSS evidence", (t) => {
  const { index } = fixture(t);
  assert.throws(() => index.inspect({ operation: "execute", script: "alert(0)" }), /Unknown/);
  assert.throws(() => index.inspect({ operation: "resolve_target", selector: "#article", extra: true }), /Invalid/);
  assert.throws(() => index.inspect({ operation: "inspect_styles", element_id: "some", properties: [null] }), /Invalid/);
  const result = index.inspect({ operation: "inspect_styles", element_id: target(index, "#article") });
  assert.equal(result.status, "unavailable");
  assert.match(result.coverage.unavailable[0].reason, /CSS inspection is unavailable/);
  assert.equal(result.evidence, null);
});

test("mock delivery watches a newly inserted template before the next inspection", (t) => {
  const { index, article, records, watched, deliver } = fixture(t);
  const input = element("input", { type: "password", value: "NEW_TEMPLATE_SECRET" });
  const inner = template(input);
  const added = template(inner);
  article.childNodes.push(added);
  added.parentElement = article;
  records.push({ type: "childList", target: article, addedNodes: [added] });
  deliver();
  assert.ok(watched.has(inner.content));
  // No observation call occurs before type changes. Discovery has already recorded sensitivity.
  input.setAttribute("type", "text");
  assert.doesNotMatch(index.copyMarkup(article).outerHTML, /NEW_TEMPLATE_SECRET/);
  const region_id = articleRegion(index).region_id;
  assert.doesNotMatch(index.inspect({ operation: "inspect_html", region_id }).evidence.html, /NEW_TEMPLATE_SECRET/);
});

test("mock selective retrieval preserves source values while the legacy copy captures live controls", (t) => {
  const { index, article, regular } = fixture(t);
  regular.value = "current live";
  const region_id = articleRegion(index).region_id;
  const selected = index.inspect({ operation: "inspect_html", region_id }).evidence.html;
  assert.match(selected, /value="before"/);
  assert.doesNotMatch(selected, /current live/);
  assert.match(index.copyMarkup(article).outerHTML, /value="current live"/);
});

test("mock wide light DOM keeps overview compact and pages text-only custom groups", (t) => {
  const { index, body, records } = fixture(t);
  const added = Array.from({ length: 300 }, (_, position) =>
    element(position % 2 ? "div" : "site-card", { id: `card-${position}` }, `Card ${position}`));
  body.childNodes.push(...added);
  for (const node of added) node.parentElement = body;
  records.push({ type: "childList", target: body, addedNodes: added });

  const overview = index.overview();
  const representatives = overview.regions.filter((region) => region.region_kind === "inferred");
  assert.equal(representatives.length, 1);
  assert.equal(representatives[0].label, "Fallback group");
  assert.ok(overview.next_cursor);
  const secondPage = index.overview(overview.next_cursor);
  assert.equal(secondPage.regions.filter((region) => region.region_kind === "inferred").length, 1);
  assert.doesNotMatch(JSON.stringify(overview), /Card 299/);
  const parent_id = bodyRegion(index).region_id;
  const summaries = children(index, parent_id);
  assert.equal(summaries.length, body.children.length);
  assert.equal(summaries[2].label, "Card 0");
  const last = summaries.at(-1);
  assert.equal(last.label, "Card 299");
  assert.match(index.inspect({ operation: "inspect_html", region_id: last.region_id }).evidence.html, />Card 299</);
});

// Insert source nodes through the same mutation records the mock observer delivers.
function addChildren(parent, records, ...nodes) {
  parent.childNodes.push(...nodes);
  for (const node of nodes) node.parentElement = parent;
  records.push({ type: "childList", target: parent, addedNodes: nodes });
}

test("mock overview promotes authored landmarks and a meaningful group inside generic wrappers", (t) => {
  const { index, body, records } = fixture(t);
  const group = element("fixture-panel", {}, element("h2", {}, "Account settings"));
  const main = element("div", { role: "main" }, element("header", {}, element("h1", {}, "Main heading")));
  const wrapper = element("div", {}, element("div", {}, group, main));
  // Leave the app wrappers as this document's only body content.
  body.childNodes.forEach((node) => { node.parentElement = null; });
  body.childNodes = [];
  addChildren(body, records, wrapper);
  const overview = index.overview();
  const landmark = overview.regions.find((region) => region.authored_role === "main");
  assert.equal(landmark.label, "Main heading");
  assert.equal(landmark.region_kind, "semantic");
  const inferred = overview.regions.find((region) => region.region_kind === "inferred");
  assert.equal(inferred.label, "Account settings");
  assert.equal(inferred.tag, "fixture-panel");
  const expansion = index.inspect({ operation: "list_regions", parent_id: landmark.region_id });
  assert.equal(expansion.evidence.regions[0].tag, "header");
  const rootBranch = index.inspect({ operation: "list_regions", parent_id: overview.regions[0].region_id });
  assert.ok(rootBranch.coverage.pending.includes(rootBranch.evidence.regions[0].region_id));
  index.overview(overview.next_cursor);
  body.setAttribute("class", "changed");
  records.push({ type: "attributes", target: body, attributeName: "class" });
  assert.equal(index.overview(overview.next_cursor).page_version, overview.page_version);
  index.startOverview();
  assert.throws(() => index.overview(overview.next_cursor), /stale/);
});

test("mock shadow detection does not pass foreign nodes to Chrome and tolerates API rejection", (t) => {
  const { index, document, body, records } = fixture(t);
  class HtmlElement extends Element {}
  document.defaultView.HTMLElement = HtmlElement;
  const html = new HtmlElement("div", { id: "html-host" }, ["HTML host"]);
  const svg = element("svg", { id: "foreign-svg" }, element("circle"));
  svg.namespaceURI = "http://www.w3.org/2000/svg";
  addChildren(body, records, html, svg);
  const originalChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
  const calls = [];
  Object.defineProperty(globalThis, "chrome", { configurable: true, value: { dom: {
    openOrClosedShadowRoot(node) {
      calls.push(node);
      throw new TypeError("Mock browser rejects a host");
    },
  } } });
  t.after(() => {
    if (originalChrome) Object.defineProperty(globalThis, "chrome", originalChrome);
    else delete globalThis.chrome;
  });
  assert.ok(index.overview().regions.length);
  assert.deepEqual(calls, [html]);
  assert.ok(target(index, "#foreign-svg"));
});

test("mock detached template edits preserve active versions and protected input history", (t) => {
  const { index, article, records, deliver, watched } = fixture(t);
  const input = element("input", { type: "password", value: "DETACHED_SECRET" });
  const added = template(template(input));
  addChildren(article, records, added);
  deliver();
  assert.ok(watched.has(added.content));
  article.childNodes.pop();
  added.parentElement = null;
  records.push({ type: "childList", target: article, addedNodes: [] });
  const active = index.current().pageVersion;
  input.setAttribute("type", "text");
  records.push({ type: "attributes", attributeName: "type", oldValue: "password", target: input });
  deliver();
  assert.equal(index.current().pageVersion, active);
  addChildren(article, records, added);
  const region_id = articleRegion(index).region_id;
  assert.doesNotMatch(index.inspect({ operation: "inspect_html", region_id }).evidence.html, /DETACHED_SECRET/);
});

test("mock name evidence supports safe label precedence and preserves unknowns", (t) => {
  const { index, article, regular, records } = fixture(t);
  const generated = element("button", { id: "generated" });
  generated.generatedContent = '"Generated"';
  const first = element("span", { id: "first" }, "First");
  const second = element("span", { id: "second-name" }, "Second");
  const associated = element("label", {}, "Native label");
  regular.setAttribute("id", "native");
  regular.labels = [associated];
  addChildren(article, records, generated, first, second, associated,
    element("button", { id: "alt" }, element("img", { alt: "Save image" })),
    element("button", { id: "precedence", "aria-label": "Loses", "aria-labelledby": "second-name first" }, "Other"),
    element("input", { id: "submit", type: "submit" }),
    element("button", { id: "hidden-control", hidden: "" }, "Hidden button"),
    element("button", { id: "combined", "aria-labelledby": "unsafe-label" }),
    element("span", { id: "unsafe-label" }, "Text and ", element("input", { type: "password", value: "SECRET_NAME" })));

  const lookup = (selector, optIn = true) => index.inspect({ operation: "lookup_relationships",
    element_id: target(index, selector), include_accessible_name: optIn }).evidence;
  const name = (selector) => lookup(selector).accessible_name;
  const named = (value) => ({ status: "named", value });
  assert.deepEqual(name("#alt"), named("Save image"));
  assert.deepEqual(name("#unnamed"), { status: "unnamed" });
  assert.deepEqual(name("#labeled"), named("Hidden name"));
  assert.deepEqual(name("#precedence"), named("Second First"));
  assert.deepEqual(name("#native"), named("Native label"));
  for (const selector of ["#generated", "#submit", "#hidden-control", "#combined"]) {
    assert.equal(name(selector).status, "unknown");
    assert.ok(name(selector).reason);
  }
  assert.equal(lookup("#labeled", false).accessible_name, undefined);
  assert.doesNotMatch(JSON.stringify(lookup("#combined")), /SECRET_NAME/);
});

test("mock name evidence leaves CSS-hidden subtree names unknown and recognizes hidden references", (t) => {
  const { index, article, records } = fixture(t);
  const hidden = element("span", { id: "css-label" }, "CSS-hidden text");
  hidden.contentVisibility = "hidden";
  const nested = element("span", {}, "Nested CSS-hidden text");
  nested.contentVisibility = "hidden";
  const reference = element("span", { id: "css-visible-ref" }, "Visible referenced text", nested);
  const displayNone = element("span", {}, "Excluded text");
  displayNone.display = "none";
  displayNone.contentVisibility = "hidden";
  const hiddenTarget = element("button", { id: "css-target" }, "Hidden target");
  hiddenTarget.contentVisibility = "hidden";
  const listItem = element("span", {}, "Ordinary text");
  listItem.display = "inline list-item";
  listItem.markerContent = '"Authored marker"';
  addChildren(article, records,
    element("button", { id: "visible-name" }, "Visible text", hidden),
    element("button", { id: "name-from-css-hidden", "aria-labelledby": "css-label" }, "Fallback"),
    reference, element("button", { id: "name-from-visible-ref", "aria-labelledby": "css-visible-ref" }),
    element("button", { id: "name-with-display-none" }, "Visible text", displayNone),
    hiddenTarget,
    element("button", { id: "marker-button" }, listItem));
  const name = (selector) => index.inspect({
    operation: "lookup_relationships", element_id: target(index, selector), include_accessible_name: true,
  }).evidence.accessible_name;
  assert.equal(name("#visible-name").status, "unknown");
  assert.equal(name("#name-from-visible-ref").status, "unknown");
  assert.deepEqual(name("#name-with-display-none"), { status: "named", value: "Visible text" });
  assert.deepEqual(name("#name-from-css-hidden"), { status: "named", value: "CSS-hidden text" });
  assert.equal(name("#css-target").status, "unknown");
  assert.equal(name("#marker-button").status, "unknown");
});
