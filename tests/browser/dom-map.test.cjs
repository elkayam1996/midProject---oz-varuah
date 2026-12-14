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

// Insert source nodes through the same mutation records the mock observer delivers.
function addChildren(parent, records, ...nodes) {
  parent.childNodes.push(...nodes);
  for (const node of nodes) node.parentElement = parent;
  records.push({ type: "childList", target: parent, addedNodes: nodes });
}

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
