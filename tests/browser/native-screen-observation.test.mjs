// Actual Chrome layout, clipping and identity checks for the visible-screen mapper.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
import {setTimeout as delay} from 'node:timers/promises';
const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

async function load(browser) {
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not finish loading');
  for (const file of ['dom-map.js','visible-map.js'])
    await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
}

test('visible map uses rendered geometry, includes late visible targets, and excludes hidden text',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const result=await browser.evaluate(browser.siteSession,`(() => {
    document.head.querySelectorAll('style,link').forEach(el=>el.remove());
    document.body.innerHTML='<style>body{margin:0;font:16px Arial}.grid{display:grid;grid-template-columns:repeat(10,70px)}button{height:25px}#ordered{display:flex;flex-direction:column}#first{order:2}#second{order:1}#clipped{height:20px;overflow:hidden;line-height:20px;margin:0}#covered{position:absolute;left:500px;top:350px}#cover{position:absolute;left:490px;top:340px;width:200px;height:70px;background:white;z-index:10}#pointer{pointer-events:none}</style>'
      +'<div class="grid">'+Array.from({length:70},(_,i)=>'<button>Utility '+i+'</button>').join('')+'<button id="wanted">Elevator status</button></div>'
      +'<section id="ordered"><h2 id="first">DOM first but visually lower</h2><h2 id="second">DOM second but visually higher</h2></section>'
      +'<p id="pointer">Visible pointer-free text</p><p id="clipped">VISIBLE_LINE<br>HIDDEN_LOWER_LINE</p><p id="nested"><span style="display:block;height:18px;overflow:hidden">NESTED_VISIBLE<br>NESTED_HIDDEN</span></p>'
      +'<button id="covered">Covered control</button><div id="cover">A visible overlay</div><p hidden>HIDDEN_SECRET</p><p style="position:absolute;top:3000px">OFFSCREEN_SECRET</p>';
    const dom=ozDomMap.buildDomMap(document); const map=ozVisibleMap.buildVisibleMap(document,dom);
    const before=document.body.innerHTML; const seen=map.observeVisible('Elevator status');
    const find=id=>seen.elements.find(e=>e.element_id===dom.elementId(document.getElementById(id)));
    return {seen,wanted:find('wanted'),first:find('first'),second:find('second'),pointer:find('pointer'),clipped:find('clipped'),covered:find('covered'),unchanged:before===document.body.innerHTML};
  })()`);
  assert.equal(result.unchanged,true);
  assert.equal(result.wanted.label,'Elevator status');
  assert.ok(result.seen.elements.filter(e=>e.kind==='control').length>=71);
  assert.ok(result.first.rects[0].y>result.second.rects[0].y);
  assert.equal(result.pointer.visibility,'visible',JSON.stringify({pointer:result.pointer,covered:result.covered}));
  assert.equal(result.clipped.label,'VISIBLE_LINE');
  assert.equal(result.clipped.label_complete,false);
  assert.ok(['covered','uncertain'].includes(result.covered.visibility));
  assert.ok(!JSON.stringify(result.seen).includes('HIDDEN_SECRET'));
  assert.ok(!JSON.stringify(result.seen).includes('OFFSCREEN_SECRET'));
  assert.ok(!JSON.stringify(result.seen).includes('HIDDEN_LOWER_LINE'));
  assert.ok(!JSON.stringify(result.seen).includes('NESTED_HIDDEN'));
 }finally{await browser.close();}
});

