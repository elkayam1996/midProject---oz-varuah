// Capture masked viewport, document overview and requested readable regions; raw pixels remain ephemeral.
let screenCaptureQueue = Promise.resolve();
let lastScreenCapture = 0;

/** Bound a browser read without allowing its late result to advance a failed request. */
async function screenRead(operation,stage,signal) {
  let timer,aborted;
  const cancellation=signal?new Promise((_,reject)=>{
    aborted=()=>reject(Object.assign(new Error('Screen capture was cancelled.'),{code:'SCREEN_CAPTURE_CANCELLED'}));
    if(signal.aborted)aborted();else signal.addEventListener('abort',aborted,{once:true});
  }):new Promise(()=>{});
  try{return await Promise.race([operation,cancellation,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Object.assign(new Error(`Chrome timed out while ${stage}. Wait for the page to settle and send again.`),
      {code:'SCREEN_CAPTURE_TIMEOUT'})),CAPTURE_TIMEOUT);
  })]);}finally{clearTimeout(timer);if(aborted)signal.removeEventListener('abort',aborted);}
}

/** Respect Chrome's extension-wide screenshot rate limit, including consistency retries. */
function captureScreenPixels(windowId,signal) {
  const next = screenCaptureQueue.catch(() => {}).then(async () => {
    const wait = 550 - (Date.now() - lastScreenCapture);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    if(signal?.aborted)throw Object.assign(new Error('Screen capture was cancelled.'),{code:'SCREEN_CAPTURE_CANCELLED'});
    lastScreenCapture = Date.now();
    return screenRead(chrome.tabs.captureVisibleTab(windowId, { format: 'png' }), 'capturing the screenshot',signal);
  });
  screenCaptureQueue = next.then(() => undefined, () => undefined);
  return next;
}

// A stalled attach keeps this tab reserved until its late result has been detached. Other requests fall back.
const debuggerCaptures=new Map();

/** Own one temporary debugger session across mapping and every image in the observation. */
async function withCaptureDebugger(page,options,capture) {
  if(!chrome.debugger||debuggerCaptures.has(page.tabId))throw new Error('Document capture is unavailable.');
  const target={tabId:page.tabId},state={attached:false,abandoned:false};
  debuggerCaptures.set(page.tabId,state);
  const release=()=>{if(debuggerCaptures.get(page.tabId)===state)debuggerCaptures.delete(page.tabId);};
  const detach=async()=>{
    if(!state.attached)return;
    state.attached=false;
    try{await screenRead(chrome.debugger.detach(target),'detaching the page capture');}catch{/* Browser navigation may already detach. */}
  };
  const attaching=Promise.resolve().then(()=>chrome.debugger.attach(target,'1.3')).then(async()=>{
    state.attached=true;
    if(state.abandoned){await detach();release();}
  },error=>{release();throw error;});
  try{
    await screenRead(attaching,'attaching the page capture',options.signal);
    // Chrome's debugger banner animates the actual viewport before the first capture.
    await screenRead(new Promise(resolve=>setTimeout(resolve,250)),'settling the capture banner',options.signal);
    return await capture(target);
  }finally{
    state.abandoned=true;
    if(state.attached){await detach();release();}
    // An unresolved attach owns its eventual cleanup; it cannot attach behind a later capture.
  }
}

