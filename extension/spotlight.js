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

  /** Input: an element and its rectangle. Work: look at what is drawn at its middle and just inside the middle of each
   *  edge. Output: true when the element, or a part of it, is on top at all five. */
  function onTop(node, rect) {
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    return [[x, y], [rect.x + 2, y], [rect.x + rect.width - 2, y], [x, rect.y + 2], [x, rect.y + rect.height - 2]]
      .every(([px, py]) => within(node, layersAt(document, px, py).next().value));
  }

  /** Input: two rectangles. Work: compare them, with a pixel to spare. Output: true when the first holds the second. */
  function holds(outer, inner) {
    return inner.x >= outer.x - 1 && inner.y >= outer.y - 1 && inner.x + inner.width <= outer.x + outer.width + 1
      && inner.y + inner.height <= outer.y + outer.height + 1;
  }

  /**
   * Input: the found element and its rectangle.
   * Work: read what it lies on: go down through what is drawn at its middle, from the element itself to the first solid
   * colour or picture that holds all of it. The colours on the way are painted over each other on one pixel.
   * Output: {colour} for a plain colour, or {picture} for the element behind it that draws a picture or a gradient.
   */
  function lyingOn(node, rect) {
    const colours = [];
    let reached = false;
    for (const element of layersAt(document, rect.x + rect.width / 2, rect.y + rect.height / 2)) {
      reached ||= element === node;
      if (!reached || (element !== node && !holds(element.getBoundingClientRect(), rect))) continue;
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      if (element !== node && (backgroundImage !== 'none' || element.matches(PICTURE))) return { picture: element };
      colours.push(backgroundColor);
      if (strengthOf(backgroundColor) === 1) break;
    }
    // Where nothing on the way is solid: the colour of the page itself, which the body or the root element sets.
    colours.push(...[document.body, document.documentElement].map(root => getComputedStyle(root).backgroundColor), 'Canvas');
    const pixel = new OffscreenCanvas(1, 1).getContext('2d');
    for (const colour of colours.reverse()) {
      pixel.fillStyle = colour;
      pixel.fillRect(0, 0, 1, 1);
    }
    const [red, green, blue] = pixel.getImageData(0, 0, 1, 1).data;
    return { colour: `rgb(${red}, ${green}, ${blue})` };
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

  /** Input: a document or shadow root. Work: walk its elements and those of the shadow trees in it. Output: each. */
  function* everything(root) {
    for (const element of root.querySelectorAll('*')) {
      yield element;
      const inner = shadowOf(element);
      if (inner) yield* everything(inner);
    }
  }

  /**
   * Input: a control.
   * Work: read where it can be pressed: its own boxes, and that of a ::before or ::after placed apart from them, as a
   * link stretched over a card is.
   * Output: rectangles in window pixels.
   */
  function pressAreas(element) {
    const areas = [...element.getClientRects()];
    for (const name of element.matches(PRESSABLE) ? ['::before', '::after'] : []) {
      const { content, position, left, top, width, height } = getComputedStyle(element, name);
      if (content === 'none' || (position !== 'absolute' && position !== 'fixed')) continue;
      let frame = position === 'fixed' ? null : element;
      while (frame && getComputedStyle(frame).position === 'static') frame = frame.parentElement;
      const { x, y } = frame?.getBoundingClientRect() ?? { x: 0, y: 0 };
      areas.push({ x: x + parseFloat(left), y: y + parseFloat(top), width: parseFloat(width), height: parseFloat(height) });
    }
    return areas;
  }

  /**
   * Input: the found element and the area its bigger self could reach.
   * Work: list what must not be covered there and is not the element, a part of it or a box around it: controls, fields,
   * whatever shows a pointer cursor, and fields' labels. Only what is drawn on the screen now counts.
   * Output: their rectangles.
   */
  function others(node, zone) {
    const taken = [];
    const named = new Set([...document.querySelectorAll(FIELD)].flatMap(field =>
      (field.getAttribute('aria-labelledby') ?? '').split(/\s+/).map(id => id && document.getElementById(id))));
    const pointer = element => getComputedStyle(element).cursor === 'pointer';
    for (const element of everything(document)) {
      const areas = pressAreas(element).filter(area => meets(area, zone));
      if (!areas.length || within(element, node) || within(node, element)) continue;
      const label = element.matches('label,legend') || named.has(element);
      if (!(label || element.matches(PRESSABLE)
        || (pointer(element) && !pointer(element.parentElement ?? element.getRootNode().host ?? element)))) continue;
      // A label that lets presses through it is still read, so it is kept whenever it is visible.
      const drawn = label && getComputedStyle(element).pointerEvents === 'none'
        ? element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        : areas.some(area => [0.1, 0.5, 0.9].some(across => [0.1, 0.5, 0.9].some(down => {
          for (const layer of layersAt(document, area.x + area.width * across, area.y + area.height * down)) {
            if (!within(node, layer)) return within(element, layer);
          }
          return false;
        })));
      if (drawn) taken.push(...areas);
    }
    // A label wrapped around the field is one of its boxes, so its words are taken instead.
    for (const label of node.labels ?? []) {
      if (!label.contains(node)) continue;
      const words = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
      for (let text = words.nextNode(); text; text = words.nextNode()) {
        if (!text.textContent.trim() || node.contains(text)) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        taken.push(...range.getClientRects());
      }
    }
    return taken;
  }

  /**
   * Input: the element's box, the box around all it draws, the wanted scale, what must not be covered and the window.
   * Work: for each point the element could grow from, find the largest scale up to the wanted one at which all it draws
   * stays in the window and meets none of those rectangles.
   * Output: a {factor, from} for each point that allows any growth, the largest first and the middle first among equals;
   * from is a pair of fractions across and down the element.
   */
  function room(box, all, wanted, taken, size) {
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
      const factor = Math.min(wanted,
        before(x, all.x, Math.min(margin, all.x)), after(x, right, Math.max(size.width - margin, right)),
        before(y, all.y, Math.min(margin, all.y)), after(y, bottom, Math.max(size.height - margin, bottom)),
        // Two boxes share area only once they share both axes, so the later of the two scales is the limit.
        ...taken.map(other => Math.max(gets(x, all.x, right, other.x, other.x + other.width),
          gets(y, all.y, bottom, other.y, other.y + other.height))));
      return { factor: Math.round(factor * 1000) / 1000, from };
    }).filter(way => way.factor >= 1.15).sort((a, b) => b.factor - a.factor);
  }

  /** Input: the bigger element. Work: look for something that must not be covered under what it draws now, as after the
   *  page moved. Output: true or false. */
  function covering(node) {
    const all = extent(node);
    return others(node, all).some(other => meets(other, all));
  }

  /**
   * Input: the found element and the largest scale wanted.
   * Work: make it bigger where it sits with one Web Animations effect, so the page's markup and styles are not edited.
   * The effect starts and ends the same, so nothing moves or fades. An inline box ignores transform, so it becomes an
   * inline-block, only when that moves nothing around it. The scale is the largest that covers no other control and no
   * field's label and stays in the window, from whichever point of the item that works. An item that nothing covered is drawn above its neighbours, and gets the
   * plain colour it lies on so that they do not show through it. The bigger item is kept only when nothing covers or
   * cuts it off, each of its parts grew with it, and a see-through item over a picture is still wholly on that picture.
   * Output: the effect with its `factor`, or a few words saying why the item keeps its size.
   */
  function enlarge(node, wanted = globalThis.ozHelpStyle.defaults.enlarge) {
    const style = getComputedStyle(node), size = windowSize(), was = node.getBoundingClientRect();
    if (style.display === 'contents') return 'no box of its own';
    const most = Math.min(wanted, (size.width - 48) / was.width, (size.height * 0.6) / was.height);
    if (!(most >= 1.15)) return 'large';
    if ([style.transform, style.rotate, style.scale].some(value => value !== 'none')) return 'own transform';
    const inline = style.display === 'inline', still = style.position === 'static';
    if (inline && node.getClientRects().length !== 1) return 'inline over more than one line';
    if ([node, ...node.querySelectorAll('*')].some(part => reachesOut(node, part))) return 'a part is placed outside it';
    const wasOnTop = onTop(node, was); // asked before anything about it changes
    let block = node.parentElement ?? node.getRootNode().host; // the nearest box around it that is not inline
    while (block?.parentElement && getComputedStyle(block).display === 'inline') block = block.parentElement;
    const around = () => (block ? boxOf(block) : {});
    const space = around();
    const display = inline ? { display: ['inline-block', 'inline-block'] } : {};
    const effect = node.animate(display, { duration: 1, fill: 'both' });
    const undo = why => { effect.cancel(); return why; };
    const base = node.getBoundingClientRect(), now = around();
    if (inline && (Math.abs(base.x - was.x) > 1 || Math.abs(base.width - was.width) > 1
      || Object.keys(space).some(side => Math.abs(space[side] - now[side]) > 1))) return undo('inline, the page would move');

    const all = extent(node), spare = most - 1;
    const taken = others(node, { x: all.x - all.width * spare, y: all.y - all.height * spare,
      width: all.width * (1 + 2 * spare), height: all.height * (1 + 2 * spare) });
    const ways = room(base, all, most, taken, size);
    if (!ways.length) {
      return undo(room(base, all, most, [], size).length ? 'would cover a control' : 'would leave the window');
    }
    const parts = [[node, base], ...[...node.querySelectorAll('*')].map(part => [part, part.getBoundingClientRect()])];
    const { colour, picture } = lyingOn(node, base);
    const raised = wasOnTop ? { zIndex: ['2147483647', '2147483647'],
      ...(still ? { position: ['relative', 'relative'] } : {}) } : {};
    const backed = colour ? { backgroundColor: [colour, colour] } : {};

    /** Input: one point to grow from and its scale. Work: grow the item so and check the result. Output: what is wrong
     *  with it, or nothing. */
    function fault({ factor, from }) {
      const origin = `${from[0] * 100}% ${from[1] * 100}%`, value = `scale(${factor})`;
      effect.effect.setKeyframes({ ...display, ...raised, ...backed, transform: [value, value],
        transformOrigin: [origin, origin] });
      const grown = node.getBoundingClientRect();
      if (grown.width < 0.95 * factor * was.width) return 'the page overrides it';
      if (!holds({ x: 0, y: 0, ...size }, grown)) return 'would leave the window';
      if (!onTop(node, grown)) return 'cut off or covered';
      // Beyond its picture, words chosen to be read on it may not be readable.
      if (picture && !node.matches(PICTURE) && !holds(picture.getBoundingClientRect(), grown)) {
        return 'would spill off its picture';
      }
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

    // A parent may cut off growth one way and not another, so each way is tried, the largest first.
    let why;
    for (const way of ways) {
      const wrong = fault(way);
      if (!wrong) return Object.assign(effect, { factor: way.factor });
      why ??= wrong;
    }
    return undo(why);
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
   * Work: replace any earlier highlight, scroll the element into the window, make it bigger when that can be done
   * cleanly, and draw the outline and the name card over the page until Escape, a press on the page, or the page hiding
   * or removing the element. The highlight stays on the element when the page moves it.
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

    let look = ownLook(node);
    const grown = enlarge(node);
    let effect = typeof grown === 'string' ? undefined : grown;
    const covered = isCovered(node, drawnRect(node), size); // asked before the highlight itself is drawn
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
    const receipt = { shown: true, binding_id: bindingId, element_id, scrolled, covered, enlarged: Boolean(effect),
      position, label: name };
    shown = { host, listeners, receipt, effect };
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
     * Work: the effect outranks the page's own display and transform, so it is taken off to see what the page now does
     * with the item, and put back in the same frame, before anything is drawn. It stays off when the page gave the item
     * another display or transform.
     * Output: false when the page no longer shows the item.
     */
    function lookAgain() {
      const { effect } = shown;
      effect.effect.target = null;
      const gone = hidden(node);
      if (ownLook(node) === look) effect.effect.target = node;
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
     * resize (content loading late, a moving banner), or remove it if the page no longer shows the element.
     * Output: none; asks for the next frame while the highlight is showing.
     */
    function follow() {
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
        if (covering(node)) fit(shown.effect.factor); // shrink, or drop the enlargement; never grow on its own
      }
      if (!listeners.signal.aborted) shown.frame = requestAnimationFrame(follow);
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
  }

  globalThis.ozSpotlight = { show, clear, status };
})();