test('screen bindings reject replaced targets and stale geometry without rejecting unrelated edits',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const outcomes=await browser.evaluate(browser.siteSession,`(() => {
    const outcomes=[];
    for(const mutation of ['none','unrelated','name','replace','move','href','cover']){
      document.body.innerHTML='<main><h1>Page heading</h1><a id="target" href="#original">Requested control</a><p id="other">Other text</p></main>';
      const dom=ozDomMap.buildDomMap(document); const map=ozVisibleMap.buildVisibleMap(document,dom);
      const view=map.observeVisible('Requested control');const el=document.getElementById('target');const id=dom.elementId(el);
      if(mutation==='unrelated')document.getElementById('other').textContent='Unrelated change below the target';
      if(mutation==='name')el.textContent='Different control';
      if(mutation==='replace')el.replaceWith(el.cloneNode(true));
      if(mutation==='move')el.style.marginLeft='100px';
      if(mutation==='href')el.href='#different';
      if(mutation==='cover'){const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;background:white;z-index:9999';document.body.append(overlay);}
      try{outcomes.push({mutation,binding:map.bindScreenTargets(view.view_id,[id])});}
      catch(error){outcomes.push({mutation,error:error.message});}
      dom.dispose();
    }
    return outcomes;
  })()`);
  for(const item of outcomes){
    if(['none','unrelated'].includes(item.mutation))assert.equal(item.binding.targets.length,1,item.mutation);
    else assert.ok(item.error,item.mutation+' must reject the old target');
  }
 }finally{await browser.close();}
});

test('visible map records value masks and unbound surfaces without exporting field values',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const seen=await browser.evaluate(browser.siteSession,`(() => {
    document.body.innerHTML='<label>Search <input id="field" value="PRIVATE_INPUT_VALUE"></label><textarea>PRIVATE_TEXTAREA_VALUE</textarea><div contenteditable>PRIVATE_EDITABLE_VALUE</div><iframe srcdoc="<input value=FRAME_SECRET>"></iframe><canvas width="80" height="40"></canvas>';
    const dom=ozDomMap.buildDomMap(document);return ozVisibleMap.buildVisibleMap(document,dom).observeVisible('Search');
  })()`);
  const output=JSON.stringify(seen);
  for(const secret of ['PRIVATE_INPUT_VALUE','PRIVATE_TEXTAREA_VALUE','PRIVATE_EDITABLE_VALUE','FRAME_SECRET'])assert.ok(!output.includes(secret),secret);
  assert.ok(seen.redactions.length>=4);
  assert.equal(seen.coverage.complete,false);
  assert.ok(seen.coverage.gaps.some(gap=>/frame/i.test(gap.reason)));
  assert.ok(seen.coverage.gaps.some(gap=>/canvas/i.test(gap.reason)));
 }finally{await browser.close();}
});

/** Grant Chrome's real activeTab permission through the installed extension toolbar action. */
async function grant(browser) {
 await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not finish loading');
 const tab=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url.startsWith(browser.origin));
 await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
 await delay(500);
 return browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
}