/** Capture a document clip inside an already attached session; never request viewport emulation or scrolling. */
async function captureDocumentClip(target,page,observation,bounds,options={}) {
  const metrics=await screenRead(chrome.debugger.sendCommand(target,'Page.getLayoutMetrics'), 'reading document dimensions',options.signal);
  const content=metrics.cssContentSize;
  if(!bounds||!content||bounds.width<=0||bounds.height<=0||bounds.x<content.x-2||bounds.y<content.y-2
    ||bounds.x+bounds.width>content.x+content.width+2||bounds.y+bounds.height>content.y+content.height+2)
    throw new Error('Document dimensions changed during capture.');
  // Overview is a bounded context image; requested details keep readable CSS pixels where capacity allows.
  const edge=options.detail?6000:4000;
  const dpr=observation.viewport.device_pixel_ratio||1;
  const scale=Math.min(1,edge/(Math.max(bounds.width,bounds.height)*dpr),Math.sqrt(8_000_000/(bounds.width*bounds.height*dpr*dpr)));
  const injectionTarget={tabId:page.tabId,documentIds:[page.chromeDocumentId]};
  const [started]=await screenRead(chrome.scripting.executeScript({target:injectionTarget,world:'ISOLATED',args:[observation.view_id],
    func:id=>globalThis.ozPageCapture.beginScreenCapture(id)}),'preparing document capture',options.signal);
  if(started?.documentId!==page.chromeDocumentId||started.result!==true)throw new Error('The viewport changed before document capture.');
  let shot;
  try{
    shot=await screenRead(chrome.debugger.sendCommand(target,'Page.captureScreenshot',{
      format:'png',captureBeyondViewport:true,fromSurface:true,optimizeForSpeed:false,clip:{...bounds,scale},
    }),'capturing the document image',options.signal);
  }finally{
    await screenRead(chrome.scripting.executeScript({target:injectionTarget,world:'ISOLATED',args:[observation.view_id],
      func:id=>globalThis.ozPageCapture.endScreenCapture(id)}),'finishing document capture');
  }
  let viewportDataUrl;
  if(options.includeViewport){
    const viewportShot=await screenRead(chrome.debugger.sendCommand(target,'Page.captureScreenshot',{
      format:'png',captureBeyondViewport:false,fromSurface:true,
    }),'capturing the readable viewport',options.signal);
    viewportDataUrl='data:image/png;base64,'+viewportShot.data;
  }
  return {dataUrl:'data:image/png;base64,'+shot.data,bounds,viewportDataUrl};
}

/** Capture one requested document detail while retaining bounded debugger cleanup. */
async function captureDocumentPixels(page,observation,bounds=observation.document_bounds,options={}) {
  return withCaptureDebugger(page,options,target=>captureDocumentClip(target,page,observation,bounds,options));
}

/** Establish the map only after the side-panel and debugger banner have settled. */
async function mapScreenObservation(page,query,options={}) {
  const [mapped]=await screenRead(chrome.scripting.executeScript({
    target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},world:'ISOLATED',args:[query,{fullPage:options.fullPage!==false}],
    func:async(query,options)=>{await globalThis.ozPageCapture.waitForScreenViewport?.();return globalThis.ozPageCapture.observeScreen(query,options);},
  }),'mapping the visible page',options.signal);
  if(mapped?.documentId!==page.chromeDocumentId||!mapped.result)throw new Error(changed);
  return mapped.result;
}

/** Keep readable viewport pixels even when the optional overview cannot be produced. */
async function captureScreenBatch(windowId,page,query,options={}) {
  return withCaptureDebugger(page,options,async target=>{
    for(let attempt=0;attempt<2;attempt++){
      await checkScreenPage(windowId,page);
      const observation=await mapScreenObservation(page,query,options);
      const viewportShot=await screenRead(chrome.debugger.sendCommand(target,'Page.captureScreenshot',{
        format:'png',captureBeyondViewport:false,fromSurface:true,
      }),'capturing the readable viewport',options.signal);
      let overview;
      try{overview=await captureDocumentClip(target,page,observation,observation.document_bounds,{...options,includeViewport:false});}
      catch(error){if(error.code==='SCREEN_CAPTURE_CANCELLED')throw error;}
      await checkScreenPage(windowId,page);
      const [checked]=await screenRead(chrome.scripting.executeScript({target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},
        world:'ISOLATED',args:[observation.view_id],func:id=>globalThis.ozPageCapture.screenCaptureSafety(id)}),'checking the captured page',options.signal);
      if(checked?.documentId!==page.chromeDocumentId||!checked.result)throw new Error(changed);
      if(checked.result.current)return {observation,viewportDataUrl:'data:image/png;base64,'+viewportShot.data,overview};
    }
    throw Object.assign(new Error('The browser viewport moved during document capture.'),{code:'VIEW_UNSTABLE'});
  });
}

