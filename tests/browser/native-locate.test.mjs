// Actual Chrome checks of the "where is it" highlight: which targets can be bound, what the spotlight draws, and how it
// makes the item bigger.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

/** Input: a test browser. Work: wait for the fixture page, then evaluate the page scripts into it. Output: none. */
async function load(browser) {
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not finish loading');
  for (const file of ['dom-map.js','visible-map.js','help-style.js','spotlight.js'])
    await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
}

// The start of every page script: an unstyled page, a binder, and small readers used by the expectations.
const setup = `document.head.querySelectorAll('style,link').forEach(el => el.remove());
  let index, map; // built at the first bind, after the test has written its page
  globalThis.ozPageCapture = { screenTargetNodes: id => map.targetNodes(id), screenShows: (node, reach) => map.shows(node, reach) };
  const bind = (selector, intent = 'locate') => {
    index ??= ozDomMap.buildDomMap(document); map ??= ozVisibleMap.buildVisibleMap(document, index);
    const seen = map.observeVisible('find', { fullPage: true });
    return map.bindScreenTargets(seen.view_id, [index.elementId(document.querySelector(selector))], true, { intent }); };
  const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
  const inside = r => r.x >= 0 && r.y >= 0 && r.x + r.width <= innerWidth && r.y + r.height <= innerHeight;
  const overlay = () => !!document.querySelector('[data-oz-spotlight]');`;

/** Input: a test browser, after the page is written. Work: in the extension's own isolated world, where its closed
 *  shadow roots can be opened, highlight the button and the see-through link, move each as a narrower window would, so
 *  that the outline is still where the item was, and send a resize. Output: for each, whether it was enlarged and
 *  whether it still is, at the same width. */
async function acrossResize(browser) {
  return browser.evaluate(browser.workerSession, `(async () => {
    const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1/*' }), target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, files: ['dom-map.js', 'visible-map.js', 'help-style.js', 'spotlight.js'] });
    const [{ result }] = await chrome.scripting.executeScript({ target, func: () => {
      const index = ozDomMap.buildDomMap(document), map = ozVisibleMap.buildVisibleMap(document, index);
      globalThis.ozPageCapture = { screenTargetNodes: id => map.targetNodes(id), screenShows: (n, r) => map.shows(n, r) };
      return ['#b', '#l'].map(selector => {
        const item = document.querySelector(selector), seen = map.observeVisible('find', { fullPage: true });
        const { binding_id } = map.bindScreenTargets(seen.view_id, [index.elementId(item)], true, { intent: 'locate' });
        const { enlarged } = ozSpotlight.show({ bindingId: binding_id, label: selector });
        const width = item.getBoundingClientRect().width;
        item.parentElement.style.margin = '200px 260px'; // both sides, so it moves whichever way the text runs
        dispatchEvent(new Event('resize'));
        const kept = ozSpotlight.status().enlarged && Math.abs(item.getBoundingClientRect().width - width) < 1;
        ozSpotlight.clear();
        return { enlarged, kept };
      });
    } });
    return result;
  })()`);
}

/** Input: a page script that returns a value, and optionally a step that uses the browser afterwards. Work: run the
 *  script after the shared setup in a fresh browser, then the step. Output: the step's value, else the script's. */
async function inPage(script, after) {
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const value=await browser.evaluate(browser.siteSession,`(async () => { ${setup} ${script} })()`);
    return after?await after(browser,value):value;
  }finally{await browser.close();}
}