test('native controls with browser shadow internals remain visible targets without exposing their values',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main><label for="search">Search all content</label><input id="search" type="search" value="PRIVATE_SEARCH_VALUE"><label for="text">Text</label><input id="text" value="PRIVATE_TEXT_VALUE"><label for="area">Message</label><textarea id="area">PRIVATE_AREA_VALUE</textarea><label for="select">Category</label><select id="select"><option>PRIVATE_SELECTION_VALUE</option></select><div id="author"></div></main>';document.querySelector('#author').attachShadow({mode:'closed'}).innerHTML='<button>Author shadow content</button>'`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId});
    const [result]=await chrome.scripting.executeScript({target:{tabId:page.tabId},world:'ISOLATED',func:async()=>{
      const seen=ozPageCapture.observeScreen('Focus Search all content');
      const fields=['search','text','area','select'].map(id=>{const el=document.getElementById(id),r=el.getBoundingClientRect();
        return {id,nativeShadow:!!chrome.dom.openOrClosedShadowRoot(el),mapped:seen.elements.find(e=>e.kind==='control'&&e.rects.some(box=>Math.abs(box.x-r.x)<1&&Math.abs(box.y-r.y)<1))};});
      const target=fields.find(f=>f.id==='search').mapped;
      let focused;
      if(target){const detail=await ozPageCapture.observeScreenTargets(seen.view_id,[target.element_id]);focused=ozPageCapture.focusInspectedTarget(detail.binding.targets[0].selector,target.element_id,seen.page_version);}
      return {fields,seen,focused};
    }});return result.result;
  })()`);
  for(const field of result.fields)assert.equal(field.mapped?.kind,'control',JSON.stringify(field));
  assert.equal(result.focused.name,'Search all content');
  for(const marker of ['PRIVATE_SEARCH_VALUE','PRIVATE_TEXT_VALUE','PRIVATE_AREA_VALUE','PRIVATE_SELECTION_VALUE','Author shadow content'])
    assert.ok(!JSON.stringify(result.seen).includes(marker),marker);
  assert.ok(result.seen.coverage.gaps.some(gap=>gap.reason.includes('Shadow')));
 }finally{await browser.close();}
});

test('delayed descriptions cannot display after observed geometry or identity changes',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<h1>Original heading</h1><p>Visible sentence</p>'`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId});const initial=await queuePageWork({type:'inspection_screen',windowId:${windowId},page,query:'Describe this screen'});
    const message={type:'inspection_screen_check',windowId:${windowId},page,pageVersion:initial.overview.page_version,viewId:initial.screen_observation.view_id,
      lines:[{part:'main',items:[{element_id:initial.screen_observation.elements.find(e=>e.label==='Original heading').element_id}]},
        {part:'details',items:[{element_id:initial.screen_observation.elements.find(e=>e.label==='Visible sentence').element_id}]}]};
    const before=await queuePageWork(message);
    await chrome.scripting.executeScript({target:{tabId:page.tabId},func:()=>document.querySelector('h1').textContent='Changed heading'});
    const after=await queuePageWork(message);return {before,after};
  })()`);
  // The renamed heading is left out; the untouched sentence stays, with its current position.
  assert.deepEqual(result.before.items.map(item=>item.element_id).length,2);
  assert.equal(result.after.items.length,1);
  assert.equal(result.after.items[0].element_id,result.before.items[1].element_id);
 }finally{await browser.close();}
});

test('worker dispatch preserves screen binding for focus, automatic layout warnings and Undo',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main><a id="focus" href="#local">Local help</a><div style="height:30px;overflow:hidden"><p id="words" style="font:16px Arial;margin:0">Selected words</p></div></main>'`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId});
    const first=await queuePageWork({type:'inspection_screen',windowId:${windowId},page,query:'Focus Local help'});
    const control=first.screen_observation.elements.find(e=>e.label==='Local help'&&e.kind==='control');
    const focus=await collectScreenTargets(${windowId},page,first.overview.page_version,first.screen_observation.view_id,[control.element_id]);
    const focused=await queuePageWork({type:'focus_target',windowId:${windowId},page,pageVersion:first.overview.page_version,
      selector:focus.binding.targets[0].selector,elementId:control.element_id,screenBinding:focus.binding},()=>true);
    const next=await queuePageWork({type:'inspection_screen',windowId:${windowId},page,query:'Double Selected words'});
    const target=next.screen_observation.elements.find(e=>e.label==='Selected words'&&e.kind==='text');
    const detail=await collectScreenTargets(${windowId},page,next.overview.page_version,next.screen_observation.view_id,[target.element_id]);
    const code='async function applyAdaptation(context) { context.scaleText(2); }';
    const scale={factor:2,selector:detail.binding.targets[0].selector,element_ids:[target.element_id],wrap:false};
    const origin=new URL(page.url).origin;
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([code,origin,[],scale.factor,scale.selector,scale.element_ids,scale.wrap])));
    const adaptation={code,origin,required_selectors:[],text_scale:scale,version:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')};
    const message={type:'preview_apply',windowId:${windowId},page,pageVersion:next.overview.page_version,
      adaptation,screenBinding:detail.binding,requestId:'worker-request'};
    const preflight=await queuePageWork({...message,type:'text_target_summary'});
    const failed=await queuePageWork(message,()=>true);
    const undone=await queuePageWork({...message,type:'preview_undo'});
    return {focused,preflight,failed,undone};
  })()`);
  assert.equal(result.focused.name,'Local help');assert.equal(result.preflight.preview.eligible,true);
  assert.equal(result.failed.receipt.outcome,'accepted_with_warnings');
  assert.equal(result.failed.verified,undefined);assert.equal(result.failed.receipt.actual.factor,2);
  assert.equal(result.failed.receipt.request_id,'worker-request');
  assert.equal(result.undone.version,null);assert.equal(result.undone.receipt.restoration,'restored');
 }finally{await browser.close();}
});

/** Install one scrolling document and address it through the real worker and packaged preview. */
async function viewportAdaptationFixture(browser) {
 const windowId=await grant(browser);
 const page=await browser.evaluate(browser.workerSession,`inspect(${windowId})`);
 const evaluate=expression=>browser.evaluate(browser.siteSession,expression);
 await evaluate(`(() => {
  document.head.querySelectorAll('style,link').forEach(el=>el.remove());
  document.documentElement.dir='ltr';
  document.body.style.cssText='';
  document.body.innerHTML='<style>body{margin:0;font:16px Arial}header{position:fixed;inset:0 0 auto;height:90px;background:white;z-index:2}article{padding:110px 24px 0;min-height:1850px}h2{margin:0 0 120px}p{margin:0;font:16px Arial}#help{position:absolute;top:305px;left:24px}dialog{position:absolute;top:1500px;margin:0}</style>'
    +'<header>Fixed site header</header><article><h2>Article section heading</h2><p id="target">Original article paragraph</p><a id="help" href="#section">Section help</a></article><dialog open>Unrelated modeless dialog</dialog>';
  globalThis.originalParagraph=document.querySelector('#target');
 })()`);
 const send=(type,options={})=>browser.evaluate(browser.workerSession,
   `queuePageWork(${JSON.stringify({type,windowId,page,...options})},()=>true)`);
 return {
   send,evaluate,
   scroll:y=>evaluate(`scrollTo(0,${y})`),
   observe:async()=>{
     const {screen_observation}=await send('inspection_screen',{query:'Enlarge Original article paragraph'});
     return screen_observation;
   },
   bind:async(view,target,intent)=>{
     const details=await send('inspection_screen_targets',{pageVersion:view.page_version,viewId:view.view_id,
       targetIds:[target.element_id],intent});
     return details.binding;
   },
   preview:(binding,factor)=>{
     const target=binding.targets[0];
     const scale={factor,selector:target.selector,element_ids:[target.element_id],wrap:false};
     const origin=new URL(page.url).origin;
     const code=`async function applyAdaptation(context) { context.scaleText(${factor}); }`;
     const version=createHash('sha256').update(JSON.stringify([code,origin,[],scale.factor,scale.selector,scale.element_ids,scale.wrap])).digest('hex');
     return send('preview_apply',{pageVersion:binding.page_version,screenBinding:binding,requestId:'viewport-adaptation',
       adaptation:{code,origin,required_selectors:[],text_scale:scale,version}});
   },
   readSize:()=>evaluate(`({font:getComputedStyle(document.querySelector('#target')).fontSize,
     same:document.querySelector('#target')===originalParagraph})`),
 };
}

test('adaptation survives heading offscreen, fixed header coverage and an offscreen target',native,async t=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const fixture=await viewportAdaptationFixture(browser);
  let paragraphId;
  for(const [name,y,visibility,inViewport] of [
    ['exposed',0,'visible',true],['heading offscreen',150,'visible',true],
    ['covered by fixed header',235,'covered',true],['paragraph offscreen',440,'visible',false],
  ]){
   await t.test(name,async()=>{
    await fixture.scroll(y);
    const view=await fixture.observe();
    const heading=view.elements.find(item=>item.label==='Article section heading');
    const paragraph=view.elements.find(item=>item.label==='Original article paragraph');
    const help=view.elements.find(item=>item.label==='Section help');
    paragraphId??=paragraph.element_id;
    assert.equal(paragraph.element_id,paragraphId);
    assert.equal(paragraph.heading_id,heading.element_id);
    assert.equal(heading.in_viewport,y===0);
    assert.equal(paragraph.visibility,visibility);
    assert.equal(paragraph.in_viewport,inViewport);
    assert.ok(await fixture.evaluate("document.querySelector('dialog').open && document.querySelector('dialog').getBoundingClientRect().top>innerHeight"));
    if(visibility==='covered'||!inViewport)await assert.rejects(fixture.bind(view,help,'action'),/dialog blocks|no longer visible|covered/i);
    const binding=await fixture.bind(view,paragraph,'adaptation');
    const applied=await fixture.preview(binding,2);
    assert.equal(applied.receipt?.actual.factor,2,JSON.stringify(applied));
    assert.deepEqual(await fixture.readSize(),{font:'32px',same:true});
    assert.equal((await fixture.send('preview_undo')).receipt.restoration,'restored');
    assert.deepEqual(await fixture.readSize(),{font:'16px',same:true});
   });
  }
 }finally{await browser.close();}
});

test('worker captures consistent scaled pixels and masks editable fields before returning the image',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);

  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main><h1>Visible heading</h1><label>Address<input value="PRIVATE_SCREEN_VALUE"></label><label aria-hidden="true">Rendered hidden-ARIA field<input value="PRIVATE_ARIA_VALUE"></label><textarea>PRIVATE_AREA_VALUE</textarea><div contenteditable>PRIVATE_EDIT_VALUE</div></main>'`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId});
    const seen=await collectScreenObservation(${windowId},page,'Visible heading');
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+seen.image.data)).blob());
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
    const pixels=seen.image.redactions.map(r=>Array.from(ctx.getImageData(Math.floor((r.x-seen.viewport.visual_offset_x+r.width/2)*seen.image.scale_x),Math.floor((r.y-seen.viewport.visual_offset_y+r.height/2)*seen.image.scale_y),1,1).data));
    const heading=seen.elements.find(e=>e.label==='Visible heading');
    const [injection]=await chrome.scripting.executeScript({target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},world:'ISOLATED',args:[seen.view_id,[heading.element_id]],func:(view,ids)=>ozPageCapture.observeScreenTargets(view,ids)});
    const metadata={...seen,image:{...seen.image,data:undefined}};
    return {metadata,pixels,detail:injection.result};
  })()`);
  assert.ok(Math.abs(result.metadata.image.width-result.metadata.viewport.visual_width*result.metadata.viewport.device_pixel_ratio)<2);
  assert.ok(Math.abs(result.metadata.image.scale_x-result.metadata.image.scale_y)<0.01);
  assert.equal(result.metadata.image.redactions.length,4);
  result.pixels.forEach(pixel=>assert.deepEqual(pixel,[119,119,119,255]));
  assert.ok(!JSON.stringify(result).includes('PRIVATE_'));
  assert.equal(result.detail.binding.targets.length,1);
  assert.ok(result.detail.evidence.results.some(r=>r.request.operation==='resolve_target'));
  assert.ok(result.detail.evidence.results.some(r=>r.request.operation==='inspect_styles'));
 }finally{await browser.close();}
});

test('worker retries one changed viewport and rejects a repeatedly moving view or switched tab',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);

  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main style="height:5000px"><h1>Visible heading</h1><p>Visible paragraph</p></main>'`);
  const outcomes=await browser.evaluate(browser.workerSession,`(async()=>{
    const original=chrome.tabs.captureVisibleTab.bind(chrome.tabs),outcomes=[];
    globalThis.ozCaptureTestStage='start';
    for(const mode of ['once','always','tab']){
      globalThis.ozCaptureTestStage=mode+':inspect';
      const page=await inspect(${windowId});let calls=0,created;
      chrome.tabs.captureVisibleTab=async(...args)=>{
        globalThis.ozCaptureTestStage=mode+':pixels';
        const result=await original(...args);calls++;
        globalThis.ozCaptureTestStage=mode+':mutation';
        if(mode==='tab')created=await chrome.tabs.create({url:page.url,active:true,windowId:${windowId}});
        else if(mode==='always'||calls===1)await chrome.scripting.executeScript({target:{tabId:page.tabId},func:async()=>{window.scrollBy(0,20);await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);}});
        return result;
      };
      globalThis.ozCaptureTestStage=mode+':collect';
      try{const seen=await collectScreenObservation(${windowId},page,'heading',{fullPage:false});outcomes.push({mode,calls,scroll:seen.viewport.scroll_y});}
      catch(error){outcomes.push({mode,calls,error:error.message,code:error.code});}
      finally{chrome.tabs.captureVisibleTab=original;if(created){await chrome.tabs.remove(created.id);await chrome.tabs.update(page.tabId,{active:true});}}
    }
    return outcomes;
  })()`).catch(async error=>{throw new Error(error.message+' stage='+await browser.evaluate(browser.workerSession,'globalThis.ozCaptureTestStage'));});
  assert.equal(outcomes[0].calls,2);
  assert.ok(outcomes[0].scroll>0,JSON.stringify(outcomes));
  assert.equal(outcomes[1].code,'VIEW_UNSTABLE');
  assert.equal(outcomes[1].calls,2);
  assert.match(outcomes[2].error,/tab changed/i);
 }finally{await browser.close();}
});


