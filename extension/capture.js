// Runs the page maps in Chrome's isolated world and exposes them to the extension worker.
(() => {
  if (globalThis.ozPageCapture) return globalThis.ozPageCapture.identity();

  const cssIndex = globalThis.ozCssMap.buildCssMap(document,
    globalThis.chrome?.runtime?.id ? requestRestrictedStyles : null);
  const index = globalThis.ozDomMap.buildDomMap(document, cssIndex.overview);
  const { current, overview } = index;
  const screen = globalThis.ozVisibleMap?.buildVisibleMap(document, index);
  let screenInspectionVersion;

  /** Ask the extension worker to acquire issued stylesheet references for this observation. */
  function requestRestrictedStyles(page_version, stylesheet_ids) {
    return chrome.runtime.sendMessage({ type: "acquire_inspection_css", page_version, stylesheet_ids });
  }

  /** Route a read-only request through the DOM map or its connected CSS map. */
  function inspect(request, expectedVersion) {
    return request?.operation === "inspect_styles" ? cssIndex.inspect(request, index, expectedVersion) : index.inspect(request);
  }

  /** Read the active document, the ID of its latest inspection and which highlight it shows now (null for none). */
  function identity() {
    const page = { ...current(), observationVersion: index.observe().page_version, readyState: document.readyState,
      visibilityState: document.visibilityState };
    if (globalThis.ozTextScale) page.textScaleState = globalThis.ozTextScale.status();
    if (globalThis.ozSpotlight) page.highlight = globalThis.ozSpotlight.status().binding_id ?? null;
    return page;
  }

  /** Read the overview or a live batch for the requested inspection ID. */
  async function observeInspection(expectedVersion, requests, options = {}) {
    if (document.contentType !== "text/html") throw new Error("Open an HTML page and try again.");
    if (!requests) return index.startOverview(options);
    const observation = index.observe();
    if (observation.page_version !== expectedVersion) return null;
    const results = await Promise.all(requests.map((request) => request.operation==='inspect_html'&&expectedVersion===screenInspectionVersion
      ? index.inspect(request,{redactValues:true}) : inspect(request, expectedVersion)));
    if (index.observe().page_version !== expectedVersion
      || results.some((result) => result.page_version !== expectedVersion
        || result.document_id !== observation.document_id)) return null;
    return { ...observation, results };
  }

  /** Let Chrome's side-panel animation settle before establishing screenshot coordinates. */
  async function waitForScreenViewport() {
    const read=()=>JSON.stringify([innerWidth,innerHeight,scrollX,scrollY,visualViewport?.width,visualViewport?.height]);
    const start=performance.now();let previous=read(),stableSince=start;
    while(performance.now()-start<1000){
      // Covered windows pause animation frames, but their CDP surface remains capturable.
      await new Promise(resolve=>{
        let frame,timer;
        const settled=()=>{cancelAnimationFrame(frame);clearTimeout(timer);resolve();};
        frame=requestAnimationFrame(settled);timer=setTimeout(settled,50);
      });
      const next=read(),now=performance.now();
      if(next!==previous){previous=next;stableSince=now;}
      if(now-stableSince>=150)return;
    }
    throw new Error('The browser viewport is still moving. Let it settle and send again.');
  }

  /** Map rendered content without constructing a stylesheet inventory. */
  function observeScreen(query, options={}) {
    if (document.contentType !== "text/html" || !screen) throw new Error("Visible-page capture is unavailable.");
    const observed=screen.observeVisible(query,options);screenInspectionVersion=observed.page_version;return observed;
  }

  /** Input: the request text. Work: map the whole page without a picture and build the short list from the map.
   *  Output: {document_id, page_version, view_id, items, sources, cut}. */
  function observeItems(query) {
    const { document_id, page_version, view_id, elements } = observeScreen(query, { fullPage: true });
    return { document_id, page_version, view_id, ...globalThis.ozItemList.shortList(elements) };
  }

  /** Inputs: view ID, element IDs, the change's obligations and the intent.
   *  Work: bind the original observed nodes, then collect their implementation evidence. A locate request changes
   *  nothing, so it only resolves each target and is not checked again here: showing it checks the binding anew
   *  (checkedTargetNodes).
   *  Output: {binding, regions, evidence, effect_inventory?}. */
  async function observeScreenTargets(viewId, targetIds, obligations=[], intent=null) {
    const binding = screen.bindScreenTargets(viewId, targetIds, true, {intent});
    const locate = intent === "locate";
    const requests = binding.targets.flatMap(target => [
      { operation: "resolve_target", selector: target.selector },
      ...(locate ? [] : [
        { operation: "lookup_relationships", element_id: target.element_id, include_accessible_name: true },
        { operation: "inspect_styles", element_id: target.element_id, include_layout: true,
          properties: ["font-size", "line-height", "overflow", "position", "display", "width", "height", "max-height"] },
      ]),
    ]);
    if (!locate && binding.targets.length > 1) requests.unshift({ operation: "resolve_target",
      selector: binding.targets.map(target => target.selector).join(", ") });
    if (!locate) for (const region_id of new Set(binding.targets.map(target => target.owner_region_id)))
      requests.push({ operation: "inspect_html", region_id });
    const results = await Promise.all(requests.map(async request => {
      try {
        return await (request.operation === "inspect_html"
          ? index.inspect(request, { redactValues: true }) : inspect(request, binding.page_version));
      } catch (error) {
        // Target resolution is essential. Supplementary HTML/CSS details may be unavailable.
        if (request.operation === "resolve_target") throw error;
        return { ...index.observe(), request, status: "unavailable", evidence: null,
          coverage: { covered: [], pending: [], unavailable: [{
            region_id: request.region_id ?? binding.targets.find(target => target.element_id === request.element_id).owner_region_id,
            reason: "Supplementary page details could not be collected.",
          }] } };
      }
    }));
    if (!locate) screen.revalidate(binding.binding_id, true);
    const regions = index.screenRegions(binding.targets.map(target => target.owner_region_id));
    const inventory=!locate&&obligations.length&&globalThis.ozEffectCoverage?.inventory({targets:screen.targetNodes(binding.binding_id),obligations});
    return { binding, regions, evidence: { ...index.observe(), results },
      ...(inventory?{effect_inventory:globalThis.ozEffectCoverage.summarize(inventory)}:{}) };
  }

  /** Resolve issued restricted sources for a worker that targets this exact isolated document. */
  function stylesheetSources(expectedVersion, ids) {
    const sources = cssIndex.stylesheetSources(index.observe(), expectedVersion, ids);
    return sources ? { url: document.URL, sources } : null;
  }

  /** Compare a received binding with the browser-owned original before validating its live nodes. */
  function requireScreenBinding(binding,allowLayoutChange=true,requireExposure=false) {
    const current=screen?.revalidate(binding?.binding_id,allowLayoutChange,requireExposure);
    if (!current || ['document_id','page_version','view_id','binding_id'].some(key=>current[key]!==binding[key])
      || current.targets.length!==binding.targets?.length || current.targets.some(target=>!binding.targets.some(item=>
        item.element_id===target.element_id&&item.selector===target.selector&&item.owner_region_id===target.owner_region_id)))
      throw Object.assign(new Error(globalThis.ozVisibleMap.itemChanged),{code:'TARGET_CHANGED'});
    return current;
  }

  /** Input: a received binding. Work: check it as requireScreenBinding does and hand over its original nodes, so one
   *  check serves an effect that runs right away, before the page or anything else can act. Output: [{element_id, node}];
   *  throws as requireScreenBinding does. */
  function checkedTargetNodes(binding) {
    return screen.nodesOf(requireScreenBinding(binding));
  }

  globalThis.ozPageCapture = { observeScreen, observeItems, observeScreenTargets, requireScreenBinding, checkedTargetNodes, waitForScreenViewport,
    checkScreenView: (viewId, lines) => screen?.checkView(viewId, lines),
    screenCaptureSafety: viewId => screen?.captureSafety(viewId),
    screenDetailContext: viewId => screen?.detailContext(viewId),
    beginScreenCapture: viewId => screen?.beginPixelCapture(viewId),
    endScreenCapture: viewId => screen?.endPixelCapture(viewId),
    revalidateScreenTargets: bindingId => screen?.revalidate(bindingId),
    screenTargetNodes: bindingId => screen.targetNodes(bindingId), screenShows: (node, reach) => screen.shows(node, reach), current, overview, inspect, stylesheetSources, identity, observeInspection,
    bindTextScaleTargets: index.bindTextScaleTargets, describeInspectedFocusTarget: index.describeInspectedFocusTarget,
    focusInspectedTarget: index.focusInspectedTarget, verifyInspectedFocusTarget: index.verifyInspectedFocusTarget,
    readInspectedText: index.readInspectedText };
  return identity();
})();
