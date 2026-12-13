// Runs the packaged text operation beside the DOM map in Chrome's isolated world.
(() => {
  if (globalThis.ozTextScale) return;

  const controls = "a[href],button,input,select,textarea,summary,[contenteditable],[tabindex],[role='button'],[role='link']";
  const notText = "script,style,noscript,template,textarea,svg";
  const clipping = /^(hidden|clip)$/;
  const scrolling = /^(auto|scroll)$/;
  const recoveryFactors = [1.25, 1.5, 2];
  let active;
  let failure;
  let work = Promise.resolve();
  let pendingResize = false;
  let invalidated = false;
  let lastCommand;
  let failedAttempt;

  /** Read the document's current preview or its last measured failure. */
  function status() {
    const state = globalThis.ozPreview.status();
    if (active && !pendingResize && !invalidated) {
      // Rebaseline against responsive site CSS before interpreting a width change as damage.
      if (active.width !== innerWidth || active.height !== innerHeight) refreshOnResize();
      else {
        const problem = recheck(active);
        if (problem) invalidate(active, problem);
      }
    }
    const measured = active && !state.cleanupPending && !pendingResize && !invalidated;
    const warnings = measured ? active.warnings : [];
    const accepted = warnings.length > 0;
    const result = { ...state, ...(measured ? accepted ? { acceptedWithWarnings: true,
      warning: 'The text change is active with appearance warnings.' } : { verified: true } : {}),
      ...(active && pendingResize && !invalidated ? { checkingLayout: true,
        ...(active.warnings.length ? { warning: 'Appearance warnings remain. Checking the new layout. You can undo it.' } : {}) } : {}), ...failure };
    if(lastCommand?.screenBinding){
      const binding=lastCommand.screenBinding;
      result.receipt={request_id:lastCommand.requestId,document_id:binding.document_id,page_version:binding.page_version,
        view_id:binding.view_id,binding_id:binding.binding_id,target_ids:binding.targets.map(item=>item.element_id),
        expected:{factor:lastCommand.expectedFactor??lastCommand.text_scale.factor},
        actual:{factor:measured && active.sizeMatched ? lastCommand.text_scale.factor : null},
        outcome:accepted?'accepted_with_warnings':result.verified?(lastCommand.expectedFactor?'recovered':'verified'):result.version?'unverified':'not_applied',
        checked:measured?['font_size','clipping','overlap','occlusion','horizontal_scroll','protected_content','control_semantics'].filter(check=>!warnings.includes(check)):[],
        ...(accepted?{warnings}:{}),
        unavailable:['assistive_technology_behavior'],restoration:result.cleanupPending?'cleanup_incomplete':result.version?'active':'restored'};
      if(result.error||result.cleanupPending)result.diagnosis=diagnose(result,lastCommand);
    }
    return result;
  }

  /** Distinguish causes and offer only actions eligible for the exact current targets. */
  function diagnose(result,command) {
    const reasons={TARGET_CHANGED:'target_changed',HIDDEN_TARGET:'hidden_target',BLOCKING_DIALOG:'blocking_dialog',
      TEXT_TARGET_UNSUPPORTED:'unsupported_structure',TEXT_CLIPPED:'insufficient_space',TEXT_SIZE_MISMATCH:'size_mismatch',
      PROTECTED_CONTENT_CHANGED:'protected_content_changed',UNDO_INCOMPLETE:'cleanup_incomplete'};
    const reason=result.cleanupPending?'cleanup_incomplete':reasons[result.code]??'target_changed';
    const actions=reason==='cleanup_incomplete'?['undo']:['refresh'];
    let smaller_factors=[];
    if(!result.version&&!['target_changed','hidden_target','blocking_dialog','cleanup_incomplete'].includes(reason)){
      const available=preflight(command);
      if(available.reading.eligible)actions.push('read');
      if(available.preview.eligible&&['insufficient_space','size_mismatch'].includes(reason)){
        smaller_factors=recoveryFactors.filter(factor=>factor<command.text_scale.factor);
        if(smaller_factors.length)actions.push('smaller');
      }
    }
    return {reason,actions,smaller_factors,message:result.error??'Some changes still need cleanup.'};
  }

  /** Revalidate the exact original screen and target set at the synchronous write boundary. */
  function screenReady(command,allowLayoutChange=true) {
    if(!command.screenBinding)return;
    const original=globalThis.ozPageCapture.requireScreenBinding(command.screenBinding,allowLayoutChange);
    const ids=command.text_scale.element_ids;
    if(original.page_version!==command.pageVersion||ids.length!==original.targets.length
      ||original.targets.some(target=>!ids.includes(target.element_id))||!command.requestId)
      throw Object.assign(new Error('The preview changed the selected target set.'),{code:'TARGET_CHANGED'});
  }

  /** Keep resize rechecks, user Preview, and Undo in order. */
  function enqueue(operation) {
    const result = work.then(operation);
    work = result.catch(() => {});
    return result;
  }

  /** Release the tracked preview when its transaction is finished or rebaselined. */
  function releaseActive() {
    const original = active;
    active = undefined;
    return original;
  }

  /** Clear a previously verified preview when later checks fail. */
  function invalidate(record, problem) {
    invalidated = true;
    void enqueue(async () => {
      if (active === record) {
        releaseActive();
        await restore(problem);
      }
      invalidated = false;
    });
  }

  /** Return a displayable failure code independent of the browser's exception formatting. */
  function rejected(code, error) {
    return { code, error };
  }

  /** Give the stale target guard a distinct recovery action. */
  function targetChanged() {
    return rejected("TARGET_CHANGED", "The inspected text changed.");
  }

  /** Restore tracked styles and retain a failure if Chrome could not finish cleanup. */
  async function restore(problem = null) {
    failure = problem;
    try {
      await globalThis.ozPreview.undo();
    } catch (error) {
      failure = rejected("UNDO_INCOMPLETE", error.message);
    }
  }

  /** Check that the approved target still matches by identity and that prerequisites are unique. */
  function ready(command, binding, preserveText = false) {
    try {
      return location.href.split("#", 1)[0] === command.url.split("#", 1)[0] && binding?.stillMatches(preserveText)
        && command.required_selectors.every((selector) => document.querySelectorAll(selector).length === 1);
    } catch {
      return false;
    }
  }

  /** Use the original rendered text nodes from the binding, deduplicated across nested selections. */
  function textRuns(binding) {
    const runs = binding.runs;
    return runs.length ? { scoped: new Set(runs.map(node => node.parentElement)), runs } : null;
  }

  /** Check reading and enlargement independently without writing to the page. Fit is verified after Preview. */
  function preflight(command) {
    const unavailable = (reason) => ({ eligible: false, reason });
    const result = { preview: unavailable("The selected text changed. Send the request again."),
      reading: unavailable("The selected text changed. Send the request again."), excerpts: [] };
    try {
      screenReady(command);
      const { selector, element_ids, factor, wrap } = command.text_scale;
      const binding = globalThis.ozPageCapture.bindTextScaleTargets(selector, element_ids, command.pageVersion);
      if (!ready(command, binding)) return result;
      try {
        const selection = globalThis.ozPageCapture.readInspectedText(selector, element_ids, command.pageVersion);
        result.reading = { eligible: true };
        result.excerpts = selection.blocks.slice(0, 2).map(({ text }) => text.length > 120 ? `${text.slice(0, 117)}…` : text);
      } catch (error) {
        result.reading = unavailable(error.message);
      }
      const scope = textRuns(binding);
      result.preview = Number.isFinite(factor) && factor > 0 && typeof wrap === "boolean" && scope
        ? { eligible: true } : unavailable("The selected elements contain no rendered text to enlarge.");
      return result;
    } catch (error) {
      result.preview=result.reading=unavailable(error.message);
      result.code=error.code??'TARGET_CHANGED';
      return result;
    }
  }

  /** Return rendered rectangles for one text node, including all wrapped lines. */
  function renderedRects(node) {
    const style = getComputedStyle(node.parentElement);
    if (style.visibility !== "visible") return [];
    const range = document.createRange();
    range.selectNodeContents(node);
    return Array.from(range.getClientRects()).filter(({ width, height }) => width > 0 && height > 0);
  }

  /** Read a parent's clipping edges in the same coordinates as its rendered text. */
  function clippingBox(element) {
    const style = getComputedStyle(element);
    const x = clipping.test(style.overflowX);
    const y = clipping.test(style.overflowY);
    const canScroll = scrolling.test(style.overflowX);
    const scrollY = scrolling.test(style.overflowY);
    if (!x && !y && !canScroll && !scrollY) return null;
    const { left, top } = element.getBoundingClientRect();
    return { x, y, clipX: x || canScroll, clipY: y || scrollY,
      left: left + element.clientLeft, top: top + element.clientTop,
      width: element.clientWidth, height: element.clientHeight,
      horizontalScroll: canScroll ? element.scrollWidth - element.clientWidth : 0 };
  }

  /** Intersect text with an ancestor's paint area before sampling unrelated coverage. */
  function paintedFragments(rects, box) {
    return rects.map(rect => {
      const left = box.clipX ? Math.max(rect.left, box.left) : rect.left;
      const right = box.clipX ? Math.min(rect.right, box.left + box.width) : rect.right;
      const top = box.clipY ? Math.max(rect.top, box.top) : rect.top;
      const bottom = box.clipY ? Math.min(rect.bottom, box.top + box.height) : rect.bottom;
      return { left, right, top, bottom, width: right - left, height: bottom - top };
    }).filter(rect => rect.width > 0 && rect.height > 0);
  }

  /** Sample visible text line fragments for new coverage by unrelated elements. */
  function occlusion(node, rects) {
    const owner = node.parentElement;
    let sampled = 0;
    let covered = 0;
    const visible = rects.filter((rect) => rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight);
    const stride = Math.max(1, Math.ceil(visible.length / 12));
    for (let index = 0; index < visible.length; index += stride) {
      const rect = visible[index];
      const left = Math.max(0, rect.left);
      const right = Math.min(innerWidth, rect.right);
      const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
      for (const offset of [0.25, 0.5, 0.75]) {
        const hit = document.elementFromPoint(left + (right - left) * offset, y);
        if (!hit) continue;
        sampled++;
        if (!owner.contains(hit) && !hit.contains(owner)) covered++;
      }
    }
    return sampled ? covered / sampled : null;
  }

  /** Measure a text run's visible lines, clipping and font size before and after preview. */
  function measure(node, boxes, checkOcclusion = true) {
    const rects = renderedRects(node);
    const style = getComputedStyle(node.parentElement);
    let cut = rects.length ? 0 : Infinity;
    let painted = rects;
    const scrollingParents = new Map();
    for (let parent = node.parentElement; parent && parent !== document.documentElement; parent = parent.parentElement) {
      if (!boxes.has(parent)) boxes.set(parent, clippingBox(parent));
      const box = boxes.get(parent);
      if (!box) continue;
      if (checkOcclusion) painted = paintedFragments(painted, box);
      scrollingParents.set(parent, box.horizontalScroll);
      for (const rect of rects) {
        if (box.x) cut = Math.max(cut, box.left - rect.left, rect.right - box.left - box.width);
        if (box.y) cut = Math.max(cut, box.top - rect.top, rect.bottom - box.top - box.height);
      }
    }
    return { font: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight), cut, scrollingParents,
      occlusion: checkOcclusion ? occlusion(node, painted) : null };
  }

  /** Read properties that a typography change must preserve on headings, links and nearby controls. */
  function controlState(element) {
    const style = getComputedStyle(element);
    const boxes = Array.from(element.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
    const visible = boxes.filter((rect) => rect.right > 0 && rect.bottom > 0 && rect.left < innerWidth && rect.top < innerHeight);
    // The union rectangle of a wrapped link can have its center on whitespace outside the link.
    const hit = visible.length ? visible.some((rect) => {
      const x = (Math.min(innerWidth, rect.right) + Math.max(0, rect.left)) / 2;
      const y = (Math.min(innerHeight, rect.bottom) + Math.max(0, rect.top)) / 2;
      return element.contains(document.elementFromPoint(x, y));
    }) : null;
    return {
      usable: boxes.length > 0 && style.visibility === "visible" && style.opacity !== "0",
      hit,
      pointerEvents: style.pointerEvents,
      semantics: JSON.stringify([element.tabIndex, element.disabled, element.readOnly,
        element.getAttribute("href"), element.getAttribute("role"), element.getAttribute("aria-label"),
        element.getAttribute("aria-labelledby"), element.getAttribute("aria-hidden"), element.getAttribute("aria-disabled"),
        Boolean(element.closest("[inert]"))]),
    };
  }

  /** Collect nearby text and controls inside or wrapping the selected roots without copying field values. */
  function protectedState(targets, scoped) {
    const nearby = new Set(targets.map((target) => target.parentElement?.closest("article,main,header,section,aside,nav")
      ?.parentElement ?? target.parentElement ?? target));
    const text = new Map();
    for (const area of nearby) {
      const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const owner = node.parentElement;
        if (!node.data.trim() || scoped.has(owner) || owner.closest(notText) || text.has(owner)) continue;
        text.set(owner, protectedTextStyle(owner));
      }
    }
    return { text, focused: document.activeElement, generated: new Map(
      Array.from(scoped, (element) => [element, generatedStyle(element)])), controls: new Map(
      Array.from(document.querySelectorAll(controls)).filter(element => targets.some(target =>
        target.contains(element) || element.contains(target))).map(element => [element, controlState(element)])),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  }

  /** Read stable visual properties of visible text outside the approved targets. */
  function protectedTextStyle(element) {
    const style = getComputedStyle(element);
    return [style.fontSize, style.lineHeight, style.visibility, style.opacity, style.color,
      element.getClientRects().length > 0];
  }

  /** Track generated decorations, including a list marker whose content is set to normal. */
  function generatedStyle(element) {
    const owner = getComputedStyle(element);
    return JSON.stringify(["::before", "::after", "::marker"].map((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      const marker = pseudo === "::marker";
      if (marker && !owner.display.includes("list-item")) return null;
      if (style.display === "none" || style.visibility !== "visible" || style.content === "none") return null;
      if (style.content === "normal" && (!marker || (owner.listStyleType === "none" && owner.listStyleImage === "none"))) return null;
      const hasGlyph = !['""', "''"].includes(style.content);
      return [style.content, hasGlyph ? style.fontSize : null, style.width, style.height, style.padding,
        style.margin, style.backgroundSize, style.transform];
    }));
  }

  /** Record nearby appearance changes while preserving controls' meaning and behavior. */
  function preserved(before, late, warnings) {
    if (!late && document.activeElement !== before.focused) warnings.add('focus');
    for (const [node, state] of before.text) {
      if (late && !node.isConnected) continue;
      if (!node.isConnected || protectedTextStyle(node).some((value, index) => value !== state[index])) warnings.add('protected_content');
    }
    for (const [element, state] of before.generated) {
      if (generatedStyle(element) !== state) warnings.add('protected_content');
    }
    for (const [control, original] of before.controls) {
      if (late && !control.isConnected) continue;
      const next = controlState(control);
      if (!control.isConnected || next.semantics !== original.semantics) return false;
      if (next.usable !== original.usable || next.pointerEvents !== original.pointerEvents
        || original.hit === true && next.hit === false) warnings.add('control_geometry');
    }
    return true;
  }

  /** Measure appearance warnings without rolling back; reject changed targets or control semantics. */
  function verify(command, binding, before, protectedBefore, late = false, outcome = {}) {
    if (!ready(command, binding, true)) return targetChanged();
    const boxes = new Map();
    const warnings = new Set();
    for (const [node, first] of before) {
      const next = measure(node, boxes);
      const expected = first.font * command.text_scale.factor;
      if (!Number.isFinite(next.font) || !Number.isFinite(expected) || Math.abs(next.font - expected) > 0.5) warnings.add('font_size');
      if (next.cut > Math.max(first.cut, 2) + 0.5) warnings.add('clipping');
      if (next.lineHeight < next.font * 0.9 && next.lineHeight < first.lineHeight * command.text_scale.factor - 0.5) warnings.add('overlap');
      if (first.occlusion !== null && next.occlusion !== null && next.occlusion > first.occlusion + 0.15) warnings.add('occlusion');
      for (const [element, horizontalScroll] of next.scrollingParents) {
        if (horizontalScroll > Math.max(first.scrollingParents.get(element) ?? 0, 0) + 2) warnings.add('horizontal_scroll');
      }
    }
    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (protectedBefore && overflow > Math.max(protectedBefore.overflow, 0) + 2) warnings.add('horizontal_scroll');
    if (protectedBefore && !preserved(protectedBefore, late, warnings)) {
      return rejected('PROTECTED_CONTENT_CHANGED', 'A page control changed its meaning or behavior.');
    }
    outcome.warnings = [...warnings];
    outcome.sizeMatched = !warnings.has('font_size');
    return null;
  }

  /** Retain the original measurements and latest warning outcome for status and resize checks. */
  function monitor(command, binding, before, protectedBefore, outcome) {
    return { command, binding, before, protectedBefore, ...outcome, width: innerWidth, height: innerHeight };
  }

  /** Recheck target identity, control semantics and appearance when status is requested. */
  function recheck(record) {
    try {
      return verify(record.command, record.binding, record.before, record.protectedBefore, true, record);
    } catch {
      return rejected("TEXT_PREVIEW_FAILED", "Chrome could no longer verify the preview.");
    }
  }

  /** Apply only packaged style changes, and use the existing journal to restore a failed preview. */
  async function preview(command, binding,allowLayoutChange=true,existingPreview=false) {
    failure = null;
    const fail = (problem) => { failure = problem; return status(); };
    try { screenReady(command,allowLayoutChange); }
    catch(error){return fail(rejected(error.code??'TARGET_CHANGED',error.message));}
    if (!ready(command, binding, existingPreview)) return fail(targetChanged());
    const scope = textRuns(binding);
    if (!scope) return fail(rejected("TEXT_TARGET_UNSUPPORTED", "The selected elements contain no rendered text to enlarge."));

    const boxes = new Map();
    const before = new Map(scope.runs.map((node) => [node, measure(node, boxes)]));
    const protectedBefore = protectedState(binding.elements, scope.scoped);
    let problem;
    const outcome = {};
    try {
      let bindingId;
      if(command.screenBinding&&command.obligations?.length&&globalThis.ozEffectCoverage){
        const original=command.screenBinding;
        bindingId=original.binding_id;
        globalThis.ozPreview.prepareBinding(bindingId,original.targets.map(target=>target.selector),{
          targets:original.targets,obligations:command.obligations,
          correlation:{request_id:command.requestId,document_id:original.document_id,page_version:original.page_version,
            view_id:original.view_id,binding_id:bindingId},
        });
        screenReady(command,allowLayoutChange);
      }
      await globalThis.ozPreview.apply({ ...command, origin: location.origin, binding_id:bindingId }, (context) => {
        const owners = new Map(Array.from(before, ([node, value]) => [node.parentElement, value.font]));
        if (command.text_scale.wrap) {
          for (const element of binding.elements) {
            context.setStyle(element, "white-space", "normal");
            context.setStyle(element, "overflow-wrap", "anywhere");
            context.setStyle(element, "height", "auto");
            context.setStyle(element, "max-height", "none");
            context.setStyle(element, "-webkit-line-clamp", "none");
          }
        }
        for (const [element, font] of owners) {
          context.setStyle(element, "font-size", `${font * command.text_scale.factor}px`);
          if (command.text_scale.wrap) context.setStyle(element, "line-height", "1.4");
        }
        problem = verify(command, binding, before, protectedBefore, false, outcome);
        if (problem) throw new Error(problem.error);
      });
      // A site observer can react to the writes as the executor yields. Check the settled result again.
      problem = verify(command, binding, before, protectedBefore, false, outcome);
      if (problem) {
        await restore(problem);
        return status();
      }
      active = monitor(command, binding, before, protectedBefore, outcome);
      return status();
    } catch (error) {
      const current = globalThis.ozPreview.status();
      const outcome = problem ?? rejected("TEXT_PREVIEW_FAILED", error.message);
      if (current.version === command.version && !current.cleanupPending) await restore(outcome);
      else failure = outcome;
      return status();
    }
  }

  /** Start an explicit measured preview for exact, current inspection targets, or repeat its result. */
  function apply(command) {
    command = structuredClone(command);
    return enqueue(async () => {
      const current = globalThis.ozPreview.status();
      if (current.version === command.version && active && !current.cleanupPending) return status();
      if (current.version) return { ...status(), ...rejected("PREVIEW_ACTIVE", "Undo the current preview first.") };
      if(command.screenBinding&&(failedAttempt?.rootVersion??failedAttempt?.version)===command.version&&failedAttempt.screenBinding?.binding_id===command.screenBinding.binding_id)
        return {...status(),...rejected('RECOVERY_NOT_ALLOWED','Choose an offered smaller size or refresh the request.')};
      lastCommand=command;
      const { factor, selector, element_ids, wrap } = command.text_scale;
      if (!Number.isFinite(factor) || factor <= 0 || typeof wrap !== "boolean" || !Array.isArray(element_ids)) {
        return { ...status(), ...rejected("TEXT_TARGET_UNSUPPORTED", "The checked text operation is unavailable.") };
      }
      const binding = globalThis.ozPageCapture.bindTextScaleTargets(selector, element_ids, command.pageVersion);
      const result=await preview(command, binding);
      if(result.error)failedAttempt=command;
      return result;
    });
  }

  /** Run an explicitly chosen smaller factor against the same failed command and original nodes. */
  function recover(command,factor) {
    return enqueue(async()=>{
      const current=status();
      if(!command.screenBinding||!failedAttempt||current.version||!current.diagnosis?.smaller_factors.includes(factor)
        ||(failedAttempt.rootVersion??failedAttempt.version)!==command.version||failedAttempt.requestId!==command.requestId
        ||failedAttempt.screenBinding.binding_id!==command.screenBinding.binding_id)
        return {...current,...rejected('RECOVERY_NOT_ALLOWED','That smaller preview is not available. Refresh the request.')};
      const next={...failedAttempt,rootVersion:command.version,version:command.version+':smaller:'+factor,
        operation_id:command.operation_id,
        expectedFactor:failedAttempt.expectedFactor??failedAttempt.text_scale.factor,
        text_scale:{...failedAttempt.text_scale,factor}};
      lastCommand=next;
      const binding=globalThis.ozPageCapture.bindTextScaleTargets(next.text_scale.selector,next.text_scale.element_ids,next.pageVersion);
      const result=await preview(next,binding);
      if(result.error)failedAttempt=next;
      return result;
    });
  }

  /** Undo only the current document's tracked preview. */
  function undo() {
    return enqueue(async () => {
      releaseActive();
      await restore();
      return status();
    });
  }

  /** Cancel the initiating click immediately, without queuing behind an awaited application. */
  async function cancel(operationId){
    if(lastCommand?.operation_id===operationId){releaseActive();failure=null;}
    await globalThis.ozPreview.cancel(operationId);
    return status();
  }

  /** Recompute the site's baseline at the new width, then reapply or roll back the approved edit. */
  function refreshOnResize() {
    if (!active || pendingResize) return;
    pendingResize = true;
    requestAnimationFrame(() => {
      void enqueue(async () => {
        try {
          if (active) {
            const { command, binding } = releaseActive();
            await globalThis.ozPreview.undo();
            // This is an already active preview, not permission to apply a stale new request.
            // Recheck original nodes and meaning, then measure the new layout from its restored baseline.
            await preview(command, binding,true,true);
          }
        } catch (error) {
          failure = rejected("UNDO_INCOMPLETE", error.message);
        } finally {
          pendingResize = false;
        }
      });
    });
  }

  addEventListener("resize", refreshOnResize);

  globalThis.ozTextScale = Object.freeze({ status, apply, undo, cancel, preflight, recover });
})();
