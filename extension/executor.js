// Runs in the extension's USER_SCRIPT world. The journal belongs to this document.
(() => {
  if (globalThis.ozPreview) return;
  let active;
  let busy = false;
  let prepared;
  let cancelledOperation;

  /** Enumerate the supplied subtree, including text and fragment nodes. */
  function subtree(node) {
    const nodes = [node];
    for (let index = 0; index < nodes.length; index++) nodes.push(...Array.from(nodes[index].childNodes ?? []));
    return nodes;
  }

  /** Retain a node's own words and control meaning, without tying it to incidental site styling. */
  function meaning(node) {
    const text = Array.from(node.childNodes ?? []).filter(child => child.nodeType === 3)
      .map(child => [child, child.data]);
    const attributes = ['role', 'aria-label', 'aria-labelledby', 'href', 'type', 'name', 'alt', 'title']
      .map(name => node.getAttribute?.(name) ?? null);
    const control = node.matches?.('a,button,input,select,textarea,[role="button"],[role="link"]')
      ? node.textContent : null;
    return { text, attributes: JSON.stringify(attributes), control, data: node.nodeType === 3 ? node.data : null };
  }

  /** Check relevant text and control semantics while allowing class, style and geometry changes. */
  function sameMeaning(node, expected) {
    const current = meaning(node);
    return current.attributes === expected.attributes && current.control === expected.control && current.data === expected.data
      && current.text.length === expected.text.length
      && current.text.every(([child, value], index) => child === expected.text[index][0] && value === expected.text[index][1]);
  }

  /** Test live membership in any originally selected container. */
  function withinBinding(record, node) {
    if (!node || typeof node.nodeType !== 'number') return false;
    return record.binding.targets.some(target => target.node === node || target.node.contains?.(node));
  }

  /** Recognize nodes detached by this preview so tracked removals and moves remain possible. */
  function removedByPreview(record, node) {
    if (node.isConnected) return false;
    for (let parent = node; parent; parent = parent.parentNode) if (record.removed?.has(parent)) return true;
    return false;
  }

  /** Resolve a node or CSS selector once and validate the complete target list before any write. */
  function helperTargets(name, target) {
    let targets;
    if (typeof target === 'string') {
      try { targets = Array.from(document.querySelectorAll(target)); }
      catch { throw new Error('The preview target selector is invalid.'); }
      if (!targets.length) throw new Error('The preview target selector matched no elements.');
    } else targets = [target];
    if (name === 'insertNode' && targets.length !== 1)
      throw new Error('An insertion needs exactly one target parent.');
    for (const node of targets) {
      const isNode = node && (typeof Node === 'function' ? node instanceof Node : typeof node.nodeType === 'number');
      const listenerTarget = name === 'listen' && (node === globalThis || node === document);
      if (!isNode && !listenerTarget) throw new Error('A preview target must be a DOM node or CSS selector.');
      if ((name === 'setStyle' || name === 'setTextStyle') && typeof node.style?.setProperty !== 'function'
        || name === 'setAttribute' && typeof node.setAttribute !== 'function'
        || name === 'listen' && typeof node.addEventListener !== 'function'
        || name === 'insertNode' && typeof node.insertBefore !== 'function')
        throw new Error(`The preview target does not support ${name}.`);
    }
    return targets;
  }

  /** Capture selected roots and their original descendants before the final isolated-world check. */
  function prepareBinding(bindingId,selectors,options={}) {
    if(active||busy||!bindingId||!Array.isArray(selectors)||!selectors.length)throw new Error('The original target binding is unavailable.');
    const originals = new WeakMap();
    const targets=selectors.map((selector,index)=>{
      const matches=Array.from(document.querySelectorAll(selector));
      if(matches.length!==1)throw new Error('A selected original target changed.');
      const node=matches[0];
      for (const original of subtree(node))
        originals.set(original, meaning(original));
      return {selector,node,element_id:options.targets?.[index]?.element_id};
    });
    const coverage=globalThis.ozEffectCoverage;
    const inventory=coverage&&options.obligations?.length?coverage.inventory({targets,obligations:options.obligations}):null;
    const textOwners=coverage?coverage.textOwners(targets.map(target=>target.node)):null;
    prepared={bindingId,targets,originals,inventory,textOwners,correlation:options.correlation};return true;
  }

  /** Refuse replaced roots or changed target meaning, including during asynchronous generated work. */
  function requireBinding(record,initial=false) {
    if(!record.binding)return;
    for(const target of record.binding.targets){
      const node=target.node;
      if((!node.isConnected&&!removedByPreview(record,node))||!sameMeaning(node,record.binding.originals.get(node)))
        throw new Error('A selected original target changed. Send again.');
      if(initial){
        const matches=Array.from(document.querySelectorAll(target.selector));
        if(matches.length!==1||matches[0]!==node)
          throw new Error('A selected original target changed. Send again.');
      }
    }
  }

  /** Recheck written nodes once after asynchronous application without repeatedly walking the whole change set. */
  function requireWrittenTargets(record) {
    if(!record.binding)return;
    for (const node of record.touched) {
      const expected = record.binding.originals.get(node);
      if ((!withinBinding(record,node) && !removedByPreview(record,node)) || (expected && !sameMeaning(node,expected)))
        throw new Error('An original selected descendant changed. Send again.');
    }
  }

  /** Return a copy of the active version and whether cleanup needs to be retried. */
  function status() {
    return { version: active?.version ?? null, cleanupPending: Boolean(active && !active.live),
      ...(active?.effectBaseline?{effectReceipt:globalThis.ozEffectCoverage.measure(active.effectBaseline)}:{}) };
  }

  /** Read each inline longhand and its priority, including those set by a shorthand. */
  function declarations(style) {
    return new Map(Array.from(style, (key) => [key, [style.getPropertyValue(key), style.getPropertyPriority(key)]]));
  }

  /** Compare one CSSOM declaration's value and priority in two ordered snapshots. */
  function sameDeclaration(left, right, key) {
    return left.get(key)?.[0] === right.get(key)?.[0] && left.get(key)?.[1] === right.get(key)?.[1];
  }

  /** Merge preview-owned declarations back into their old positions among surviving site styles. */
  function restoreStyles(element, before, after) {
    const live = declarations(element.style);
    const commonBefore = [...before.keys()].filter((key) => after.has(key) && sameDeclaration(before, after, key));
    const commonAfter = [...after.keys()].filter((key) => before.has(key) && sameDeclaration(before, after, key));
    const reordered = new Set(commonAfter.filter((key, index) => key !== commonBefore[index]));
    const owned = new Set([...new Set([...before.keys(), ...after.keys()])].filter((key) =>
      (reordered.has(key) || !sameDeclaration(before, after, key)) && sameDeclaration(live, after, key)));
    if (!owned.size) return;
    const order = [...live.keys()].filter((key) => !owned.has(key));
    const original = [...before.keys()];
    let previous;
    for (const key of original) {
      if (owned.has(key)) {
        // Reinsert before the next surviving original if this was the first declaration.
        const next = previous === undefined ? original.find((item) => order.includes(item)) : undefined;
        const at = previous !== undefined ? order.indexOf(previous) + 1 : next === undefined ? 0 : order.indexOf(next);
        order.splice(at, 0, key);
      }
      if (order.includes(key)) previous = key;
    }
    const merged = element.ownerDocument.createElement("span").style;
    for (const key of order) merged.setProperty(key, ...(owned.has(key) ? before : live).get(key));
    element.style.cssText = merged.cssText;
  }

  /** Record the exact inline declaration order and merge subsequent site edits during undo. */
  function editStyle(journal, element, edit) {
    const { style } = element;
    const original = element.getAttribute("style");
    const before = declarations(style);
    edit();
    const written = element.getAttribute("style");
    const after = declarations(style);
    journal.push(() => {
      if (element.getAttribute("style") === written) {
        if (original === null) element.removeAttribute("style");
        else element.setAttribute("style", original);
      } else {
        restoreStyles(element, before, after);
        if (original === null && !style.length && element.getAttribute("style") === "") element.removeAttribute("style");
      }
    });
  }

  /** Capture the actual parent and neighboring nodes without copying form values or markup. */
  function position(node) {
    return { parent: node.parentNode, previous: node.previousSibling, next: node.nextSibling };
  }

  /** Return a node to its recorded parent, using a surviving neighbor when possible. */
  function restore(node, { parent, next, previous }) {
    if (!parent) node.remove();
    else if (next?.parentNode === parent) parent.insertBefore(node, next);
    else if (previous?.parentNode === parent) parent.insertBefore(node, previous.nextSibling);
    else parent.appendChild(node);
  }

  /** Check whether a site moved a preview insertion across either surviving neighbor. */
  function stillPlaced(node, { parent, previous, next }) {
    return node.parentNode === parent
      && (previous?.parentNode !== parent || Boolean(previous.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING))
      && (next?.parentNode !== parent || Boolean(next.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING));
  }

  /** Check whether reverting an input attribute can still represent a subsequent user edit. */
  function canRetainInput(input, name, previous) {
    const copy = input.cloneNode(false);
    if (previous === null) copy.removeAttribute(name);
    else copy.setAttribute(name, previous);
    if (copy.type === "file" || input.type === "file") return copy.type === input.type;
    copy.value = input.value;
    return copy.value === input.value;
  }

  /** Create the Programmer's helpers bound to one live journal, including event-handler writes. */
  function helpers(record) {
    const { journal } = record;
    const api={
      /** Override site declarations for a requested property, preserving its old value and priority for Undo. */
      setStyle(element, property, value, priority='important') {
        if (record.live) editStyle(journal, element, () => element.style.setProperty(property, value, priority));
      },
      /** Explicitly style each original rendered text owner, using one baseline for relative writes. */
      setTextStyle(element, property, value, mode='set') {
        if (!record.live) return;
        const normalized=globalThis.ozEffectCoverage.propertyName(property);
        const key=JSON.stringify([normalized,value,mode]);
        if (!record.textWrites.has(element)) record.textWrites.set(element,new Set());
        if (record.textWrites.get(element).has(key)) return;
        let written=value;
        if(mode==='set'&&normalized==='font-size'&&typeof value==='number')written=`${value}px`;
        if(mode==='multiply'){
          const baseline=record.textBaselines.get(element)?.get(normalized);
          const factor=Number(value);
          // A valid computed value such as line-height:normal has no numeric baseline to multiply.
          // Keep other requested changes useful; its measurement remains unknown.
          if(!Number.isFinite(factor)||!Number.isFinite(baseline?.value))return;
          const coverage=globalThis.ozEffectCoverage;
          const zoom=coverage.zoomOf(element);
          const original=record.effectBaseline?.values.get(element)?.get(normalized)?.value;
          const effective=typeof original==='number'?original:normalized==='zoom'?baseline.zoom:baseline.value*baseline.zoom;
          written=normalized==='zoom'?String(effective*factor/(element.parentElement?coverage.zoomOf(element.parentElement):1))
            :`${effective*factor/zoom}px`;
        }
        // Explicit descendant styling must also override an existing stylesheet !important declaration.
        editStyle(journal,element,()=>element.style.setProperty(normalized,String(written),'important'));
        record.textWrites.get(element).add(key);
      },
      /** Set or remove an attribute, retaining later changes made by the site. */
      setAttribute(element, name, value) {
        if (!record.live) return;
        const write = (value) => value === null ? element.removeAttribute(name) : element.setAttribute(name, value);
        if (name.toLowerCase() === "style" && element.style) {
          editStyle(journal, element, () => write(value));
          return;
        }
        const previous = element.getAttribute(name);
        // A browser can sanitize live input even when only its markup was edited.
        const trackInput = element.localName === "input" && ["type", "value", "min", "max", "step", "multiple"].includes(name.toLowerCase());
        const previousValue = trackInput && element.value;
        const previousFiles = trackInput && element.files;
        write(value);
        const written = element.getAttribute(name);
        const writtenValue = trackInput && element.value;
        journal.push(() => {
          if (element.getAttribute(name) !== written) return;
          if (trackInput && element.value !== writtenValue && !canRetainInput(element, name, previous)) return;
          const restoreValue = trackInput && (element.value === writtenValue ? previousValue : element.value);
          write(previous);
          if (!trackInput || element.value === restoreValue) return;
          if (element.type === "file") {
            if (previousFiles && restoreValue === previousValue) element.files = previousFiles;
          } else element.value = restoreValue;
        });
      },
      /** Insert a node or fragment and retain the prior position of each moved child. */
      insertNode(parent, node, before = null) {
        if (!record.live) return;
        const nodes = node.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? [...node.childNodes] : [node];
        const positions = nodes.map(position);
        parent.insertBefore(node, before);
        nodes.forEach((child, index) => {
          const written = position(child);
          journal.push(() => { if (stillPlaced(child, written)) restore(child, positions[index]); });
        });
      },
      /** Detach a live node and return that same instance during undo if still detached. */
      removeNode(node) {
        if (!record.live || !node.parentNode) return;
        const previous = position(node);
        previous.parent.removeChild(node);
        journal.push(() => { if (!node.parentNode) restore(node, previous); });
      },
      /** Install a removable listener without taking ownership of the site's listeners. */
      listen(target, event, handler, options) {
        if (!record.live) return;
        const capture = typeof options === "boolean" ? options : Boolean(options?.capture);
        function listener(...args) {
          if (record.live) return typeof handler === "function" ? handler.apply(this, args) : handler.handleEvent(...args);
        }
        target.addEventListener(event, listener, options);
        journal.push(() => target.removeEventListener(event, listener, capture));
      },
      /** Register additional resource cleanup in the order the resources were acquired. */
      onCleanup(callback) {
        if (!record.live) return;
        if (typeof callback !== "function") throw new Error("Preview cleanup requires a function.");
        journal.push(callback);
      },
    };
    for(const [name,operation] of Object.entries(api))api[name]=(...args)=>{
      if(!record.live)return;
      requireBinding(record);
      if(name==='onCleanup')return operation(...args);
      let targets=helperTargets(name,args[0]);
      if(name==='setTextStyle'){
        const coverage=globalThis.ozEffectCoverage;
        if(!coverage)throw new Error('The text-style helper is unavailable.');
        // Expand only this explicit helper's original roots, never arbitrary adjacent regions.
        const roots=targets;
        if(record.binding&&roots.some(root=>!withinBinding(record,root)||!record.binding.originals.has(root)))
          throw new Error('The write is outside the original selected subtree.');
        const owners=record.binding?.textOwners??coverage.textOwners(roots);
        targets=[...owners.keys()].filter(node=>roots.some(root=>root===node||root.contains(node)));
        const property=coverage.propertyName(args[1]);
        // Read every original value before the first owner write changes descendant inheritance.
        for(const node of targets){
          if(!record.textBaselines.has(node))record.textBaselines.set(node,new Map());
          if(!record.textBaselines.get(node).has(property))record.textBaselines.get(node).set(property,
            {value:parseFloat(getComputedStyle(node).getPropertyValue(property)),zoom:coverage.zoomOf(node)});
        }
      }
      if(name==='insertNode'){
        const node=args[1];
        if(!node||(typeof Node==='function'?!(node instanceof Node):typeof node.nodeType!=='number'))
          throw new Error('The inserted value must be a DOM node or document fragment.');
        if(args[2]!=null&&args[2].parentNode!==targets[0])
          throw new Error('The insertion reference must be a child of its target parent.');
      }
      if(!record.binding){for(const target of targets)operation(target,...args.slice(1));return;}
      const authorized = node => (withinBinding(record,node) || removedByPreview(record,node))
        && (record.binding.originals.has(node) || record.owned.has(node));
      const requireMeaning = node => {
        const expected = record.binding.originals.get(node);
        if (expected && !sameMeaning(node, expected)) throw new Error('An original selected descendant changed. Send again.');
      };
      const checkTarget = target => {
        if(!(name==='listen'&&(target===globalThis||target===document))&&!authorized(target))
          throw new Error('The write is outside the original selected subtree.');
        requireMeaning(target);
        // A nested label still belongs to the original control whose purpose it describes.
        for(let parent=target.parentNode;parent;parent=parent.parentNode)
          if(record.binding.originals.get(parent)?.control!==null&&record.binding.originals.has(parent))requireMeaning(parent);
      };
      // A mixed in-scope/outside selector fails as one operation before changing any match.
      targets.forEach(checkTarget);
      let inserted = [];
      if(name==='insertNode'){
        inserted=subtree(args[1]);
        for (const node of inserted) {
          if ((node.isConnected || record.binding.originals.has(node)) && !authorized(node)
            && !removedByPreview(record,node))
            throw new Error('Cannot move an element outside the original selected subtree.');
          requireMeaning(node);
        }
      }
      for(const target of targets){
        requireBinding(record);checkTarget(target);
        const previousParent = name === 'removeNode' ? target.parentNode : name === 'insertNode' ? args[1].parentNode : null;
        operation(target,...args.slice(1));
        if(name==='removeNode')record.removed.add(target);
        for (const node of inserted) if (!record.binding.originals.has(node)) record.owned.add(node);
        if(authorized(target))record.touched.add(target);
        for(const node of inserted)if(node.nodeType!==Node.DOCUMENT_FRAGMENT_NODE)record.touched.add(node);
        // Update only semantics intentionally changed by this operation, retaining other original baselines.
        for (const start of [target, previousParent]) for (let node = start; node; node = node.parentNode) {
          if (record.binding.originals.has(node)) record.binding.originals.set(node, meaning(node));
        }
      }
    };
    /** Use the same selected text operations in generic and packaged execution paths. */
    const selectedRoots=()=>{
      if(!record.binding?.targets?.length)throw new Error('This text operation needs the original selected regions.');
      requireBinding(record);return record.binding.targets.map(target=>target.node);
    };
    api.scaleText=factor=>{
      if(!record.live)return;
      const amount=Number(factor);
      if(!Number.isFinite(amount)||amount<=0)throw new Error('Text scaling needs a positive finite factor.');
      for(const root of selectedRoots())api.setTextStyle(root,'font-size',amount,'multiply');
    };
    api.allowTextWrap=()=>{
      if(!record.live)return;
      for(const root of selectedRoots()){
        for(const [property,value] of Object.entries({'white-space':'normal','overflow-wrap':'anywhere',height:'auto','max-height':'none','-webkit-line-clamp':'none'}))
          api.setStyle(root,property,value);
        api.setTextStyle(root,'line-height','1.4');
      }
    };
    return Object.freeze(api);
  }

  /** Disable late helpers, unwind in reverse order and keep failed cleanup available for retry. */
  async function cleanup(record) {
    record.live = false;
    if(record.cleanup)return record.cleanup;
    record.cleanup=(async()=>{
      const failed = [];
      for (const revert of record.journal.reverse()) {
        try { await revert(); } catch { failed.push(revert); }
      }
      record.journal = failed.reverse();
      if (failed.length) throw new Error("Some preview changes still need cleanup. Try Undo preview again.");
      if(active===record)active = undefined;
    })();
    try{await record.cleanup;}finally{record.cleanup=null;}
  }

  /** Revoke only the initiating operation, including a dispatch that has not reached this world yet. */
  async function cancel(operationId) {
    cancelledOperation=operationId;
    const record=active;
    if(!record||record.operationId!==operationId)return status();
    record.cancelled=true;
    record.live=false;
    record.cancelWait?.();
    await cleanup(record);
    return status();
  }

  /** Apply a checked entry point once, after validating its URL and live prerequisites. */
  async function apply({ version, url, origin, required_selectors, binding_id, operation_id }, entry) {
    if(operation_id&&operation_id===cancelledOperation)throw new Error('The preview was cancelled.');
    if (busy) throw new Error("A preview operation is in progress.");
    if (location.href.split("#", 1)[0] !== url.split("#", 1)[0] || location.origin !== origin) {
      throw new Error("The page address changed. Send again.");
    }
    if (active?.version === version && active.live) return status();
    if (active) throw new Error("Undo the current preview first.");
    for (const selector of required_selectors) {
      if (document.querySelectorAll(selector).length !== 1) throw new Error("A required page element is missing or ambiguous.");
    }
    const binding=binding_id&&prepared?.bindingId===binding_id?prepared:undefined;
    if(binding_id&&!binding)throw new Error('The original target binding expired.');
    if(binding_id){prepared=undefined;requireBinding({binding},true);}
    const effectBaseline=binding?.inventory?globalThis.ozEffectCoverage.baseline(binding.inventory,
      {...binding.correlation,artifact_version:version}):null;
    busy = true;
    const record=active = { version, operationId:operation_id, live: true, applying:true, journal: [],binding,effectBaseline,textWrites:new Map(),textBaselines:new Map(),
      owned:new WeakSet(),removed:new WeakSet(),touched:new Set() };
    // Preserve inherited numeric values before any helper can change an ancestor's appearance.
    if(binding?.textOwners)for(const node of binding.textOwners.keys()){
      const style=getComputedStyle(node),zoom=globalThis.ozEffectCoverage.zoomOf(node);
      record.textBaselines.set(node,new Map(['font-size','line-height','zoom'].map(property=>
        [property,{value:parseFloat(style.getPropertyValue(property)),zoom}])));
    }
    try {
      const cancelled=new Promise(resolve=>{record.cancelWait=resolve;});
      await Promise.race([entry(helpers(record)),cancelled]);
      if(record.cancelled)throw new Error('The preview was cancelled.');
      requireBinding(record);
      requireWrittenTargets(record);
      return status();
    } catch (error) {
      await cleanup(record);
      throw new Error(`Preview failed. ${error?.message ?? String(error)}`);
    } finally {
      record.applying=false;
      busy = false;
    }
  }

  /** Undo the document's active preview and report the resulting version. */
  async function undo() {
    if (busy&&active?.applying)return cancel(active.operationId);
    if (busy&&active?.cleanup){await active.cleanup;return status();}
    if (busy) throw new Error("A preview operation is in progress.");
    busy = true;
    try {
      if (active) await cleanup(active);
      return status();
    } finally {
      busy = false;
    }
  }

  globalThis.ozPreview = Object.freeze({ status, apply, undo, cancel, prepareBinding });
})();