test('a locate binding accepts a target below the screen, and the spotlight scrolls to it without clicking or focusing',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<div style="height:2400px"></div><button id="book">Book appointment</button>';
    const button = document.querySelector('#book'); let clicks = 0; button.addEventListener('click', () => clicks++);
    let refused; try { bind('#book', 'action'); } catch (error) { refused = error.code; }
    const receipt = ozSpotlight.show({ bindingId: bind('#book').binding_id, label: 'Book appointment' });
    const r = box(button), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const during = { inView: inside(r), hitsButton: hit === button, overlay: overlay(), clicks, focusMoved: document.activeElement === button };
    const cleared = ozSpotlight.clear();
    return { refused, shown: receipt.shown, scrolled: receipt.scrolled, covered: receipt.covered, vertical: receipt.position.vertical,
      during, cleared, left: overlay(), status: ozSpotlight.status() };`);
  assert.deepEqual(result, { refused: 'HIDDEN_TARGET', shown: true, scrolled: true, covered: false, vertical: 'bottom',
    during: { inView: true, hitsButton: true, overlay: true, clicks: 0, focusMoved: false },
    cleared: { shown: false }, left: false, status: { shown: false } });
});

test('the spotlight is drawn above an open dialog, refuses a target the dialog blocks, and draws nothing over a covered target',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<button id="behind">Behind</button>'
      + '<dialog id="d" style="position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0"><button id="ok">Accept all</button></dialog>';
    document.querySelector('#d').showModal();
    let blocked; try { bind('#behind'); } catch (error) { blocked = error.code; }
    const inDialog = ozSpotlight.show({ bindingId: bind('#ok').binding_id, label: 'Accept all' });
    const top = document.querySelector('[data-oz-spotlight]').matches(':popover-open');
    ozSpotlight.clear(); document.querySelector('#d').close();
    document.body.innerHTML = '<button id="under">Under</button><div style="position:fixed;inset:0;background:#fff"></div>';
    const under = ozSpotlight.show({ bindingId: bind('#under').binding_id, label: 'Under' });
    const drawnUnder = Boolean(document.querySelector('[data-oz-spotlight]'));
    // A bar that stays at the top of the window lies over an item that was already on screen: it is scrolled out from under.
    document.body.innerHTML = '<div style="position:fixed;top:0;left:0;right:0;height:80px;background:#fff"></div><div style="height:500px"></div>'
      + '<button id="bar">Under the bar</button><div style="height:3000px"></div>';
    scrollTo(0, 470); // the button is now near the top of the window, under the bar
    const bar = ozSpotlight.show({ bindingId: bind('#bar').binding_id, label: 'Under the bar' });
    // Parts of one control drawn over each other hide nothing: a see-through box over a button, a label over its field.
    const over = 'position:absolute;inset:0;width:100%;height:100%;margin:0';
    document.body.innerHTML = '<div style="position:relative;width:200px"><button id="more">More</button><input type="checkbox" style="' + over + ';opacity:0"></div>'
      + '<div style="position:relative;width:200px"><input id="name"><label for="name" style="' + over + ';background:#fff">Name</label></div>';
    const layered = ['#more', '#name'].map(id => ozSpotlight.show({ bindingId: bind(id).binding_id, label: id }).covered);
    return { blocked, inDialog: [inDialog.shown, inDialog.covered], top, under: [under.shown, under.covered, drawnUnder], bar: [bar.shown, bar.covered], layered };`);
  assert.deepEqual(result, { blocked: 'BLOCKING_DIALOG', inDialog: [true, false], top: true, under: [false, true, false],
    bar: [true, false], layered: [false, false] });
});

test('the outline follows the target on scroll, and Escape, a press on the page, or hiding or removing the target clears it',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<div style="height:900px"></div><div id="wrap"><button id="go">Continue</button></div><div style="height:3000px"></div>';
    const button = document.querySelector('#go');
    const show = () => ozSpotlight.show({ bindingId: bind('#go').binding_id, label: 'Continue' });
    show(); scrollBy(0, 40); dispatchEvent(new Event('scroll'));
    const ring = ozSpotlight.status().ring, r = box(button);
    const follows = Math.abs(ring.y - (r.y - 10)) <= 1 && Math.abs(ring.height - (r.height + 20)) <= 1;
    dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const afterEscape = ozSpotlight.status().shown;
    show(); const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true }); button.dispatchEvent(press);
    const afterPress = ozSpotlight.status().shown, prevented = press.defaultPrevented;
    const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    // Ordinary ways a page stops showing an item, with no event: the highlight must notice each by itself.
    const wrap = document.querySelector('#wrap'), stayed = [];
    for (const [element, css] of [[button, 'display:none'], [wrap, 'opacity:0'], [wrap, 'max-height:0;overflow:hidden'],
      [wrap, 'position:fixed;top:0;left:0;transform:translateX(-100%)']]) { // the last one is a closed drawer
      show(); element.style.cssText = css; await frames();
      if (ozSpotlight.status().shown || overlay()) stayed.push(css);
      element.style.cssText = '';
    }
    show(); button.remove(); // no event here either
    await frames();
    const removed = { afterRemoval: ozSpotlight.status().shown, left: overlay() };
    // For the real Escape keys below: what the page itself hears while a highlight shows again.
    wrap.append(button);
    show();
    globalThis.heard = [];
    for (const type of ['keydown', 'keyup']) addEventListener(type, event => globalThis.heard.push(event.type), true);
    return { follows, afterEscape, afterPress, prevented, stayed, ...removed };`, async (browser, value) => {
    const press = async () => {
      for (const type of ['keyDown', 'keyUp']) await browser.send('Input.dispatchKeyEvent',
        { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }, browser.siteSession);
      return browser.evaluate(browser.siteSession, 'globalThis.heard.splice(0)');
    };
    // The first Escape only removes the highlight; the next one is the page's again.
    assert.deepEqual({ first: await press(), second: await press() }, { first: [], second: ['keydown', 'keyup'] });
    return value;
  });
  assert.deepEqual(result, { follows: true, afterEscape: false, afterPress: false, prevented: false, stayed: [],
    afterRemoval: false, left: false });
});

test('a long Hebrew name stays inside the window and beside the target',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<div style="height:3000px"></div><button id="pay" style="position:fixed;right:0;bottom:0">שלם</button>';
    ozSpotlight.show({ bindingId: bind('#pay').binding_id, label: 'שלם עכשיו '.repeat(40), kind: 'Button' });
    const state = ozSpotlight.status(), r = box(document.querySelector('#pay')), c = state.card;
    const apart = c.x + c.width <= r.x || c.x >= r.x + r.width || c.y + c.height <= r.y || c.y >= r.y + r.height;
    return { cardInside: inside(c), apart, length: state.label.length, vertical: state.position.vertical };`);
  assert.deepEqual(result, { cardInside: true, apart: true, length: 121, vertical: 'bottom' });
});