test('worker rejects screenshots whose pixels cannot be aligned with the reported viewport',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);
  await browser.send('Emulation.setDeviceMetricsOverride',{width:1700,height:1100,deviceScaleFactor:1,mobile:false},browser.siteSession);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{try{const page=await inspect(${windowId});await collectScreenObservation(${windowId},page,'heading',{fullPage:false});return {accepted:true};}catch(error){return {code:error.code};}})()`);
  assert.equal(result.code,'IMAGE_COORDINATE_MISMATCH');
 }finally{await browser.close();}
});

test('native panel transport captures once and binds multiple exact targets through the real worker',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  const windowId=await grant(browser);
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main><h1>Visible heading</h1><p>Visible sentence</p></main>'`);
  const panelTarget=(await browser.targets()).find(target=>target.url===`chrome-extension://${browser.extensionId}/panel.html`);
  const panel=await browser.attach(panelTarget.targetId);
  const result=await browser.evaluate(panel,`(async()=>{
    const page=await chrome.runtime.sendMessage({type:'inspect',windowId:${windowId}});
    const seen=await chrome.runtime.sendMessage({type:'inspection_screen',windowId:${windowId},page,query:'Make the heading and sentence larger'});
    if(seen.error)throw new Error(seen.error);
    const targetIds=seen.screen_observation.elements.filter(e=>e.kind==='heading'||e.kind==='text').map(e=>e.element_id);
    const detail=await chrome.runtime.sendMessage({type:'inspection_screen_targets',windowId:${windowId},page,
      pageVersion:seen.overview.page_version,viewId:seen.screen_observation.view_id,targetIds});
    if(detail.error)throw new Error(detail.error);
    return {overview:seen.overview,targets:detail.binding.targets,results:detail.evidence.results};
  })()`);
  assert.equal(result.overview.regions.length,0);
  assert.equal(result.overview.stylesheets.length,0);
  assert.equal(result.targets.length,2);
  const combined=result.results.find(r=>r.request.operation==='resolve_target'&&r.request.selector.includes(', '));
  assert.deepEqual(new Set(combined.evidence.element_ids),new Set(result.targets.map(t=>t.element_id)));
 }finally{await browser.close();}
});

