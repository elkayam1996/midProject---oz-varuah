// Actual Chrome checks of the "where is it" highlight: which targets can be bound, and what the spotlight draws.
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

test('the spotlight is drawn above an open dialog, refuses a target the dialog blocks, and reports a covered target',native,async()=>{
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
    // Parts of one control drawn over each other hide nothing: a see-through box over a button, a label over its field.
    const over = 'position:absolute;inset:0;width:100%;height:100%;margin:0';
    document.body.innerHTML = '<div style="position:relative;width:200px"><button id="more">More</button><input type="checkbox" style="' + over + ';opacity:0"></div>'
      + '<div style="position:relative;width:200px"><input id="name"><label for="name" style="' + over + ';background:#fff">Name</label></div>';
    const layered = ['#more', '#name'].map(id => ozSpotlight.show({ bindingId: bind(id).binding_id, label: id }).covered);
    return { blocked, inDialog: [inDialog.shown, inDialog.covered], top, under: [under.shown, under.covered], layered };`);
  assert.deepEqual(result, { blocked: 'BLOCKING_DIALOG', inDialog: [true, false], top: true, under: [true, true],
    layered: [false, false] });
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