test('a small control is enlarged without editing its markup, takes a press on its new edge once, and returns',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<p style="margin:200px">Text <button id="b" style="width:80px;height:24px;padding:0">Book</button> more</p>'
      + '<p style="margin:200px"><a id="l" href="#x">Book an appointment</a></p>';
    const button = document.querySelector('#b'), watch = new MutationObserver(() => {});
    watch.observe(button, { attributes: true, childList: true, subtree: true });
    const show = () => ozSpotlight.show({ bindingId: bind('#b').binding_id, label: 'Book' });
    const before = box(button).width, receipt = show(), gain = Math.round(box(button).width / before * 10) / 10;
    ozSpotlight.clear();
    const first = { enlarged: receipt.enlarged, gain, edits: watch.takeRecords().length, style: button.getAttribute('style'),
      widthAfter: box(button).width };
    globalThis.clicks = 0; button.addEventListener('click', () => globalThis.clicks++);
    show();
    const grown = box(button);
    return { ...first, edge: { x: grown.x + 2, y: grown.y + grown.height / 2 } };`, async (browser, value) => {
    const { edge, ...first } = value; // a point the button covers only while it is bigger
    for (const type of ['mousePressed', 'mouseReleased']) await browser.send('Input.dispatchMouseEvent',
      { type, ...edge, button: 'left', clickCount: 1 }, browser.siteSession);
    await until(() => browser.evaluate(browser.siteSession, '!document.querySelector("[data-oz-spotlight]")'), 'still shown');
    const clicks = await browser.evaluate(browser.siteSession, 'globalThis.clicks');
    // What the helper itself draws is not page content, so neither kind of item loses its size when the window changes.
    return { ...first, clicks, resized: await acrossResize(browser) };
  });
  assert.deepEqual(result, { enlarged: true, gain: 1.6, edits: 0, style: 'width:80px;height:24px;padding:0', widthAfter: 80,
    clicks: 1, resized: [{ enlarged: true, kept: true }, { enlarged: true, kept: true }] });
});

test('the enlargement is skipped when a parent cuts it off or the item is large, and never covers a neighbour',native,async()=>{
  const result=await inPage(`
    const at = (left, top, width) => 'style="position:absolute;margin:0;padding:0;box-sizing:border-box;left:' + left
      + 'px;top:' + top + 'px;width:' + width + 'px;height:30px"';
    document.body.innerHTML = '<div style="overflow:hidden;width:90px;height:28px;margin:200px">'
      + '<button id="c" style="width:90px;height:28px;padding:0;border:0">Clip</button></div>'
      + '<section id="big" style="width:90vw;height:70vh">Big section</section>'
      // A button with a link 20 pixels to its right and a field's label 20 pixels to its left. The link's own box is
      // empty: what is pressed is its floated child.
      + '<button id="yes" ' + at(400, 100, 100) + '>Accept</button><div id="no" ' + at(520, 100, 100) + '><a href="#x">'
      + '<span style="float:left;width:100px;height:30px">Reject</span></a></div>'
      + '<label id="name" for="field" ' + at(280, 100, 100) + '>Name</label><input id="field" ' + at(280, 400, 100) + '>';
    const show = id => ozSpotlight.show({ bindingId: bind(id).binding_id, label: id });
    const clipped = show('#c'), clippedWidth = box(document.querySelector('#c')).width, big = show('#big');
    const [yes, no, name] = ['#yes', '#no', '#name'].map(id => document.querySelector(id));
    const clear = () => { const a = box(yes); return [no, name].every(other => { const b = box(other);
      return a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1; }); };
    show('#yes');
    const between = { width: Math.round(box(yes).width), clear: clear() };
    no.style.left = '502px'; name.style.left = '298px'; // the page moves them up against it
    for (let wait = 0; wait < 100 && box(yes).width > 101; wait++) await new Promise(done => setTimeout(done, 50));
    return { clipped: [clipped.shown, clipped.enlarged], clippedWidth, big: [big.shown, big.enlarged], between,
      squeezed: { width: box(yes).width, clear: clear(), shown: ozSpotlight.status().shown } };`);
  assert.deepEqual(result, { clipped: [true, false], clippedWidth: 90, big: [true, false], between: { width: 140, clear: true },
    squeezed: { width: 100, clear: true, shown: true } });
});

test('what the page lays over the enlarged item stays over it and receives the press',native,async()=>{
  const result=await inPage(`
    document.body.innerHTML = '<p style="margin:200px"><button id="pay" style="width:100px;height:30px">Pay</button></p>';
    const button = document.querySelector('#pay');
    const show = () => ozSpotlight.show({ bindingId: bind('#pay').binding_id, label: 'Pay' });
    const frames = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const lay = (where, css) => {
      document.body.insertAdjacentHTML(where, '<div id="over" style="position:fixed;inset:0;background:#0008;' + css + '">'
        + 'Session expired</div>');
      return document.querySelector('#over');
    };
    // An overlay with no z-index, early in the page: nothing but the enlargement would bring the button above it.
    const first = show().enlarged;
    const early = lay('afterbegin', '');
    await frames();
    const lifted = { enlarged: ozSpotlight.status().enlarged, width: box(button).width };
    early.remove(); ozSpotlight.clear();
    show();
    globalThis.pressed = [];
    button.addEventListener('click', () => globalThis.pressed.push('button'));
    lay('beforeend', 'z-index:1').addEventListener('click', () => globalThis.pressed.push('overlay'));
    const r = box(button);
    return { first, lifted, point: { x: r.x + r.width / 2, y: r.y + r.height / 2 } };`, async (browser, value) => {
    const { point, ...rest } = value;
    for (const type of ['mousePressed', 'mouseReleased']) await browser.send('Input.dispatchMouseEvent',
      { type, ...point, button: 'left', clickCount: 1 }, browser.siteSession);
    await until(() => browser.evaluate(browser.siteSession, 'globalThis.pressed.length > 0'), 'no press');
    return { ...rest, pressed: await browser.evaluate(browser.siteSession, 'globalThis.pressed') };
  });
  assert.deepEqual(result, { first: true, lifted: { enlarged: false, width: 100 }, pressed: ['overlay'] });
});

test('the highlight refuses an item that changed or was replaced after it was confirmed',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not finish loading');
    await browser.evaluate(browser.siteSession,
      `document.body.innerHTML = '<button>Pay bill</button> <button>Cancel order</button> <button>Get help</button>'`);
    // The worker's own route for a quick answer: list, confirm that element, then highlight it.
    const result=await browser.evaluate(browser.workerSession,`(async () => {
      const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1/*' }), windowId = tab.windowId, outcomes = [];
      for (const [name, change] of [['Pay bill', 'replace'], ['Cancel order', 'rename'], ['Get help', 'none']]) {
        const page = await inspect(windowId);
        const listing = await queuePageWork({ type: 'inspection_items', windowId, page, query: 'find' });
        const element_id = listing.sources[listing.items.findIndex(item => item.name === name)].element_id;
        const { binding } = await queuePageWork({ type: 'inspection_screen_targets', windowId, page,
          pageVersion: listing.page_version, viewId: listing.view_id, targetIds: [element_id], intent: 'locate' });
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [name, change], func: (name, change) => {
          const button = [...document.querySelectorAll('button')].find(item => item.textContent === name);
          if (change === 'replace') button.replaceWith(button.cloneNode(true));
          if (change === 'rename') button.textContent = 'Delete account';
        } });
        const outcome = await queuePageWork({ type: 'locate_target', windowId, page, pageVersion: listing.page_version,
          screenBinding: binding, label: name }).then(receipt => receipt.shown, error => error.message);
        const [{ result: drawn }] = await chrome.scripting.executeScript({ target: { tabId: tab.id },
          func: () => !!document.querySelector('[data-oz-spotlight]') });
        outcomes.push([change, outcome, drawn]);
      }
      return outcomes;
    })()`);
    const changed='That item changed on the page before I could use it. Send the request again.';
    assert.deepEqual(result,[['replace',changed,false],['rename',changed,false],['none',true,true]]);
  }finally{await browser.close();}
});
