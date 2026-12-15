// Maintain a local stylesheet index and return selected, versioned CSS evidence.
(() => {
  if (globalThis.ozCssMap) return;

  const selectorStates = /:(?:active|any-link|autofill|checked|defined|disabled|enabled|focus-visible|focus-within|focus|fullscreen|hover|indeterminate|in-range|invalid|link|local-link|modal|open|optional|out-of-range|paused|picture-in-picture|placeholder-shown|playing|popover-open|read-only|read-write|required|target-within|target|user-invalid|user-valid|valid|visited|-webkit-autofill)\b/gi;
  const pseudoElements = /::[\w-]+|:(?:before|after|first-line|first-letter)\b/gi;
  const selectorTokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\(?:[\da-f]{1,6}\s?|[^\r\n\f])|:((?:[\w-]|\\(?:[\da-f]{1,6}\s?|[^\r\n\f]))+)/gi;
  const cssTokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|(?<![\w\u0080-\uFFFF-])var\((?:\s|\/\*[\s\S]*?\*\/)*(--(?:[\w\u0080-\uFFFF-]|\\(?:[\da-f]{1,6}\s?|[^\r\n\f]))+)/gi;
  const noCssom = "Chrome did not expose live CSS rules for this stylesheet.";
  const fetchedLimit = "Downloaded CSS was parsed in a detached sheet. It may differ from the live stylesheet. Imports are not followed and URLs are not validated by rendering.";
  const unknownMatch = "Some candidates use CSS nesting, stylesheet scope, pseudo-elements, or selectors whose applicability could not be established.";
  const unknownCondition = "Some candidates have conditions whose applicability could not be established for this element.";
  const pendingShorthand = "CSSOM leaves some selected shorthand longhand values empty. Their stylesheet or inline block supplies possible variable references and may include unrelated names.";

  /** Read a stylesheet's rules, or return null if Chrome restricts access. */
  function readRules(sheet) {
    try {
      return sheet ? Array.from(sheet.cssRules) : null;
    } catch {
      return null;
    }
  }

  /** Resolve a browser-reported stylesheet URL without inventing an asset location. */
  function resolveUrl(href, base) {
    try {
      return href ? new URL(href, base).href : null;
    } catch {
      return null;
    }
  }

  /** Decode escape sequences in a CSS identifier. */
  function unescapeIdentifier(name) {
    return name.replace(/\\(?:([\da-f]{1,6})[\t\n\f\r ]?|([\s\S]))/gi, (_escape, hex, character) => {
      if (!hex) return character;
      const point = Number.parseInt(hex, 16);
      return point && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff)
        ? String.fromCodePoint(point) : "\ufffd";
    });
  }

  /** Extract referenced custom-property names from CSS tokens, excluding strings and comments. */
  function variables(value) {
    return [...new Set(Array.from(value.matchAll(cssTokens), ([, name]) => name && unescapeIdentifier(name)).filter(Boolean))];
  }

  /** Copy CSSOM declarations in authored order with their value, priority and variable references. */
  function declarations(style) {
    return Array.from(style ?? [], (property) => {
      const value = style.getPropertyValue(property);
      const variable_names = variables(value);
      return { property, value, important: style.getPropertyPriority(property) === "important",
        ...(variable_names.length ? { variable_names } : {}) };
    });
  }

  /** Describe a selector and keep an optional probe for a simple inactive state selector. */
  function selectorMatcher(selector, needsStylesheetContext) {
    if (!selector || needsStylesheetContext) return () => "unknown";
    // Element.matches binds :scope to the tested element rather than the stylesheet scope root.
    for (const [, name] of selector.matchAll(selectorTokens)) {
      if (name && unescapeIdentifier(name).toLowerCase() === "scope") return () => "unknown";
    }
    const probe = selector.replace(selectorStates, ":is(*)").replace(pseudoElements, ":is(*)");
    const stateful = probe !== selector;
    const complex = /[([\\]/.test(selector);
    const nativeUnknown = /:(?:visited|host)(?:\b|-)|::|:(?:before|after|first-line|first-letter)\b/i.test(selector);
    return (element) => {
      try {
        if (!nativeUnknown && element.matches(selector)) return "matches";
        if (!stateful) return nativeUnknown ? "unknown" : null;
        if (complex) return "unknown";
        return element.matches(probe) ? (nativeUnknown ? "unknown" : "inactive") : null;
      } catch {
        return "unknown";
      }
    };
  }

  /** Combine enclosing condition states without overriding a known inactive condition. */
  function conditionState(conditions) {
    if (conditions.some(({ state }) => state === "inactive")) return "inactive";
    return conditions.some(({ state }) => state === "unknown") ? "unknown" : "active";
  }

  /** Read condition states for evidence while keeping the indexed rules and their IDs. */
  function readConditions(conditions) {
    return conditions.flatMap(({ text, state, sample }) => {
      const current = sample ? sample() : state;
      return current ? [{ text, state: current }] : [];
    });
  }

  /** Read an enclosing rule's header without cutting a quoted or escaped brace. */
  function rulePrelude(cssText) {
    return cssText.match(/^(?:[^"'{\\]|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S])*/)[0].trim();
  }

  /** Assign inspection-local IDs to CSSOM objects and their distinct occurrences. */
  function references(pageVersion, kind) {
    // Retain CSSOM wrappers so garbage collection cannot change the identity of a live reference.
    const ids = new Map();
    let next = 0;
    return (object, occurrence) => {
      if (!ids.has(object)) ids.set(object, new Map());
      const refs = ids.get(object);
      if (!refs.has(occurrence)) refs.set(occurrence, `${pageVersion}:${kind}:${next++}`);
      return refs.get(occurrence);
    };
  }

  /** Build an index for one document, optionally acquiring CSS through the extension worker. */
  function buildCssMap(document, acquire = null) {
    const view = document.defaultView;
    let inspection;
    let disposed = false;

    /** Evaluate a browser media query and keep the original condition. */
    function media(query) {
      if (!query) return [];
      return [{ text: `@media ${query}`, sample: () => view.matchMedia(query).matches ? "active" : "inactive" }];
    }

    /** Evaluate a CSS support query and keep the original condition. */
    function supports(query, imported = false) {
      const text = `@supports ${query}`;
      if (!view.CSS?.supports) return { text, state: "unknown" };
      const condition = imported && /^[\w-]+\s*:/.test(query) ? `(${query})` : query;
      return { text, state: view.CSS.supports(condition) ? "active" : "inactive" };
    }

    /** Share references and downloads across live reads of the same inspection. */
    function stateFor({ page_version }) {
      if (disposed) throw new Error("The CSS index has been disposed.");
      if (inspection?.page_version !== page_version) {
        inspection = { page_version, sheetRef: references(page_version, "sheet"), ruleRef: references(page_version, "rule"),
          downloads: new Map(), issued: new Set() };
      }
      return inspection;
    }

    /** Index the current stylesheet tree in browser source order. */
    function build(state) {
      const ordered = [];
      const sources = new Map();
      const restricted = [];

      /** Describe one stylesheet occurrence and record the ordered rules it contributes. */
      function addSheet(sheet, kind, url, {
        enclosing = [], conditions = [], parent = null, ancestors = new Set(), owner = null, occurrence = "",
      } = {}) {
        const identity = `${kind}:${occurrence}:${url ?? ""}`;
        let stylesheet_id = state.sheetRef(sheet ?? owner, identity);
        // An adopted sheet can appear more than once in the same document.
        for (let copy = 1; sources.has(stylesheet_id); copy++) {
          stylesheet_id = state.sheetRef(sheet ?? owner, `${copy}:${identity}`);
        }
        const summary = { stylesheet_id, source_kind: kind, url,
          ...(parent ? { parent_stylesheet_id: parent.summary.stylesheet_id } : {}) };
        const ownMedia = media(!parent ? sheet?.media?.mediaText ?? owner?.media : null);
        const disabled = sheet ? [{ text: "Stylesheet disabled", sample: () => sheet.disabled ? "inactive" : null }] : [];
        const headers = [...enclosing, ...ownMedia.map(({ text }) => text)];
        const source = { summary, conditions: [...conditions, ...ownMedia, ...disabled] };
        if (headers.length) summary.enclosing_rules = headers;
        sources.set(stylesheet_id, source);
        const cssRules = readRules(sheet);
        if (ancestors.has(sheet)) {
          summary.unavailable_reason = "A repeated import could not be followed.";
        } else if (cssRules) {
          Object.assign(summary, { acquisition: "cssom", limitations: [] });
          addRules(cssRules, source, headers, source.conditions, new Set(ancestors).add(sheet));
        } else {
          // An unattached link may not have loaded. Only live sheets and CSSOM imports are verified.
          const canDownload = kind === "external" && url && (sheet || parent);
          const download = canDownload ? state.downloads.get(stylesheet_id) : null;
          if (canDownload) restricted.push(summary);
          if (download?.rules) {
            const detachedConditions = [...source.conditions, { text: "Downloaded source applicability", state: "unknown" }];
            Object.assign(summary, { acquisition: "fetched_text", limitations: [fetchedLimit] });
            addRules(download.rules, source, headers, detachedConditions, new Set(), false, true);
          } else {
            summary.unavailable_reason = download?.unavailable_reason || noCssom;
          }
        }
      }

      /** Walk CSSOM rules, including imports, condition groups, layers and nested style rules. */
      function addRules(cssRules, source, enclosing, conditions, ancestors, nested = false, fetched = false,
        parentId = source.summary.stylesheet_id) {
        const scoped = enclosing.some((header) => /^@scope(?:\s|\(|$)/i.test(header));
        /** Copy current rule metadata at its position in the stylesheet's source order. */
        function record(rule_id, css_text, style, {
          selector = null, match = null, layerOrder = false, registeredProperty = null, nestedRules = false,
        } = {}) {
          if (!css_text.trim()) return;
          ordered.push({ match, layerOrder, registeredProperty, nestedRules, conditions, evidence: {
            rule_id, source_order: ordered.length, stylesheet_id: source.summary.stylesheet_id,
            css_text, enclosing_rules: enclosing,
            declarations: declarations(style),
            variable_names: variables(style?.cssText ?? ""), ...(layerOrder ? { structural_kind: "layer_order" } : {}),
            ...(selector ? { selector } : {}),
          } });
        }

        for (const rule of cssRules) {
          const ruleId = state.ruleRef(rule, parentId);
          const cssText = rule.cssText;
          if (rule.type === 3) {
            const importedConditions = [...media(rule.media?.mediaText)];
            if (rule.supportsText) importedConditions.unshift(supports(rule.supportsText, true));
            const importLayer = rule.layerName == null ? "" : `@layer ${rule.layerName || "(anonymous)"}`;
            if (importLayer) record(ruleId, cssText, null, { layerOrder: true });
            const imported = rule.styleSheet;
            const url = resolveUrl(imported?.href || rule.href, source.summary.url || document.baseURI);
            if (!fetched) addSheet(imported, "external", url, {
              enclosing: [...enclosing, `@import ${rule.href}`, ...(importLayer ? [importLayer] : []),
                ...importedConditions.map(({ text }) => text)],
              conditions: [...conditions, ...importedConditions], parent: source, ancestors, owner: rule, occurrence: ruleId,
            });
            continue;
          }

          const type = rule.constructor?.name;
          const selector = rule.selectorText;
          const inner = readRules(rule);
          const layerStatement = type === "CSSLayerStatementRule" || /^@layer\b[^{}]*;$/i.test(cssText);
          const nestedDeclaration = type === "CSSNestedDeclarations";
          const layerHeader = type === "CSSLayerBlockRule" ? `@layer ${rule.name || "(anonymous)"}` : null;
          if (selector || nestedDeclaration) {
            record(ruleId, cssText, rule.style, { selector, nestedRules: Boolean(inner?.length),
              match: selectorMatcher(selector, scoped || nested || nestedDeclaration) });
          }
          if (layerStatement || layerHeader) record(ruleId, layerHeader ?? cssText, null, { layerOrder: true });
          if (type === "CSSPropertyRule") record(ruleId, cssText, null, { registeredProperty: rule.name });
          if (!inner?.length) continue;

          if (selector) {
            addRules(inner, source, [...enclosing, selector], conditions, ancestors, true, fetched, ruleId);
          } else if (type !== "CSSKeyframesRule" && rule.type !== 7) {
            const header = layerHeader ?? rulePrelude(cssText);
            let groupConditions = [];
            if (rule.type === 4 && rule.media?.mediaText) groupConditions = media(rule.media.mediaText);
            else if (type === "CSSSupportsRule" || rule.type === 12) groupConditions = [supports(rule.conditionText)];
            else if (!layerHeader) groupConditions = [{ text: header, state: "unknown" }];
            addRules(inner, source, [...enclosing, groupConditions[0]?.text ?? header],
              [...conditions, ...groupConditions], ancestors, nested, fetched, ruleId);
          }
        }
      }

      for (const sheet of Array.from(document.styleSheets)) {
        const href = resolveUrl(sheet.href || sheet.ownerNode?.href, document.baseURI);
        addSheet(sheet, href ? "external" : "inline", href);
      }
      for (const owner of document.querySelectorAll("style, link[rel~='stylesheet' i]")) {
        if (!owner.sheet && (owner.localName === "link" || !owner.type || /^text\/css$/i.test(owner.type))) {
          const linked = owner.localName === "link";
          addSheet(null, linked ? "external" : "inline", resolveUrl(owner.href, document.baseURI), { owner });
        }
      }
      for (const sheet of document.adoptedStyleSheets ?? []) addSheet(sheet, "adopted", null);

      return { sources, rules: ordered, restricted };
    }

    /** Return a stylesheet summary with its current applicability. */
    function describeSource({ summary, conditions }) {
      const observed = readConditions(conditions);
      return observed.length ? { ...summary, condition_state: conditionState(observed) } : { ...summary };
    }

    /** List source summaries for the observation without reading any additional network resources. */
    function overview(observation) {
      return [...build(stateFor(observation)).sources.values()].map(describeSource);
    }

    /** Resolve only restricted stylesheet IDs issued for acquisition in this observation. */
    function stylesheetSources(observation, expectedVersion, ids) {
      if (!inspection || observation.page_version !== expectedVersion || inspection.page_version !== expectedVersion) return null;
      const downloads = ids.map((id) => inspection.downloads.get(id));
      if (downloads.some((download) => !download?.loading)) return null;
      return ids.map((stylesheet_id, index) => ({ stylesheet_id, url: downloads[index].url }));
    }

    /** Store detached CSSOM rules or the worker's availability reason for one source. */
    function storeDownload(download, reply) {
      if (typeof reply?.text !== "string") {
        download.unavailable_reason = reply?.unavailable_reason;
        return;
      }
      try {
        const detached = new view.CSSStyleSheet();
        detached.replaceSync(reply.text);
        download.rules = Array.from(detached.cssRules);
      } catch {
        download.unavailable_reason = "The downloaded CSS could not be parsed in a detached stylesheet.";
      }
    }

    /** Share each issued download and its outcome across concurrent reads of this inspection. */
    function fetchRestricted(state, restricted) {
      if (!acquire) return;
      const fresh = restricted.filter(({ stylesheet_id }) => !state.downloads.has(stylesheet_id));
      if (fresh.length) {
        // Publish the pending references before the worker can resolve them.
        let finish;
        const loading = new Promise((resolve) => { finish = resolve; });
        const ids = fresh.map(({ stylesheet_id, url }) => {
          state.downloads.set(stylesheet_id, { url, loading });
          return stylesheet_id;
        });
        void (async () => {
          try {
            const reply = await acquire(state.page_version, ids);
            if (!Array.isArray(reply?.sources)) return;
            const replies = new Map(reply.sources.map((item) => [item.stylesheet_id, item]));
            for (const id of ids) storeDownload(state.downloads.get(id), replies.get(id));
          } catch {
            // The current CSSOM evidence is still useful if the worker cannot answer.
          } finally {
            for (const id of ids) state.downloads.get(id).loading = null;
            finish();
          }
        })();
      }
      const pending = new Set(restricted.map(({ stylesheet_id }) => state.downloads.get(stylesheet_id)?.loading).filter(Boolean));
      if (pending.size) return Promise.all(pending);
    }

    /** Copy requested computed values while continuing to exclude protected input value evidence. */
    function computedValues(element, requested, wantedVariables) {
      const live = view.getComputedStyle(element);
      const names = requested.length ? requested : Array.from(live);
      return Object.fromEntries([...new Set([...names, ...wantedVariables])].map((property) =>
        [property, live.getPropertyValue(property)]));
    }

    /** Expand requested shorthands using a detached declaration and recognize logical/physical aliases. */
    function propertyMatcher(requested) {
      if (!requested.length) return () => true;
      const style = document.createElement("span").style;
      const names = new Set();
      const groups = new Set();
      let hasOrdinaryProperty = false;

      // Logical properties can affect a physical request, depending on the writing mode.
      function group(name) {
        if (/^(?:min-|max-)?(?:inline-size|block-size|width|height)$/.test(name)) return "size";
        if (/^(?:top|right|bottom|left)$|^inset(?:-|$)/.test(name)) return "inset";
        return /^(margin|padding|border|overflow|scroll-margin|scroll-padding)(?:-|$)/.exec(name)?.[1];
      }

      for (const requestedName of requested) {
        const name = requestedName.startsWith("--") ? requestedName : requestedName.toLowerCase();
        names.add(name);
        if (name.startsWith("--")) continue;
        hasOrdinaryProperty = true;
        style.cssText = "";
        style.setProperty(name, "initial");
        for (const property of [name, ...style]) {
          names.add(property);
          const family = group(property);
          if (family) groups.add(family);
        }
      }
      return (name) => names.has(name) || groups.has(group(name)) || (hasOrdinaryProperty && name === "all");
    }

    /** Build dependency edges from custom-property definitions on the observed ancestor chain. */
    function addDefinitions(definitions, declarations) {
      for (const declaration of declarations) {
        if (!declaration.property.startsWith("--")) continue;
        if (!definitions.has(declaration.property)) definitions.set(declaration.property, new Set());
        for (const name of declaration.variable_names ?? []) definitions.get(declaration.property).add(name);
      }
    }

    /** Read variables from selected values, using CSSOM block text when a shorthand left a gap. */
    function referencedVariables(selectedDeclarations, blockVariables, limitations) {
      const names = new Set(selectedDeclarations.flatMap(({ variable_names }) => variable_names ?? []));
      if (blockVariables.length && selectedDeclarations.some(({ property, value }) => !value && !property.startsWith("--"))) {
        limitations.add(pendingShorthand);
        for (const name of blockVariables) names.add(name);
      }
      return [...names];
    }

    /** Return a labeled reconstruction of selected declarations, retaining the original selector and context. */
    function projectRule(evidence, relevant, limitations) {
      const declarations = evidence.declarations.filter(relevant);
      const parts = declarations.filter(({ property, value }) => value || property.startsWith("--"))
        .map(({ property, value, important }) => `${property}: ${value}${important ? " !important" : ""};`);
      const css_text = `${evidence.selector ? `${evidence.selector} ` : ""}{${parts.length ? ` ${parts.join(" ")} ` : ""}}`;
      return { ...evidence, declarations, css_text, projected: true,
        variable_names: referencedVariables(declarations, evidence.variable_names, limitations) };
    }

    /** Read version-bound candidates and their dependencies for a target and its light-DOM ancestors. */
    async function inspect(request, domIndex, expectedVersion) {
      let context = domIndex.styleContext(request);
      const { observation, unavailable } = context;
      if (expectedVersion != null && observation.page_version !== expectedVersion) {
        return unavailable("The style request belongs to a previous inspection.");
      }
      if (!context.element) return unavailable(context.reason);
      const state = stateFor(observation);
      const explicitRules = new Set(request.rule_ids ?? []);
      if ([...explicitRules].some((id) => !state.issued.has(id))) {
        return unavailable("A rule reference is unknown or stale in the current observation.");
      }
      let current = build(state);
      const loading = fetchRestricted(state, current.restricted);
      if (loading) {
        await loading;
        context = domIndex.styleContext(request);
        if (context.observation.page_version !== observation.page_version) {
          return unavailable("A newer inspection started while reading stylesheets.");
        }
        if (!context.element) return context.unavailable(context.reason);
        current = build(state);
      }

      const { element, result } = context;
      const { rules } = current;
      if (explicitRules.size) {
        const available = new Set(rules.map(({ evidence }) => evidence.rule_id));
        if ([...explicitRules].some((id) => !available.has(id))) {
          return unavailable("A rule reference is unknown or stale in the current observation.");
        }
      }
      const limitations = new Set();
      const properties = request.properties ?? [];
      const wantedVariables = new Set(properties.filter((name) => name.startsWith("--")));
      const matchesProperty = properties.length || !explicitRules.size ? propertyMatcher(properties) : () => false;
      const definitions = new Map();
      const observedConditions = new Map();

      /** Sample each group of conditions once for this CSS result. */
      function observeRuleConditions(conditions) {
        if (!observedConditions.has(conditions)) {
          const current = readConditions(conditions);
          observedConditions.set(conditions, { conditions: current, condition_state: conditionState(current) });
        }
        return observedConditions.get(conditions);
      }

      const eligible = rules.filter(({ match, evidence }) => match && (explicitRules.has(evidence.rule_id)
        || evidence.declarations.some(({ property }) => matchesProperty(property) || property.startsWith("--"))));
      const elementContexts = [];
      for (let node = element; node; node = node.parentElement) {
        const inline = declarations(node.style);
        const inlineVariables = variables(node.style?.cssText ?? "");
        addDefinitions(definitions, inline);
        const inlineRefs = referencedVariables(inline.filter(({ property }) => matchesProperty(property)), inlineVariables, limitations);
        inlineRefs.forEach((name) => wantedVariables.add(name));
        const candidates = [];
        for (const { match, conditions, evidence } of eligible) {
          const state = match(node);
          if (!state) continue;
          candidates.push({ state, conditions, evidence });
          addDefinitions(definitions, evidence.declarations);
          const values = evidence.declarations.filter(({ property }) => matchesProperty(property));
          referencedVariables(values, evidence.variable_names, limitations).forEach((name) => wantedVariables.add(name));
        }
        elementContexts.push({ node, candidates, inline, inlineVariables });
      }
      for (const { evidence } of rules) {
        if (explicitRules.has(evidence.rule_id)) evidence.variable_names.forEach((name) => wantedVariables.add(name));
      }
      for (const name of wantedVariables) {
        for (const dependency of definitions.get(name) ?? []) wantedVariables.add(dependency);
      }

      const selected = new Set(explicitRules);
      const unresolvedSelectors = new Set();
      const relevant = ({ property }) => matchesProperty(property) || wantedVariables.has(property);
      const elements = elementContexts.map(({ node, candidates, inline, inlineVariables }) => {
        const selectedInline = inline.filter(relevant);
        const entry = { element_id: domIndex.elementId(node), candidate_rule_ids: [], inline: selectedInline, inactive_rule_ids: [],
          unknown_rule_ids: [], inline_variable_names: referencedVariables(selectedInline, inlineVariables, limitations) };
        for (const { state, conditions, evidence } of candidates) {
          const { rule_id } = evidence;
          if (!explicitRules.has(rule_id) && !evidence.declarations.some(relevant)) continue;
          selected.add(rule_id);
          if (state === "unknown") {
            unresolvedSelectors.add(rule_id);
            limitations.add(unknownMatch);
            continue;
          }
          entry.candidate_rule_ids.push(rule_id);
          const { condition_state } = observeRuleConditions(conditions);
          if (condition_state === "unknown") limitations.add(unknownCondition);
          if (state === "inactive" || condition_state === "inactive") entry.inactive_rule_ids.push(rule_id);
          else if (condition_state === "unknown") entry.unknown_rule_ids.push(rule_id);
        }
        if (request.include_layout) {
          const { x, y, width, height } = node.getBoundingClientRect();
          entry.bounds = { x, y, width, height };
        }
        return entry;
      });
      const dependency_rule_ids = [];
      for (const { evidence, registeredProperty } of rules) {
        if (wantedVariables.has(registeredProperty) || (selected.has(evidence.rule_id)
          && evidence.declarations.some(({ property }) => wantedVariables.has(property)))) {
          dependency_rule_ids.push(evidence.rule_id);
          selected.add(evidence.rule_id);
        }
      }
      const hasLayer = rules.some(({ evidence }) => selected.has(evidence.rule_id)
        && evidence.enclosing_rules.some((part) => part.startsWith("@layer ")));
      if (hasLayer) {
        for (const { layerOrder, evidence } of rules) if (layerOrder) selected.add(evidence.rule_id);
      }
      const output = rules.filter(({ evidence }) => selected.has(evidence.rule_id)).map(({ match, nestedRules, conditions, evidence }) => {
        const observed = { ...evidence, ...observeRuleConditions(conditions) };
        return match && (properties.length || nestedRules) && !explicitRules.has(evidence.rule_id)
          ? projectRule(observed, relevant, limitations) : observed;
      });
      output.forEach(({ rule_id }) => state.issued.add(rule_id));

      const sourceIds = new Set(output.map(({ stylesheet_id }) => stylesheet_id));
      const unavailable_sources = [];
      const stylesheets = [];
      const sourceList = [...current.sources.values()].map(describeSource);
      for (const summary of sourceList.toReversed()) {
        if (summary.unavailable_reason || summary.acquisition === "fetched_text" || sourceIds.has(summary.stylesheet_id)) {
          sourceIds.add(summary.stylesheet_id);
          if (summary.parent_stylesheet_id) sourceIds.add(summary.parent_stylesheet_id);
        }
      }
      for (const summary of sourceList) {
        if (summary.unavailable_reason) unavailable_sources.push({ ...summary });
        else if (sourceIds.has(summary.stylesheet_id)) stylesheets.push({ ...summary });
      }
      if (context.protectedInput) limitations.add("Computed values were omitted for a protected input.");
      if (context.shadowBoundary) limitations.add("Shadow styles along the target's ancestor chain are outside the light-DOM map.");
      const computed = context.protectedInput ? {} : computedValues(element, properties, wantedVariables);
      return result({ computed, elements, rules: output, dependency_rule_ids, stylesheets,
        unresolved_selector_rule_ids: output.filter(({ rule_id }) => unresolvedSelectors.has(rule_id)).map(({ rule_id }) => rule_id),
        unavailable_sources, limitations: [...limitations] }, unavailable_sources.length > 0
        || limitations.size > 0 || stylesheets.some((source) => source.limitations.length > 0));
    }

    /** Release inspection references and any downloaded rule trees. */
    function dispose() {
      disposed = true;
      inspection = undefined;
    }

    return { overview, inspect, stylesheetSources, dispose };
  }

  const api = { buildCssMap };
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.ozCssMap = api;
})();