/** Paint masks and, when needed, rescale the complete image to the provider's unchanged hard limits. */
async function redactScreenImage(dataUrl,observation,bounds) {
  const bitmap=await createImageBitmap(await (await fetch(dataUrl)).blob());
  try {
    const viewport=observation.viewport,sourceWidth=bitmap.width,sourceHeight=bitmap.height;
    const imageBounds=bounds??{x:viewport.scroll_x+viewport.visual_offset_x,y:viewport.scroll_y+viewport.visual_offset_y,
      width:viewport.visual_width,height:viewport.visual_height};
    const expectedScale=viewport.device_pixel_ratio*viewport.visual_scale;
    // Validate the raw viewport before optional transport scaling, so rescaling cannot hide a coordinate mismatch.
    if(!bounds&&(Math.abs(sourceWidth-viewport.visual_width*expectedScale)>2||Math.abs(sourceHeight-viewport.visual_height*expectedScale)>2))
      throw Object.assign(new Error('The screenshot dimensions do not match the observed viewport. Restore the browser viewport and refresh the request.'),{code:'IMAGE_COORDINATE_MISMATCH'});
    const fit=Math.min(1,8000/sourceWidth,8000/sourceHeight);
    let width=Math.max(1,Math.floor(sourceWidth*fit)),height=Math.max(1,Math.floor(sourceHeight*fit));
    while(true){
      const canvas=new OffscreenCanvas(width,height),context=canvas.getContext('2d');
      const scale_x=width/imageBounds.width,scale_y=height/imageBounds.height;
      context.imageSmoothingQuality='high';context.drawImage(bitmap,0,0,width,height);context.fillStyle='#777777';
      for(const rect of observation.redactions){
        // Repaint outward-rounded masks at the final resolution; no region or document bounds are cropped.
        const x=rect.x+viewport.scroll_x-imageBounds.x,y=rect.y+viewport.scroll_y-imageBounds.y;
        const left=Math.floor(x*scale_x)-1,top=Math.floor(y*scale_y)-1;
        const right=Math.ceil((x+rect.width)*scale_x)+1,bottom=Math.ceil((y+rect.height)*scale_y)+1;
        context.fillRect(left,top,right-left,bottom-top);
      }
      const blob=await canvas.convertToBlob({type:'image/png'});
      if(blob.size<=3_750_000){
        const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
        for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
        return {format:'png',data:btoa(binary),width,height,scale_x,scale_y,bounds:imageBounds,redactions:observation.redactions};
      }
      if(width===1&&height===1)throw new Error('Chrome could not encode this image within the supported image size.');
      // PNG size varies with content. Every retry shrinks both axes, bounding retries by the image dimensions.
      const shrink=Math.min(.8,.9*Math.sqrt(3_750_000/blob.size));
      width=Math.max(1,Math.floor(width*shrink));height=Math.max(1,Math.floor(height*shrink));
    }
  }finally{bitmap.close();}
}

/** Verify the original active document; native tab capture additionally requires a visible window. */
async function checkScreenPage(windowId, expected, {requireVisible=false} = {}) {
  const tab = await activeTab(windowId);
  if (tab?.id !== expected.tabId || !sameRoute(tab.url, expected.url)) throw new Error(changed);
  const page = await inspect(windowId);
  if (!samePage(expected, page)) throw new Error(changed);
  if (requireVisible && page.visibilityState === 'hidden')
    throw Object.assign(new Error('Bring this page into view, then send again. Chrome cannot reliably capture a hidden or fully covered window.'),
      {code:'PAGE_NOT_VISIBLE'});
  return page;
}

