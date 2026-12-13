import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { openChrome, until } from './native-chrome.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

test('native Chrome validates text adaptations through both APIs and rolls back failed previews', {
  skip: !process.env.CHROME_FOR_TESTING_BIN && 'Set CHROME_FOR_TESTING_BIN to the Chrome for Testing executable.',
  timeout: 120_000,
}, run);

async function run() {
  const python = process.env.OZ_TEST_PYTHON || resolve(root, '.venv/bin/python');
  const backend = spawn(python, ['tests/fixtures/measured_text_services.py'], {
    cwd: root, env: { ...process.env, PYTHONPATH: root },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let port;
  backend.stdout.once('data', (chunk) => { port = Number(chunk.toString().trim()); });
  backend.on('error', (error) => { throw error; });
  let browser;
  let panel;
  let tamper;
  let incompatible = false;
  const replies = [];
  const requests = [];

  function print(name, value) { console.log(JSON.stringify({ name, value })); }

  async function openPanel(path) {
    await browser.send('Page.navigate', { url: browser.origin + '/tests/fixtures/' + path }, browser.siteSession);
    await until(() => browser.evaluate(browser.siteSession, `location.pathname.endsWith(${JSON.stringify(path)}) && document.readyState === "complete"`), 'Fixture did not load');
    const tab = await until(async () => {
      const { targetInfos } = await browser.send('Target.getTargets', { filter: [{ type: 'tab' }] });
      return targetInfos.find((item) => item.url.endsWith(path));
    }, 'Fixture tab not found');
    const panelUrl = `chrome-extension://${browser.extensionId}/panel.html`;
    let target = (await browser.targets()).find((item) => item.url === panelUrl);
    if (!target) {
      await browser.send('Extensions.triggerAction', { id: browser.extensionId, targetId: tab.targetId });
      target = await until(async () => (await browser.targets()).find((item) => item.url === panelUrl), 'Native panel did not open');
    }
    if (!panel) {
      panel = await browser.attach(target.targetId);
      await browser.send('Fetch.enable', { patterns: [{ urlPattern: 'http://127.0.0.1:8005/*' }] }, panel);
    }
    await until(() => browser.evaluate(panel, `document.querySelector('#page')?.textContent.endsWith(${JSON.stringify(path)})`), 'Panel did not identify the fixture');
  }

  async function send(text, expected) {
    await browser.evaluate(panel, `(() => {
      const input = document.querySelector('#request');
      input.value = ${JSON.stringify(text)};
      input.dispatchEvent(new Event('input'));
      document.querySelector('#send').click();
    })()`);
    let latest;
    return until(async () => {
      const view = await browser.evaluate(panel, `({
        status: document.querySelector('#status').textContent,
        heading: document.querySelector('#result-title').textContent,
        result: document.querySelector('#result-text').textContent,
        busy: !document.querySelector('#cancel-request').hidden,
        sendDisabled: document.querySelector('#send').disabled
      })`);
      latest=view;
      if (!view.busy && (view.status.includes(expected) || view.heading.includes(expected))) return view;
      if (/could not|invalid|unavailable|outdated|older/i.test(view.status)) throw new Error(JSON.stringify(view));
      return null;
    }, 'Request did not reach ' + expected).catch(error=>{throw new Error(error.message+' '+JSON.stringify(latest));});
  }

  async function click(selector, expected) {
    await browser.evaluate(panel, `document.querySelector(${JSON.stringify(selector)}).click()`);
    return until(async () => {
      const state = await browser.evaluate(panel, `({
        message: document.querySelector('#preview-status').textContent,
        error: document.querySelector('#preview-status').hasAttribute('data-error')
      })`);
      if (state.message.match(expected)) return state;
      if (state.error) throw new Error(state.message);
      return null;
    }, 'Preview did not reach ' + expected);
  }

  async function measure(selectors) {
    return browser.evaluate(browser.siteSession, `Object.fromEntries(${JSON.stringify(selectors)}.map(selector => {
      const node = document.querySelector(selector);
      return [selector, parseFloat(getComputedStyle(node).fontSize)];
    }))`);
  }

  function verifySizes(before, after, protectedSelectors, factor = 2) {
    for (const [selector, size] of Object.entries(before)) {
      assert.equal(after[selector], size * (protectedSelectors.includes(selector) ? 1 : factor), selector);
    }
  }

  async function viewport(width) {
    const window = await browser.send('Browser.getWindowForTarget', {}, browser.siteSession);
    await browser.send('Browser.setWindowBounds', { windowId: window.windowId, bounds: { width: width + 390, height: 1100, windowState: 'normal' } });
    await new Promise(resolve => setTimeout(resolve, 600));
  }

  async function checkSizes(selectors, protectedSelectors, text, factor = 2) {
    const before = await measure(selectors);
    await send(text, 'Text adaptation ready to preview');
    const preview = await click('#preview', /Preview verified/);
    assert.equal(preview.error, false);
    const after = await measure(selectors);
    verifySizes(before, after, protectedSelectors, factor);
    await click('#undo-preview', /Preview undone/);
    assert.deepEqual(await measure(selectors), before);
    print('measured and undone', { viewport: await browser.evaluate(browser.siteSession, 'innerWidth'), before, after });
  }

  try {
    await until(() => port, 'Fixture Agent did not start');
    await until(async () => (await fetch(`http://127.0.0.1:${port}/healthz`).catch(() => null))?.ok, 'Fixture Agent health check failed');
    browser = await openChrome(root, process.env.CHROME_FOR_TESTING_BIN);
    browser.listeners.push(async ({ sessionId, method, params }) => {
      if (sessionId !== panel || method !== 'Fetch.requestPaused') return;
      const { request, requestId } = params;
      try {
        const url = new URL(request.url);
        if (request.postData) requests.push(JSON.parse(request.postData));
        const response = incompatible && url.pathname === '/inspection-capabilities'
          ? new Response('{}', { status: 404 })
          : await fetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
            method: request.method, headers: { 'Content-Type': 'application/json' }, body: request.postData,
          });
        const body = await response.text();
        const reply = body ? JSON.parse(body) : null;
        if (reply?.status === 'complete' && reply.adaptation?.text_scale) {
          if (tamper) {
            const adaptation = reply.adaptation;
            adaptation.code = tamper;
            const { factor, selector, element_ids, wrap } = adaptation.text_scale;
            adaptation.version = createHash('sha256').update(JSON.stringify([
              adaptation.code, adaptation.origin, adaptation.required_selectors, factor, selector, element_ids, wrap,
            ])).digest('hex');
          }
          replies.push(reply);
        }
        await browser.send('Fetch.fulfillRequest', { requestId, responseCode: response.status,
          responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
          body: Buffer.from(reply ? JSON.stringify(reply) : '').toString('base64') }, panel);
      } catch (error) {
        console.error(error);
        await browser.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }, panel).catch(() => {});
      }
    });
    await openPanel('text-scale-home.html');
    await viewport(1000);
    assert.equal(await browser.evaluate(browser.workerSession, 'typeof chrome.userScripts?.execute'), 'undefined');
    incompatible = true;
    await send('Double the lead headline and summary text.', 'older inspection contract');
    assert.equal(requests.length, 0);
    incompatible = false;
    const clarification = await send('Make the main article text 2 times bigger', 'The Agent needs clarification');
    assert.match(clarification.result, /headline.*summary.*article|headline.*summary.*story/i);
    print('home clarification', clarification.result);
    const homeSizes = ['#lead-title a', '#lead-summary', '#lead-summary strong', '#lead-summary bdi', '#updates h2', '#updates-button', '#open-story'];
    const protectedHome = homeSizes.slice(4);
    const homeText = 'Double the lead headline and summary text.';
    await checkSizes(homeSizes, protectedHome, 'The first one.');
    const clarified = requests.find((item) => item.answer === 'The first one.');
    assert.ok(clarified?.question_id);
    assert.equal(clarified.overview, undefined);
    const original = requests.find((item) => /main article text 2 times bigger/.test(item.text));
    assert.equal(clarified.page_version, original.overview.page_version);
    assert.ok(original.screen_observation.elements.some(({ kind, label }) => kind === 'heading' && label.startsWith('הספרייה העירונית')));
    assert.ok(original.screen_observation.elements.some(({ kind, label }) => kind === 'text' && label.startsWith('אגף הקריאה')));
    await send('Make the main article text bigger.', 'The Agent needs clarification');
    const linkedStory = await send('The second one.', 'Page details changed');
    assert.match(linkedStory.result, /Try again/);
    await send('Make the text bigger where possible.', 'The Agent needs clarification');
    const repeated = await send('The text at the top.', 'Page details changed');
    assert.match(repeated.result, /Try again/);
    await viewport(390);
    await checkSizes(homeSizes, protectedHome, homeText);

    for (const code of [
      'async function applyAdaptation(context) {}',
      'async function applyAdaptation(context) { context.scaleText(2); context.record(); }',
    ]) {
      tamper = code;
      const before = await measure(homeSizes);
      await send(homeText, 'Selected text unavailable');
      assert.equal(await browser.evaluate(panel, "document.querySelector('#preview').disabled"), true);
      assert.match(await browser.evaluate(panel, "document.querySelector('#preview-status').textContent"), /unsupported text operation/);
      assert.deepEqual(await measure(homeSizes), before);
    }
    tamper = undefined;

    for (const replacement of [true, false]) {
      await send(homeText, 'Text adaptation ready to preview');
      const before = await measure(homeSizes);
      await browser.evaluate(browser.siteSession, `(() => {
        const target = document.querySelector('#lead-summary');
        const clone = target.cloneNode(true);
        clone.dataset.probe = 'clone';
        if (${replacement}) target.replaceWith(clone);
        else target.after(clone);
      })()`);
      assert.equal((await click('#preview', /changed|stale|match/i)).error, true);
      assert.deepEqual(await measure(homeSizes), before);
      if (!replacement) await browser.evaluate(browser.siteSession, "document.querySelector('[data-probe=clone]:last-of-type').remove()");
      else await browser.evaluate(browser.siteSession, "document.querySelector('#lead-summary').removeAttribute('data-probe')");
      print(replacement ? 'replacement stopped' : 'duplicate stopped', true);
    }

    await browser.evaluate(browser.siteSession, `(() => {
      const style = document.createElement('style');
      style.id = 'cascade-constraint';
      style.textContent = '#lead-summary {font-size:16px !important}';
      document.head.append(style);
    })()`);
    const before = await measure(homeSizes);
    await send(homeText, 'Text adaptation ready to preview');
    assert.equal((await click('#preview', /could not confirm the requested size/i)).error, true);
    await click('#undo-preview', /Preview undone/);
    assert.deepEqual(await measure(homeSizes), before);
    await browser.evaluate(browser.siteSession, "document.querySelector('#cascade-constraint').remove()");
    await viewport(1000);
    await browser.evaluate(browser.siteSession, `(() => {
      const node = document.querySelector('#lead-summary');
      node.style.maxWidth = '380px';
      node.style.height = node.clientHeight + 'px';
      node.style.overflow = 'hidden';
    })()`);
    await send(homeText, 'Text adaptation ready to preview');
    assert.equal((await click('#preview', /clip|fit/i)).error, true);
    verifySizes(before, await measure(homeSizes), protectedHome);
    await click('#undo-preview', /Preview undone/);
    await send(homeText + ' Allow text wrapping.', 'Text adaptation ready to preview');
    assert.equal(replies.at(-1).adaptation.text_scale.wrap, true);
    assert.equal(requests.filter((item) => item.overview).at(-1).preview_feedback, undefined);
    await click('#preview', /Preview verified/);
    verifySizes(before, await measure(homeSizes), protectedHome);
    await click('#undo-preview', /Preview undone/);
    await browser.evaluate(browser.siteSession, "document.querySelector('#lead-summary').removeAttribute('style')");

    await send(homeText, 'Text adaptation ready to preview');
    await click('#preview', /Preview verified/);
    await browser.send('Page.bringToFront', {}, browser.siteSession);
    await browser.send('Emulation.setFocusEmulationEnabled', { enabled: true }, browser.siteSession);
    const button = await browser.evaluate(browser.siteSession, `(() => {
      const control = document.querySelector('#updates-button');
      control.focus();
      const { x, y, width, height } = control.getBoundingClientRect();
      return { focused: document.activeElement === control, x: x + width / 2, y: y + height / 2 };
    })()`);
    assert.equal(button.focused, true);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await browser.send('Input.dispatchMouseEvent', { type, x: button.x, y: button.y, button: 'left', clickCount: 1 }, browser.siteSession);
    }
    await until(() => browser.evaluate(browser.siteSession,
      "document.querySelector('#updates-button').textContent === 'העדכונים מוצגים'"), 'The protected button did not activate');
    await click('#undo-preview', /Preview undone/);

    await openPanel('text-scale-story.html');
    const storySizes = ['#story-body > p', '#story-body em', '#hours', '#story-title', '#comments-title', '#nearby-title', '#comment'];
    const protectedStory = storySizes.slice(3);
    await browser.evaluate(browser.siteSession, "document.querySelector('#comment').value = 'טיוטה'");
    await checkSizes(storySizes, protectedStory, 'Double the article body text.');
    await viewport(390);
    await checkSizes(storySizes, protectedStory, 'Double the article body text.');
    await checkSizes(storySizes, protectedStory, 'The words in this story are too small for me to read.', 1.5);
    await checkSizes(storySizes, protectedStory, 'אפשר להגדיל קצת את הטקסט בגוף הכתבה?', 1.25);
    assert.equal(await browser.evaluate(browser.siteSession, "document.querySelector('#comment').value"), 'טיוטה');
    const zoomBefore = await measure(storySizes);
    await send('Double the article body text.', 'Text adaptation ready to preview');
    await click('#preview', /Preview verified/);
    const tabId = await browser.evaluate(browser.workerSession, 'chrome.tabs.query({active:true}).then(tabs => tabs[0].id)');
    await browser.evaluate(browser.workerSession, `chrome.tabs.setZoom(${tabId}, 1.25)`);
    await until(async () => await browser.evaluate(browser.workerSession, `(async()=>{
      const [{result}] = await chrome.scripting.executeScript({target:{tabId:${tabId}},
        func:()=>globalThis.ozTextScale.status()});
      return result?.verified;
    })()`), 'Measured preview did not reverify on zoom');
    verifySizes(zoomBefore, await measure(storySizes), protectedStory);
    await click('#undo-preview', /Preview undone/);
    assert.deepEqual(await measure(storySizes), zoomBefore);

    await send('The words in this story are too small for me to read.', 'Text adaptation ready to preview');
    await click('#preview', /Preview verified/);
    await browser.evaluate(browser.siteSession, `(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('#story-body > p { font-size: 16px !important; }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    })()`);
    await until(() => browser.evaluate(panel,
      "document.querySelector('#preview-status').textContent.includes('could not confirm the requested size')"), 'Late CSS did not report unconfirmed size');
    await click('#undo-preview', /Preview undone/);
    assert.deepEqual(await measure(storySizes), zoomBefore);
    print('all measured cases', { proposals: replies.length, preservingForm: true });
  } finally {
    if (browser) await browser.close();
    backend.kill();
  }
}
