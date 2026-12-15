// Index the top document and provide read-only, versioned DOM evidence.
(() => {
  if (globalThis.ozDomMap) return;

  const controls = "input, textarea, select, details, dialog";
  const controlRoles = "[role~='button'], [role~='checkbox'], [role~='combobox'], [role~='listbox'], [role~='radio'], [role~='slider'], [role~='spinbutton'], [role~='switch'], [role~='textbox']";
  const controlSelector = `${controls}, button, ${controlRoles}, a[href], summary, [contenteditable]:not([contenteditable='false'])`;
  const headings = "h1, h2, h3, h4, h5, h6, [role~='heading']";
  const roleCandidates = `${headings}, [role], a[href], area[href], button, input, option, select, textarea`;
  const textInputTypes = new Set(["search", "email", "tel", "text", "url", "password"]);
  const inputRoles = new Map([
    ["button", "button"], ["image", "button"], ["reset", "button"], ["submit", "button"],
    ["checkbox", "checkbox"], ["radio", "radio"], ["range", "slider"], ["number", "spinbutton"],
    ["search", "searchbox"], ["email", "textbox"], ["tel", "textbox"], ["text", "textbox"], ["url", "textbox"],
  ]);
  const exampleControlRoles = new Set([
    "button", "checkbox", "combobox", "link", "listbox", "radio", "searchbox", "slider", "spinbutton", "switch", "textbox",
  ]);
  const contentNameRoles = new Set([
    "button", "cell", "checkbox", "columnheader", "gridcell", "heading", "link", "menuitem", "menuitemcheckbox",
    "menuitemradio", "option", "radio", "row", "rowheader", "switch", "tab", "tooltip", "treeitem",
  ]);
  const authoredRoles = new Set([
    ...exampleControlRoles, ...contentNameRoles,
    "alert", "alertdialog", "application", "article", "banner", "blockquote", "caption", "code", "complementary",
    "contentinfo", "definition", "deletion", "dialog", "directory", "document", "emphasis", "feed", "figure",
    "form", "generic", "graphics-document", "graphics-object", "graphics-symbol", "grid", "group", "img", "insertion",
    "list", "listitem", "log", "main", "marquee", "math", "menu", "menubar", "meter", "navigation", "none",
    "note", "paragraph", "presentation", "progressbar", "radiogroup", "region", "rowgroup", "scrollbar", "search",
    "separator", "status", "strong", "subscript", "superscript", "table", "tablist", "tabpanel", "term", "time",
    "timer", "toolbar", "tree", "treegrid",
  ]);
  const unnamedRoles = new Set([
    "caption", "code", "deletion", "emphasis", "generic", "insertion", "none", "paragraph", "presentation",
    "strong", "subscript", "superscript",
  ]);
  const svgGeometry = new Set(["circle", "ellipse", "g", "line", "path", "polygon", "polyline", "rect"]);
  const semanticTags = new Set(["article", "aside", "details", "dialog", "fieldset", "footer", "form", "header",
    "main", "nav", "search", "section"]);
  const landmarkRoles = new Set(["banner", "complementary", "contentinfo", "form", "main", "navigation", "region", "search"]);
  const frames = "iframe, frame";
  const styleGap = "CSS inspection is unavailable until the CSS map is implemented.";
  const shadowGap = "Shadow trees are outside this light-DOM map. Boundary detection depends on available browser APIs.";
  const specs = new Map([
    ["list_regions", { optional: ["parent_id"] }],
    ["inspect_html", { required: ["region_id"] }],
    ["lookup_relationships", { required: ["element_id"], flag: "include_accessible_name" }],
    ["resolve_target", { required: ["selector"] }],
    ["find_by_role", { required: ["role", "name"] }],
    ["inspect_styles", { required: ["element_id"], lists: ["properties", "rule_ids"], flag: "include_layout" }],
  ]);

  /** Return a UUID in secure and ordinary HTTP documents. */
  function documentUuid() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  /** Accept only the fields and types defined for one inspection operation. */
  function validateRequest(request) {
    const spec = specs.get(request?.operation);
    if (!spec || typeof request !== "object" || Array.isArray(request) || !Object.hasOwn(request, "operation")) {
      throw new TypeError("Unknown inspection operation.");
    }
    const { required = [], optional = [], lists = [], flag } = spec;
    const fields = new Set(["operation", "cursor", flag, ...required, ...optional, ...lists]);
    const nonempty = (value) => typeof value === "string" && /\S/.test(value);
    if (required.some((key) => !Object.hasOwn(request, key) || !nonempty(request[key])) || Object.keys(request).some((key) => {
      if (!fields.has(key)) return true;
      if (key === "operation") return false;
      if (key === flag) return typeof request[key] !== "boolean";
      if (lists.includes(key)) {
        return !Array.isArray(request[key]) || !Array.from(request[key]).every(nonempty);
      }
      return !nonempty(request[key]) && !(!required.includes(key) && request[key] === null);
    })) throw new TypeError("Invalid fields for the requested inspection.");
  }

  /** Return readable CSS rules, or null for sheets restricted by Chrome. */
  function cssRules(sheet) {
    try {
      return sheet ? Array.from(sheet.cssRules) : null;
    } catch {
      return null;
    }
  }

  /** Return visible/hidden evidence using browser styles and light-DOM ancestors. */
  function isHidden(element, view, includeContentVisibility = true) {
    if (element.type === "hidden" && element.localName === "input") return true;
    const visibility = view.getComputedStyle(element).visibility;
    let child;
    for (let node = element; node; node = node.parentElement) {
      if (node.localName === "details" && !node.open && child
        && child !== Array.from(node.children).find((candidate) => candidate.localName === "summary")) return true;
      const style = view.getComputedStyle(node);
      if (node.hidden === true || node.getAttribute("aria-hidden") === "true"
        || style.display === "none" || (includeContentVisibility && style.contentVisibility === "hidden")) return true;
      child = node;
    }
    return visibility === "hidden" || visibility === "collapse";
  }

  /** Return a compact label from DOM text. Input values and script text are excluded. */
  function labelText(node) {
    if (!node || ["style", "script", "template", "input", "textarea", "select"].includes(node.localName)) return "";
    const text = Array.from(node.childNodes, (child) => child.nodeType === 3 ? child.data
      : child.nodeType === 1 ? labelText(child) : "").join(" ");
    return text.replace(/\s+/g, " ").trim();
  }

  /** List the elements named by an ID-reference attribute, including hidden labels. */
  function referencedElements(element, attribute) {
    const ids = element.getAttribute(attribute)?.trim().split(/\s+/) ?? [];
    return ids.map((id) => element.ownerDocument.getElementById(id)).filter(Boolean);
  }

  /** Return label elements used in the map and relationship inspection. */
  function labels(element) {
    return [...new Set([...referencedElements(element, "aria-labelledby"), ...Array.from(element.labels ?? [])])];
  }

  /** Return a descriptive DOM label even if its source is visually hidden. */
  function descriptiveLabel(element, includeText = false) {
    const referenced = labels(element).map(labelText).filter(Boolean).join(" ");
    return referenced || element.getAttribute("aria-label")?.trim()
      || (includeText ? labelText(element) : "") || null;
  }

  /** Map authored roles and common native headings and controls in the light DOM. */
  function semanticRole(element) {
    const authored = element.getAttribute("role")?.toLowerCase().trim().split(/\s+/)
      .find((role) => authoredRoles.has(role));
    if (authored) return authored;
    const tag = element.localName;
    if (/^h[1-6]$/.test(tag)) return "heading";
    if (tag === "a" || tag === "area") return element.hasAttribute("href") ? "link" : null;
    if (tag === "input") {
      if (textInputTypes.has(element.type) && element.type !== "password" && element.list) {
        return "combobox";
      }
      return inputRoles.get(element.type) ?? null;
    }
    if (tag === "select") return element.multiple || element.size > 1 ? "listbox" : "combobox";
    if (tag === "textarea") return "textbox";
    if (tag === "button" || tag === "option") return tag;
    return null;
  }

  /** Create one document index. IDs persist for connected nodes; results contain plain data. */
  function buildDomMap(document, describeStylesheets = null) {
    const view = document.defaultView;
    const documentId = documentUuid();
    const shadowId = `${documentId}:shadow`;
    const sensitiveInputs = new WeakSet();
    const elementRefs = new WeakMap();
    const elementsByRef = new Map();
    const sheetRefs = new WeakMap();
    const textBindings = new Map();
    const focusBindings = new Map();
    let structure;
    let disposed = false;
    let id = 0;
    let revision = 0;
    let inspection = 0;
    const watchedRoots = new WeakSet();
    const fragmentHosts = new WeakMap();
    const observer = new view.MutationObserver(recordChanges);
    const observationOptions = {
      attributes: true, attributeOldValue: true, characterData: true, childList: true, subtree: true,
    };
    observeTemplates(document);

    /** Observe the document and each known inert template fragment at discovery. */
    function observeTemplates(root) {
      if (!watchedRoots.has(root)) {
        observer.observe(root, observationOptions);
        watchedRoots.add(root);
      }
      discoverTemplates(root);
    }

    /** Register new fragments and remember protected inputs when they first become observable. */
    function discoverTemplates(node) {
      if (!node.querySelectorAll) return;
      if (node.localName === "input") isSensitive(node);
      for (const input of node.querySelectorAll("input")) isSensitive(input);
      if (node.localName === "template") observeTemplate(node);
      for (const template of node.querySelectorAll("template")) observeTemplate(template);
    }

    /** Keep the host chain so detached template edits do not invalidate the local index. */
    function observeTemplate(template) {
      if (!template.content) return;
      fragmentHosts.set(template.content, template);
      observeTemplates(template.content);
    }

    /** Check whether a mutation belongs to the active document or one of its templates. */
    function isActive(node) {
      let root = node.getRootNode();
      while (root && fragmentHosts.has(root)) root = fragmentHosts.get(root).getRootNode();
      return root === document;
    }

    /** Invalidate structure on active DOM edits and retain protection history across detachments. */
    function recordChanges(records) {
      if (records.some((record) => isActive(record.target))) {
        revision++;
        structure = undefined;
      }
      for (const record of records) {
        if (record.type === "childList") {
          // A fragment's changes before this delivery cannot be recovered from document records.
          for (const added of record.addedNodes) discoverTemplates(added);
        }
        if (record.target.localName === "input" &&
          ((record.attributeName === "type" && /^(password|file)$/i.test(record.oldValue ?? ""))
            || (record.attributeName === "autocomplete" && passwordAutocomplete(record.oldValue)))) {
          sensitiveInputs.add(record.target);
        }
      }
    }

    /** Report whether an autocomplete attribute identifies a password input. */
    function passwordAutocomplete(value) {
      return /(?:^|\s)(?:current|new)-password(?:\s|$)/i.test(value ?? "");
    }

    /** Identify a sensitive input before reading or copying its value. */
    function isSensitive(input) {
      const sensitive = sensitiveInputs.has(input) || ["password", "file"].includes(input.type)
        || passwordAutocomplete(input.autocomplete);
      if (sensitive) sensitiveInputs.add(input);
      return sensitive;
    }

    /** Read live control state without accessing protected values. */
    function liveValue(control) {
      switch (control.localName) {
        case "input":
          return [isSensitive(control) ? null : control.value, control.checked, control.indeterminate];
        case "textarea":
          return control.value;
        case "select":
          return Array.from(control.options, (option) => option.selected);
        default:
          return control.open;
      }
    }

    /** Return a stable opaque reference for an element. */
    function elementId(element) {
      if (!elementRefs.has(element)) {
        const reference = `${documentId}:e${++id}`;
        elementRefs.set(element, reference);
        elementsByRef.set(reference, new WeakRef(element));
      }
      return elementRefs.get(element);
    }

    /** Resolve an issued reference only while its original node is in this document. */
    function liveElement(reference) {
      const element = elementsByRef.get(reference)?.deref();
      return element?.getRootNode() === document ? element : null;
    }

    /** Return an element-backed ID for a region, distinct from its element ID. */
    function regionId(element) {
      return `${elementId(element)}:region`;
    }

    /** Record the layout and visual viewport in CSS pixels. */
    function viewport() {
      const visual = view.visualViewport;
      return {
        width: view.innerWidth, height: view.innerHeight,
        scroll_x: view.scrollX, scroll_y: view.scrollY,
        visual_width: visual?.width ?? view.innerWidth, visual_height: visual?.height ?? view.innerHeight,
        visual_offset_x: visual?.offsetLeft ?? 0, visual_offset_y: visual?.offsetTop ?? 0,
        visual_scale: visual?.scale ?? 1,
      };
    }

    /** Read the document identity and its local DOM index revision. */
    function current() {
      if (disposed) throw new Error("The DOM index has been disposed.");
      recordChanges(observer.takeRecords());
      return { documentId, pageVersion: `${documentId}:${revision}`, url: document.URL };
    }

    /** Return the inspection identity shared by all messages from one Send. */
    function observe() {
      if (disposed) throw new Error("The DOM index has been disposed.");
      return { document_id: documentId, page_version: `${documentId}:inspection:${inspection}` };
    }

    /** Write current control state into inert markup, preserving scripts and handlers. */
    function copyControl(original, copy) {
      const value = liveValue(original);
      switch (original.localName) {
        case "input": {
          if (value[0] === null) {
            copy.removeAttribute("value");
            break;
          }
          const checkable = original.type === "checkbox" || original.type === "radio";
          if (value[0] !== (copy.getAttribute("value") ?? (checkable ? "on" : ""))) {
            copy.setAttribute("value", value[0]);
          }
          if (checkable) copy.toggleAttribute("checked", value[1]);
          if (value[2]) copy.setAttribute("data-oz-indeterminate", "true");
          break;
        }
        case "textarea":
          copy.textContent = value;
          break;
        case "select":
          Array.from(copy.options).forEach((option, index) => option.toggleAttribute("selected", value[index]));
          if (original.selectedIndex === -1) copy.setAttribute("data-oz-selected-index", "-1");
          break;
        default:
          copy.toggleAttribute("open", value);
      }
    }

    /** Match copied inputs to original nodes and recursively redact template contents. */
    function redactMarkup(original, copy) {
      if (original.localName === "input" && isSensitive(original)) copy.removeAttribute("value");
      const copiedInputs = copy.querySelectorAll("input");
      original.querySelectorAll("input").forEach((input, index) => {
        if (isSensitive(input)) copiedInputs[index].removeAttribute("value");
      });
      if (original.localName === "template" && original.content) redactMarkup(original.content, copy.content);
      const copiedTemplates = copy.querySelectorAll("template");
      original.querySelectorAll("template").forEach((template, index) => {
        if (template.content) redactMarkup(template.content, copiedTemplates[index].content);
      });
    }

    /** Copy source markup without changing control state, apart from protected-value removal. */
    function copySource(root, redactValues = false) {
      const clone = document.implementation.createHTMLDocument("").importNode(root, true);
      redactMarkup(root, clone);
      if (redactValues) {
        const fields = [clone, ...clone.querySelectorAll("input,textarea,select,[contenteditable],iframe,frame")];
        for (const field of fields) {
          if (field.matches("input")) field.removeAttribute("value");
          if (field.matches("textarea,select,[contenteditable]:not([contenteditable='false'])")) field.textContent = "";
          if (field.matches("iframe,frame")) field.removeAttribute("srcdoc");
        }
      }
      return clone;
    }

    /** Add live controls to a source copy for the legacy full-page capture. */
    function copyMarkup(root) {
      const clone = copySource(root);
      if (root.matches(controls)) copyControl(root, clone);
      const copiedControls = clone.querySelectorAll(controls);
      root.querySelectorAll(controls).forEach((control, index) => copyControl(control, copiedControls[index]));
      return clone;
    }

    /** Recognize structural groups with child elements or direct text, including custom elements. */
    function fallbackRegion(element) {
      const { localName: tag } = element;
      const container = ["div", "li", "ul", "ol", "table", "dl"].includes(tag)
        || tag.includes("-") || (element.parentElement === document.body
          && !element.matches(`${controlSelector}, ${headings}, script, style, template`));
      return container && (element.children.length > 0 || Array.from(element.childNodes).some((child) =>
        child.nodeType === 3 && /\S/.test(child.data)));
    }

    /** Read the first authored role token and classify a region without claiming its browser role. */
    function landmarkRole(element) {
      const role = element.getAttribute("role")?.trim().split(/\s+/)[0];
      return landmarkRoles.has(role) ? role : null;
    }

    /** Discover shadow boundaries when supported, keeping their content outside inspection. */
    function hasShadow(element) {
      if (element.shadowRoot) return true;
      const HTMLElement = view.HTMLElement;
      if (!HTMLElement || !(element instanceof HTMLElement)) return false;
      try {
        return Boolean(globalThis.chrome?.dom?.openOrClosedShadowRoot?.(element));
      } catch {
        // Browser versions and isolated contexts can reject otherwise valid hosts.
        return false;
      }
    }

    /** Index semantic boundaries and fallback containers, assigning elements to their nearest region. */
    function mapRegions() {
      recordChanges(observer.takeRecords());
      if (structure) return structure;
      const entries = new Map();
      const roots = [];
      const owners = new WeakMap();
      const gaps = [];
      const categories = new Map();
      const first = document.documentElement;
      const stack = first ? [{ element: first, inherited: null }] : [];
      while (stack.length) {
        const { element, inherited } = stack.pop();
        let region = inherited;
        const role = landmarkRole(element);
        const authored = Boolean(role || semanticTags.has(element.localName));
        if (!region || element === document.body || authored || fallbackRegion(element)) {
          const reference = regionId(element);
          const siblings = inherited?.children ?? roots;
          region = {
            id: reference, element, parent: inherited, offset: siblings.length, authored, role,
            children: [], headings: [], controls: [], count: 0, gaps: [],
          };
          siblings.push(region);
          entries.set(reference, region);
        }
        owners.set(element, region);
        region.count++;
        if (element.matches(headings)) region.headings.push(element);
        if (element.matches(controlSelector)) region.controls.push(element);
        if (element.matches(frames) || hasShadow(element)) {
          const gap = {
            region_id: `${elementId(element)}:boundary`,
            reason: element.matches(frames) ? "Frame contents are outside this top-document map." : shadowGap,
            element,
          };
          gaps.push(gap);
          region.gaps.push(gap);
        }
        for (let index = element.children.length - 1; index >= 0; index--) {
          stack.push({ element: element.children[index], inherited: region });
        }
      }
      for (const region of entries.values()) {
        const { element } = region;
        if (!region.parent || element === document.body) continue;
        const key = region.authored ? region.role ?? element.localName : "inferred";
        const choices = categories.get(key) ?? [];
        choices.push(region);
        categories.set(key, choices);
      }
      const inferred = categories.get("inferred");
      if (inferred) inferred.sort((left, right) => Number(hasLocalContext(right)) - Number(hasLocalContext(left)));
      structure = { entries, roots, owners, gaps, categories };
      return structure;
    }

    /** Prefer inferred groups with a local heading, control or text over wrapper-only groups. */
    function hasLocalContext({ element, headings, controls }) {
      return Boolean(headings.length || controls.length || Array.from(element.childNodes).some((child) =>
        child.nodeType === 3 && /\S/.test(child.data)));
    }

    /** Describe a named example and preserve the node's actual owner across nested regions. */
    function namedExample(element, region, owners, role, includeHidden = false) {
      const name = accessibleName(element, role, includeHidden);
      if (name.status !== "named") return null;
      const owner = owners.get(element);
      return {
        element_id: elementId(element), role, label: name.value,
        ...(owner && owner !== region ? { owner_region_id: owner.id } : {}),
      };
    }

    /** Pick a naming heading first, then the first visible named heading in document order. */
    function overviewHeadings(region, owners) {
      const { element } = region;
      // Document wrappers only contribute their own headings to avoid repeating child region examples.
      const local = !region.parent || element === document.body ? region.headings : element.querySelectorAll(headings);
      const namingElements = new Set(referencedElements(element, "aria-labelledby"));
      const candidates = new Set([...namingElements, ...local]);
      for (const heading of candidates) {
        if (semanticRole(heading) !== "heading") continue;
        const hidden = isHidden(heading, view) || Boolean(heading.closest("[inert]"));
        const example = namedExample(heading, region, owners, "heading", hidden && namingElements.has(heading));
        if (example) return [{ ...example, hidden }];
      }
      return [];
    }

    /** Pick a named focused control, a search field, or a control in document order. */
    function overviewControls(region, owners) {
      const { element } = region;
      const searchRegion = region.role === "search" || element.localName === "search";
      const documentWrapper = !region.parent || element === document.body;
      const focused = document.activeElement;
      const focusedRole = focused ? semanticRole(focused) : null;
      if (exampleControlRoles.has(focusedRole)
        && (documentWrapper ? owners.get(focused) === region : element.contains(focused))) {
        const example = namedExample(focused, region, owners, focusedRole);
        if (example) return [{ ...controlSummary(focused), ...example }];
      }
      const candidates = documentWrapper ? region.controls : [
        ...(element.matches(roleCandidates) ? [element] : []),
        ...element.querySelectorAll(roleCandidates),
      ];
      let first;
      let searchField;
      for (const control of candidates) {
        const role = semanticRole(control);
        if (!exampleControlRoles.has(role)) continue;
        const example = namedExample(control, region, owners, role);
        if (!example) continue;
        const summary = { ...controlSummary(control), ...example };
        if (!searchRegion || role === "searchbox" || (role === "combobox" && control.type === "search")) return [summary];
        if (["textbox", "combobox"].includes(role)) searchField ??= summary;
        first ??= summary;
      }
      const selected = searchField ?? first;
      return selected ? [selected] : [];
    }

    /** Summarize a region with either named overview examples or all locally owned headings and controls. */
    function summarize(region, compact = false, owners) {
      const { element } = region;
      const headingSummaries = compact ? overviewHeadings(region, owners) : region.headings.map((heading) => ({
        element_id: elementId(heading),
        label: descriptiveLabel(heading, true),
        hidden: isHidden(heading, view),
      }));
      return {
        region_id: region.id,
        element_id: elementId(element),
        parent_id: region.parent?.id ?? null,
        tag: element.localName,
        label: descriptiveLabel(element) ?? (element === document.documentElement ? document.title?.trim() || null
          : descriptiveHeading(region) ?? (fallbackRegion(element) && !element.children.length ? labelText(element) || null : null)),
        region_kind: !region.parent || element === document.body ? "document" : region.authored ? "semantic" : "inferred",
        authored_role: region.role,
        control_count: region.controls.length,
        hidden: isHidden(element, view),
        element_count: region.count,
        child_region_count: region.children.length,
        headings: headingSummaries,
        controls: compact ? overviewControls(region, owners) : region.controls.map(controlSummary),
      };
    }

    /** Look for a descriptive heading locally and through headers or structural wrappers. */
    function descriptiveHeading(region, visibleOnly = false) {
      const groups = [region];
      for (const group of groups) {
        for (const heading of group.headings) {
          if (visibleOnly && isHidden(heading, view)) continue;
          const label = descriptiveLabel(heading, true);
          if (label) return label;
        }
        for (const child of group.children) {
          if (!child.authored || child.element.localName === "header") groups.push(child);
        }
      }
      return null;
    }

    /** Return descriptive control state with no raw value fields. */
    function controlSummary(control) {
      const { localName: tag } = control;
      const label = descriptiveLabel(control, ["a", "button", "summary"].includes(tag) || control.hasAttribute("role"));
      const ariaExpanded = control.getAttribute("aria-expanded");
      return {
        element_id: elementId(control), tag, label, hidden: isHidden(control, view),
        control_type: tag === "input" ? control.type : control.getAttribute("role")?.trim() || null,
        label_ids: labels(control).map(elementId),
        disabled: control.matches(":disabled") || control.getAttribute("aria-disabled") === "true",
        checked: control.matches(":checked") || control.getAttribute("aria-checked") === "true",
        expanded: ["details", "dialog"].includes(tag) ? control.open
          : ariaExpanded === "true" ? true : ariaExpanded === "false" ? false : null,
      };
    }

    /** Summarize source existence without claiming declaration coverage. */
    function stylesheets() {
      const sources = Array.from(document.querySelectorAll("style, link[rel~='stylesheet' i]"), (element) => ({
        stylesheet_id: `${elementId(element)}:sheet`,
        source_kind: element.localName === "link" ? "external" : "inline",
        url: element.localName === "link" ? element.href || null : null,
        unavailable_reason: styleGap,
      }));
      for (const sheet of document.adoptedStyleSheets ?? []) {
        if (!sheetRefs.has(sheet)) sheetRefs.set(sheet, `${documentId}:sheet${++id}`);
        sources.push({
          stylesheet_id: sheetRefs.get(sheet), source_kind: "adopted", unavailable_reason: styleGap,
        });
      }
      return sources;
    }

    /** Report inaccessible boundaries within the requested DOM scope. */
    function gapsIn(root, localRegion) {
      const unknown = { region_id: shadowId, reason: shadowGap };
      const gaps = (localRegion?.gaps ?? mapRegions().gaps)
        .filter(({ element }) => localRegion || !root || root.contains(element))
        .map(({ region_id, reason }) => ({ region_id, reason }));
      return [unknown, ...gaps];
    }

    /** List one branch entry and bind any next sibling cursor to this observation. */
    function listPage(siblings, parent, cursor, version) {
      if (!siblings.length && cursor == null) return { regions: [], coverage: coverage(), next_cursor: null };
      const prefix = `${version}|`;
      const entry = cursor == null ? siblings[0]
        : cursor.startsWith(prefix) && mapRegions().entries.get(cursor.slice(prefix.length));
      if (!entry || entry.parent !== parent || (cursor != null && entry.offset === 0)) return null;
      const next = siblings[entry.offset + 1];
      return {
        regions: [summarize(entry)],
        coverage: coverage(entry.children.length ? [] : [entry.id],
          [...(entry.children.length ? [entry.id] : []), ...(next && parent ? [parent.id] : [])], gapsIn(entry.element, entry)),
        next_cursor: next ? `${version}|${next.id}` : null,
      };
    }

    /** Shape the coverage partition shared by overview and inspection. */
    function coverage(covered = [], pending = [], unavailable = []) {
      return { covered, pending, unavailable };
    }

    /** Build a short, unambiguous selector for the observed element, using a local ID when possible. */
    function candidateSelector(element) {
      const escape = view.CSS.escape;
      const parts = [];
      for (let item = element; item?.parentElement && parts.length < 12; item = item.parentElement) {
        const id = item.id && `#${escape(item.id)}`;
        const siblings = [...item.parentElement.children].filter((sibling) => sibling.localName === item.localName);
        const tag = escape(item.localName);
        const step = siblings.length === 1 ? tag : `${tag}:nth-of-type(${siblings.indexOf(item) + 1})`;
        const selector = [id || step, ...parts].join(" > ");
        if (selector.length > 500) return null;
        const matches = document.querySelectorAll(selector);
        if (matches.length === 1 && matches[0] === element) return selector;
        parts.unshift(step);
      }
      return null;
    }

    /** Rank observed words only; the Agent remains responsible for interpreting the request. */
    function relevance(query, label) {
      const words = value => new Set(String(value ?? "").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []);
      const requested = words(query);
      for (const word of ["the", "this", "that", "with", "from", "into", "please", "take", "make", "text", "page", "larger", "first", "under", "below", "want", "can", "you", "and", "for", "put", "me", "to", "in", "of", "on"]) requested.delete(word);
      const observed = words(label);
      return [...requested].filter(word => observed.has(word)).length;
    }

    /** Read nearby section names without using input values or hidden descendant text. */
    function candidateContext(element) {
      const parts = [];
      for (let node = element.parentElement, depth = 0; node && depth < 6; node = node.parentElement, depth++) {
        const explicit = descriptiveLabel(node);
        if (explicit) parts.push(explicit);
        const heading = [...node.children].find(child => child.matches(headings) && !isHidden(child, view));
        if (heading) parts.push(safeNameText(heading, false, true) ?? "");
      }
      return parts.join(" ").slice(0, 600);
    }

    /** Rank visible headings and likely summaries, and surface a full text selection as a local hint. */
    function textCandidates(query = "") {
      if (!view.CSS?.escape) return [];
      const excluded = "nav, aside, footer, form, button, [role='navigation'], [inert], [contenteditable]";
      const summaries = "p, [class*='subtitle' i], [class*='summary' i], [class*='sub-title' i]";
      const candidates = [];
      for (const item of document.querySelectorAll(`${headings}, ${summaries}`)) {
        if (item.closest(excluded) || isHidden(item, view)) continue;
        const { top, width, height } = item.getBoundingClientRect();
        if (width < 16 || height < 10 || top > view.innerHeight * 3) continue;
        const kind = item.matches(headings) ? "heading" : "summary";
        const label = (item.innerText || "").replace(/\s+/g, " ").trim();
        if (label.length < (kind === "heading" ? 4 : 24) || item.querySelector("input, textarea, select, button")) continue;
        candidates.push({ item, label, kind, top, score: parseFloat(view.getComputedStyle(item).fontSize) });
        if (candidates.length === (query ? 400 : 80)) break;
      }
      const prominent = candidates.filter(({ kind }) => kind === "heading")
        .sort((left, right) => relevance(query, right.label + " " + candidateContext(right.item))
          - relevance(query, left.label + " " + candidateContext(left.item))
          || (right.item.localName === "h1") - (left.item.localName === "h1")
          || right.score - left.score || left.top - right.top).slice(0, 5);
      // Cards can put their sentence in an unlabelled div. Inspect only the nearest
      // small heading container, never infer a sentence from the heading's own label.
      for (const heading of prominent) {
        for (let owner = heading.item.parentElement, depth = 0; owner && depth < 4; owner = owner.parentElement, depth++) {
          if (owner.querySelectorAll(headings).length !== 1) break;
          const leaves = owner.querySelectorAll("p, div, span");
          if (leaves.length > 80) break;
          const adjacent = [...leaves].filter(item => !item.children.length && !heading.item.contains(item)
            && (heading.item.compareDocumentPosition(item) & 4) && !item.closest(excluded)
            && !isHidden(item, view)).flatMap(item => {
            const { top, width, height } = item.getBoundingClientRect();
            const label = (item.innerText || "").replace(/\s+/g, " ").trim();
            return width >= 16 && height >= 10 && top <= view.innerHeight * 3 && label.length >= 24
              ? [{ item, label, kind: "summary", top, score: parseFloat(view.getComputedStyle(item).fontSize) }] : [];
          });
          if (adjacent.length) {
            candidates.push(...adjacent.slice(0, 4));
            break;
          }
        }
      }
      const lead = prominent[0];
      const nearby = candidates.filter(({ kind }) => kind === "summary").sort((left, right) => {
        if (!lead) return left.top - right.top;
        const container = lead.item.closest("a[href], article");
        return Number(Boolean(container?.contains(right.item))) - Number(Boolean(container?.contains(left.item)))
          || Math.abs(left.top - lead.top) - Math.abs(right.top - lead.top);
      }).slice(0, 4);
      const selection = document.getSelection();
      const selected = !selection?.isCollapsed && candidates.find(({ item, label }) =>
        selection.anchorNode && selection.focusNode && item.contains(selection.anchorNode) && item.contains(selection.focusNode)
        && selection.toString().replace(/\s+/g, " ").trim() === label);
      const ranked = selected ? [{ ...selected, kind: "selected", label: "Text selected on the page" }, ...prominent, ...nearby]
        : [...prominent, ...nearby];
      const seen = new Set();
      return ranked.flatMap(({ item, label, kind }) => {
        if (seen.has(item)) return [];
        seen.add(item);
        const selector = candidateSelector(item);
        return selector ? [{ kind, selector, label: Array.from(label).slice(0, 120).join("") }] : [];
      });
    }

    /** Return a bounded set of named controls as planning hints from the current layout. */
    function controlCandidates(query = "") {
      if (!view.CSS?.escape) return [];
      const candidates = [];
      const landmark = "header, nav, main, form, [role='navigation'], [role='search']";
      let scanned = 0;
      for (const element of document.querySelectorAll(roleCandidates)) {
        if (++scanned > 1200) break;
        if (!(element instanceof view.HTMLElement) || (element.tabIndex < 0 && !element.hasAttribute("tabindex"))
          || (element.localName === "input" && isSensitive(element))) continue;
        const role = semanticRole(element);
        if (!exampleControlRoles.has(role) && !["menuitem", "tab", "treeitem"].includes(role)) continue;
        if (element.matches(":disabled") || element.closest("[inert], [aria-disabled='true']")) continue;
        const { top, left, bottom, right, width, height } = element.getBoundingClientRect();
        if (!width || !height || isHidden(element, view)) continue;
        const inView = bottom > 0 && top < view.innerHeight && right > 0 && left < view.innerWidth;
        const searchField = role === "searchbox" || (role === "combobox" && (element.type === "search"
          || element.closest("search, [role='search']")));
        const rank = (inView ? 4 : 0) + (searchField ? 8 : 0) + (role === "link" ? 0 : 2)
          + (element.closest(landmark) ? 1 : 0) + (element === document.activeElement ? 16 : 0);
        const name = query ? accessibleName(element, role) : null;
        const relevant = name?.status === "named" ? relevance(query, name.value + " " + candidateContext(element)) : 0;
        candidates.push({ element, role, rank: rank + relevant * 30 });
      }
      const hints = [];
      const repeats = new Map();
      for (const { element, role } of candidates.sort((left, right) => right.rank - left.rank).slice(0, 120)) {
        const name = accessibleName(element, role);
        if (name.status !== "named") continue;
        const label = Array.from(name.value).slice(0, 120).join("").trim();
        const key = `${role}:${label.toLowerCase()}`;
        const count = repeats.get(key) ?? 0;
        if (!label || count >= 3) continue;
        const selector = candidateSelector(element);
        if (!selector) continue;
        const location = controlLocation(element);
        hints.push({ element_id: elementId(element), label, role, selector, ...(location ? { location } : {}) });
        if (!focusBindings.has(selector)) {
          const identity = focusIdentity(element);
          focusBindings.set(selector, identity && { ...identity, ancestors: focusAncestors(element) });
        }
        repeats.set(key, count + 1);
        if (hints.length === 40) break;
      }
      return hints;
    }

    /** Page compact representatives by semantic category, with one inferred group per page. */
    function overview(cursor, options = {}) {
      const observation = observe();
      const { roots, categories, owners } = mapRegions();
      const prefix = `${observation.page_version}|overview|`;
      const ordinal = cursor == null ? 0 : cursor.startsWith(prefix) ? Number(cursor.slice(prefix.length)) : NaN;
      const groups = [...categories.values()];
      if (!Number.isSafeInteger(ordinal) || ordinal < 0 || (cursor != null
        && (cursor !== `${prefix}${ordinal}` || ordinal === 0 || !groups.some((group) => ordinal < group.length)))) {
        throw new Error("The overview cursor is invalid or stale.");
      }
      const representatives = groups.map((group) => group[ordinal]).filter(Boolean);
      const page = ordinal === 0 ? [...roots, ...representatives] : representatives;
      const candidates = ordinal === 0 ? textCandidates(options.query) : [];
      const controlHints = ordinal === 0 ? controlCandidates(options.query) : [];
      return {
        ...observation, url: document.URL, viewport: viewport(),
        focused_element_id: document.activeElement ? elementId(document.activeElement) : null,
        regions: page.map((region) => summarize(region, true, owners)),
        ...(candidates.length ? { text_candidates: candidates } : {}),
        ...(controlHints.length ? { control_candidates: controlHints } : {}),
        coverage: coverage([], [...roots, ...representatives].map((root) => root.id),
          [{ region_id: shadowId, reason: shadowGap }]),
        next_cursor: groups.some((group) => ordinal + 1 < group.length) ? `${prefix}${ordinal + 1}` : null,
        stylesheets: describeStylesheets ? describeStylesheets(observation) : stylesheets(),
      };
    }

    /** Give the new inspection its own identity and capture its first overview. */
    function startObservation() {
      inspection++;
      textBindings.clear();
      focusBindings.clear();
      return observe();
    }

    /** Keep the legacy overview entry point while allowing lightweight screen observations. */
    function startOverview(options = {}) {
      startObservation();
      return overview(undefined, options);
    }

    const excludedText = "script, style, noscript, template, input, textarea, select, option, iframe, frame, "
      + "canvas, object, embed, [contenteditable]:not([contenteditable='false' i])";

    /** Collect rendered light-DOM text without reading field values or executable/inert source text. */
    function renderedTextNodes(element) {
      const runs = [];
      const walker = document.createTreeWalker(element, view.NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const owner = node.parentElement;
        if (owner.closest(excludedText) || owner.isContentEditable || !node.data.trim()) continue;
        if (view.getComputedStyle(owner).visibility !== "visible") continue;
        let hidden = false;
        for (let parent = owner; parent; parent = parent.parentElement) {
          const style = view.getComputedStyle(parent);
          if (style.display === "none" || style.contentVisibility === "hidden" || style.opacity === "0") {
            hidden = true;
            break;
          }
        }
        if (hidden) continue;
        range.selectNodeContents(node);
        if (Array.from(range.getClientRects()).some(({ width, height }) => width > 0 && height > 0)) runs.push(node);
      }
      return runs;
    }

    /** Remember original roots and the text actually eligible for enlargement, ignoring unrelated children. */
    function textFootprint(element, runs = renderedTextNodes(element)) {
      const states = [[element]];
      for (const node of runs) {
        const state = [node, node.parentElement, node.data];
        // Keep each text node's original ownership and meaning, without fingerprinting media or hidden siblings.
        for (let owner = node.parentElement; owner; owner = owner.parentElement) {
          state.push(owner, owner.getAttribute("href"), owner.getAttribute("role"),
            owner.getAttribute("aria-label"), owner.getAttribute("aria-labelledby"),
            owner.getAttribute("dir"), owner.getAttribute("lang"));
          if (owner === element) break;
        }
        states.push(state);
      }
      // A retained target can still be stale when a site moves its enclosing subtree.
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        states.push([parent, parent.parentElement]);
      }
      return states;
    }

    /** Resolve only the exact members and content observed for the reviewed selector. */
    function bindTextScaleTargets(selector, ids, version) {
      if (observe().page_version !== version || !textBindings.has(selector) || !ids.length) return null;
      const binding = textBindings.get(selector);
      if (binding.length !== ids.length) return null;
      const elements = ids.map(liveElement);
      if (new Set(elements).size !== ids.length) return null;
      // After writing, layout changes are appearance warnings. Keep checking the exact original text instead.
      function stillMatches(preserveText = false) {
        const matches = Array.from(document.querySelectorAll(selector));
        return matches.length === elements.length && matches.every((element, index) => {
          const before = binding[index];
          if (!elements.includes(element) || before[0][0] !== element) return false;
          const originalRuns = before.filter(state => state[0].nodeType === 3).map(state => state[0]);
          if (originalRuns.some(node => !node.parentElement || node.parentElement.closest(excludedText)
            || node.parentElement.isContentEditable)) return false;
          const after = textFootprint(element, preserveText ? originalRuns : undefined);
          return after?.length === before.length && after.every((state, row) =>
            state.length === before[row].length && state.every((value, column) => value === before[row][column]));
        });
      }
      const runs = [...new Set(binding.flatMap(states => states.filter(state => state[0].nodeType === 3).map(state => state[0])))];
      return stillMatches() ? { elements, runs, stillMatches } : null;
    }

    /** Describe the nearest named section so duplicate controls retain their original purpose. */
    function controlLocation(element) {
      const context = element.parentElement?.closest("section, article, nav, header, footer, main, aside, form, [role='navigation'], [role='search']");
      if (!context) return null;
      const heading = context.querySelector("h1, h2, h3, h4, h5, h6, [role='heading']");
      const label = descriptiveLabel(context) || (heading && descriptiveLabel(heading, true)) || context.localName;
      return Array.from(label || "").slice(0, 120).join("").trim() || null;
    }

    /** Keep the name, role and behavior of an inspected control tied to the original element. */
    function focusIdentity(element) {
      if (!(element instanceof view.HTMLElement)) return null;
      const role = semanticRole(element);
      if (!role || (element.tabIndex < 0 && !element.hasAttribute("tabindex"))) return null;
      const name = accessibleName(element, role);
      if (name.status !== "named") return null;
      return { element, name: name.value, role, href: element.href ?? element.getAttribute("href"), location: controlLocation(element),
        type: element.getAttribute("type") };
    }

    /** Remember the control's enclosing context because its location can change its meaning. */
    function focusAncestors(element) {
      const ancestors = [];
      for (let parent = element.parentElement; parent; parent = parent.parentElement) ancestors.push(parent);
      return ancestors;
    }

    /** Report whether the control can be reached in the reconciled layout. */
    function focusAvailable(element) {
      return !element.matches(":disabled") && !element.closest("[aria-disabled='true'], [inert]")
        && !isHidden(element, view)
        && Array.from(element.getClientRects()).some(({ width, height }) => width > 0 && height > 0);
    }

    /** Check whether a visible modal makes the target unavailable to the person. */
    function modalBlocksFocus(element) {
      const modal = "dialog:modal, [role='dialog'][aria-modal='true'], [role='alertdialog'][aria-modal='true']";
      function onScreen(node) {
        const { top, bottom, left, right, width, height } = node.getBoundingClientRect();
        return width > 0 && height > 0 && bottom > 0 && right > 0 && top < view.innerHeight && left < view.innerWidth
          && !isHidden(node, view);
      }
      return Array.from(document.querySelectorAll(modal)).some((dialog) => {
        if (dialog.contains(element) || dialog.closest("[inert]") || isHidden(dialog, view)) return false;
        if (dialog.matches("dialog:modal") || dialog.contains(document.activeElement) || onScreen(dialog)) return true;
        // An ARIA modal can wrap positioned content without painting a box of its own.
        // Empty, collapsed wrappers should not block a control elsewhere on the page.
        return Array.from(dialog.querySelectorAll(roleCandidates)).slice(0, 40).some(onScreen);
      });
    }

    /** Locate the exact named control and check that it is still available in this layout. */
    function checkedFocusTarget(selector, id, version) {
      const binding = focusBindings.get(selector);
      const element = liveElement(id);
      const targetChanged = "The control changed. Select Send to check the current page.";
      if (observe().page_version !== version || !binding || !element || binding.element !== element) {
        throw new Error(targetChanged);
      }
      function sameTarget() {
        const matches = document.querySelectorAll(selector);
        const current = focusIdentity(element);
        const ancestors = focusAncestors(element);
        return matches.length === 1 && matches[0] === element && current && current.role === binding.role
          && current.name === binding.name && current.href === binding.href && current.type === binding.type
          && current.location === binding.location
          && ancestors.length === binding.ancestors.length
          && ancestors.every((ancestor, index) => ancestor === binding.ancestors[index]);
      }
      if (!focusAvailable(element)) {
        throw new Error("This control is unavailable in the current page layout. If the side panel narrowed the page, give the page more horizontal room, then reopen the assistant and try again. A collapsed menu may also need opening.");
      }
      if (!sameTarget()) throw new Error(targetChanged);
      if (modalBlocksFocus(element)) throw new Error("A dialog is blocking this control. Close it and try again.");
      return { element, name: binding.name, role: binding.role, sameTarget };
    }

    /** Expose the browser-checked name and role before the person chooses to focus. */
    function describeInspectedFocusTarget(selector, id, version) {
      const { name, role } = checkedFocusTarget(selector, id, version);
      return { name, role };
    }

    /** Move focus without activating the exact named control from the current inspection. */
    function focusInspectedTarget(selector, id, version) {
      const { element, name, role, sameTarget } = checkedFocusTarget(selector, id, version);
      element.focus();
      if (document.activeElement !== element || !focusAvailable(element) || !sameTarget() || modalBlocksFocus(element)) {
        throw new Error("Chrome could not keep focus on this control.");
      }
      return { name, role };
    }

    /** Check focus ownership and the named control without moving focus again. */
    function verifyInspectedFocusTarget(selector, id, version) {
      const { element, name, role } = checkedFocusTarget(selector, id, version);
      return { name, role, focused: document.activeElement === element, documentFocused: document.hasFocus() };
    }

    /** Read visible, non-editable text from the already verified text roots for the local reading panel. */
    function readInspectedText(selector, ids, version) {
      const binding = bindTextScaleTargets(selector, ids, version);
      if (!binding?.elements) throw new Error("The selected text changed. Select Send to check the current page.");

      const paragraph = `${headings}, blockquote, caption, dd, div, dt, figcaption, li, p, td, th`;
      const { FILTER_ACCEPT, FILTER_REJECT, SHOW_ELEMENT, SHOW_TEXT } = view.NodeFilter;
      const blocks = [];
      const readable = new Set(binding.runs);
      const roots = new Set(binding.elements);
      for (const root of roots) {
        if (root.closest(excludedText) || root.isContentEditable) continue;
        // Nested matches are already visited as part of their outer selected root.
        let ancestor = root.parentElement;
        while (ancestor && !roots.has(ancestor)) ancestor = ancestor.parentElement;
        if (ancestor) continue;

        const walker = document.createTreeWalker(root, SHOW_ELEMENT | SHOW_TEXT, {
          acceptNode(node) {
            if (node.nodeType === 1 && (node.matches(excludedText) || node.isContentEditable)) {
              return FILTER_REJECT;
            }
            return FILTER_ACCEPT;
          },
        });
        let owner;
        let buffer = "";
        function flush() {
          const text = compactName(buffer);
          buffer = "";
          if (!text) return;
          const dir = view.getComputedStyle(owner).direction;
          const lang = owner.closest("[lang]")?.getAttribute("lang")?.trim();
          blocks.push({ text, kind: owner.closest(headings) ? "heading" : "paragraph", dir,
            ...(/^[a-z]{1,8}(?:-[a-z0-9]{1,8})*$/i.test(lang ?? "") ? { lang } : {}) });
        }
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          // Blank nodes can separate adjacent inline words even though they need no font write.
          if (node.nodeType === 3 && !readable.has(node) && !node.data.trim()) {
            buffer += " ";
            continue;
          }
          if (!readable.has(node) && node.localName !== "br") continue;
          const candidate = node.parentElement.closest(paragraph);
          const block = root.contains(candidate) ? candidate : root;
          if (block !== owner) {
            flush();
            owner = block;
          }
          buffer += node.nodeType === 3 ? node.data : " ";
        }
        flush();
      }
      if (!blocks.length) throw new Error("The selection contains no readable text in the current page layout.");
      return { blocks };
    }

    /** Return an unavailable operation without inspected evidence. */
    function unavailable(observation, request, reference, reason) {
      return {
        ...observation, request, status: "unavailable",
        coverage: coverage([], [], [{ region_id: reference, reason }]),
        evidence: null, next_cursor: null,
      };
    }

    /** Return evidence and accurately report pending or unavailable coverage. */
    function result(observation, request, evidence, recorded, next_cursor = null) {
      return {
        ...observation, request,
        status: recorded.pending.length || recorded.unavailable.length || next_cursor ? "partial" : "complete",
        coverage: recorded, evidence: { operation: request.operation, ...evidence }, next_cursor,
      };
    }

    /** Give the local CSS map a validated target and version-bound result builders. */
    function styleContext(request) {
      validateRequest(request);
      if (request.operation !== "inspect_styles") throw new TypeError("Expected a style inspection request.");
      const observation = observe();
      const element = request.cursor == null ? liveElement(request.element_id) : null;
      const reference = element ? mapRegions().owners.get(element).id : request.element_id;
      const reason = request.cursor == null ? "This reference is unknown or stale in the current document."
        : "Style inspection did not issue a cursor.";
      let shadowBoundary = false;
      for (let node = element; node && !shadowBoundary; node = node.parentElement) shadowBoundary = hasShadow(node);
      return {
        observation, element, reason, shadowBoundary,
        protectedInput: element?.localName === "input" && isSensitive(element),
        unavailable: (reason) => unavailable(observation, request, reference, reason),
        result: (evidence, hasGaps) => result(observation, request, evidence, hasGaps
          ? coverage([], [], [{ region_id: reference, reason: "Some style sources or applicability are unavailable." }])
          : coverage([reference])),
      };
    }

    /** Detect content that requires browser name computation beyond text and image alt. */
    function generatedContent(node) {
      const pseudos = [null, "::before", "::after"];
      if (view.getComputedStyle(node).display?.split(/\s+/).includes("list-item")) pseudos.push("::marker");
      return pseudos.some((pseudo) => {
        const content = view.getComputedStyle(node, pseudo).content;
        // Whitespace-only pseudo content separates words; it introduces no unknown name text.
        return content && !["none", "normal", '""', "''"].includes(content)
          && !(pseudo && /^["']\s*["']$/.test(content));
      });
    }

    /** Read an SVG's explicit text alternative, or skip unlabeled geometry. */
    function svgNameText(svg) {
      const role = semanticRole(svg);
      if (svg.hasAttribute("aria-labelledby") || svg.ariaLabelledByElements?.length || unnamedRoles.has(role)) return null;
      const label = svg.getAttribute("aria-label")?.trim();
      if (label) return label;
      const title = Array.from(svg.children).find((child) => child.localName === "title");
      if (title) return labelText(title);
      // Treat symbols, references, text nodes and children with their own labels as unknown.
      const decorative = !labelText(svg) && !svg.hasAttribute("title") && Array.from(svg.querySelectorAll("*")).every((node) =>
        svgGeometry.has(node.localName) && !node.hasAttribute("role") && !node.hasAttribute("title")
        && !node.hasAttribute("aria-label") && !node.hasAttribute("aria-labelledby") && !node.ariaLabelledByElements?.length);
      return decorative ? "" : null;
    }

    /** Read supported name text without reading embedded control values or shadow content. */
    function safeNameText(node, includeHidden = false, source = false, omitted = null) {
      if (node === omitted) return "";
      const tag = node.localName;
      const html = !node.namespaceURI || node.namespaceURI === "http://www.w3.org/1999/xhtml";
      if (["script", "style", "template"].includes(tag)) return "";
      if (!includeHidden) {
        if (isHidden(node, view, false) || node.closest("[inert]")) return "";
        // Chrome can include this text in a native name, so the DOM evidence is inconclusive.
        if (view.getComputedStyle(node).contentVisibility === "hidden") return null;
      }
      if (hasShadow(node) || tag.includes("-") || node.hasAttribute("slot") || generatedContent(node)
        || (!source && (node.hasAttribute("aria-labelledby") || node.ariaLabelledByElements?.length))) return null;
      if (tag === "svg" && node.namespaceURI === "http://www.w3.org/2000/svg") return svgNameText(node);
      if (!html || (!source && node.hasAttribute("role"))) return null;
      if (!source && node.matches(controlSelector)) return null;
      if (!source) {
        const explicit = node.getAttribute("aria-label")?.trim();
        if (explicit) return explicit;
      }
      if (tag === "img") return node.getAttribute("alt");
      if (["canvas", "embed", "iframe", "object", "slot", "svg", "ul", "ol", "li"].includes(tag)) return null;
      const spacing = (pseudo) => /^["']\s+["']$/.test(view.getComputedStyle(node, pseudo).content ?? "") ? " " : "";
      let text = spacing("::before");
      for (const child of node.childNodes) {
        if (child.nodeType === 3) text += child.data;
        if (child.nodeType !== 1 || child === omitted) continue;
        const part = safeNameText(child, includeHidden, false, omitted);
        if (part === null) return null;
        const display = view.getComputedStyle(child).display;
        // Inline text fragments can form one word. Box boundaries and line breaks separate words.
        text += child.localName === "br" || (part && display && !["inline", "contents"].includes(display))
          ? ` ${part} ` : part;
      }
      return text + spacing("::after");
    }

    /** Normalize whitespace in collected names. */
    function compactName(value) {
      return value.replace(/\s+/g, " ").trim();
    }

    /** Evaluate supported accessible-name sources without reading live control values. */
    function accessibleName(element, role = semanticRole(element), includeHidden = false) {
      const unknown = (reason) => ({ status: "unknown", reason });
      const named = (value) => ({ status: "named", value });
      const tag = element.localName;
      if ((!role && !(tag === "input" && element.type === "password")) || unnamedRoles.has(role)
        || element.assignedSlot || hasShadow(element)) {
        return unknown("This target's naming semantics are outside the supported cases.");
      }
      if (!includeHidden && (isHidden(element, view) || element.closest("[inert]"))) {
        return unknown("The target is hidden or inert.");
      }
      const references = referencedElements(element, "aria-labelledby");
      const reflected = Array.from(element.ariaLabelledByElements ?? []);
      if (reflected.length && (reflected.length !== references.length
        || reflected.some((node, index) => node !== references[index]))) {
        return unknown("The naming relationship uses unsupported element references.");
      }
      if (references.length) {
        const parts = [];
        for (const reference of references) {
          if (reference === element || reference.hasAttribute("aria-labelledby")
            || reference.ariaLabelledByElements?.length || reference.matches(controlSelector)
            || exampleControlRoles.has(semanticRole(reference))) {
            return unknown("A naming reference depends on a control value or nested relationship.");
          }
          const explicit = reference.getAttribute("aria-label")?.trim();
          const part = explicit || safeNameText(reference, isHidden(reference, view), true);
          if (part === null) return unknown("A naming reference includes unsupported or protected content.");
          parts.push(part);
        }
        const value = compactName(parts.join(" "));
        if (value) return named(value);
        return unknown("The referenced naming elements yielded no safe text.");
      }
      const ariaLabel = compactName(element.getAttribute("aria-label") ?? "");
      if (ariaLabel) return named(ariaLabel);
      const associated = Array.from(element.labels ?? []);
      if (associated.length) {
        // Omit the target itself from a wrapping label without reading its value.
        const parts = associated.map((label) => label.hasAttribute("aria-labelledby")
          || label.hasAttribute("aria-label") || label.ariaLabelledByElements?.length
          ? null : safeNameText(label, isHidden(label, view), true, element));
        if (parts.includes(null)) return unknown("An associated label includes unsupported or protected content.");
        const value = compactName(parts.join(" "));
        if (value) return named(value);
        return unknown("The associated labels yielded no safe text.");
      }
      const nativeButton = tag === "input" && inputRoles.get(element.type) === "button";
      if (nativeButton && role === "button") {
        if (isSensitive(element)) return unknown("The input may contain protected content.");
        const attribute = element.type === "image" ? "alt" : "value";
        const source = compactName(element.getAttribute(attribute) ?? "");
        if (source) return named(source);
      }
      if (tag === "area" || tag === "option") {
        const source = compactName(element.getAttribute(tag === "area" ? "alt" : "label") ?? "");
        if (source) return named(source);
      }
      if (tag !== "input" && contentNameRoles.has(role)) {
        const text = safeNameText(element, includeHidden, true);
        if (text === null) return unknown("The target contains unsupported, generated, or protected name content.");
        const value = compactName(text);
        if (value) return named(value);
      }
      const title = compactName(element.getAttribute("title") ?? "");
      if (title) return named(title);
      if (tag === "textarea" || (tag === "input" && textInputTypes.has(element.type))) {
        const placeholder = compactName(element.getAttribute("placeholder") ?? "");
        if (placeholder) return named(placeholder);
      }
      if (element.hasAttribute("placeholder") || (nativeButton && role === "button") || generatedContent(element)) {
        return unknown("Browser fallback naming or generated content may apply.");
      }
      return { status: "unnamed" };
    }

    /** Find exact normalized role-and-name matches and note unsupported candidate names. */
    function findByRole(role, name) {
      const matches = [];
      let uncertain = false;
      const requestedRole = role.trim().toLowerCase();
      const requestedName = compactName(name).toLowerCase();
      for (const element of document.querySelectorAll(roleCandidates)) {
        if (semanticRole(element) !== requestedRole || isHidden(element, view) || element.closest("[inert]")) continue;
        const candidate = accessibleName(element, requestedRole);
        if (candidate.status === "named" && candidate.value.toLowerCase() === requestedName) matches.push(element);
        uncertain ||= candidate.status === "unknown";
      }
      return { matches, uncertain };
    }

    /** Issue the same live element identities and ownership for both target lookups. */
    function targetResult(observation, request, matches, owners, uncertain = false) {
      const owner_region_ids = Object.fromEntries(matches.map((element) => [
        elementId(element), owners.get(element).id,
      ]));
      const covered = [...new Set(Object.values(owner_region_ids))];
      const unavailable = gapsIn();
      if (uncertain) unavailable.push({
        region_id: `${documentId}:role-names`, reason: "Accessible names could not be determined for some candidates.",
      });
      const evidence = { element_ids: Object.keys(owner_region_ids), owner_region_ids };
      if (request.operation === "resolve_target") {
        evidence.target_summaries = summarizeTargetMatches(matches, owners);
        // Supply original ancestor identities so checked descendant edits can stay within selected containers.
        evidence.ancestor_element_ids = Object.fromEntries(matches.map(element => {
          const ancestors = [];
          for (let parent = element.parentElement; parent; parent = parent.parentElement) ancestors.push(elementId(parent));
          return [elementId(element), ancestors];
        }));
      }
      return result(observation, request, evidence, coverage(covered, [], unavailable));
    }

    /** Group selector matches by actual tag and semantic context with bounded, visible label evidence. */
    function summarizeTargetMatches(matches, owners) {
      const semanticContext = /^(article|aside|footer|header|main|nav|section|navigation|complementary|region)$/;
      const groups = new Map();
      const labels = new Map();
      function labelFor(region) {
        if (!labels.has(region)) {
          const visible = !isHidden(region.element, view);
          const label = visible ? descriptiveLabel(region.element) ?? descriptiveHeading(region, true) : null;
          labels.set(region, label && Array.from(label.replace(/\s+/g, " ").trim()).slice(0, 100).join(""));
        }
        return labels.get(region);
      }
      for (const element of matches) {
        const owner = owners.get(element);
        let context = owner;
        while (context && !semanticContext.test(context.role ?? context.element.localName)) context = context.parent;
        const tag = element.localName;
        if (Array.from(tag).length > 100) continue;
        const key = `${owner.id}|${tag}`;
        if (groups.has(key)) groups.get(key).count++;
        else {
          const ownerLabel = labelFor(owner);
          const contextLabel = context && labelFor(context);
          groups.set(key, { owner_region_id: owner.id, tag, count: 1,
            ...(ownerLabel ? { owner_label: ownerLabel } : {}),
            ...(context ? { context_tag: context.role ?? context.element.localName } : {}),
            ...(contextLabel ? { context_label: contextLabel } : {}) });
        }
      }
      return [...groups.values()];
    }

    /** Find parent, label, description and ARIA control relationships within the top document. */
    function relationships(element) {
      const output = [];
      const seen = new Set();
      const add = (kind, related) => {
        const element_id = elementId(related);
        const key = `${kind}:${element_id}`;
        if (seen.has(key)) return;
        seen.add(key);
        output.push({ kind, element_id, hidden: isHidden(related, view), label: descriptiveLabel(related, kind === "label" || kind === "description") });
      };
      for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) add("ancestor", ancestor);
      for (const label of labels(element)) add("label", label);
      for (const description of referencedElements(element, "aria-describedby")) add("description", description);
      for (const target of referencedElements(element, "aria-controls")) add("controls", target);
      if (element.id) {
        for (const controller of document.querySelectorAll("[aria-controls]")) {
          if (referencedElements(controller, "aria-controls").includes(element)) add("controlled_by", controller);
        }
      }
      return output;
    }

    /** Run one validated operation against the active observation, returning serializable evidence. */
    function inspect(request, options = {}) {
      validateRequest(request);
      const observation = observe();
      const { entries, roots, owners } = mapRegions();
      const { operation, region_id, element_id, cursor } = request;
      const reference = region_id ?? request.parent_id ?? element_id ?? documentId;
      const missing = () => unavailable(observation, request, reference, "This reference is unknown or stale in the current document.");
      if (operation === "list_regions") {
        const parent = request.parent_id == null ? null : entries.get(request.parent_id);
        if (request.parent_id != null && !parent) return missing();
        const listing = listPage(parent?.children ?? roots, parent, cursor, observation.page_version);
        if (!listing) return unavailable(observation, request, reference, "The region cursor is invalid or stale.");
        return result(observation, request, { regions: listing.regions }, listing.coverage, listing.next_cursor);
      }
      if (cursor != null) return unavailable(observation, request, reference, "This operation did not issue a cursor.");
      if (operation === "inspect_html") {
        const entry = entries.get(region_id);
        if (!entry) return missing();
        const elements = [entry.element, ...entry.element.querySelectorAll("*")];
        const covered = [...new Set(elements.map((element) => owners.get(element).id))];
        const html = copySource(entry.element, options.redactValues).outerHTML;
        return result(observation, request, { html, element_ids: elements.map(elementId) },
          coverage(covered, [], gapsIn(entry.element)));
      }
      if (operation === "resolve_target") {
        let matches;
        try {
          matches = Array.from(document.querySelectorAll(request.selector));
        } catch {
          return unavailable(observation, request, reference, "The target selector is invalid.");
        }
        if (!textBindings.has(request.selector)) {
          textBindings.set(request.selector, matches.map(element => textFootprint(element)));
        }
        if (matches.length === 1 && !focusBindings.has(request.selector)) {
          const identity = focusIdentity(matches[0]);
          focusBindings.set(request.selector, identity && { ...identity, ancestors: focusAncestors(identity.element) });
        }
        return targetResult(observation, request, matches, owners);
      }
      if (operation === "find_by_role") {
        const { matches, uncertain } = findByRole(request.role, request.name);
        return targetResult(observation, request, matches, owners, uncertain);
      }
      const element = liveElement(element_id);
      if (!element) return missing();
      const owner = owners.get(element);
      if (operation === "inspect_styles") return unavailable(observation, request, owner.id, styleGap);
      const evidence = { relationships: relationships(element) };
      if (request.include_accessible_name) evidence.accessible_name = accessibleName(element);
      return result(observation, request, evidence, coverage([owner.id], [], gapsIn()));
    }

    /** Return selected owner regions and their ancestors after exact screen binding. */
    function screenRegions(ids) {
      const { entries, owners } = mapRegions();
      const selected = new Map();
      for (const id of ids) for (let region = entries.get(id); region; region = region.parent) {
        if (selected.has(region.id)) break;
        selected.set(region.id, summarize(region, true, owners));
      }
      return [...selected.values()];
    }

    /** Stop observation and release references retained by this index. */
    function dispose() {
      observer.disconnect();
      elementsByRef.clear();
      textBindings.clear();
      focusBindings.clear();
      structure = undefined;
      disposed = true;
    }

    return { overview, startOverview, startObservation, inspect, dispose, current, copyMarkup, cssRules, observe, elementId, styleContext,
      screenId: documentUuid, screenRole: semanticRole, screenName: accessibleName, screenSelector: candidateSelector,
      screenRegions, screenHasShadow: hasShadow, screenOwner: element => mapRegions().owners.get(element)?.id,
      bindTextScaleTargets, describeInspectedFocusTarget, focusInspectedTarget, verifyInspectedFocusTarget,
      readInspectedText };
  }

  const api = { buildDomMap };
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.ozDomMap = api;
})();