/** Capture the original visible map while tolerating dynamic content and protecting moving private surfaces. */
async function collectScreenObservation(windowId, expectedPage, query, options = {}) {
  let prepared;
  if(options.fullPage!==false&&chrome.debugger){
    const page=await checkScreenPage(windowId,expectedPage);
    try{prepared=await captureScreenBatch(windowId,page,query,options);}
    catch(error){if(error.code==='SCREEN_CAPTURE_CANCELLED')throw error;}
  }
  const attempts=2;
  for(let attempt=0;attempt<attempts;attempt++){
    const requireVisible=!prepared?.viewportDataUrl;
    const page=await checkScreenPage(windowId,expectedPage,{requireVisible});
    const target={tabId:page.tabId,documentIds:[page.chromeDocumentId]};
    const observation=prepared?.observation??await mapScreenObservation(page,query,options);
    const overview=prepared?.overview;
    let overviewFailure=Boolean(observation.document_bounds&&!overview);
    // Native tab capture is only the fallback when no usable debugger viewport exists.
    await checkScreenPage(windowId,page,{requireVisible});
    const raw=prepared?.viewportDataUrl??await captureScreenPixels(windowId,options.signal);
    prepared=undefined;
    await checkScreenPage(windowId, page, {requireVisible});
    const [checked] = await screenRead(chrome.scripting.executeScript({ target, world: 'ISOLATED', args: [observation.view_id],
      func: viewId => globalThis.ozPageCapture.screenCaptureSafety(viewId) }), 'checking the captured viewport',options.signal);
    if(checked?.documentId!==page.chromeDocumentId||!checked.result)throw new Error(changed);
    if(!checked.result.current)continue;
    const protectedObservation={...observation,redactions:checked.result.redactions};
    let image,page_image;
    try {
      image=await screenRead(redactScreenImage(raw,protectedObservation),'redacting the screenshot',options.signal);
      if(overview)try{page_image=await screenRead(redactScreenImage(overview.dataUrl,protectedObservation,overview.bounds),'redacting the document image',options.signal);}
      catch(error){if(error.code==='SCREEN_CAPTURE_CANCELLED')throw error;overviewFailure=true;}
    }
    catch(error){
      // A native side-panel transition can resize between mapping and Chrome's pixel capture.
      // Retry a fresh map once; a persistent emulated/misaligned viewport still fails closed.
      if(attempt<attempts-1&&error.code==='IMAGE_COORDINATE_MISMATCH')continue;
      throw error;
    }
    const latest = await checkScreenPage(windowId, page, {requireVisible});
    if (!samePage(page, latest)) throw new Error(changed);
    if (observation.page_version === latest.observationVersion) {
      const { redactions, ...metadata } = observation;
      const coverage=overviewFailure?{complete:false,gaps:[...(metadata.coverage?.gaps??[]),{
        rect:{...observation.document_bounds,x:observation.document_bounds.x-observation.viewport.scroll_x,y:observation.document_bounds.y-observation.viewport.scroll_y},
        reason:'Full-page pixels could not be captured; only the current viewport image is available. Offscreen structure is mapped but visual evidence is unavailable.',
      }]}:metadata.coverage;
      return {...metadata,image,...(page_image?{page_image}:{}),...(coverage?{coverage}:{})};
    }
  }
  throw Object.assign(new Error('The browser viewport moved or resized during capture. Keep the viewport in place and send again.'), { code: 'VIEW_UNSTABLE' });
}

/** Package one screen with the minimal legacy envelope; detailed inventories remain deferred. */
async function collectScreenRequest(windowId, expected, query, options = {}) {
  const screen_observation = await collectScreenObservation(windowId, expected, query, options);
  const { device_pixel_ratio, ...viewport } = screen_observation.viewport;
  return { screen_observation, sessionId: await sessionId(), overview: {
    document_id: screen_observation.document_id, page_version: screen_observation.page_version,
    url: expected.url, viewport, regions: [], stylesheets: [],
    coverage: { covered: [], pending: [], unavailable: [] },
  } };
}

/** Inputs: window, expected page, request text.
 *  Work: check the page is still the expected one, let the viewport settle, build the short list in the original
 *  document, and check the page again.
 *  Output: the list object plus sessionId. No debugger session and no screenshot. */
async function collectItemList(windowId, expected, query) {
  const page = await checkScreenPage(windowId, expected);
  const [injection] = await screenRead(chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: 'ISOLATED', args: [query],
    func: async query => {
      // A failure here is reported as itself, never as a page that changed.
      try {
        await globalThis.ozPageCapture.waitForScreenViewport?.();
        return globalThis.ozPageCapture.observeItems(query);
      } catch (error) { return { error: error.message }; }
    },
  }), 'listing the page items');
  const latest = await checkScreenPage(windowId, page);
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (!injection.result || injection.result.error) throw new Error(injection.result?.error || 'The page items could not be listed.');
  if (latest.observationVersion !== injection.result.page_version) throw new Error(inspectionReplaced);
  return { ...injection.result, sessionId: await sessionId() };
}

