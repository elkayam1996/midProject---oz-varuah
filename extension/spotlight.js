// Shows where one found element is: scrolls to it, dims the rest of the page, makes it bigger where it sits, outlines it and shows its name. Runs in Chrome's isolated world. It never clicks, focuses or types, and never edits the page.
(() => {
  if (globalThis.ozSpotlight) return;
  let shown; // the highlight on the page now: {host, listeners, receipt, effect, frame}
  let holdingEscape = false; // true from the Escape press that removed a highlight until that key is let go
  // What a person uses as one thing: parts drawn over each other inside it do not hide one another.
  const CONTROL = 'a[href],button,label,summary,input,select,textarea,[role="button"],[role="link"],[role="combobox"],'
    + '[role="switch"],[role="checkbox"],[role="radio"],[role="tab"],[role="menuitem"]';
  const PICTURE = 'img,video,canvas,svg,iframe,embed,object'; // elements that draw a picture of their own
  const FIELD = 'input,select,textarea,[contenteditable]:not([contenteditable="false"]),[role="textbox"],'
    + '[role="combobox"],[role="searchbox"],[role="listbox"],[role="spinbutton"],[role="slider"]';
  // What a person can press or type in. Elements that only show a pointer cursor count too.
  const PRESSABLE = `${CONTROL},${FIELD},[role="option"],[role="menuitemcheckbox"],[role="menuitemradio"],[onclick],`
    + '[tabindex]:not([tabindex^="-"]),area,iframe,video,audio,embed,object,legend';
  // The points an item can grow from, as fractions across and down it: the middle first, then sides, then corners.
  const FROM = [[0.5, 0.5], [0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1], [0, 0], [1, 0], [0, 1], [1, 1]];

  /** Input: none. Work: remove the overlay, its listeners, its frame check and the enlargement, if any. Output:
   *  {shown: false}. */
  function clear() {
    cancelAnimationFrame(shown?.frame);
    shown?.effect?.cancel();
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

  /** Input: two elements. Work: climb from the second, out of slots and shadow trees too. Output: true when it is inside
   *  the first. */
  function within(outer, element) {
    for (let node = element; node; node = node.assignedSlot ?? node.parentNode ?? node.host) if (node === outer) return true;
    return false;
  }

  /** Input: an element. Work: open its shadow tree, a closed one too. Output: that root, or nothing. */
  function shadowOf(element) {
    return element instanceof HTMLElement
      ? element.shadowRoot ?? globalThis.chrome?.dom?.openOrClosedShadowRoot(element) : undefined;
  }

  /**
   * Input: a document or shadow root and a point in the window.
   * Work: list what is drawn at that point from the top down, looking inside shadow trees, closed ones too.
   * Output: the elements, one at a time.
   */
  function* layersAt(root, x, y) {
    for (const element of root.elementsFromPoint(x, y)) {
      if (element.getRootNode() !== root) continue;
      const inner = shadowOf(element);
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

  /** Input: a computed colour. Work: read how solid it is. Output: from 0 (see-through) to 1 (solid). */
  function strengthOf(colour) {
    // Chrome writes a colour's strength last: after a slash, or as rgba's fourth number. Without it, it is solid.
    return colour === 'transparent' ? 0 : Number(colour.match(/(?:\/|^rgba\(.*,)\s*([\d.]+)\)$/)?.[1] ?? 1);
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
    if (element.matches(PICTURE) && pinned(element, windowSize().height)) return true;
    const { backgroundColor, backgroundImage, backdropFilter } = getComputedStyle(element);
    return backgroundImage !== 'none' || (backdropFilter || 'none') !== 'none' || opacity * strengthOf(backgroundColor) >= 0.1;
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

  /**
   * Input: an element and its rectangle.
   * Work: look at what is drawn at its middle and just inside each edge and corner. A rounded corner shows the box
   * around the element, so at the corners such a box does not count.
   * Output: true when nothing lies over the element, or a part of it, at any of those points in the window.
   */
  function onTop(node, rect) {
    return FROM.every(([across, down]) => {
      const top = layersAt(document, rect.x + 2 + (rect.width - 4) * across, rect.y + 2 + (rect.height - 4) * down)
        .next().value;
      return !top || within(node, top) || (across !== 0.5 && down !== 0.5 && within(top, node));
    });
  }

  /** Input: two rectangles. Work: compare them, with a pixel to spare. Output: true when the first holds the second. */
  function holds(outer, inner) {
    return inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.width <= outer.x + outer.width + 1
      && inner.y + inner.height <= outer.y + outer.height + 1;
  }

  /**
   * Input: an element.
   * Work: see whether what is under it would show through it: it has no solid background colour, or it, or a box around
   * it, is faded.
   * Output: true or false.
   */
  function seeThrough(node) {
    if (strengthOf(getComputedStyle(node).backgroundColor) < 1) return true;
    for (let box = node; box; box = box.parentElement ?? box.getRootNode().host) {
      if (Number(getComputedStyle(box).opacity) < 1) return true;
    }
    return false;
  }

  /**
   * Input: an element and one of its boxes.
   * Work: read what of that box is drawn: all of it, for a picture or a background; else only its border lines.
   * Output: {fill: true}, or {lines}: a rectangle for each drawn side.
   */
  function drawnOf(element, { x, y, width, height }) {
    const style = getComputedStyle(element);
    if (element.matches(PICTURE) || style.backgroundImage !== 'none' || strengthOf(style.backgroundColor) >= 0.1) {
      return { fill: true };
    }
    const thick = side => (strengthOf(style[`border${side}Color`]) >= 0.1 ? parseFloat(style[`border${side}Width`]) : 0);
    const lines = [{ x, y, width, height: thick('Top') }, { x, y: y + height - thick('Bottom'), width, height: thick('Bottom') },
      { x, y, width: thick('Left'), height }, { x: x + width - thick('Right'), y, width: thick('Right'), height }];
    return { lines: lines.filter(line => line.width > 0 && line.height > 0) };
  }

  /** Input: an element. Work: read the styles of its own that enlarging would override. Output: them as one text. */
  function ownLook(node) {
    const { display, transform, rotate, scale } = getComputedStyle(node);
    return [display, transform, rotate, scale].join('|');
  }

  /**
   * Input: the found element and one of its parts.
   * Work: see whether a ::before or ::after of the part is placed against something outside the found element, as a
   * link stretched over a whole card is. Enlarging the element would pull that part inside it.
   * Output: true or false.
   */
  function reachesOut(node, part) {
    const placed = ['::before', '::after'].some(name => {
      const { content, position } = getComputedStyle(part, name);
      return content !== 'none' && (position === 'absolute' || position === 'fixed');
    });
    for (let element = part; placed && element; element = element.parentElement) {
      if (getComputedStyle(element).position !== 'static') return false;
      if (element === node) return true;
    }
    return false;
  }

  /** Input: two rectangles. Work: compare them, letting edges touch by a pixel. Output: true when they share area. */
  function meets(a, b) {
    return a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
  }

  /**
   * Input: the found element.
   * Work: read the box around all it draws: its own, and, unless it cuts them off, those of its visible parts that are
   * in the window.
   * Output: {x, y, width, height}.
   */
  function extent(node) {
    let { left, top, right, bottom } = node.getBoundingClientRect();
    const size = windowSize();
    for (const part of getComputedStyle(node).overflow === 'visible' ? node.querySelectorAll('*') : []) {
      const rect = part.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1 || outside(rect, size)
        || !part.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      left = Math.min(left, rect.left);
      top = Math.min(top, rect.top);
      right = Math.max(right, rect.right);
      bottom = Math.max(bottom, rect.bottom);
    }
    return { x: left, y: top, width: right - left, height: bottom - top };
  }

  /** Input: a document or shadow root. Work: walk the page's elements and those of the shadow trees in it, leaving out
   *  the highlight's own box and all it draws, which are not the page's. Output: each. */
  function* everything(root) {
    for (const element of root.querySelectorAll('*')) {
      if (element.hasAttribute('data-oz-spotlight')) continue;
      yield element;
      const inner = shadowOf(element);
      if (inner) yield* everything(inner);
    }
  }

  /**
   * Input: an element, and whether a press on it does something.
   * Work: read where it is drawn: its own boxes, its own text, which can lie outside them or be all there is, and, for one
   * that takes presses, the box of a ::before or ::after placed apart from them, as a link stretched over a card is.
   * Output: {boxes, words}: rectangles in window pixels.
   */
  function areasOf(element, acts) {
    const boxes = [...element.getClientRects()], words = [];
    for (const child of element.childNodes) {
      if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(child);
      words.push(...range.getClientRects());
    }
    for (const name of acts ? ['::before', '::after'] : []) {
      const { content, position, left, top, width, height } = getComputedStyle(element, name);
      if (content === 'none' || (position !== 'absolute' && position !== 'fixed')) continue;
      let frame = position === 'fixed' ? null : element;
      while (frame && getComputedStyle(frame).position === 'static') frame = frame.parentElement;
      const { x, y } = frame?.getBoundingClientRect() ?? { x: 0, y: 0 };
      boxes.push({ x: x + parseFloat(left), y: y + parseFloat(top), width: parseFloat(width), height: parseFloat(height) });
    }
    return { boxes, words };
  }

  /**
   * Input: an element, the rectangles it is drawn in, the found element, and a test of what is at a point.
   * Work: see whether it is on the screen there: at some point of a rectangle the test accepts the layers found, leaving
   * out the found element's own. What takes no pointer is never listed, so for it being visible is enough.
   * Output: true or false.
   */
  function drawn(element, areas, node, accepts) {
    if (getComputedStyle(element).pointerEvents === 'none') {
      return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }
    return areas.some(area => [0.1, 0.5, 0.9].some(across => [0.1, 0.5, 0.9].some(down => accepts(
      [...layersAt(document, area.x + area.width * across, area.y + area.height * down)]
        .filter(layer => !within(node, layer))))));
  }

  /**
   * Input: the found element and the area its bigger self could reach.
   * Work: list what stands in the way there. Always: everything drawn that a person presses, types in or reads a field
   * by. That is each element, or text, that is such a thing or lies inside one: a control, a field, a label, or anything
   * showing a pointer cursor. Boxes around the found element and its own parts do not count. Under a see-through element
   * all other text counts too, and every border, background and picture, since they would show through it.
   * Output: {controls, words, grounds}: rectangles not to be met, and, in grounds, boxes that must hold the bigger
   * element entirely or stay clear of it.
   */
  function others(node, zone) {
    const controls = [], words = [], grounds = [];
    const through = seeThrough(node);
    const named = new Set([...document.querySelectorAll(FIELD)].flatMap(field =>
      (field.getAttribute('aria-labelledby') ?? '').split(/\s+/).map(id => id && document.getElementById(id))));
    const acts = element => element.matches(PRESSABLE) || element.matches('label') || named.has(element)
      || getComputedStyle(element).cursor === 'pointer';
    const near = areas => areas.filter(area => meets(area, zone));
    for (const element of everything(document)) {
      if (within(node, element)) continue;
      const areas = areasOf(element, acts(element));
      const all = near([...areas.boxes, ...areas.words]);
      if (all.length) {
        // The element itself, or the nearest box around it and not around the found one, that takes a press.
        let control = element;
        while (control && !within(control, node) && !acts(control)) {
          control = control.assignedSlot ?? control.parentElement ?? control.getRootNode().host;
        }
        if (control && !within(control, node)) {
          const label = control.matches('label') || named.has(control);
          // A label that lets presses through it is still read; anything else that does so cannot be pressed.
          if ((label || getComputedStyle(element).pointerEvents !== 'none')
            && drawn(element, all, node, ([top]) => Boolean(top) && within(control, top))) controls.push(...all);
        } else if (through && drawn(element, near(areas.words), node, ([top]) => Boolean(top) && within(element, top))) {
          words.push(...near(areas.words));
        }
      }
      // The root and the body paint the whole page, so nothing can grow out of them.
      if (!through || element === document.documentElement || element === document.body) continue;
      const boxes = near(areas.boxes).filter(box => !holds(box, zone));
      if (!boxes.length || !drawn(element, boxes, node, layers => layers.includes(element))) continue;
      for (const box of boxes) {
        const { fill, lines } = drawnOf(element, box);
        if (fill) grounds.push(box);
        else words.push(...near(lines));
      }
    }
    // A label wrapped around the field is one of its boxes, so its words are taken instead.
    for (const label of node.labels ?? []) {
      if (!label.contains(node)) continue;
      const texts = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      for (let text = texts.nextNode(); text; text = texts.nextNode()) {
        if (!text.textContent.trim() || node.contains(text)) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        controls.push(...range.getClientRects());
      }
    }
    return { controls, words, grounds };
  }

  /**
   * Input: the element's box, the box around all it draws, the wanted scale, what must not be covered, the boxes it must
   * stay inside or clear of, and the window.
   * Work: for each point the element could grow from, find the largest scale up to the wanted one at which all it draws
   * stays in the window, meets nothing of the first kind, and does not cross the edge of a box of the second.
   * Output: a {factor, from} for each point that allows any growth, the largest first and the middle first among equals;
   * from is a pair of fractions across and down the element.
   */
  function room(box, all, wanted, taken, grounds, size) {
    const margin = globalThis.ozHelpStyle.metrics(globalThis.ozHelpStyle.defaults.step).windowGap;
    // Along one axis: the scale at which the side from start to end, grown from `at`, gets to a line on that side.
    const after = (at, end, line) => (end > at ? (line - at) / (end - at) : Infinity);
    const before = (at, start, line) => (at > start ? (at - line) / (at - start) : Infinity);
    // The scale at which it gets to another span; nothing when the two already share some of the axis.
    const gets = (at, start, end, from, to) => from >= end - 1 ? Math.max(1, after(at, end, from))
      : to <= start + 1 ? Math.max(1, before(at, start, to)) : 0;
    const right = all.x + all.width, bottom = all.y + all.height;
    return FROM.map(from => {
      const x = box.x + box.width * from[0], y = box.y + box.height * from[1];
      // Two boxes share area only once they share both axes, so the later of the two scales is the limit.
      const reaches = other => Math.max(gets(x, all.x, right, other.x, other.x + other.width),
        gets(y, all.y, bottom, other.y, other.y + other.height));
      // A box that holds the element now limits it at its edges; any other one like whatever must not be covered.
      const leaves = ground => (holds(ground, all) ? Math.max(1, Math.min(before(x, all.x, ground.x),
        after(x, right, ground.x + ground.width), before(y, all.y, ground.y), after(y, bottom, ground.y + ground.height)))
        : reaches(ground));
      const factor = Math.min(wanted,
        before(x, all.x, Math.min(margin, all.x)), after(x, right, Math.max(size.width - margin, right)),
        before(y, all.y, Math.min(margin, all.y)), after(y, bottom, Math.max(size.height - margin, bottom)),
        ...taken.map(reaches), ...grounds.map(leaves));
      return { factor: Math.round(factor * 1000) / 1000, from };
    }).filter(way => way.factor >= 1.15).sort((a, b) => b.factor - a.factor);
  }

  /** Input: the bigger element. Work: look for something that must not be covered under what it draws now, as after the
   *  page moved. Output: true or false. */
  function covering(node) {
    const all = extent(node), { controls, words, grounds } = others(node, all);
    return [...controls, ...words].some(other => meets(other, all))
      || grounds.some(ground => meets(ground, all) && !holds(ground, all));
  }

  /**
   * Input: the found element and the largest scale wanted.
   * Work: make it bigger where it sits with one Web Animations effect, so the page's markup and styles are not edited.
   * The effect starts and ends the same, so nothing moves or fades. It only scales the item, from whichever point of it
   * works: no colour is changed and nothing is raised, so what the page puts over the item stays over it. An inline box
   * ignores transform, so it becomes an inline-block, only when that moves nothing around it. The scale is the largest
   * that covers no other control and no field's label and stays in the window; a see-through item also grows over no
   * other drawn thing. An item that something lies over is left alone, as growing could bring it above that thing. The
   * bigger item is kept only when nothing covers or cuts it off and each of its parts grew with it.
   * Output: the effect with its `factor`, or a few words saying why the item keeps its size.
   */
  function enlarge(node, wanted = globalThis.ozHelpStyle.defaults.enlarge) {
    const style = getComputedStyle(node), size = windowSize(), was = node.getBoundingClientRect();
    if (style.display === 'contents') return 'no box of its own';
    const most = Math.min(wanted, (size.width - 48) / was.width, (size.height * 0.6) / was.height);
    if (!(most >= 1.15)) return 'large';
    if ([style.transform, style.rotate, style.scale].some(value => value !== 'none')) return 'own transform';
    const inline = style.display === 'inline';
    if (inline && node.getClientRects().length !== 1) return 'inline over more than one line';
    if ([node, ...node.querySelectorAll('*')].some(part => reachesOut(node, part))) return 'a part is placed outside it';
    if (!onTop(node, was)) return 'cut off or covered';
    let block = node.parentElement ?? node.getRootNode().host; // the nearest box around it that is not inline
    while (block?.parentElement && getComputedStyle(block).display === 'inline') block = block.parentElement;
    const around = () => (block ? boxOf(block) : {});
    const space = around();
    const display = inline ? { display: ['inline-block', 'inline-block'] } : {};
    const effect = node.animate(display, { duration: 1, fill: 'both' });
    const undo = why => { effect.cancel(); return why; };

    /** Input: one point to grow from and its scale, the item's box and its parts before growing. Work: grow the item so
     *  and check the result. Output: what is wrong with it, or nothing. */
    function fault({ factor, from }, base, parts) {
      const origin = `${from[0] * 100}% ${from[1] * 100}%`, value = `scale(${factor})`;
      effect.effect.setKeyframes({ ...display, transform: [value, value], transformOrigin: [origin, origin] });
      const grown = node.getBoundingClientRect();
      if (grown.width < 0.95 * factor * was.width) return 'the page overrides it';
      if (!holds({ x: 0, y: 0, ...size }, grown)) return 'would leave the window';
      if (!onTop(node, grown)) return 'cut off or covered';
      // A transformed element becomes the frame for absolutely placed parts, so each part must have grown with it.
      const fixed = { x: base.x + base.width * from[0], y: base.y + base.height * from[1] };
      const jumped = parts.some(([part, before]) => {
        const after = part.getBoundingClientRect();
        if (!before.width && !before.height) return false;
        return ['x', 'y'].some(axis => Math.abs(after[axis] - fixed[axis] - (before[axis] - fixed[axis]) * factor) > 2);
      });
      if (jumped) return 'a part is placed outside it';
      if (hidden(node)) return 'the page would not show it';
    }

    // Whatever goes wrong from here, the item is not left changed.
    try {
      const base = node.getBoundingClientRect(), now = around();
      if (inline && (Math.abs(base.x - was.x) > 1 || Math.abs(base.width - was.width) > 1
        || Object.keys(space).some(side => Math.abs(space[side] - now[side]) > 1))) return undo('inline, the page would move');

      const all = extent(node), spare = most - 1;
      const { controls, words, grounds } = others(node, { x: all.x - all.width * spare, y: all.y - all.height * spare,
        width: all.width * (1 + 2 * spare), height: all.height * (1 + 2 * spare) });
      const ways = room(base, all, most, [...controls, ...words], grounds, size);
      if (!ways.length) {
        if (!room(base, all, most, [], [], size).length) return undo('would leave the window');
        return undo(room(base, all, most, controls, [], size).length
          ? 'see-through, would grow over other content' : 'would cover a control');
      }
      const parts = [[node, base], ...[...node.querySelectorAll('*')].map(part => [part, part.getBoundingClientRect()])];
      // A parent may cut off growth one way and not another, so each way is tried, the largest first.
      let why;
      for (const way of ways) {
        const wrong = fault(way, base, parts);
        if (!wrong) return Object.assign(effect, { factor: way.factor });
        why ??= wrong;
      }
      return undo(why);
    } catch (error) {
      effect.cancel();
      throw error;
    }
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
   * Input: {bindingId, label, kind, targets}: the binding of the one found element, its name, optionally a short word
   * for what it is, and optionally the binding's nodes when the caller has checked it just now, with nothing run since.
   * Without them the binding is checked here.
   * Work: replace any earlier highlight and scroll the element into the window. When something lies over the whole of
   * it, such as a site's message box, nothing is made bigger or drawn: an outline would surround the box, not the item.
   * An item already in the window is first scrolled to the middle, out from under a bar that stays at an edge.
   * Otherwise make it bigger when that can be done cleanly, and draw the outline and the name card over the page until Escape, a press on the page, or the page hiding
   * or removing the element. The highlight stays on the element when the page moves it.
   * Output: the receipt {shown, binding_id, element_id, scrolled, covered, enlarged, position, ring, card, label}.
   * For a covered item it is {shown: false, covered: true} with the same identity and position. Draws nothing
   * and throws TARGET_CHANGED when the binding no longer names that element, or HIDDEN_TARGET when the element is
   * still there but the page is not showing it.
   */
  function show({ bindingId, label, kind, targets: checked }) {
    clear();
    const targets = checked ?? globalThis.ozPageCapture.screenTargetNodes(bindingId);
    if (targets.length !== 1) {
      throw Object.assign(new Error('The highlighted item changed. Send the request again.'), { code: 'TARGET_CHANGED' });
    }
    const [{ element_id, node }] = targets;
    const style = globalThis.ozHelpStyle;

    const before = drawnRect(node), size = windowSize();
    // Also scrolled when a box inside the window cuts it off, such as a carousel or a scroll box.
    let scrolled = !globalThis.ozPageCapture.screenShows(node, false)
      || before.left < 0 || before.top < 0 || before.right > size.width || before.bottom > size.height;
    // Scrolling to an element with no box does nothing, so its first child is brought into view instead.
    const anchor = getComputedStyle(node).display === 'contents' ? node.firstElementChild ?? node.parentElement : node;
    scrolled ||= isCovered(node, before, size);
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
    const name = label.length > 120 ? `${label.slice(0, 120)}…` : label;
    if (isCovered(node, at, size)) { // asked before anything is drawn over the page
      return { shown: false, binding_id: bindingId, element_id, scrolled, covered: true, position, label: name };
    }

    let look = ownLook(node);
    const grown = enlarge(node);
    let effect = typeof grown === 'string' ? undefined : grown;
    const host = document.createElement('div'), listeners = new AbortController();
    shown = { host, listeners, effect }; // from here clear() undoes everything, also when a later step fails
    try {
      host.setAttribute('data-oz-spotlight', '');
      host.popover = 'manual';
      const ring = make('div', 'oz-ring'), card = make('div', 'oz-card');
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

      const receipt = { shown: true, binding_id: bindingId, element_id, scrolled, covered: false, enlarged: Boolean(effect),
        position, label: name };
      shown.receipt = receipt;
      let drawn; // the element's rectangle that the highlight was last placed around
      let held = false; // true while a press on the bigger item is going on
      let changed = false; // true when the page changed since the item was last looked at without the enlargement
      let moved = false; // true when something may have moved since the bigger item was last checked for covering
      let checkedAt = performance.now(); // when that was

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
       * Input: none; the enlargement is on the item.
       * Work: the effect outranks the page's own display and transform, and can lift the item above things laid over it, so
       * it is taken off to see what the page now does with the item, and put back in the same frame, before anything is
       * drawn. It stays off when the page gave the item another display or transform, or put something over it.
       * Output: false when the page no longer shows the item.
       */
      function lookAgain() {
        const { effect } = shown;
        effect.effect.target = null;
        const gone = hidden(node);
        if (ownLook(node) === look && onTop(node, node.getBoundingClientRect())) effect.effect.target = node;
        else {
          effect.cancel();
          shown.effect = undefined;
          receipt.enlarged = false;
        }
        return !gone;
      }

      /**
       * Input: none.
       * Work: once per frame, place the highlight again if the element moved or changed size without a scroll or
       * resize (content loading late, a moving banner), or remove it if the page no longer shows the element. A
       * highlight that cannot follow its element would point at the wrong place, so an error here removes it too.
       * Output: none; asks for the next frame while the highlight is showing.
       */
      function follow() {
        try {
          if (changed && !held && shown.effect) {
            changed = false;
            moved = true;
            if (!lookAgain()) { clear(); return; }
          }
          const now = drawnRect(node);
          const shifted = ['x', 'y', 'width', 'height'].some(side => now[side] !== drawn[side]);
          moved ||= shifted;
          if (!host.isConnected || hidden(node) || shifted) place();
          // Looking costs a walk of the page, so it is not done every frame: soon after a change, else once a second.
          if (!listeners.signal.aborted && !held && shown.effect && performance.now() - checkedAt > (moved ? 250 : 1000)) {
            moved = false;
            checkedAt = performance.now();
            if (!lookAgain()) { clear(); return; } // something laid over the item without changing the page's markup
            if (shown.effect && covering(node)) fit(shown.effect.factor); // shrink, or drop it; never grow on its own
          }
          if (!listeners.signal.aborted) shown.frame = requestAnimationFrame(follow);
        } catch (error) {
          clear();
          throw error;
        }
      }

      /**
       * Input: a press on the page.
       * Work: a press on the bigger item leaves it as it is until the press is over, so that the click lands on what was
       * pressed: until the click, or shortly after a release with none, or when Chrome cancels the press. Any other press,
       * and one that a page's script made up, removes the highlight at once.
       * Output: none.
       */
      function onPress(event) {
        if (!shown.effect || !event.isTrusted
          || !within(node, layersAt(document, event.clientX, event.clientY).next().value)) { clear(); return; }
        held = true;
        const end = wait => setTimeout(() => { if (!signal.aborted) clear(); }, wait);
        const options = { capture: true, passive: true, signal };
        addEventListener('click', () => end(0), options); // after the page's own handlers have run
        addEventListener('pointerup', () => end(400), options); // a tap's click arrives after its release
        addEventListener('pointercancel', clear, options);
        addEventListener('contextmenu', clear, options);
      }

      /**
       * Input: optionally the largest scale wanted; else the usual one.
       * Work: what fitted before may not fit now, so the item is put back and enlarged again with the same checks, and
       * the highlight is placed around it.
       * Output: none.
       */
      function fit(wanted) {
        if (!held) {
          shown.effect?.cancel();
          look = ownLook(node);
          const again = enlarge(node, wanted);
          shown.effect = typeof again === 'string' ? undefined : again;
          receipt.enlarged = Boolean(shown.effect);
        }
        place();
      }

      const { signal } = listeners;
      addEventListener('scroll', place, { capture: true, passive: true, signal });
      addEventListener('resize', () => fit(), { signal }); // the window changed, so the item may grow again
      addEventListener('pointerdown', onPress, { capture: true, passive: true, signal });
      // What the page changes, in the document and in the shadow trees around the item.
      const watch = new MutationObserver(() => { changed = true; });
      for (let root = node.getRootNode(); root; root = root.host?.getRootNode()) {
        watch.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
      }
      signal.addEventListener('abort', () => watch.disconnect());
      place();
      follow();
      return status();
    } catch (error) {
      clear();
      throw error;
    }
  }

  globalThis.ozSpotlight = { show, clear, status };
})();
