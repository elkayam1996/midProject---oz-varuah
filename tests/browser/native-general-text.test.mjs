// Exercise general container text collection, original-node binding and exact Undo in native Chrome.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

/** Load the same packaged capture, scaling and Undo code used by the extension. */
async function load(browser) {
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
  for(const file of ['dom-map.js','visible-map.js','css-map.js','capture.js','executor.js','text-scale.js'])
    await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
}

test('mixed and overlapping containers enlarge each rendered text owner once and undo exact styles',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      document.head.querySelectorAll('style,link').forEach(node=>node.remove());
      document.body.style.cssText='margin:20px;font:16px Arial';
      document.body.innerHTML='<main id="mixed" style="width:520px"><article role="feed"><h2 id="heading">Mixed container</h2><div id="outer" style="font-size:20px">Parent text <p id="nested" style="font-size:1.5em">Nested paragraph <span id="relative" style="font-size:0.5em">small inline text</span></p></div><img id="photo" width="80" height="40" alt="Image"><button id="action">Focusable action</button><div role="status" id="status">Custom role text</div><p hidden id="hidden">HIDDEN_TEXT</p><div style="visibility:hidden">HIDDEN_PARENT<span id="override" style="visibility:visible">Visible child</span></div><p id="aria" aria-hidden="true">Visible decoration</p><p id="inert" inert>Visible inert text</p><input id="private" value="PRIVATE_INPUT"><textarea>PRIVATE_AREA</textarea><select><option>PRIVATE_SELECTION</option></select><div contenteditable>PRIVATE_EDITABLE</div><script type="application/json">PRIVATE_SCRIPT</script></article></main>';
      document.querySelector('article').insertAdjacentHTML('beforeend','<p><b>Joined</b> <i>words</i><br>next line</p>');
      let clicks=0;document.querySelector('#action').addEventListener('click',()=>clicks++);
      const selector='#mixed, #nested, #relative, #hidden';
      const observation=await ozPageCapture.observeInspection(null,null);
      const evidence=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector}]);
      const ids=evidence.results[0].evidence.element_ids;
      const command={url:location.href,pageVersion:observation.page_version,version:'mixed',required_selectors:[],text_scale:{selector,element_ids:ids,factor:2,wrap:true}};
      document.querySelector('#hidden').textContent='OTHER_HIDDEN_TEXT';
      document.querySelector('#photo').setAttribute('alt','Updated media description');
      const original=document.body.innerHTML;
      const selectors=['#heading','#outer','#nested','#relative','#action','#status','#override','#aria','#inert'];
      const sizes=()=>selectors.map(selector=>parseFloat(getComputedStyle(document.querySelector(selector)).fontSize));
      const before=sizes(),preflight=ozTextScale.preflight(command);
      const reading=ozPageCapture.readInspectedText(selector,ids,observation.page_version);
      const applied=await ozTextScale.apply(command),after=sizes();
      document.querySelector('#action').click();
      const active=ozTextScale.status();
      const undo=await ozTextScale.undo(),restored=sizes();
      return {before,preflight,reading,applied,after,active,undo,restored,clicks,exactUndo:document.body.innerHTML===original,
        privateUnchanged:document.querySelector('#private').value==='PRIVATE_INPUT'};
    })()`);
    assert.equal(result.preflight.preview.eligible,true);
    assert.equal(result.preflight.reading.eligible,true);
    assert.equal(result.applied.version,'mixed',JSON.stringify(result.applied));
    assert.equal(result.active.version,'mixed',JSON.stringify(result.active));
    result.after.forEach((size,index)=>assert.ok(Math.abs(size-result.before[index]*2)<0.01,`${index}: ${size}`));
    assert.equal(result.reading.blocks.filter(block=>block.text.includes('Nested paragraph')).length,1);
    assert.ok(result.reading.blocks.some(block=>block.text==='Joined words next line'));
    assert.ok(!/PRIVATE_|HIDDEN_/.test(JSON.stringify(result.reading)));
    assert.equal(result.clicks,1);
    assert.equal(result.undo.version,null);
    assert.deepEqual(result.restored,result.before);
    assert.equal(result.exactUndo,true);
    assert.equal(result.privateUnchanged,true);
  }finally{await browser.close();}
});

// Live news tickers and unrelated controls may update while a selected article preview stays active.
test('only selected or wrapping control meaning changes invalidate a text preview',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const outcomes=await browser.evaluate(browser.siteSession,`(async()=>{
      const outcomes=[];
      for(const mutation of ['outside','inside','wrapper']){
        document.head.querySelectorAll('style,link').forEach(node=>node.remove());
        document.body.innerHTML='<div role="button" id="wrapper" aria-label="Original wrapper"><section id="target" style="font-size:16px"><p id="text">Selected article text</p><button id="inside" aria-label="Original action">Selected action</button></section></div><button id="outside" aria-label="Original live control">Unrelated live control</button>';
        const target=document.querySelector('#target'),original=target.outerHTML;
        const observation=await ozPageCapture.observeInspection(null,null);
        const evidence=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector:'#target'}]);
        const command={url:location.href,pageVersion:observation.page_version,version:mutation,required_selectors:[],
          text_scale:{selector:'#target',element_ids:evidence.results[0].evidence.element_ids,factor:1.5,wrap:false}};
        const applied=await ozTextScale.apply(command);
        document.getElementById(mutation).setAttribute('aria-label','Live changed meaning');
        ozTextScale.status();await new Promise(resolve=>setTimeout(resolve,30));
        const state=ozTextScale.status(),font=getComputedStyle(document.querySelector('#text')).fontSize;
        const undo=await ozTextScale.undo();
        outcomes.push({mutation,applied,state,font,undo,restoredFont:getComputedStyle(document.querySelector('#text')).fontSize,
          exactSelectedUndo:target.outerHTML===original,outsideLabel:document.querySelector('#outside').getAttribute('aria-label')});
      }
      return outcomes;
    })()`);
    for(const outcome of outcomes){
      assert.equal(outcome.applied.version,outcome.mutation);
      if(outcome.mutation==='outside'){
        assert.equal(outcome.state.version,'outside');
        assert.equal(outcome.font,'24px');
        assert.equal(outcome.exactSelectedUndo,true);
        assert.equal(outcome.outsideLabel,'Live changed meaning');
      }else{
        assert.equal(outcome.state.version,null);
        assert.equal(outcome.state.code,outcome.mutation==='inside'?'TARGET_CHANGED':'PROTECTED_CONTENT_CHANGED');
        assert.equal(outcome.font,'16px');
      }
      assert.equal(outcome.undo.version,null);
      assert.equal(outcome.restoredFont,'16px');
    }
  }finally{await browser.close();}
});
