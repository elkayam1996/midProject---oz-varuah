// Coordinates document-targeted previews in the extension worker. Loaded by background.js.
const previewQueues = new Map();
let previewSequence=0;

/** Revoke pending applications immediately, without waiting behind their asynchronous generated code. */
function cancelQueuedPreviews(queue) {
  for(const cancel of queue.effects??[])void cancel();
}

// Invalidate pending applies even when a tab is switched away and back between two probes.
chrome.tabs.onActivated.addListener(({ windowId, tabId }) => {
  for (const [pendingTab, queue] of previewQueues) {
    if (queue.windowId === windowId && pendingTab !== tabId) {queue.navigation++;cancelQueuedPreviews(queue);}
  }
});
chrome.tabs.onUpdated.addListener((tabId, change) => {
  const queue = previewQueues.get(tabId);
  if (queue && ((change.url && !sameRoute(change.url, queue.url)) || change.status === "loading")) {queue.navigation++;cancelQueuedPreviews(queue);}
});

/** Serialize document changes per tab and immediately supersede preparation when a new inspection arrives. */
function queuePageWork(message, panelConnected) {
  const { type, windowId, page } = message;
  const tabId = page?.tabId;
  const queue = previewQueues.get(tabId) ?? { windowId, url: page?.url, tail: Promise.resolve(), inspection: 0, navigation: 0 };
  queue.effects??=new Set();
  if(["inspection_overview","inspection_screen","inspection_items","preview_undo"].includes(type))cancelQueuedPreviews(queue);
  if (["inspection_overview", "inspection_screen", "inspection_items"].includes(type)) queue.inspection++;
  const inspection = queue.inspection;
  const navigation = queue.navigation;
  const operation={id:`preview-${Date.now()}-${++previewSequence}`,cancelled:false,settled:false};
  function cancel(){
    if(operation.settled)return Promise.resolve();
    operation.cancelled=true;
    if(operation.page&&!operation.cancellation)operation.cancellation=cancelPreviewExecution(operation).catch(()=>{});
    return operation.cancellation??Promise.resolve();
  }
  if(["preview_apply","preview_recover"].includes(type))queue.effects.add(cancel);
  function requireCurrentTurn(requirePanel = true) {
    if (requirePanel && panelConnected && !panelConnected()) throw new Error(type === "preview_apply"
      ? "The panel closed before the preview started." : "The panel closed before the action started.");
    if (navigation !== queue.navigation) throw new Error(changed);
    if (inspection !== queue.inspection) throw new Error(inspectionReplaced);
    if(operation.cancelled)throw new Error('The preview was cancelled.');
  }
  // Registration precedes remote dispatch, so cancellation can also beat a delayed injection.
  requireCurrentTurn.preparePreview=(page,scale)=>{
    requireCurrentTurn();operation.page=page;operation.scale=scale;return operation.id;
  };
  const next = queue.tail.catch(() => {}).then(() => {
    // A highlight must never be part of the next page picture.
    if (type === "inspection_screen") return clearSpotlight(page).catch(() => {})
      .then(() => collectScreenRequest(windowId, page, message.query))
      .then(result => { requireCurrentTurn(false); return result; });
    // An enlarged item must not be read as part of the page.
    if (type === "inspection_items") return clearSpotlight(page).catch(() => {})
      .then(() => collectItemList(windowId, page, message.query))
      .then(result => { requireCurrentTurn(false); return result; });
    if (type === "inspection_screen_targets") return collectScreenTargets(windowId, page, message.pageVersion, message.viewId, message.targetIds, message.obligations || [], message.intent || null)
      .then(result => { requireCurrentTurn(false); return result; });
    if (type === "inspection_screen_detail") return collectScreenDetails(windowId, page, message.pageVersion, message.viewId, message.bounds)
      .then(result => { requireCurrentTurn(false); return result; });
    if (type === "inspection_screen_check") return checkScreenDescription(windowId, page, message.pageVersion, message.viewId, message.lines)
      .then(result => { requireCurrentTurn(false); return result; });
    if (type === "inspection_overview") return collectInspection(windowId, page, undefined, undefined, message.options);
    if (["focus_target", "describe_focus_target", "read_target", "text_target_summary"].includes(type)) {
      return handlePageTarget(message, requireCurrentTurn);
    }
    if (["locate_target", "clear_locate"].includes(type)) return handleLocate(message, requireCurrentTurn);
    return handlePreview(message, requireCurrentTurn);
  });
  queue.tail = next;
  previewQueues.set(tabId, queue);
  const result=next.finally(() => {
    operation.settled=true;queue.effects.delete(cancel);
    if (queue.tail === next) previewQueues.delete(tabId);
  });
  result.cancel=cancel;
  return result;
}