// The user allows appearance damage by default; only identity/semantic failures restore the preview.
test('ordinary text apply keeps layout damage, reports unconfirmed size and preserves Undo and target guards',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture load');
  for(const file of ['dom-map.js','visible-map.js','css-map.js','capture.js','executor.js','text-scale.js'])
    await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
  const results=await browser.evaluate(browser.siteSession,`(async()=>{
    document.documentElement.dir='ltr';const results=[];
    for(const problem of ['clipping','occlusion','overflow','protected','size','reposition','replace','semantics']){
      document.head.querySelectorAll('style,link').forEach(el=>el.remove());document.body.style.cssText='margin:0;font:16px Arial';
      document.body.innerHTML='<main><div id="box" style="height:30px;overflow:hidden;width:150px"><p id="target" style="font-size:16px;margin:0">Selected words</p></div><div id="other" style="height:150px">Neighbor below clipping boundary</div><button id="control">Original action</button></main>';
      const seen=ozPageCapture.observeScreen('Selected words'),item=seen.elements.find(e=>e.label==='Selected words'&&e.kind==='text');
      const detail=await ozPageCapture.observeScreenTargets(seen.view_id,[item.element_id]);
      const command={url:location.href,pageVersion:seen.page_version,version:problem,required_selectors:[],requestId:problem,
        screenBinding:detail.binding,text_scale:{selector:detail.binding.targets[0].selector,element_ids:[item.element_id],factor:2,wrap:false}};
      const el=document.querySelector('#target'),style=el.getAttribute('style'),nativeProperty=el.style.setProperty.bind(el.style);
      if(problem==='reposition')el.style.marginLeft='10px';
      if(problem==='replace')el.replaceWith(el.cloneNode(true));
      if(['size','semantics'].includes(problem))el.style.setProperty=function(name,value,priority){
        nativeProperty(name,value,priority);
        if(name==='font-size'){
          if(problem==='size')nativeProperty(name,'48px','important');
          else el.setAttribute('role','button'); // The selected text's meaning remains a hard guard.
        }
      };
      const first=await ozTextScale.apply(command);
      if(problem==='occlusion'){const cover=document.createElement('div');cover.style.cssText='position:absolute;left:0;top:0;width:150px;height:30px;background:white;z-index:100';document.body.append(cover);}
      if(problem==='overflow')document.querySelector('#other').style.width=(innerWidth+200)+'px';
      if(problem==='protected')document.querySelector('#other').style.fontSize='40px';
      const polled=ozTextScale.status();await new Promise(resolve=>setTimeout(resolve,20));
      const repeated=await ozTextScale.apply(command),size=parseFloat(getComputedStyle(document.querySelector('#target')).fontSize);
      const undo=await ozTextScale.undo(),restored=parseFloat(getComputedStyle(document.querySelector('#target')).fontSize);
      results.push({problem,first,polled,repeated,size,undo,restored,exactStyle:el.getAttribute('style')===style});
    }return results;
  })()`);
  for(const item of results){
    if(['replace','semantics'].includes(item.problem)){
      assert.ok(item.first.error,item.problem);assert.equal(item.first.version,null,item.problem);assert.equal(item.size,16,item.problem);
    }else{
      assert.equal(item.first.receipt.outcome,'accepted_with_warnings',item.problem);
      assert.equal(item.repeated.receipt.outcome,'accepted_with_warnings',item.problem);
      assert.equal(item.repeated.verified,undefined,item.problem);
      assert.equal(item.size,item.problem==='size'?48:32,item.problem);
      assert.equal(item.repeated.receipt.actual.factor,item.problem==='size'?null:2,item.problem);
      const warning={clipping:'clipping',occlusion:'occlusion',overflow:'horizontal_scroll',protected:'protected_content',size:'font_size',reposition:'clipping'}[item.problem];
      assert.ok(item.repeated.receipt.warnings.includes(warning),JSON.stringify(item));
      assert.ok(!item.repeated.receipt.checked.includes(warning),item.problem);
      if(item.problem==='clipping')assert.ok(!item.first.receipt.warnings.includes('occlusion'),'Clipped-away glyphs are not painted over neighbors');
    }
    assert.equal(item.restored,16,item.problem);assert.equal(item.undo.receipt.restoration,'restored',item.problem);
    if(item.problem!=='reposition')assert.equal(item.exactStyle,true,item.problem);
  }
 }finally{await browser.close();}
});
