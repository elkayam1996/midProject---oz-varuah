// Native DOM tests for target identity and preflight, with no provider substitutions inside browser code.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { openChrome } from './native-chrome.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const native = { skip: !process.env.CHROME_FOR_TESTING_BIN && 'Set CHROME_FOR_TESTING_BIN.', timeout: 90_000 };

test('native choices retain the original name, destination, location and node across clarification', native, async () => {
  const browser = await openChrome(root, process.env.CHROME_FOR_TESTING_BIN);
  try {
    await browser.evaluate(browser.siteSession, await readFile(new URL('../../extension/dom-map.js', import.meta.url), 'utf8'));
    const outcomes = await browser.evaluate(browser.siteSession, `(() => {
      const outcomes = [];
      for (const mutation of ['none', 'sample', 'href', 'name', 'location', 'replace', 'base', 'hidden']) {
        document.body.innerHTML = '<section aria-labelledby="quick-label"><h2 id="quick-label">Quick links</h2><a id="quick" href="#status">Elevator status</a></section><footer><a id="footer" href="#status">Elevator status</a></footer>';
        const index = ozDomMap.buildDomMap(document);
        const overview = index.startOverview();
        const candidate = overview.control_candidates.find(item => item.selector === '#quick');
        const node = document.querySelector('#quick');
        let changedBase;
        if (mutation === 'base') { changedBase=document.createElement('base'); changedBase.href='https://changed.example/'; document.head.append(changedBase); }
        if (mutation === 'sample') for (let i = 0; i < 140; i++) {
          const button = document.createElement('button'); button.textContent = 'New control ' + i; document.body.prepend(button);
        }
        if (mutation === 'href') node.href = '#different-service';
        if (mutation === 'name') node.textContent = 'Different service';
        if (mutation === 'location') document.querySelector('footer').append(node);
        if (mutation === 'replace') node.replaceWith(node.cloneNode(true));
        if (mutation === 'hidden') node.style.display = 'none';
        index.inspect({ operation: 'resolve_target', selector: '#quick' });
        let result;
        try { result = index.describeInspectedFocusTarget('#quick', candidate.element_id, overview.page_version); }
        catch (error) { result = { error: error.message }; }
        outcomes.push({ mutation, result, location: candidate.location, unchangedFocus: document.activeElement !== node });
        index.dispose();
        changedBase?.remove();
      }
      return outcomes;
    })()`);
    for (const outcome of outcomes) {
      assert.equal(outcome.location, 'Quick links', outcome.mutation);
      assert.equal(outcome.unchangedFocus, true);
      if (['none', 'sample'].includes(outcome.mutation)) assert.equal(outcome.result.name, 'Elevator status');
      else assert.ok(outcome.result.error, outcome.mutation + ' must invalidate original choice');
    }
    console.log(JSON.stringify({ scenario: 'exact choices', outcomes }));
  } finally { await browser.close(); }
});

test('native text preflight supports rendered mixed containers and skips non-rendered text without writes', native, async () => {
  const browser = await openChrome(root, process.env.CHROME_FOR_TESTING_BIN);
  try {
    for (const file of ['dom-map.js', 'css-map.js', 'capture.js', 'executor.js', 'text-scale.js']) {
      await browser.evaluate(browser.siteSession, await readFile(new URL('../../extension/' + file, import.meta.url), 'utf8'));
    }
    const outcomes = await browser.evaluate(browser.siteSession, `(() => {
      document.body.innerHTML = '<p id="empty"></p><p id="hidden" hidden>A hidden description</p><p id="visible" lang="he" dir="rtl">תיאור אמיתי של הכתבה לקריאה</p><div id="nested"><p>A readable nested paragraph.</p><button>Protected action</button></div><span id="label">News</span><div aria-hidden="true"><p id="aria-hidden">A CSS-visible but accessibility-hidden description.</p></div>';
      const overview = ozPageCapture.observeInspection(null, null);
      return Promise.resolve(overview).then(async overview => {
        const before = document.body.innerHTML;
        const results = [];
        for (const selector of ['#empty', '#hidden', '#visible', '#nested', '#aria-hidden']) {
          const bundle = await ozPageCapture.observeInspection(overview.page_version, [{ operation: 'resolve_target', selector }]);
          const element_ids = bundle.results[0].evidence.element_ids;
          const result = ozTextScale.preflight({ url: location.href, pageVersion: overview.page_version,
            required_selectors: [], text_scale: { selector, element_ids, factor: 1.5, wrap: false } });
          results.push({ selector, result });
        }
        return { results, unchanged: before === document.body.innerHTML };
      });
    })()`);
    assert.equal(outcomes.unchanged, true);
    for (const { selector, result } of outcomes.results) {
      assert.equal(result.preview.eligible, ['#visible', '#nested', '#aria-hidden'].includes(selector), selector);
      assert.equal(result.reading.eligible, ['#visible', '#nested', '#aria-hidden'].includes(selector), selector);
      if (selector === '#visible') assert.match(result.excerpts[0], /תיאור אמיתי/);
    }
    console.log(JSON.stringify({ scenario: 'text preflight', outcomes }));
  } finally { await browser.close(); }
});