/** Address the original operation in its own execution world, never a newer preview in that document. */
async function cancelPreviewExecution(operation){
  if(operation.scale){
    const page=operation.page;
    await chrome.scripting.executeScript({target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},world:'ISOLATED',
      args:[operation.id],func:id=>globalThis.ozTextScale?.cancel(id)??globalThis.ozPreview?.cancel(id)});
  }else await executePreview(operation.page,`ozPreview.cancel(${JSON.stringify(operation.id)}).catch(error=>({error:error.message}))`);
}

/** Execute a verified control action or read approved text in the originating document. */
async function handlePageTarget(message, requireCurrentTurn) {
  const { type, windowId, page: expected, pageVersion } = message;
  requireCurrentTurn();
  const page = await inspect(windowId);
  if (!page.chromeDocumentId || !samePage(page, expected)) throw new Error(changed);
  if (page.observationVersion !== pageVersion) throw new Error(inspectionReplaced);
  let selector, ids;
  if (type === "focus_target" || type === "describe_focus_target") {
    selector = message.selector;
    ids = message.elementId;
    if (typeof selector !== "string" || !selector.trim() || typeof ids !== "string" || !ids.trim()) {
      throw new Error("This control is unavailable. Send the request to find it again.");
    }
  } else {
    const adaptation = message.adaptation;
    await checkedEntry(adaptation, page.url);
    if (!adaptation.text_scale) throw new Error("There is no selected text to read.");
    ({ selector, element_ids: ids } = adaptation.text_scale);
    if (type === "text_target_summary") {
      await loadTextScale(page);
      requireCurrentTurn();
      return executeTextScale(page, "preflight", { url: page.url, pageVersion,
        required_selectors: adaptation.required_selectors, text_scale: adaptation.text_scale,
        screenBinding:message.screenBinding,requestId:message.requestId });
    }
  }
  requireCurrentTurn();
  const result = await executePageTarget(page, type, selector, ids, pageVersion,message.screenBinding);
  if (type !== "focus_target" || result.pageHasFocus || !chrome.sidePanel.close) return result;

  const latest = await inspect(windowId);
  if (!samePage(latest, page) || latest.observationVersion !== pageVersion) throw new Error(changed);
  requireCurrentTurn();
  try {
    await chrome.sidePanel.close({ windowId });
  } catch {
    return result;
  }

  // Closing the panel changes the viewport. Verify the original control again after Chrome returns to the page.
  let messageText;
  let moved = false;
  try {
    const current = await inspect(windowId);
    if (!samePage(current, page) || current.observationVersion !== pageVersion) throw new Error(changed);
    requireCurrentTurn(false);
    const verified = await executePageTarget(page, "finish_focus_handoff", selector, ids, pageVersion);
    moved = verified.focused && verified.documentFocused;
    messageText = moved ? `Focused ${verified.name}.` : verified.focused
      ? `Selected ${verified.name}. Return to the web page to use it.` : "Chrome could not hand focus to the control. Try again if you still need it.";
  } catch (error) {
    messageText = error.message;
  }
  await chrome.storage.session.set({ [`focus-result:${page.tabId}`]: {
    documentId: page.documentId, url: page.url, pageVersion, message: messageText, error: !moved,
  } }).catch(console.error);
  return { ...result, pageHasFocus: moved };
}

/** Show or remove the packaged spotlight in the original document. Returns the page's receipt.
 *  Inputs: a locate_target or clear_locate message and the queue's current-turn check.
 *  Work: confirm the original document (and, to show, the same observation), load the spotlight and run it on the
 *  bound element. Output: the receipt, or {shown: false}; throws the page's error message. */
