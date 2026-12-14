// A description stays current when only the window height grows, as when Chrome's debugger bar closes.
// It is refused when a described item, its group or what contains what has changed.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));

test('a taller window keeps the description; a renamed, removed, swapped, regrouped or uncontained item refuses it',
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
      const index=ozDomMap.buildDomMap(document);globalThis.describeMap=ozVisibleMap.buildVisibleMap(document,index);
      globalThis.describeSeen=describeMap.observeVisible('Describe this page',{fullPage:true});
      return describeSeen;
    })()`);
    const cut=seen.elements.find(item=>item.label.startsWith('Words crossing'));
    assert.equal(cut.in_viewport,true);assert.equal(cut.visibility,'partial');

    /** Input: page code making one change. Work: run it, then check the described view.
     *  Output: whether the description is still current after the change. */
    const after=change=>browser.evaluate(browser.siteSession,`(()=>{${change};return describeMap.checkView(describeSeen.view_id);})()`);
    assert.equal(await after(''),true,'an unchanged window stays current');
    await resize(700);
    assert.equal(await browser.evaluate(browser.siteSession,'innerHeight'),700);
    assert.equal(await after(''),true,'a taller window only shows more of the page');

    // Each change is undone and checked, so every refusal is caused by that change alone.
    for(const [name,change,undo] of [
      ['renamed',`first.textContent='Another paragraph'`,`first.textContent='First paragraph'`],
      ['removed',`globalThis.removed=second;second.remove()`,`first.after(removed)`],
      ['swapped above and below',`first.before(second)`,`first.after(second)`],
      ['swapped left and right',`row.prepend(cancel)`,`row.prepend(save)`],
      // Nothing moves: only the group that holds the paragraph changes.
      ['moved into another group',`globalThis.wrapper=document.createElement('section');first.before(wrapper);wrapper.append(first)`,
        `wrapper.replaceWith(first)`],
      // Order and grouping stay: only the card stops enclosing its text.
      ['no longer containing its text',`card.style.height='10px'`,`card.style.height='60px'`],
    ]){
      assert.equal(await after(change),false,name+' must be refused');
      assert.equal(await after(undo),true,name+' undone must be accepted');
    }
  }finally{await browser.close();}
});