test('native heading hints include an unlabelled adjacent sentence without selecting its topic label', native, async () => {
  const browser = await openChrome(root, process.env.CHROME_FOR_TESTING_BIN);
  try {
    await browser.evaluate(browser.siteSession, await readFile(new URL('../../extension/dom-map.js', import.meta.url), 'utf8'));
    const hints = await browser.evaluate(browser.siteSession, `(() => {
      document.body.innerHTML = '<main><h2>News</h2><article><div><div><h3><div>A topic label with enough text to look like a sentence</div><span>The first news headline</span></h3></div><span><div><div id="sentence">The separate sentence underneath the first news headline.</div></div></span><footer>A long date and publication note to keep out of the candidates.</footer></div></article><article><h3>The other news headline</h3><div id="other">A different sentence under a separate news headline.</div></article></main>';
      const index = ozDomMap.buildDomMap(document);
      const hints = index.startOverview().text_candidates;
      index.dispose(); return hints;
    })()`);
    assert.ok(hints.some(hint => hint.kind === 'summary' && hint.selector === '#sentence'
      && hint.label === 'The separate sentence underneath the first news headline.'));
    assert.ok(hints.some(hint => hint.kind === 'summary' && hint.selector === '#other'));
    assert.ok(!hints.some(hint => hint.kind === 'summary' && /topic label|publication note/.test(hint.label)));
  } finally { await browser.close(); }
});

test('visible capture preserves late controls, distinct duplicates and observed heading relationships', native, async () => {
  const browser = await openChrome(root, process.env.CHROME_FOR_TESTING_BIN);
  try {
    for (const file of ['dom-map.js','visible-map.js'])
      await browser.evaluate(browser.siteSession, await readFile(new URL('../../extension/'+file, import.meta.url), 'utf8'));
    const result = await browser.evaluate(browser.siteSession, `(() => {
      document.body.innerHTML = '<style>nav{display:grid;grid-template-columns:repeat(10,60px)}button{height:20px}p,h2{margin:2px}</style><nav>' + Array.from({length:70},(_,i)=>'<button>Utility '+i+'</button>').join('') + '</nav>'
        + '<main aria-label="News"><article><h2 id="h1">First observed headline</h2><p id="s1">The separate sentence belonging to the first headline.</p></article>'
        + '<article><h2 id="h2">Second observed headline</h2><p id="s2">The sentence belonging to the second headline.</p></article>'
        + '<section aria-label="Quick links"><a id="wanted" href="#status">Elevator status</a></section></main>'
        + '<footer><a id="duplicate" href="#status">Elevator status</a></footer><p hidden>Hidden secret text</p><input value="Private field value">';
      const index=ozDomMap.buildDomMap(document),map=ozVisibleMap.buildVisibleMap(document,index);
      const seen=map.observeVisible('Take me to elevator outages in Quick links');
      const ids=Object.fromEntries(['h1','s1','h2','s2','wanted','duplicate'].map(id=>[id,index.elementId(document.getElementById(id))]));
      index.dispose();return {seen,ids};
    })()`);
    const fact=id=>result.seen.elements.find(f=>f.element_id===result.ids[id]);
    assert.equal(fact('wanted').label,'Elevator status');
    assert.notEqual(fact('wanted').element_id,fact('duplicate').element_id);
    assert.equal(fact('s1').heading_id,fact('h1').element_id);
    assert.equal(fact('s2').heading_id,fact('h2').element_id);
    assert.ok(fact('h1').rects[0].y<fact('s1').rects[0].y);
    assert.ok(fact('s1').rects[0].y<fact('h2').rects[0].y);
    assert.notEqual(fact('s1').group_id,fact('s2').group_id);
    assert.ok(!JSON.stringify(result.seen).includes('Hidden secret'));
    assert.ok(!JSON.stringify(result.seen).includes('Private field'));
  } finally { await browser.close(); }
});