async function handleLocate(message, requireCurrentTurn) {
  const { type, windowId, page: expected, pageVersion, screenBinding, label, kind } = message;
  requireCurrentTurn();
  const page = await inspect(windowId);
  if (!page.chromeDocumentId || !samePage(page, expected)) throw new Error(changed);
  if (type === "clear_locate") return clearSpotlight(page);
  if (page.observationVersion !== pageVersion) throw new Error(inspectionReplaced);
  const target = { tabId: page.tabId, documentIds: [page.chromeDocumentId] };
  await chrome.scripting.executeScript({ target, world: "ISOLATED", files: ["help-style.js", "spotlight.js"] });
  requireCurrentTurn();
  const [injection] = await chrome.scripting.executeScript({
    target, world: "ISOLATED", args: [screenBinding, label, kind ?? null],
    func: (binding, label, kind) => {
      try {
        // One whole-page check serves the highlight: nothing can run between it and the drawing.
        const targets = globalThis.ozPageCapture.checkedTargetNodes(binding);
        return globalThis.ozSpotlight.show({ bindingId: binding.binding_id, label, kind, targets });
      } catch (error) {
        return { error: error.message };
      }
    },
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (injection.result?.error) throw new Error(injection.result.error);
  if (!injection.result) throw new Error("Chrome could not finish the page request.");
  return injection.result;
}

/** Remove any spotlight in one document. Returns {shown: false}; rejects if the document cannot be reached.
 *  Input: the page. Work: call the spotlight's clear() there, if it was ever loaded. */
async function clearSpotlight(page) {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED",
    func: () => globalThis.ozSpotlight?.clear() ?? { shown: false },
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  return injection.result;
}

/** Run a fixed operation in one Chrome document and return only its plain result. */
async function executePageTarget(page, type, selector, ids, pageVersion, screenBinding=null) {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED",
    args: [type, selector, ids, pageVersion, page.url,screenBinding],
    func: (type, selector, ids, version, url,screenBinding) => {
      if (location.href.split("#", 1)[0] !== url.split("#", 1)[0]) return { error: "The page changed. Send the request again." };
      const capture = globalThis.ozPageCapture;
      try {
        if(screenBinding){
          const requireExposure=type==="focus_target"||type==="describe_focus_target";
          const binding=capture.requireScreenBinding(screenBinding,true,requireExposure), selected=Array.isArray(ids)?ids:[ids];
          if(binding.page_version!==version||selected.length!==binding.targets.length
            ||binding.targets.some(target=>!selected.includes(target.element_id)))throw new Error('The selected screen targets changed.');
        }
        if (type === "focus_target") {
          return { ...capture.focusInspectedTarget(selector, ids, version), pageHasFocus: document.hasFocus() };
        }
        if (type === "describe_focus_target") return capture.describeInspectedFocusTarget(selector, ids, version);
        if (type === "finish_focus_handoff") {
          const verified = capture.verifyInspectedFocusTarget(selector, ids, version);
          const active = document.activeElement;
          if (!verified.focused && verified.documentFocused && (active === document.body || active === document.documentElement)) {
            capture.focusInspectedTarget(selector, ids, version);
            return capture.verifyInspectedFocusTarget(selector, ids, version);
          }
          return verified;
        }
        const selection = capture.readInspectedText(selector, ids, version);
        if (type === "read_target") return selection;
        return { excerpts: selection.blocks.slice(0, 2).map(({ text }) => text.length > 120 ? `${text.slice(0, 117)}…` : text) };
      } catch (error) {
        return { error: error.message };
      }
    },
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (injection.result?.error) throw new Error(injection.result.error);
  if (!injection.result) throw new Error("Chrome could not finish the page request.");
  return injection.result;
}

/** Verify the checked artifact and return its parsed function declaration for legacy injection. */
async function checkedEntry(adaptation, url) {
  if (!adaptation || adaptation.origin !== httpUrl(url).origin || typeof adaptation.code !== "string"
    || !Array.isArray(adaptation.required_selectors)
    || !adaptation.required_selectors.every((selector) => typeof selector === "string" && selector.trim())) {
    throw new Error("The checked adaptation does not match this page.");
  }
  const scale = adaptation.text_scale;
  if (scale !== undefined && (!scale || Object.keys(scale).length !== 4 || !Number.isFinite(scale.factor) || scale.factor <= 0
    || typeof scale.selector !== "string" || !scale.selector.trim() || typeof scale.wrap !== "boolean"
    || !Array.isArray(scale.element_ids) || !scale.element_ids.length
    || !scale.element_ids.every((id) => typeof id === "string" && id.trim())
    || new Set(scale.element_ids).size !== scale.element_ids.length)) {
    throw new Error("The checked text change has invalid target bindings.");
  }
  const artifact = scale ? JSON.stringify([adaptation.code, adaptation.origin, adaptation.required_selectors,
    scale.factor, scale.selector, scale.element_ids, scale.wrap]) : adaptation.code;
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(artifact));
  const hash = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hash !== adaptation.version) throw new Error("The checked code version does not match its contents.");
  const { body } = acorn.parse(adaptation.code, { ecmaVersion: "latest", sourceType: "script" });
  const [entry] = body;
  if (body.length !== 1 || entry.type !== "FunctionDeclaration" || !entry.async || entry.generator
    || entry.id?.name !== "applyAdaptation" || entry.params.length !== 1
    || entry.params[0].type !== "Identifier" || entry.params[0].name !== "context") {
    throw new Error("The checked code requires one async function applyAdaptation(context).");
  }
  if (scale) {
    const steps = entry.body.body;
    if (steps.length !== (scale.wrap ? 2 : 1) || !isTextOperation(steps[0], "scaleText", scale.factor)
      || (scale.wrap && !isTextOperation(steps[1], "allowTextWrap"))) {
      throw new Error("The checked code contains an unsupported text operation.");
    }
  }
  return adaptation.code.slice(entry.start, entry.end);
}

