// Shows where one found element is: scrolls to it, dims the rest of the page, outlines it and shows its name. Runs in Chrome's isolated world. It never clicks, focuses or types.
(() => {
  if (globalThis.ozSpotlight) return;
  let shown; // the highlight on the page now: {host, listeners, receipt, frame}
  let holdingEscape = false; // true from the Escape press that removed a highlight until that key is let go
  // What a person uses as one thing: parts drawn over each other inside it do not hide one another.
  const CONTROL = 'a[href],button,label,summary,input,select,textarea,[role="button"],[role="link"],[role="combobox"],'
    + '[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],[role="menuitem"]';

  /** Input: none. Work: remove the overlay, its listeners and its frame check, if any. Output: {shown: false}. */
  function clear() {
    cancelAnimationFrame(shown?.frame);
    shown?.listeners.abort();
    shown?.host.remove();
    shown = undefined;
    return { shown: false };
  }

  /**
   * Input: a key press or release on the window.
   * Work: while a highlight shows, the first Escape only removes it: the website gets neither the press, its repeats
   * nor the release, and Chrome does not close a dialog or pop-up for it. Otherwise the key is left alone. An Escape
   * that a page's script made up removes the highlight but is left to the page.
   * Output: none.
   */
  function onEscape(event) {
    if (event.key !== 'Escape') return;
    const down = event.type === 'keydown';
    if (!event.isTrusted) { if (down) clear(); return; }
    if (down && !event.repeat) holdingEscape = Boolean(shown);
    if (down) clear();
    if (!holdingEscape) return;
    if (!down) holdingEscape = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  // Added once, when this script is first loaded, on the window's capture phase: that is before any listener on the
  // document or an element, and before window listeners that the page adds later.
  addEventListener('keydown', onEscape, true);
  addEventListener('keyup', onEscape, true);

  /** Input: none. Work: read the highlight on the page now. Output: its receipt, or {shown: false}. */
  function status() {
    return shown ? { ...shown.receipt } : { shown: false };
  }

  /** Input: none. Work: read the window's size without its scrollbars. Output: {width, height}. */
  function windowSize() {
    const root = document.scrollingElement;
    return { width: root?.clientWidth || innerWidth, height: root?.clientHeight || innerHeight };
  }

  /**
   * Input: the found element.
   * Work: read the rectangle it is drawn in. An element with display: contents has no box of its own, so its
   * content is measured instead.
   * Output: a DOMRect in window pixels.
   */
  function drawnRect(node) {
    if (getComputedStyle(node).display !== 'contents') return node.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
  }

  /**
   * Input: the found element and the window's height.
   * Work: see whether it, or a box around it, holds its place in the window while the page scrolls: a fixed box, or a
   * sticky box that is now at its sticking distance. A fixed box inside a transformed one scrolls with the page, and
   * Chrome gives it an offsetParent.
   * Output: true when the element is pinned to the window.
   */
  function pinned(node, windowHeight) {
    for (let element = node; element; element = element.parentElement ?? element.getRootNode().host) {
      const { position, top, bottom } = getComputedStyle(element);
      if (position === 'fixed' && !element.offsetParent) return true;
      if (position !== 'sticky') continue;
      const rect = element.getBoundingClientRect();
      if (Math.abs(rect.top - parseFloat(top)) < 1 || Math.abs(windowHeight - rect.bottom - parseFloat(bottom)) < 1) {
        return true;
      }
    }
    return false;
  }

  /**
   * Input: the found element.
   * Work: ask the page mapper whether the page shows it, scrolled to or not, by the rule that found it. Two things
   * that rule does not read are added. Chrome's checkVisibility() finds a closed details (it is false for every
   * display: contents element, so it is not asked there). And what is pinned to the window cannot be scrolled to when
   * it lies wholly outside it.
   * Output: true when there is nothing to outline.
   */
  function hidden(node) {
    const seen = globalThis.ozPageCapture.screenShows(node);
    if (!seen || (getComputedStyle(node).display !== 'contents' && !node.checkVisibility())) return true;
    const size = windowSize();
    return pinned(node, size.height) && outside(seen, size);
  }

  /** Input: a rectangle and the window's size. Work: compare them. Output: true when no part is in the window. */
  function outside(rect, size) {
    return rect.x + rect.width <= 0 || rect.y + rect.height <= 0 || rect.x >= size.width || rect.y >= size.height;
  }

  /** Input: an element. Work: read where it is drawn in the window. Output: {x, y, width, height}. */
  function boxOf(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  }

  /** Input: two elements. Work: climb from the second, out of shadow trees too. Output: true when it is inside the first. */
  function within(outer, element) {
    for (let node = element; node; node = node.parentNode ?? node.host) if (node === outer) return true;
    return false;
  }

  /**
   * Input: a document or shadow root and a point in the window.
   * Work: list what is drawn at that point from the top down, looking inside shadow trees, closed ones too.
   * Output: the elements, one at a time.
   */
  function* layersAt(root, x, y) {
    for (const element of root.elementsFromPoint(x, y)) {
      if (element.getRootNode() !== root) continue;
      const inner = element instanceof HTMLElement
        && (element.shadowRoot ?? globalThis.chrome?.dom?.openOrClosedShadowRoot(element));
      if (inner) yield* layersAt(inner, x, y);
      yield element;
    }
  }

  /**
   * Input: an element drawn over the found one, and the found one.
   * Work: see whether it is part of the same control: inside the same button, link, label or field; the field that the
   * item's label names, or a label of the item's field; or text that names or describes the control.
   * Output: true or false.
   */
  function sameControl(over, node) {
    const control = node.closest(CONTROL), item = control ?? node;
    if (control?.contains(over) || node.closest('label')?.control?.contains(over)) return true;
    if ([...item.labels ?? []].some(label => label.contains(over))) return true;
    return `${item.getAttribute('aria-labelledby') ?? ''} ${item.getAttribute('aria-describedby') ?? ''}`.split(/\s+/)
      .some(id => id && document.getElementById(id)?.contains(over));
  }

  /**
   * Input: an element.
   * Work: see whether it draws something that hides what is under it, and is not faded away: a background that is not
   * almost see-through, or a picture or frame that floats over the page, as a pop-up or bar does. A picture or frame
   * laid in the page may be see-through, and text alone and empty boxes hide nothing.
   * Output: true or false.
   */
  function paints(element) {
    let opacity = 1;
    for (let box = element; box; box = box.parentElement ?? box.getRootNode().host) {
      opacity *= Number(getComputedStyle(box).opacity);
    }
    if (opacity < 0.1) return false;
    if (element.matches('img,video,canvas,iframe,embed,object') && pinned(element, windowSize().height)) return true;
    const { backgroundColor, backgroundImage, backdropFilter } = getComputedStyle(element);
    // Chrome writes a colour's strength last: after a slash, or as rgba's fourth number. Without it, it is solid.
    const strength = backgroundColor === 'transparent' ? 0
      : Number(backgroundColor.match(/(?:\/|^rgba\(.*,)\s*([\d.]+)\)$/)?.[1] ?? 1);
    return backgroundImage !== 'none' || (backdropFilter || 'none') !== 'none' || opacity * strength >= 0.1;
  }

  /**
   * Input: the found element, where it is drawn and the window's size.
   * Work: look at three points across the part that is in the window. At each, go down through what is drawn there to
   * the element's own layer: the point is hidden when something above it paints and is not part of the same control.
   * Chrome does not list an element that takes no pointer (inert, or pointer-events: none), so what is below it would
   * look as if it were above: then only what floats over the page counts, over an item that does not float itself.
   * Output: true only when all three points are hidden.
   */
  function isCovered(node, at, size) {
    const left = Math.max(at.x, 0), right = Math.min(at.x + at.width, size.width);
    const y = (Math.max(at.y, 0) + Math.min(at.y + at.height, size.height)) / 2;
    const unlisted = Boolean(node.closest('[inert]')) || getComputedStyle(node).pointerEvents === 'none';
    if (right <= left || (unlisted && pinned(node, size.height))) return false;
    return [0.2, 0.5, 0.8].every(part => {
      for (const over of layersAt(document, left + (right - left) * part, y)) {
        if (within(node, over) || within(over, node)) return false;
        if (!sameControl(over, node) && paints(over) && (!unlisted || pinned(over, size.height))) return true;
      }
      return false;
    });
  }

  /** Input: a tag, a class name and optional text. Work: make one element. Output: the element. */
  function make(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  /** Input: a fraction of a length and three names. Work: pick the third the fraction is in. Output: that name. */
  function third(fraction, names) {
    return names[fraction < 1 / 3 ? 0 : fraction < 2 / 3 ? 1 : 2];
  }

  /**
   * Input: {bindingId, label, kind}: the binding of the one found element, its name, and optionally a short word for
   * what it is.
   * Work: replace any earlier highlight, scroll the element into the window, and draw the outline and the name card
   * over the page until Escape, a press on the page, or the page hiding or removing the element. The highlight stays
   * on the element when the page moves it.
   * Output: the receipt {shown, binding_id, element_id, scrolled, covered, enlarged, position, ring, card, label}. Draws nothing
   * and throws TARGET_CHANGED when the binding no longer names that element, or HIDDEN_TARGET when the element is
   * still there but the page is not showing it.
   */
  function show({ bindingId, label, kind }) {
    clear();
    const targets = globalThis.ozPageCapture.screenTargetNodes(bindingId);
    if (targets.length !== 1) {
      throw Object.assign(new Error('The highlighted item changed. Send the request again.'), { code: 'TARGET_CHANGED' });
    }
    const [{ element_id, node }] = targets;
    const style = globalThis.ozHelpStyle;

    const before = drawnRect(node), size = windowSize();
    // Also scrolled when a box inside the window cuts it off, such as a carousel or a scroll box.
    const scrolled = !globalThis.ozPageCapture.screenShows(node, false)
      || before.left < 0 || before.top < 0 || before.right > size.width || before.bottom > size.height;
    // Scrolling to an element with no box does nothing, so its first child is brought into view instead.
    const anchor = getComputedStyle(node).display === 'contents' ? node.firstElementChild ?? node.parentElement : node;
    if (scrolled) anchor.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const at = drawnRect(node);
    // Asked after scrolling, which can bring it out of a box. What is still outside the window cannot be shown.
    if (hidden(node) || outside(at, size)) {
      throw Object.assign(new Error(globalThis.ozVisibleMap.notShown), { code: 'HIDDEN_TARGET' });
    }
    const centre = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
    // Where it is in the whole page, or in the window for an element that stays put there.
    const down = pinned(node, size.height) ? centre.y / size.height
      : (centre.y + scrollY) / Math.max(document.documentElement.scrollHeight, innerHeight);
    const position = {
      vertical: third(down, ['top', 'middle', 'bottom']),
      horizontal: third(centre.x / size.width, ['left', 'center', 'right']),
    };

    const covered = isCovered(node, at, size); // asked before the highlight itself is drawn
    const host = document.createElement('div');
    host.setAttribute('data-oz-spotlight', '');
    host.popover = 'manual';
    const ring = make('div', 'oz-ring'), card = make('div', 'oz-card');
    const name = label.length > 120 ? `${label.slice(0, 120)}…` : label;
    card.dir = 'auto';
    card.append(make('p', 'oz-name', name), ...(kind ? [make('p', 'oz-kind', kind)] : []));
    const layer = make('div', 'oz');
    layer.append(ring, card);
    host.attachShadow({ mode: 'closed' }).append(make('style', '', style.css(style.defaults)), layer);
    document.documentElement.append(host);
    host.showPopover(); // the top layer, so the highlight is drawn above an open modal dialog
    // A page may set CSS zoom on its root, which would multiply every position written below. The element's
    // rectangle is already in window pixels, so the highlight cancels that zoom and draws in window pixels too.
    layer.style.zoom = String(1 / host.currentCSSZoom);

    const listeners = new AbortController();
    const receipt = { shown: true, binding_id: bindingId, element_id, scrolled, covered, enlarged: false, position, label: name };
    shown = { host, listeners, receipt };
    let drawn; // the element's rectangle that the highlight was last placed around

    /**
     * Input: none; reads the element's current rectangle.
     * Work: put the outline around the element and the card below it, or above it when there is no room below,
     * with the pointer at the element's centre. Removes the highlight if the page no longer shows the element, or has
     * removed the highlight itself from the document.
     * Output: none; updates the receipt's ring and card.
     */
    function place() {
      const target = drawnRect(node), view = windowSize();
      if (!host.isConnected || hidden(node)) { clear(); return; }
      drawn = target;
      const { grow, cardGap, windowGap, pointerInset, pointerHalf, pointerEnd } = style.metrics(style.defaults.step);
      const x = target.x - grow, y = target.y - grow;
      const width = target.width + grow * 2, height = target.height + grow * 2;
      Object.assign(ring.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
      // Measured from the window's corner, so that the card's last position does not narrow it.
      Object.assign(card.style, { left: '0px', top: '0px' });
      const c = card.getBoundingClientRect();
      const left = Math.max(windowGap, Math.min(x, view.width - c.width - windowGap));
      const roomBelow = view.height - windowGap - (y + height + cardGap), roomAbove = y - cardGap - windowGap;
      let side = roomBelow >= c.height ? 'below' : 'above';
      let top = side === 'below' ? y + height + cardGap : y - cardGap - c.height;
      // An element on screen with no room on either side: the whole card stays in the window, over the element's edge.
      if (side === 'above' && roomAbove < c.height && target.bottom > 0 && target.top < view.height) {
        side = '';
        top = roomAbove > roomBelow ? windowGap : view.height - windowGap - c.height;
      }
      card.className = `oz-card ${side}`;
      Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
      card.style.setProperty('--oz-pointer',
        `${Math.max(pointerInset, Math.min(x + width / 2 - left - pointerHalf, c.width - pointerEnd))}px`);
      Object.assign(receipt, { ring: boxOf(ring), card: boxOf(card) });
    }

    /**
     * Input: none.
     * Work: once per frame, place the highlight again if the element moved or changed size without a scroll or
     * resize (content loading late, a moving banner), or remove it if the page no longer shows the element.
     * Output: none; asks for the next frame while the highlight is showing.
     */
    function follow() {
      const now = drawnRect(node);
      if (!host.isConnected || hidden(node) || ['x', 'y', 'width', 'height'].some(side => now[side] !== drawn[side])) place();
      if (!listeners.signal.aborted) shown.frame = requestAnimationFrame(follow);
    }

    const { signal } = listeners;
    addEventListener('scroll', place, { capture: true, passive: true, signal });
    addEventListener('resize', place, { signal });
    addEventListener('pointerdown', clear, { capture: true, passive: true, signal });
    place();
    follow();
    return status();
  }

  globalThis.ozSpotlight = { show, clear, status };
})();
