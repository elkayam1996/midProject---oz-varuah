// A description stays current when only the window height changes, as when Chrome's debugger bar closes.
// Only the items the description lists are checked: a change elsewhere does not matter, and each listed item
// that is no longer true is reported missing while the others stay.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const skip=!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.';

/** Input: an open browser. Work: load the two map scripts into the fixture page. Output: none. */
async function loadMaps(browser){
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
  for(const file of ['dom-map.js','visible-map.js'])
    await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
}

/** Input: a browser, a width and a height. Work: resize the window and wait for two frames. Output: none. */
async function resize(browser,width,height){
  await browser.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},browser.siteSession);
  await browser.evaluate(browser.siteSession,'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
}

/** Input: a browser and page markup. Work: build the page, then map and observe it in full-page mode.
 *  Output: the observation (also kept in the page as describeSeen, with describeMap and describeIndex). */
const observe=(browser,markup)=>browser.evaluate(browser.siteSession,`(()=>{
  document.documentElement.dir='ltr';document.head.querySelectorAll('style,link').forEach(node=>node.remove());
  document.body.style.cssText='margin:0;font:16px/20px Arial';document.body.innerHTML=${JSON.stringify(markup)};
  const index=ozDomMap.buildDomMap(document);globalThis.describeIndex=index;globalThis.describeMap=ozVisibleMap.buildVisibleMap(document,index);
  globalThis.describeSeen=describeMap.observeVisible('Describe this page',{fullPage:true});
  return describeSeen;
})()`);