/** Accept a single explicit call and its exact literal arguments. */
function isTextOperation(statement, method, argument) {
  const call = statement.expression;
  const member = call?.callee;
  return statement.type === "ExpressionStatement" && call.type === "CallExpression" && !call.optional
    && member.type === "MemberExpression" && !member.computed && !member.optional
    && member.object.type === "Identifier" && member.object.name === "context"
    && member.property.type === "Identifier" && member.property.name === method
    && (argument === undefined ? call.arguments.length === 0 : call.arguments.length === 1
      && call.arguments[0].type === "Literal" && call.arguments[0].value === argument);
}

/** Execute one packaged command and validate its binding acknowledgement or preview-state result. */
async function executePreview(page, command, resultKind = 'state') {
  const access = "Allow user scripts in this extension’s Chrome settings, then try again.";
  let injections;
  try {
    if (!chrome.userScripts?.execute) throw new Error(access);
    injections = await chrome.userScripts.execute({
      target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "USER_SCRIPT",
      js: [{ file: "effect-coverage.js" }, { file: "executor.js" }, { code: command }],
    });
  } catch (error) {
    throw new Error(error.message.includes(access) ? access : `Chrome could not run the preview. ${error.message} ${access}`);
  }
  const [injection] = injections;
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (injection.error) throw new Error(injection.error);
  if (injection.result?.error) throw new Error(injection.result.error);
  if (resultKind === 'binding') {
    if (injection.result !== true) throw new Error('The original selected targets could not be retained for Preview.');
    return true;
  }
  if (!injection.result || !Object.hasOwn(injection.result, "version")) throw new Error("Chrome could not read the preview state.");
  return injection.result;
}

/** Prepare the packaged text operations beside their existing inspection map. */
async function loadTextScale(page) {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED",
    files: ["effect-coverage.js", "executor.js", "text-scale.js"],
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
}

/** Pass reviewed data to the packaged runner without injecting model-generated JavaScript. */
async function executeTextScale(page, command, options = null) {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED", args: [command, options],
    func: (command, options) => command === "preflight" ? globalThis.ozTextScale.preflight(options)
      : command === "recover" ? globalThis.ozTextScale.recover(options,options.recoveryFactor)
      : command === "apply" ? globalThis.ozTextScale.apply(options) : globalThis.ozTextScale.undo(),
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (command === "preflight" && injection.result?.preview && injection.result?.reading) return injection.result;
  if (!injection.result || !Object.hasOwn(injection.result, "version")) {
    throw new Error("Chrome could not read the measured preview state.");
  }
  return injection.result;
}

/** Check the latest inspection and prerequisites in the original isolated document. */
async function requirePreviewTargets(page, pageVersion, selectors) {
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: page.tabId, documentIds: [page.chromeDocumentId] }, world: "ISOLATED",
    args: [pageVersion, page.url, selectors],
    func: (version, url, required) => {
      if (location.href.split("#", 1)[0] !== url.split("#", 1)[0] || globalThis.ozPageCapture.identity().observationVersion !== version) return "stale";
      try { return required.every((selector) => document.querySelectorAll(selector).length === 1) ? "ready" : "missing"; }
      catch { return "invalid"; }
    },
  });
  if (injection?.documentId !== page.chromeDocumentId) throw new Error(changed);
  if (injection.result === "stale") throw new Error(inspectionReplaced);
  if (injection.result !== "ready") throw new Error("A required page selector is invalid, missing or ambiguous.");
}

