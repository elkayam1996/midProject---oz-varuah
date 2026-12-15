// Dynamic public content may change during capture; private pixels and original node identity remain protected.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));

test('capture tolerates ticker and nested scroll changes while masking motion and retaining exact targets',
 {skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
    for(const file of ['dom-map.js','visible-map.js'])
      await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      document.head.querySelectorAll('style,link').forEach(node=>node.remove());
      document.body.style.cssText='margin:0;font:16px Arial';
      document.body.innerHTML='<main style="height:2000px"><h1 id="target">Main article headline</h1><p id="ticker">Ticker before</p><div id="nested" style="height:30px;overflow:auto"><p style="height:150px">Scrolling news</p></div><input id="private" value="PRIVATE_VALUE" style="position:absolute;left:20px;top:200px;width:100px;height:25px"></main>';
      const index=ozDomMap.buildDomMap(document),map=ozVisibleMap.buildVisibleMap(document,index);
      const target=document.querySelector('#target'),field=document.querySelector('#private');
      const seen=map.observeVisible('main article headline'),id=index.elementId(target);
      document.querySelector('#ticker').textContent='Ticker after';
      document.querySelector('#nested').scrollTop=20;
      await new Promise(requestAnimationFrame);
      const dynamic=map.captureSafety(seen.view_id),descriptionCurrent=map.checkView(seen.view_id,[{part:'main',items:[{element_id:id}]}]);
      target.style.marginLeft='20px';
      const movedBinding=map.bindScreenTargets(seen.view_id,[id],true);
      let strictMovement,replacement;
      try{map.bindScreenTargets(seen.view_id,[id]);}catch(error){strictMovement=error.code;}
      target.replaceWith(target.cloneNode(true));
      try{map.bindScreenTargets(seen.view_id,[id],true);}catch(error){replacement=error.code;}
      const before=field.getBoundingClientRect().toJSON();
      field.style.left='320px';
      const after=field.getBoundingClientRect().toJSON(),movedMasks=map.captureSafety(seen.view_id).redactions;
      const replacementField=field.cloneNode(true);replacementField.style.left='620px';field.replaceWith(replacementField);
      const replacementRect=replacementField.getBoundingClientRect().toJSON(),replacementMasks=map.captureSafety(seen.view_id).redactions;
      scrollTo(0,100);await new Promise(requestAnimationFrame);
      scrollTo(0,0);await new Promise(requestAnimationFrame);
      const returnedViewport=map.captureSafety(seen.view_id);
      return {dynamic,descriptionCurrent,movedBinding,id,strictMovement,replacement,before,after,movedMasks,
        replacementRect,replacementMasks,returnedViewport,viewport:seen.viewport};
    })()`);
    assert.equal(result.dynamic.current,true,'unrelated ticker and nested scrolling must not reject capture');
    assert.deepEqual(result.descriptionCurrent?.map(item=>item.element_id),[result.id],'a ticker the description does not name must not refuse it');
    assert.equal(result.movedBinding.targets[0].element_id,result.id);
    assert.equal(result.strictMovement,'TARGET_CHANGED');
    assert.equal(result.replacement,'TARGET_CHANGED','a visually identical replacement is a different target');
    const covers=(mask,rect)=>mask.x<=rect.x&&mask.y<=rect.y&&mask.x+mask.width>=rect.x+rect.width&&mask.y+mask.height>=rect.y+rect.height;
    assert.ok(result.movedMasks.some(mask=>covers(mask,result.before)&&covers(mask,result.after)),'mask covers the full movement envelope');
    assert.ok(result.replacementMasks.some(mask=>covers(mask,result.before))&&result.replacementMasks.some(mask=>covers(mask,result.replacementRect)),'old and replacement protected nodes retain their observed endpoint masks');
    assert.equal(result.returnedViewport.current,false,'top-level scroll away and return invalidates the capture');
    assert.ok(!JSON.stringify(result).includes('PRIVATE_VALUE'));
  }finally{await browser.close();}
});

test('beta privacy retains observed field bounds without masking unrelated viewport pixels',
 {skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000},async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
    for(const file of ['dom-map.js','visible-map.js'])
      await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
    const result=await browser.evaluate(browser.siteSession,`(()=>{
      document.head.querySelectorAll('style,link').forEach(node=>node.remove());
      document.body.style.cssText='margin:0;overflow:hidden';
      document.body.innerHTML='<h1>Stable headline</h1><input value="PRIVATE_VALUE" style="position:fixed;left:20px;top:200px;width:100px;height:25px">';
      const index=ozDomMap.buildDomMap(document),map=ozVisibleMap.buildVisibleMap(document,index),field=document.querySelector('input');
      const exit=map.observeVisible('headline');
      field.style.left=(innerWidth+100)+'px';
      const exitSafety=map.captureSafety(exit.view_id);
      const entry=map.observeVisible('headline');
      field.style.left='20px';
      const entrySafety=map.captureSafety(entry.view_id);
      return {exitSafety,entrySafety,intermediatePixel:{x:innerWidth/2,y:210},viewport:{x:0,y:0,width:innerWidth,height:innerHeight}};
    })()`);
    for(const safety of [result.exitSafety,result.entrySafety]){
      assert.equal(safety.current,true,'private movement must not block the request');
      assert.ok(safety.redactions.some(mask=>mask.x<=20&&mask.y<=200&&mask.x+mask.width>20&&mask.y+mask.height>200),'known field endpoint remains protected');
      assert.ok(!safety.redactions.some(mask=>JSON.stringify(mask)===JSON.stringify(result.viewport)),
        'uncertain entry or exit does not mask unrelated viewport content in beta');
    }
    assert.ok(!JSON.stringify(result).includes('PRIVATE_VALUE'));
  }finally{await browser.close();}
});