test('only the listed items are checked: unrelated changes pass; a changed item is left out; bad input gives null',
 {skip,timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await loadMaps(browser);
    await resize(browser,800,500);
    const seen=await observe(browser,'<main><h1 id="title" style="width:200px;margin:0">Public heading</h1><p id="first">First paragraph</p><p id="second">Second paragraph</p>'
      +'<div id="row" style="display:flex;gap:20px;position:absolute;left:600px;top:200px"><button id="save">Save</button><button id="cancel">Cancel</button></div>'
      +'<p id="cut" style="position:absolute;top:470px;width:120px;margin:0">'+'Words crossing the bottom edge. '.repeat(6)+'</p>'
      +'<div id="card" role="group" aria-label="Cookie message" style="position:absolute;left:300px;top:250px;width:200px;height:60px">'
      +'<p style="margin:0">Card text</p><button id="accept">Accept</button></div></main>');
    const cut=seen.elements.find(item=>item.label.startsWith('Words crossing'));
    assert.equal(cut.in_viewport,true);assert.equal(cut.visibility,'partial');

    // One line of each part, with IDs taken from the page.
    globalThis.lines=await browser.evaluate(browser.siteSession,`(()=>{
      const id=node=>({element_id:describeIndex.elementId(node)});
      return [{part:'message',items:[id(card)]},{part:'message_controls',items:[id(accept)]},{part:'main',items:[id(title)]},
        {part:'details',items:[id(first)]},{part:'controls',items:[id(save),id(cancel)]}];
    })()`);
    const ids=name=>browser.evaluate(browser.siteSession,`describeIndex.elementId(${name})`);
    const idOf={};for(const name of ['card','accept','title','first','save','cancel'])idOf[name]=await ids(name);
    const linesJson=JSON.stringify(globalThis.lines);
    /** Input: page code making one change, and optionally the lines to check (JSON text; default: the description's).
     *  Work: run the change, then check the described view. Output: the checked items, or null. */
    const after=(change,sent=linesJson)=>browser.evaluate(browser.siteSession,`(()=>{${change};return describeMap.checkView(describeSeen.view_id,${sent});})()`);
    const names=items=>items?.map(item=>item.element_id).sort();
    const everything=Object.values(idOf).sort();

    const first=await after('');
    assert.deepEqual(names(first),everything,'an unchanged window keeps every item');
    const at=name=>first.find(item=>item.element_id===idOf[name]);
    // Positions are the centre of each item's visible part in thirds of the 800x500 window.
    assert.deepEqual([at('title').vertical,at('title').horizontal],['top','left']);
    assert.deepEqual([at('card').vertical,at('card').horizontal],['middle','center']);
    assert.deepEqual([at('save').vertical,at('save').horizontal],['middle','right']);

    await resize(browser,800,700);
    assert.equal(await browser.evaluate(browser.siteSession,'innerHeight'),700);
    const taller=await after('');
    assert.deepEqual(names(taller),everything,'a taller window only shows more of the page');
    // Thirds follow the current window: the card centre (280 of 700) stays in the middle.
    assert.equal(taller.find(item=>item.element_id===idOf.card).vertical,'middle');
    assert.equal(taller.find(item=>item.element_id===idOf.save).vertical,'top');

    assert.deepEqual(names(await after(`document.body.insertAdjacentHTML('beforeend','<div style="position:fixed;bottom:0;left:400px;width:150px;height:40px">Cookie notice</div>')`)),everything,
      'a new unlisted bar does not matter');
    assert.deepEqual(names(await after(`second.textContent='Ticker changed'`)),everything,'an unlisted ticker may change');

    // Each change is undone and checked, so every omission is caused by that change alone.
    const without=(...gone)=>everything.filter(id=>!gone.map(name=>idOf[name]).includes(id)).sort();
    for(const [name,change,undo,expected] of [
      ['a listed item renamed',`first.textContent='Another paragraph'`,`first.textContent='First paragraph'`,without('first')],
      ['a listed item removed',`globalThis.removed=first;first.remove()`,`second.before(removed)`,without('first')],
      ['a listed item off screen',`first.style.cssText='position:absolute;top:3000px'`,`first.style.cssText=''`,without('first')],
      ['a listed button renamed',`cancel.textContent='Close'`,`cancel.textContent='Cancel'`,without('cancel')],
      ['the message renamed takes its controls',`card.setAttribute('aria-label','Another message')`,`card.setAttribute('aria-label','Cookie message')`,without('card','accept')],
      ['a message control leaving its message',`globalThis.holder=accept.parentNode;document.querySelector('main').append(accept)`,`holder.append(accept)`,without('accept')],
    ]){
      assert.deepEqual(names(await after(change)),expected,name);
      assert.deepEqual(names(await after(undo)),everything,name+' undone');
    }
    assert.equal(await after('','undefined'),null,'missing lines give null');
    assert.equal(await after('','[]'),null,'an empty list gives null');
    for(const bad of ['[null]','[{"part":"main"}]','[{"part":"main","items":[]}]','[{"part":"main","items":[null]}]',
      '[{"part":"main","items":[{}]}]','[{"part":"main","items":[{"element_id":3}]}]','[{"items":[{"element_id":"x"}]}]','"text"'])
      assert.equal(await after('',bad),null,bad+' gives null without throwing');
    assert.equal(await browser.evaluate(browser.siteSession,`describeMap.checkView('another-view',${linesJson})`),null,'another view gives null');
    assert.deepEqual(names(await browser.evaluate(browser.siteSession,`describeMap.checkView(describeSeen.view_id,${JSON.stringify([{part:'main',items:[{element_id:'doc:invented'}]}])})`)),[],
      'an item the map never issued is simply not true');
    await resize(browser,700,700);
    assert.equal(await after(''),null,'a changed window width gives null');
  }finally{await browser.close();}
});

test('a headline clipped by its box keeps its first and last lines; really cut lines and sideways cuts stay out',
 {skip,timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await loadMaps(browser);
    await resize(browser,800,600);
    // Each word is wider than half the box, so every word is its own line; the text rectangle of a 38px line
    // with line-height 1 is about 44px tall, so the first and last lines stick out of the box by 2-3px.
    const label=async(style,text)=>(await observe(browser,`<h1 style="margin:0;font:38px/1 Arial;width:150px;overflow:hidden;${style}">${text}</h1>`))
      .elements.find(item=>item.kind==='heading');
    const whole=await label('height:114px','Alpha Bravo Charlie');
    assert.equal(whole.label,'Alpha Bravo Charlie');assert.equal(whole.label_complete,true);
    // The fourth line is outside the box (per-character branch); the words around the wraps stay separated.
    const four=await label('height:114px','Alpha Bravo Charlie Delta');
    assert.equal(four.label,'Alpha Bravo Charlie');assert.equal(four.label_complete,false);
    // The third line is cut by 24px of its 44px: far more than 15%, so it is left out.
    const cutLine=await label('height:90px','Alpha Bravo Charlie');
    assert.equal(cutLine.label,'Alpha Bravo');assert.equal(cutLine.label_complete,false);
    // Sideways clipping stays strict: the second word starts beyond the right edge.
    const sideways=await label('white-space:nowrap;width:100px','Alpha Bravo');
    assert.equal(sideways.label_complete,false);assert.ok(!sideways.label.includes('Brav'),sideways.label);
  }finally{await browser.close();}
});