/** Read, apply or undo the selected document's preview, rechecking the panel before a new apply. */
async function handlePreview(message, requireCurrentTurn) {
  const { type, windowId, page: expected, adaptation, pageVersion } = message;
  if (["preview_apply","preview_recover"].includes(type)) requireCurrentTurn();
  const page = await inspect(windowId);
  if (!page.chromeDocumentId || !samePage(page, expected)) throw new Error(changed);
  const measured = page.textScaleState;
  if (type === "preview_status") {
    if (measured?.version || !chrome.userScripts?.execute) return measured ?? { version: null };
    try {
      const previous = await executePreview(page, "ozPreview.status()");
      return previous.version ? previous : measured ?? previous;
    } catch (error) {
      if (measured?.error) return measured;
      throw error;
    }
  }
  if (type === "preview_undo") {
    if (measured?.version) return executeTextScale(page, "undo");
    return executePreview(page, "ozPreview.undo().catch(error => ({error: error.message}))");
  }
  if (typeof pageVersion !== "string" || pageVersion !== page.observationVersion) throw new Error(inspectionReplaced);
  const entry = await checkedEntry(adaptation, page.url);
  const scale = adaptation.text_scale;
  if(type==='preview_recover'&&(!scale||!message.screenBinding))throw new Error('A smaller preview needs the original selected text.');
  const current = measured?.version ? measured : scale && !chrome.userScripts?.execute
    ? { version: null } : await executePreview(page, "ozPreview.status()");
  if (current.version && (current.version !== adaptation.version || current.cleanupPending)) {
    throw new Error("Undo the current preview first.");
  }
  // A running preview may have removed one of its own prerequisites. Repeats do no work.
  if (!current.version) {
    if (scale) await loadTextScale(page);
    else await requirePreviewTargets(page, pageVersion, adaptation.required_selectors);
  }
  const latest = await inspect(windowId);
  if (!samePage(page, latest)) throw new Error(changed);
  if (latest.observationVersion !== pageVersion) throw new Error(inspectionReplaced);
  const selected = await activeTab(windowId);
  if (selected?.id !== page.tabId || (selected.pendingUrl && selected.pendingUrl !== selected.url)
    || (selected.status === "loading" && !["interactive", "complete"].includes(latest.readyState))) throw new Error(changed);
  // Disconnection and tab/inspection events invalidate this click up to dispatch.
  requireCurrentTurn();
  if (current.version) return current;
  const identity = { url: page.url, version: adaptation.version, origin: adaptation.origin,
    required_selectors: adaptation.required_selectors };
  if (scale) return executeTextScale(page, type==='preview_recover'?'recover':'apply', { ...identity,
    operation_id:requireCurrentTurn.preparePreview(page,true),pageVersion, text_scale: scale,
    screenBinding:message.screenBinding,requestId:message.requestId,recoveryFactor:message.factor,
    obligations:message.obligations??message.screenBinding?.obligations??[] });
  if(message.screenBinding){
    const binding=message.screenBinding;
    const options={targets:binding.targets,obligations:message.obligations??binding.obligations??[],
      correlation:{request_id:message.requestId,document_id:binding.document_id,page_version:binding.page_version,
        view_id:binding.view_id,binding_id:binding.binding_id}};
    await executePreview(page,`ozPreview.prepareBinding(${JSON.stringify(binding.binding_id)},${JSON.stringify(binding.targets.map(target=>target.selector))},${JSON.stringify(options)})`,'binding');
    const [checked]=await chrome.scripting.executeScript({target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},world:'ISOLATED',
      args:[message.screenBinding],func:binding=>{try{ozPageCapture.requireScreenBinding(binding,true);return true;}catch(error){return {error:error.message};}}});
    if(checked?.documentId!==page.chromeDocumentId||checked.result!==true)throw new Error(checked?.result?.error||changed);
    requireCurrentTurn();
    identity.binding_id=message.screenBinding.binding_id;
  }
  identity.operation_id=requireCurrentTurn.preparePreview(page,false);
  return executePreview(page, `ozPreview.apply(${JSON.stringify(identity)}, (\n${entry}\n)).catch(error => ({error: error.message}))`);
}
