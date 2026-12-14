// A description stays current when only the window height grows, as when Chrome's debugger bar closes.
// Only the items and relations the description states are checked: a change elsewhere does not refuse it.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));

test('only the stated claims are checked: unrelated changes pass; a changed named item or relation refuses',
 {skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
    for(const file of ['dom-map.js','visible-map.js'])
      await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
    /** Input: a height in CSS pixels. Work: resize the window and wait for two frames. Output: none. */
    const resize=async height=>{
      await browser.send('Emulation.setDeviceMetricsOverride',{width:800,height,deviceScaleFactor:1,mobile:false},browser.siteSession);
      await browser.evaluate(browser.siteSession,'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    };
    await resize(500);
    // The last paragraph crosses the bottom edge, so the taller window shows more of its lines.
    const seen=await browser.evaluate(browser.siteSession,`(()=>{
      document.documentElement.dir='ltr';document.head.querySelectorAll('style,link').forEach(node=>node.remove());
      document.body.style.cssText='margin:0;font:16px/20px Arial';
      document.body.innerHTML='<main><h1>Public heading</h1><p id="first">First paragraph</p><p id="second">Second paragraph</p>'
        +'<div id="row" style="display:flex;gap:20px"><button id="save">Save</button><button id="cancel">Cancel</button></div>'
        +'<p style="position:absolute;top:470px;width:120px;margin:0">'+'Words crossing the bottom edge. '.repeat(6)+'</p>'
        +'<p style="position:absolute;left:300px;top:620px">Below the first window</p>'
        +'<div id="card" role="group" style="position:absolute;left:300px;top:300px;width:200px;height:60px"><p style="margin:0">Card text</p></div></main>';
      const index=ozDomMap.buildDomMap(document);globalThis.describeIndex=index;globalThis.describeMap=ozVisibleMap.buildVisibleMap(document,index);
      globalThis.describeSeen=describeMap.observeVisible('Describe this page',{fullPage:true});
      return describeSeen;
    })()`);
    const cut=seen.elements.find(item=>item.label.startsWith('Words crossing'));
    assert.equal(cut.in_viewport,true);assert.equal(cut.visibility,'partial');

    // The description names the heading, both paragraphs of interest, both buttons, the card, its text and the cut paragraph.
    const claims=await browser.evaluate(browser.siteSession,`(()=>{
      const id=node=>describeIndex.elementId(node),card=document.querySelector('#card');
      return [{relation:'above',subject_id:id(document.querySelector('h1')),object_id:id(first)},
        {relation:'left_of',subject_id:id(save),object_id:id(cancel)},
        {relation:'contains',subject_id:id(card),object_id:id(card.querySelector('p'))},
        {relation:'present',subject_id:id(document.querySelector('p[style*="470px"]'))}];
    })()`);
    globalThis.claimsJson=JSON.stringify(claims);
    /** Input: page code making one change, and optionally the claims to check (default: the description's claims).
     *  Work: run the change, then check the described view. Output: whether the description is still current. */
    const after=(change,sent=claimsJson)=>browser.evaluate(browser.siteSession,`(()=>{${change};return describeMap.checkView(describeSeen.view_id,${sent});})()`);
    assert.equal(await after(''),true,'an unchanged window stays current');
    await resize(700);
    assert.equal(await browser.evaluate(browser.siteSession,'innerHeight'),700);
    assert.equal(await after(''),true,'a taller window only shows more of the page');
    // A bar fixed to the bottom appears in the taller window (beside the named items), and a ticker changes: neither is named.
    assert.equal(await after(`document.body.insertAdjacentHTML('beforeend','<div id="bar" style="position:fixed;bottom:0;left:400px;width:150px;height:40px">Cookie notice</div>')`),true,
      'a new bottom-fixed bar is not named, so it does not refuse');
    assert.equal(await after(`second.textContent='Ticker changed'`),true,'an unnamed ticker may change');

    // Each change is undone and checked, so every refusal is caused by that change alone.
    for(const [name,change,undo] of [
      ['a named item renamed',`first.textContent='Another paragraph'`,`first.textContent='First paragraph'`],
      ['a named item removed',`globalThis.removed=first;first.remove()`,`second.before(removed)`],
      ['a named item off screen',`first.style.cssText='position:absolute;top:3000px'`,`first.style.cssText=''`],
      ['a named relation reversed',`first.after(document.querySelector('h1'))`,`first.before(document.querySelector('h1'))`],
      ['left and right swapped',`row.prepend(cancel)`,`row.prepend(save)`],
      ['the card no longer enclosing its text',`card.style.height='10px'`,`card.style.height='60px'`],
    ]){
      assert.equal(await after(change),false,name+' must be refused');
      assert.equal(await after(undo),true,name+' undone must be accepted');
    }
    assert.equal(await after('','undefined'),false,'missing claims are refused');
    assert.equal(await after('','[]'),false,'an empty list is refused');
    await browser.send('Emulation.setDeviceMetricsOverride',{width:700,height:700,deviceScaleFactor:1,mobile:false},browser.siteSession);
    await browser.evaluate(browser.siteSession,'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    assert.equal(await after(''),false,'a changed window width is refused');
  }finally{await browser.close();}
});
