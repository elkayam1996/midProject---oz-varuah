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

test('large observed containers and selections retain all readable text without arbitrary size cutoffs',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      document.head.querySelectorAll('style,link').forEach(node=>node.remove());
      document.body.innerHTML='<button id="late-control">Late target</button><main id="large">'+Array.from({length:140},(_,i)=>'<p id="row-'+i+'">Row '+i+' '+('readable text '.repeat(70))+'</p>').join('')+'<div hidden>'+('<i></i>'.repeat(2200))+'</div></main>';
      const observation=await ozPageCapture.observeInspection(null,null);
      for(let i=0;i<55;i++)await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector:'#row-'+i}]);
      const control=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector:'#late-control'}]);
      const focus=ozPageCapture.describeInspectedFocusTarget('#late-control',control.results[0].evidence.element_ids[0],observation.page_version);
      const selector='#large, #large p';
      const evidence=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector}]);
      const ids=evidence.results[0].evidence.element_ids;
      const binding=ozPageCapture.bindTextScaleTargets(selector,ids,observation.page_version);
      const reading=ozPageCapture.readInspectedText(selector,ids,observation.page_version);
      const command={url:location.href,pageVersion:observation.page_version,version:'large',required_selectors:[],text_scale:{selector,element_ids:ids,factor:1.5,wrap:false}};
      const rows=Array.from(document.querySelectorAll('#large p'));
      const before=rows.map(node=>parseFloat(getComputedStyle(node).fontSize));
      const original=document.body.innerHTML,applied=await ozTextScale.apply(command);
      const after=rows.map(node=>parseFloat(getComputedStyle(node).fontSize));
      const undo=await ozTextScale.undo();
      return {focus,matched:ids.length,runs:binding.runs.length,blocks:reading.blocks.length,
        characters:reading.blocks.reduce((count,block)=>count+block.text.length,0),before,after,applied,undo,exactUndo:document.body.innerHTML===original};
    })()`);
    assert.equal(result.matched,141);
    assert.equal(result.focus.name,'Late target');
    assert.equal(result.runs,140);
    assert.equal(result.blocks,140);
    assert.ok(result.characters>100_000);
    assert.equal(result.applied.version,'large',JSON.stringify(result.applied));
    result.after.forEach((size,index)=>assert.ok(Math.abs(size-result.before[index]*1.5)<0.01));
    assert.equal(result.undo.version,null);
    assert.equal(result.exactUndo,true);
  }finally{await browser.close();}
});

test('text bindings ignore unrelated descendants while retaining original text nodes and context',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const outcomes=await browser.evaluate(browser.siteSession,`(()=>{
      const outcomes=[];
      for(const mutation of ['none','hidden','media','private','text','replace-root','replace-text','move-root','add-text','meaning']){
        document.body.innerHTML='<main><section id="selected"><p id="text">Original visible text</p><img id="image" alt="Old image"><span id="hidden" hidden>Old hidden text</span><textarea id="private">PRIVATE_VALUE</textarea></section></main><aside></aside>';
        const index=ozDomMap.buildDomMap(document);
        const evidence=index.inspect({operation:'resolve_target',selector:'#selected'});
        const selected=document.querySelector('#selected'),text=document.querySelector('#text');
        if(mutation==='hidden')document.querySelector('#hidden').textContent='New hidden text';
        if(mutation==='media')document.querySelector('#image').replaceWith(document.createElement('img'));
        if(mutation==='private')document.querySelector('#private').textContent='NEW_PRIVATE_VALUE';
        if(mutation==='text')text.firstChild.data='Changed visible text';
        if(mutation==='replace-root')selected.replaceWith(selected.cloneNode(true));
        if(mutation==='replace-text')text.firstChild.replaceWith(document.createTextNode(text.textContent));
        if(mutation==='move-root')document.querySelector('aside').append(selected);
        if(mutation==='add-text')selected.append(document.createTextNode('New visible text'));
        if(mutation==='meaning')text.setAttribute('role','button');
        const binding=index.bindTextScaleTargets('#selected',evidence.evidence.element_ids,evidence.page_version);
        outcomes.push({mutation,current:!!binding});index.dispose();
      }
      return outcomes;
    })()`);
    for(const {mutation,current} of outcomes)assert.equal(current,['none','hidden','media','private'].includes(mutation),mutation);
  }finally{await browser.close();}
});

test('text scaling accepts finite positive factors beyond presets and rejects invalid numeric input',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const outcomes=await browser.evaluate(browser.siteSession,`(async()=>{
      const outcomes=[];
      for(const factor of [0.8,3.25,10,0,-1,NaN,Infinity,'2']){
        document.body.innerHTML='<p id="target" style="font-size:16px">Requested text</p>';
        const observation=await ozPageCapture.observeInspection(null,null);
        const evidence=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector:'#target'}]);
        const command={url:location.href,pageVersion:observation.page_version,version:'factor-'+factor,required_selectors:[],
          text_scale:{selector:'#target',element_ids:evidence.results[0].evidence.element_ids,factor,wrap:false}};
        const applied=await ozTextScale.apply(command),size=parseFloat(getComputedStyle(document.querySelector('#target')).fontSize);
        const undo=await ozTextScale.undo();
        outcomes.push({factor:String(factor),applied,size,restored:parseFloat(getComputedStyle(document.querySelector('#target')).fontSize),undo});
      }
      return outcomes;
    })()`);
    for(const outcome of outcomes){
      if(['0.8','3.25','10'].includes(outcome.factor)){
        assert.equal(outcome.applied.version,'factor-'+outcome.factor,JSON.stringify(outcome));
        assert.ok(Math.abs(outcome.size-16*Number(outcome.factor))<0.01);
      }else{
        assert.equal(outcome.applied.version,null);
        assert.equal(outcome.applied.code,'TEXT_TARGET_UNSUPPORTED');
        assert.equal(outcome.size,16);
      }
      assert.equal(outcome.restored,16);
      assert.equal(outcome.undo.version,null);
    }
  }finally{await browser.close();}
});

test('post-write visibility changes remain warnings while original text changes still invalidate',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await load(browser);
    const outcomes=await browser.evaluate(browser.siteSession,`(async()=>{
      const outcomes=[];
      for(const hiding of ['display:none','visibility:hidden']){
        document.body.innerHTML='<style>#target[style*="32px"] #hidden{'+hiding+'}#revealed{display:none}#target[style*="32px"] #revealed{display:block}</style><section id="target" style="font-size:16px">Original parent text<p id="hidden">Original visible child</p><p id="revealed">Initially hidden child</p></section>';
        const original=document.body.innerHTML;
        const observation=await ozPageCapture.observeInspection(null,null);
        const evidence=await ozPageCapture.observeInspection(observation.page_version,[{operation:'resolve_target',selector:'#target'}]);
        const command={url:location.href,pageVersion:observation.page_version,version:hiding,required_selectors:[],
          text_scale:{selector:'#target',element_ids:evidence.results[0].evidence.element_ids,factor:2,wrap:false}};
        const applied=await ozTextScale.apply(command),active=ozTextScale.status();
        const undo=await ozTextScale.undo(),exactUndo=document.body.innerHTML===original;
        const repeated=await ozTextScale.apply({...command,version:hiding+'-again'});
        document.querySelector('#hidden').firstChild.data='Changed original text';
        ozTextScale.status();
        await new Promise(resolve=>setTimeout(resolve,0));
        const changed=ozTextScale.status();
        await ozTextScale.undo();
        outcomes.push({hiding,applied,active,undo,exactUndo,repeated,changed});
      }
      return outcomes;
    })()`);
    for(const outcome of outcomes){
      assert.equal(outcome.applied.version,outcome.hiding,JSON.stringify(outcome));
      assert.equal(outcome.applied.acceptedWithWarnings,true);
      assert.equal(outcome.active.version,outcome.hiding);
      assert.equal(outcome.undo.version,null);
      assert.equal(outcome.exactUndo,true);
      assert.equal(outcome.repeated.version,outcome.hiding+'-again');
      assert.equal(outcome.changed.version,null);
      assert.equal(outcome.changed.code,'TARGET_CHANGED');
    }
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
