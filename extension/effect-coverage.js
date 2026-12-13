// Inventories original rendered content and measures requested effects independently of generated selectors.
(() => {
  if (globalThis.ozEffectCoverage) return;
  const ignored = 'script,style,noscript,template,input,textarea,select,option,[contenteditable]:not([contenteditable="false"])';
  const nonContent='script,style,noscript,template';
  const textControls='input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="image"]),textarea,select,[contenteditable]:not([contenteditable="false"])';
  const heading = 'h1,h2,h3,h4,h5,h6,[role="heading"],[itemprop~="headline"]';
  const methods = { 'font-size': 'computed-font-and-zoom', zoom: 'computed-font-and-zoom',
    'line-height': 'computed-line-height', color: 'effective-text-color',
    'background-color': 'effective-background', 'text-decoration-line': 'computed-decoration' };
  const textProperties=new Set(['font-size','zoom','line-height','color','text-decoration-line']);
  let sequence = 0;
  const ownerIds = new WeakMap();
  const colors = new Map();
  let colorContext;
  let retained;

  /** Normalize common property spellings without restricting which operations may be applied. */
  function propertyName(value) {
    const name = String(value ?? '').replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()).replaceAll('_', '-').toLowerCase();
    return ({ 'text-color': 'color', background: 'background-color', 'text-decoration': 'text-decoration-line', underline: 'text-decoration-line' })[name] ?? name;
  }

  /** Give an original node an opaque diagnostic ID without exposing text, attributes, or form values. */
  function ownerId(node) {
    if (!ownerIds.has(node)) ownerIds.set(node, `owner-${++sequence}`);
    return ownerIds.get(node);
  }

  /** Return painted rectangles, including below-fold text and display:contents descendants. */
  function rectangles(node) {
    if (node.nodeType === 3) {
      const range = document.createRange();
      range.selectNodeContents(node);
      return Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
    }
    return Array.from(node.getClientRects?.() ?? []).filter(rect => rect.width > 0 && rect.height > 0);
  }

  /** Distinguish rendered document content from hidden content without treating offscreen as hidden. */
  function rendered(node, extent = 'subtree', cache = { styles: new Map(), ancestors: new Map(), rects: new Map() }) {
    const element = node.nodeType === 3 ? node.parentElement : node;
    if (!element?.isConnected || element.closest?.(nonContent)) return false;
    const styleOf=element=>{
      if(!cache.styles.has(element))cache.styles.set(element,getComputedStyle(element));
      return cache.styles.get(element);
    };
    function ancestorsRender(element){
      if(!element)return true;
      if(cache.ancestors.has(element))return cache.ancestors.get(element);
      const style=styleOf(element);
      const result=style.display!=='none'&&Number(style.opacity)!==0&&style.contentVisibility!=='hidden'&&ancestorsRender(element.parentElement);
      cache.ancestors.set(element,result);return result;
    }
    if(!ancestorsRender(element)||styleOf(element).visibility!=='visible')return false;
    if(!cache.rects.has(node))cache.rects.set(node,rectangles(node));
    const rects = cache.rects.get(node);
    return rects.some(rect => extent !== 'visible' || rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth);
  }

  /** Read original rendered text owners once, retaining their individual text nodes locally. */
  function textOwners(roots, extent = 'subtree', cache = { styles: new Map(), ancestors: new Map(), rects: new Map() }) {
    const owners = new Map();
    for (const root of roots) {
      const walker = document.createTreeWalker(root, 4);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if(node.parentElement?.closest(ignored))continue;
        if (!node.data.trim() || !rendered(node, extent,cache)) continue;
        const owner = node.parentElement;
        if (!owners.has(owner)) owners.set(owner, []);
        const runs = owners.get(owner);
        if (!runs.includes(node)) runs.push(node);
      }
      // Native/editable fields are text owners, but their values and text nodes are never inspected.
      const controls=[...(root.matches?.(textControls)?[root]:[]),...Array.from(root.querySelectorAll?.(textControls)??[])];
      for(const control of controls)if(rendered(control,extent,cache)&&!owners.has(control))owners.set(control,[]);
    }
    return owners;
  }

  /** Resolve headline content inside original roots; a precisely selected nonsemantic title remains eligible. */
  function headlineRoots(root) {
    if (root.matches?.(heading)) return [root];
    const candidates = Array.from(root.querySelectorAll?.(heading) ?? []);
    return candidates.length ? candidates : [root];
  }

  /** Add original owners once while retaining which observed roots contain each one. */
  function addOwners(owners,candidates,targetId) {
    for(const [node,runs] of candidates){
      if(!owners.has(node))owners.set(node,{node,runs:[],owner_id:ownerId(node),target_ids:[]});
      const owner=owners.get(node);
      for(const run of runs)if(!owner.runs.includes(run))owner.runs.push(run);
      if(!owner.target_ids.includes(targetId))owner.target_ids.push(targetId);
    }
  }

  /** Select each property's relevant owners without treating empty layout boxes as painted text. */
  function effectOwners(entry,effect) {
    return textProperties.has(effect.property)?entry.text_owners:entry.owners;
  }

  /** Build property-specific original owner sets, deduplicating overlapping selected regions. */
  function inventory({targets=[],obligations=[]}={}) {
    const cache={styles:new Map(),ancestors:new Map(),rects:new Map()};
    const entries=obligations.map(obligation=>{
      const chosen=targets.filter(target=>obligation.target_ids?.includes(target.element_id));
      const owners=new Map(),text_owners=new Map();
      for(const target of chosen){
        const root=target.node;if(!root)continue;
        const extent=obligation.extent??'subtree';
        const roots=obligation.subject==='headlines'?headlineRoots(root):[root];
        let textCandidates=textOwners(roots,extent,cache);
        if(obligation.subject==='links')textCandidates=new Map([...textCandidates].filter(([node])=>node.closest('a[href],[role="link"]')));
        const candidates=obligation.subject==='elements'
          ?new Map([root,...Array.from(root.querySelectorAll?.('*')??[])].filter(node=>rendered(node,extent,cache)).map(node=>[node,[]]))
          :textCandidates;
        addOwners(owners,candidates,target.element_id);
        addOwners(text_owners,textCandidates,target.element_id);
      }
      const effects=[...new Map((obligation.effects??[]).map(effect=>{
        const normalized={...effect,property:propertyName(effect.property),mode:effect.mode??'set'};
        return [JSON.stringify(normalized),normalized];
      })).values()];
      return {obligation,owners:[...owners.values()],text_owners:[...text_owners.values()],effects,
        missing_targets:(obligation.target_ids??[]).filter(id=>!chosen.some(target=>target.element_id===id&&target.node))};
    });
    return {entries,targets};
  }

  /** Export property-specific counts only; nodes and their words stay in this browser world. */
  function summarize(inventory) {
    return {obligations:inventory.entries.map(entry=>({
      obligation_id:entry.obligation.obligation_id,target_ids:entry.obligation.target_ids,
      effects:entry.effects.map(effect=>({...effect,expected:effectOwners(entry,effect).length,method:methods[effect.property]??'unmeasured'})),
      ...(entry.missing_targets.length?{missing_target_ids:entry.missing_targets}:{})
    }))};
  }

  /** Describe an original owner from its nearest bound root using only element positions, never IDs or content. */
  function ownerLocation(owner,targets) {
    let best;
    for(const target of targets){
      if(!owner.target_ids.includes(target.element_id)||!target.node?.contains(owner.node))continue;
      const steps=[];let node=owner.node;
      while(node!==target.node&&node.parentElement){
        const parent=node.parentElement,index=Array.prototype.indexOf.call(parent.children,node)+1;
        steps.unshift(`:nth-child(${index})`);node=parent;
      }
      if(node!==target.node)continue;
      if(!best||steps.length<best.depth)best={depth:steps.length,target_id:target.element_id,
        relative_selector:':scope'+(steps.length?' > '+steps.join(' > '):''),tag:owner.node.localName.toLowerCase()};
    }
    if(!best)return null;
    const {depth,...location}=best;return Object.freeze(location);
  }

  /** Read the product of CSS zoom factors; ancestor zoom changes the apparent text size. */
  function zoomOf(element) {
    let zoom = 1;
    for (let node = element; node; node = node.parentElement) {
      const value = getComputedStyle(node).zoom;
      const factor = value?.endsWith('%') ? parseFloat(value) / 100 : parseFloat(value);
      if (Number.isFinite(factor) && factor > 0) zoom *= factor;
    }
    return zoom;
  }

  /** Parse browser-computed RGB colors, retaining alpha for transparent ancestor composition. */
  function rgba(value) {
    const match = String(value).match(/^rgba?\((.*)\)$/);
    if (!match) return null;
    const parts = match[1].replace('/', ' ').split(/[ ,]+/).filter(Boolean);
    if (parts.length < 3) return null;
    return parts.map((part, index) => part.endsWith('%') ? parseFloat(part) * (index < 3 ? 2.55 : .01) : Number(part)).concat(parts.length === 3 ? [1] : []);
  }

  /** Composite a foreground over a known background. */
  function composite(top, bottom) {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    if (!alpha) return [0, 0, 0, 0];
    return [0, 1, 2].map(index => (top[index] * top[3] + bottom[index] * bottom[3] * (1 - top[3])) / alpha).concat(alpha);
  }

  /** Read the visible background beneath this owner; images, filters and blends remain uncertain. */
  function backgroundOf(element) {
    let color = [0, 0, 0, 0];
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.mixBlendMode !== 'normal' || style.filter !== 'none' || Number(style.opacity) !== 1) return null;
      if (color[3] >= .999) continue;
      if (style.backgroundImage !== 'none') return null;
      const current = rgba(style.backgroundColor);
      if (!current) return null;
      color = composite(color, current);
    }
    // The browser/user canvas color is not a page-owned CSS declaration.
    return color[3] >= .999 ? color : null;
  }

  /** Read effective requested values and retain uncertain rendering as unknown, never success. */
  function read(node, property) {
    const style = getComputedStyle(node);
    const zoom = zoomOf(node);
    if (property === 'font-size') return { value: parseFloat(style.fontSize) * zoom, css: parseFloat(style.fontSize), zoom };
    if (property === 'zoom') return { value: zoom, zoom };
    if (property === 'line-height') return { value: /^\d/.test(style.lineHeight) ? parseFloat(style.lineHeight) * zoom : null, zoom };
    if (property === 'background-color') return { value: backgroundOf(node) };
    if (property === 'color') {
      for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
        const current = getComputedStyle(ancestor);
        if (Number(current.opacity) !== 1 || current.filter !== 'none' || current.mixBlendMode !== 'normal') return { value: null };
      }
      const svg=node.namespaceURI==='http://www.w3.org/2000/svg';
      if(svg&&Number(style.fillOpacity)!==1)return {value:null};
      const fill = svg?style.fill:style.webkitTextFillColor || style.color;
      const color = rgba(fill);
      return { value: color && (color[3] >= .999 ? color : backgroundOf(node) && composite(color, backgroundOf(node))) };
    }
    if (property === 'text-decoration-line') {
      const lines = new Set();
      for (let ancestor = node; ancestor; ancestor = ancestor.parentElement) {
        const decorated=getComputedStyle(ancestor);
        const color=rgba(decorated.textDecorationColor);
        if(decorated.textDecorationThickness!=='0px'&&color?.[3]!==0)
          for (const line of decorated.textDecorationLine.split(' ')) if (line !== 'none') lines.add(line);
        // Ancestor decorations do not propagate inside atomic inline or out-of-flow boxes.
        if(['inline-block','inline-flex','inline-grid'].includes(decorated.display)
          ||['absolute','fixed'].includes(decorated.position)||decorated.cssFloat!=='none')break;
      }
      return { value: [...lines].sort().join(' ') || 'none' };
    }
    return { value: null };
  }

  /** Capture original values before any preview write, sharing one baseline for overlapping obligations. */
  function baseline(inventory, correlation = {}) {
    const key = correlation.request_id && [correlation.request_id, correlation.document_id, correlation.page_version].join(':');
    // A correction may add original roots, but existing owners keep their first-Preview baseline.
    const values = key && retained?.key === key ? retained.values : new Map();
    const locations=new Map();
    for(const entry of inventory.entries)for(const effect of entry.effects)for(const owner of effectOwners(entry,effect)){
      const {node}=owner;
      if(!locations.has(owner))locations.set(owner,ownerLocation(owner,inventory.targets));
      if(!values.has(node))values.set(node,new Map());
      if(!values.get(node).has(effect.property))values.get(node).set(effect.property,read(node,effect.property));
    }
    if (key) retained = { key, values };
    return { inventory, values, locations, correlation };
  }

  /** Resolve ordinary CSS values through an isolated style declaration and the owner's baseline units. */
  function desired(effect, original, current, node) {
    if (effect.mode === 'multiply') return typeof original?.value === 'number' && Number.isFinite(Number(effect.value))
      ? original.value * Number(effect.value) : null;
    const value = String(effect.value).trim();
    if (effect.property === 'color' || effect.property === 'background-color') {
      if (/^(currentcolor|inherit|initial|unset|revert)/i.test(value) || value.includes('var(')) return null;
      const probe = document.createElement('span');
      probe.style.color = value;
      if (!probe.style.color) return null;
      // A canvas normalizes named and hexadecimal colors without inserting a node in the page.
      if(colors.has(value))return colors.get(value);
      colorContext??=document.createElement('canvas').getContext('2d');
      if (!colorContext) return null;
      colorContext.fillStyle = value;
      const normalized = colorContext.fillStyle;
      const color=/^#[0-9a-f]{6}$/i.test(normalized)?[1, 3, 5].map(index => parseInt(normalized.slice(index, index + 2), 16)).concat(1):rgba(normalized);
      colors.set(value,color);return color;
    }
    if (effect.property === 'text-decoration-line') return value === 'true' ? 'underline' : value === 'false' ? 'none' : value.split(/\s+/).sort().join(' ');
    const number = Number.parseFloat(value);
    if (!Number.isFinite(number)) return null;
    if (effect.property === 'zoom') return value.endsWith('%') ? number / 100 : number;
    if (effect.property === 'font-size' || effect.property === 'line-height') {
      const scale = current?.zoom ?? 1;
      if (/^-?[\d.]+px$/.test(value)) return number * scale;
      if (effect.property === 'line-height' && /^-?[\d.]+$/.test(value)) return number * parseFloat(getComputedStyle(node).fontSize) * scale;
      if (effect.property === 'font-size' && typeof effect.value === 'number') return number * scale;
    }
    return null;
  }

  /** Compare measured CSS values with a small rounding tolerance. */
  function equivalent(actual, expected) {
    if (Array.isArray(actual) && Array.isArray(expected)) return actual.every((value, index) => Math.abs(value - expected[index]) <= (index === 3 ? .01 : 1));
    if (typeof actual === 'number' && typeof expected === 'number') return Math.abs(actual - expected) <= Math.max(.3, Math.abs(expected) * .015);
    return actual === expected;
  }

  /** Keep diagnostics within the supported CSS-value contract, including unknown computed values. */
  function diagnosticValue(value) {
    if(typeof value==='string')return value;
    if(typeof value==='number')return Number.isFinite(value)?value:null;
    if(Array.isArray(value)&&value.length===4&&value.every(Number.isFinite))return [...value];
    return null;
  }

  /** Report each original owner once per effect with bounded text-free diagnostics. */
  function measure(snapshot) {
    const cache={styles:new Map(),ancestors:new Map(),rects:new Map()};
    const obligations = snapshot.inventory.entries.map(entry => ({
      obligation_id: entry.obligation.obligation_id, target_ids: entry.obligation.target_ids,
      effects: entry.effects.map(effect => {
        const owners=effectOwners(entry,effect);
        const result = { ...effect, expected: owners.length, satisfied: 0, unsatisfied: 0, unavailable: 0, unknown: 0,
          method: methods[effect.property] ?? 'unmeasured', samples: [] };
        for (const owner of owners) {
          let outcome,reason,actualValue=null,expectedValue=null;
          if (!owner.node.isConnected || owner.runs.some(run => !run.isConnected || run.parentElement !== owner.node)) {
            outcome = 'unavailable'; reason = 'original_owner_unavailable';
          } else if (!rendered(owner.runs[0] ?? owner.node,'subtree',cache)) {
            outcome = 'unavailable'; reason = 'original_content_not_rendered';
          } else {
            const original = snapshot.values.get(owner.node)?.get(effect.property);
            const actual = read(owner.node, effect.property);
            const expected = desired(effect, original, actual, owner.node);
            actualValue=diagnosticValue(actual.value);expectedValue=diagnosticValue(expected);
            if (actual.value == null || expected == null || result.method === 'unmeasured') {
              outcome = 'unknown'; reason = result.method === 'unmeasured' ? 'property_not_measured' : 'effective_value_unknown';
            } else { outcome = equivalent(actual.value, expected) ? 'satisfied' : 'unsatisfied'; reason = 'requested_value_not_reached'; }
          }
          result[outcome]++;
          if(outcome!=='satisfied'&&result.samples.length<5)result.samples.push({
            owner_id:owner.owner_id,target_ids:owner.target_ids,reason,...snapshot.locations.get(owner),
            ...(result.method!=='unmeasured'?{actual:actualValue,expected:expectedValue}:{}),
          });
        }
        return result;
      }),
      ...(entry.missing_targets.length ? { missing_target_ids: entry.missing_targets } : {}),
    }));
    const effects = obligations.flatMap(obligation => obligation.effects);
    const complete = effects.length > 0 && effects.every(effect => effect.expected > 0 && effect.satisfied === effect.expected)
      && obligations.every(obligation => !obligation.missing_target_ids?.length);
    const has_gaps = obligations.some(obligation => obligation.missing_target_ids?.length)
      || effects.some(effect => effect.method !== 'unmeasured' && (!effect.expected || effect.unsatisfied || effect.unavailable));
    return { ...snapshot.correlation, obligations, complete, has_gaps };
  }

  globalThis.ozEffectCoverage = Object.freeze({ inventory, summarize, baseline, measure, textOwners, propertyName, zoomOf });
})();