test('a combobox reports only how it is typed into, never its value',{skip,timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await loadMaps(browser);
    await resize(browser,800,600);
    const seen=await observe(browser,'<datalist id="choices"><option value="A"></option></datalist>'
      +'<p><input type="search" list="choices" aria-label="Search by product" value="PRIVATE_SEARCH_VALUE"></p>'
      +'<p><input type="text" list="choices" aria-label="Pick a city" value="PRIVATE_CITY_VALUE"></p>'
      +'<p><select aria-label="Sort order"><option>Newest</option></select></p>'
      +'<p><input type="search" aria-label="Plain search" value="PRIVATE_PLAIN_VALUE"></p>'
      +'<p><div role="combobox" contenteditable="true" aria-label="Rich editor">PRIVATE_EDITOR_TEXT</div></p>'
      +'<p><button role="combobox" aria-label="Menu button">Open</button></p>');
    const find=name=>seen.elements.find(item=>item.label===name);
    assert.deepEqual([find('Search by product').role,find('Search by product').typing],['combobox','search']);
    assert.deepEqual([find('Pick a city').role,find('Pick a city').typing],['combobox','text']);
    assert.deepEqual([find('Sort order').role,find('Sort order').typing],['combobox',undefined]);
    assert.equal(find('Plain search').role,'searchbox');assert.equal(find('Plain search').typing,undefined);
    assert.equal(find('Rich editor').typing,'text');
    assert.equal(find('Menu button').typing,undefined);
    assert.ok(!JSON.stringify(seen).includes('PRIVATE_'),'no field value reaches the map');
  }finally{await browser.close();}
});

test('a group is named only by its aria-label, and native landmarks and dialogs report their implied role',{skip,timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await loadMaps(browser);
    await resize(browser,800,600);
    const seen=await observe(browser,'<main><dialog open id="d"><p>Dialog words</p></dialog>'
      +'<fieldset><p>Fieldset words</p><p>More words</p></fieldset>'
      +'<tp-yt-paper-dialog><p>Custom words</p><p>Other words</p></tp-yt-paper-dialog>'
      +'<section aria-label="Cookie settings"><p>Section words</p><p>More section</p></section>'
      +'<div role="alertdialog"><p>Alert words</p><p>Other alert</p></div><nav aria-label="Site menu"><a href="#a">Home</a></nav></main>');
    const group=(inner)=>seen.elements.find(item=>item.kind==='group'&&seen.elements.some(other=>other.group_id===item.element_id&&other.label.startsWith(inner)));
    const dialog=group('Dialog words'),fieldset=group('Fieldset words'),custom=group('Custom words'),section=group('Section words'),alert=group('Alert words');
    for(const unnamed of [dialog,fieldset,custom,alert])assert.equal(unnamed.label_complete,false,unnamed.label);
    assert.equal(section.label_complete,true);assert.equal(section.label,'Cookie settings');
    assert.equal(dialog.role,'dialog');assert.equal(alert.role,'alertdialog');assert.equal(fieldset.role,undefined);
    assert.equal(seen.elements.find(item=>item.kind==='group'&&item.label==='main'||item.role==='main')?.role,'main');
    assert.equal(seen.elements.find(item=>item.label==='Site menu')?.role,'navigation');
    assert.equal(seen.elements.find(item=>item.label==='Site menu').label_complete,true);
  }finally{await browser.close();}
});