/** Request exact target binding and its scoped implementation evidence in the original document. */
async function collectScreenTargets(windowId, expected, version, viewId, targetIds, obligations = [], intent = null) {
  const page = await checkScreenPage(windowId, expected);
  if (page.observationVersion !== version) throw new Error(inspectionReplaced);
  const [injection] = await screenRead(chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: 'ISOLATED', args: [viewId, targetIds, obligations, intent],
    func: async (viewId, targetIds, obligations, intent) => {
      try { return await globalThis.ozPageCapture.observeScreenTargets(viewId, targetIds, obligations, intent); }
      catch (error) { return { error: error.message }; }
    },
  }), 'binding and inspecting the selected targets');
  const latest = await checkScreenPage(windowId, page);
  if (injection?.documentId !== page.chromeDocumentId || latest.observationVersion !== version) throw new Error(inspectionReplaced);
  if (!injection.result || injection.result.error) throw new Error(injection?.result?.error || 'The selected screen targets could not be inspected.');
  return injection.result;
}

/** Inputs: window, expected page, observation version, view ID and the description's lines.
 *  Work: recheck the lines' items on the live page immediately before a delayed description is displayed.
 *  Output: { items }, the items still true with their current positions, or { items: null } if the page or
 *  view changed. */
async function checkScreenDescription(windowId, expected, version, viewId, lines) {
  const page = await checkScreenPage(windowId, expected);
  if (page.observationVersion !== version) throw new Error(inspectionReplaced);
  const [checked] = await screenRead(chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: 'ISOLATED', args: [viewId, lines],
    func: (viewId, lines) => globalThis.ozPageCapture.checkScreenView(viewId, lines),
  }), 'checking the description view');
  const latest = await checkScreenPage(windowId, page);
  const current = latest.observationVersion === version && checked?.documentId === page.chromeDocumentId
    && Array.isArray(checked.result);
  return { items: current ? checked.result : null };
}

/** Capture a requested readable document region within the existing read-only discovery exchange. */
async function collectScreenDetails(windowId,expected,version,viewId,bounds,options={}) {
  const page=await checkScreenPage(windowId,expected);
  if(page.observationVersion!==version)throw new Error(inspectionReplaced);
  const target={tabId:page.tabId,documentIds:[page.chromeDocumentId]};
  const [mapped]=await screenRead(chrome.scripting.executeScript({target,world:'ISOLATED',args:[viewId],
    func:id=>globalThis.ozPageCapture.screenDetailContext(id)}),'checking the requested image region',options.signal);
  if(mapped?.documentId!==page.chromeDocumentId||!mapped.result)throw new Error(inspectionReplaced);
  const observation=mapped.result,documentBounds=observation.document_bounds;
  if(!bounds||!['x','y','width','height'].every(key=>Number.isFinite(bounds[key]))||bounds.width<=0||bounds.height<=0
    ||bounds.x<documentBounds.x||bounds.y<documentBounds.y||bounds.x+bounds.width>documentBounds.x+documentBounds.width+1
    ||bounds.y+bounds.height>documentBounds.y+documentBounds.height+1)throw new Error('The requested image region is outside the captured document.');
  const raw=await captureDocumentPixels(page,observation,bounds,{...options,detail:true});
  const [checked]=await screenRead(chrome.scripting.executeScript({target,world:'ISOLATED',args:[viewId],
    func:id=>globalThis.ozPageCapture.screenCaptureSafety(id)}),'checking detail image privacy',options.signal);
  if(checked?.documentId!==page.chromeDocumentId||!checked.result?.current)throw new Error(inspectionReplaced);
  const image=await screenRead(redactScreenImage(raw.dataUrl,{...observation,redactions:checked.result.redactions},bounds),'redacting the requested image region',options.signal);
  const latest=await checkScreenPage(windowId,page);
  if(latest.observationVersion!==version)throw new Error(inspectionReplaced);
  return image;
}
