// Regression cases identified in the independent visible-page architecture review.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90000};
async function setup(){
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture load');
 const tab=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url.startsWith(browser.origin));
 await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});await delay(600);
 const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
 await browser.evaluate(browser.workerSession,`inspect(${windowId})`);
 return {browser,windowId};
}

test('privacy masks include editable and shadow paint outside host boxes and protect follow-up HTML',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  await browser.evaluate(browser.siteSession,`document.head.querySelectorAll('style,link').forEach(el=>el.remove());document.body.style.cssText='margin:20px;background:white';
    document.body.innerHTML='<main><h1>Visible target</h1><div id="edit" contenteditable style="width:30px;white-space:nowrap;color:black">PRIVATE_OVERFLOW_VALUE</div><div id="shadow" style="display:contents"></div><input value="PRIVATE_SOURCE_VALUE"></main>';
    const host=document.querySelector('#shadow'),root=host.attachShadow({mode:'closed'});root.innerHTML='<span style="position:fixed;left:420px;top:230px;color:black;background:red">PRIVATE_SHADOW_VALUE</span>';
    globalThis.privateSampleNodes=[document.querySelector('#edit').firstChild,root.querySelector('span').firstChild];`);
  const points=await browser.evaluate(browser.siteSession,`privateSampleNodes.map(node=>{const range=document.createRange();range.selectNodeContents(node);const r=range.getBoundingClientRect();return {x:r.right-8,y:r.top+r.height/2};})`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId}),seen=await collectScreenObservation(${windowId},page,'Visible target');
    const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+seen.image.data)).blob());
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
    const pixels=${JSON.stringify(points)}.map(p=>Array.from(ctx.getImageData(Math.floor(p.x*seen.image.scale_x),Math.floor(p.y*seen.image.scale_y),1,1).data));
    const target=seen.elements.find(e=>e.label==='Visible target');
    const [detail]=await chrome.scripting.executeScript({target:{tabId:page.tabId},world:'ISOLATED',args:[seen.view_id,target.element_id,seen.page_version],func:async(view,id,version)=>{
      const bound=await ozPageCapture.observeScreenTargets(view,[id]);
      return ozPageCapture.observeInspection(version,[{operation:'inspect_html',region_id:bound.binding.targets[0].owner_region_id}]);
    }});return {pixels,detail:detail.result};
  })()`);
  result.pixels.forEach(pixel=>assert.deepEqual(pixel,[119,119,119,255]));
  assert.ok(!JSON.stringify(result.detail).includes('PRIVATE_'));
 }finally{await browser.close();}
});

test('nested inline paragraphs stay discoverable and bindable without duplicate descendants',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main><p id="summary"><span>Visible nested summary</span></p><p><span>Another sentence</span></p></main>'`);
  const result=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});const [result]=await chrome.scripting.executeScript({target:{tabId:page.tabId},func:async()=>{
    const seen=ozPageCapture.observeScreen('Visible nested summary');const matches=seen.elements.filter(e=>e.label==='Visible nested summary');
    const detail=matches.length===1?await ozPageCapture.observeScreenTargets(seen.view_id,[matches[0].element_id]):null;
    return {matches,detail};}});return result.result;})()`);
  assert.equal(result.matches.length,1);assert.equal(result.detail.binding.targets[0].selector,'#summary');
 }finally{await browser.close();}
});

test('opaque click-through overlays and partially covered labels cannot certify visible targets',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  const result=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});const [result]=await chrome.scripting.executeScript({target:{tabId:page.tabId},func:()=>{
    document.body.innerHTML='<p id="target" style="position:fixed;left:20px;top:100px;margin:0">Target words behind overlay</p>';
    const r=document.querySelector('#target').getBoundingClientRect(),overlay=document.createElement('div');
    overlay.style.cssText='position:fixed;z-index:99999;pointer-events:none;background:black;left:20px;top:100px;width:30px;height:'+r.height+'px';document.body.append(overlay);
    const seen=ozPageCapture.observeScreen('Target words');const target=seen.elements.find(e=>e.label.includes('Target words'));
    return {target,complete:seen.coverage.complete};}});return result.result;})()`);
  assert.ok(['uncertain','covered'].includes(result.target?.visibility),JSON.stringify(result));
  assert.equal(result.complete,false);
 }finally{await browser.close();}
});

/** Input: a setup result and which screenshot paths scroll away and back ('both' or 'debugger').
 *  Work: hook the debugger screenshot (the product's first path) and chrome.tabs.captureVisibleTab (its fallback), count
 *  each separately, scroll 20px away and back inside every hooked capture, then collect one observation.
 *  Output: the error code or accepted observation, the capture counts and every scroll position reached. */
const scrollDuringCaptures=({windowId},paths)=>`globalThis.scrollResult=undefined;(async()=>{
  const debuggerShot=chrome.debugger.sendCommand.bind(chrome.debugger),tabShot=chrome.tabs.captureVisibleTab.bind(chrome.tabs);
  const page=await inspect(${windowId}),count={debugger:0,fallback:0},scrolled=[];
  const move=async delta=>{const [moved]=await chrome.scripting.executeScript({target:{tabId:page.tabId},args:[delta],func:async delta=>{
    scrollBy(0,delta);await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return scrollY;}});scrolled.push(moved.result);};
  chrome.debugger.sendCommand=async(target,method,params,...rest)=>{
    if(method!=='Page.captureScreenshot'||params?.captureBeyondViewport!==false)return debuggerShot(target,method,params,...rest);
    count.debugger++;await move(20);const pixels=await debuggerShot(target,method,params,...rest);await move(-20);return pixels;};
  chrome.tabs.captureVisibleTab=async(...args)=>{
    count.fallback++;if(${JSON.stringify(paths)}!=='both')return tabShot(...args);
    await move(20);const pixels=await tabShot(...args);await move(-20);return pixels;};
  try{const seen=await collectScreenObservation(${windowId},page,'heading');return {accepted:true,scrollY:seen.screen_observation?.viewport?.scroll_y??seen.viewport?.scroll_y,count,scrolled};}
  catch(error){return {code:error.code,count,scrolled};}
  finally{chrome.debugger.sendCommand=debuggerShot;chrome.tabs.captureVisibleTab=tabShot;}
})().then(result=>{globalThis.scrollResult=result;},error=>{globalThis.scrollResult={failure:String(error)};});true`;

/** Input: the browser, a fixture and the scrolling paths. Work: start the slow capture run in the worker and poll for
 *  its result, because one CDP evaluation may take at most 15 seconds. Output: the run's result. */
const runScrolling=async(browser,fixture,paths)=>{
  // The tab fallback needs a visible tab; another window must not cover it while this test runs.
  await browser.send('Page.bringToFront',{},browser.siteSession);
  await browser.evaluate(browser.workerSession,scrollDuringCaptures(fixture,paths));
  return until(()=>browser.evaluate(browser.workerSession,'globalThis.scrollResult'),'The capture run did not finish',600);
};
const tallPage='<main style="height:4000px"><h1>Original visible heading</h1></main>';

test('scroll away and return during every screenshot path invalidates equal endpoint maps',native,async()=>{
 const fixture=await setup();const {browser}=fixture;
 try{
  await browser.evaluate(browser.siteSession,`document.body.innerHTML=${JSON.stringify(tallPage)};scrollTo(0,0)`);
  const result=await runScrolling(browser,fixture,'both');
  // Two debugger attempts are both rejected, then the fallback tries twice (its own two attempts) and is rejected too.
  assert.deepEqual(result.count,{debugger:2,fallback:2},JSON.stringify(result));
  assert.deepEqual(result.scrolled,[20,0,20,0,20,0,20,0],'the page really scrolled away and back during every capture');
  assert.equal(result.code,'VIEW_UNSTABLE',JSON.stringify(result));
 }finally{await browser.close();}
});

test('scrolling only during the debugger captures is rejected twice, then an undisturbed fallback capture is accepted',native,async()=>{
 const fixture=await setup();const {browser}=fixture;
 try{
  await browser.evaluate(browser.siteSession,`document.body.innerHTML=${JSON.stringify(tallPage)};scrollTo(0,0)`);
  const result=await runScrolling(browser,fixture,'debugger');
  assert.equal(result.accepted,true,JSON.stringify(result));
  assert.deepEqual(result.count,{debugger:2,fallback:1},JSON.stringify(result));
  assert.deepEqual(result.scrolled,[20,0,20,0],'only the two debugger captures scrolled');
  assert.equal(result.scrollY,0,'the accepted observation was taken at the top');
 }finally{await browser.close();}
});

test('generic execution world keeps original nodes across isolated binding check and async entry',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/executor.js',import.meta.url),'utf8'));
  for(const mutation of ['none','replace','async_replace']){
   await browser.evaluate(browser.siteSession,`document.body.innerHTML='<h1 id="target">Original target</h1><p id="other">Other text</p>'`);
   const binding=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return (await chrome.scripting.executeScript({target:{tabId:page.tabId},func:async()=>{
     const seen=ozPageCapture.observeScreen('Original target');return (await ozPageCapture.observeScreenTargets(seen.view_id,[seen.elements.find(e=>e.label==='Original target').element_id])).binding;
   }}))[0].result;})()`);
   await browser.evaluate(browser.siteSession,`ozPreview.prepareBinding(${JSON.stringify(binding.binding_id)},['#target'])`);
   await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return chrome.scripting.executeScript({target:{tabId:page.tabId},args:[${JSON.stringify(binding)}],func:binding=>ozPageCapture.requireScreenBinding(binding)});})()`);
   const result=await browser.evaluate(browser.siteSession,`(async()=>{
     const replace=()=>{const node=document.querySelector('#target');node.replaceWith(node.cloneNode(true));};
     if(${JSON.stringify(mutation)}==='replace')replace();let error;
     try{await ozPreview.apply({version:'generic-'+${JSON.stringify(mutation)},url:location.href,origin:location.origin,required_selectors:['#target'],binding_id:${JSON.stringify(binding.binding_id)}},async context=>{
       await Promise.resolve();if(${JSON.stringify(mutation)}==='async_replace')replace();context.setStyle(document.querySelector('#target'),'color','red');
     });}catch(e){error=e.message;}
     const style=document.querySelector('#target').getAttribute('style');await ozPreview.undo();
     return {error,style,restored:document.querySelector('#target').getAttribute('style'),outside:document.querySelector('#other').getAttribute('style')};
   })()`);
   if(mutation==='none'){assert.equal(result.error,undefined);assert.match(result.style,/red/);}
   else{assert.match(result.error,/original target|original selected/);assert.equal(result.style,null);}
   assert.equal(result.restored,null);assert.equal(result.outside,null);
  }
 }finally{await browser.close();}
});

test('viewport overflow propagation does not hide visible text after document scrolling',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  for(const overflowOwner of ['body','html']){
   await browser.evaluate(browser.siteSession,`document.head.querySelectorAll('style,link').forEach(el=>el.remove());
     document.documentElement.style.cssText='height:100%;overflow:visible';document.body.style.cssText='height:100%;margin:0;overflow:visible';
     document.querySelector(${JSON.stringify(overflowOwner)}).style.overflowX='hidden';
     document.body.innerHTML='<main style="padding-top:750px;height:2500px"><h1 id="target" style="margin:0">Visible after scrolling</h1><div style="height:20px;overflow:hidden"><p style="margin-top:40px">Actually clipped text</p></div></main>';scrollTo(0,400);`);
   await delay(100);
   const actual=await browser.evaluate(browser.siteSession,`(()=>{const el=document.querySelector('#target'),r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight,hit:document.elementFromPoint(r.x+10,r.y+r.height/2)?.id};})()`);
   assert.equal(actual.hit,'target');assert.ok(actual.top>0&&actual.bottom<actual.height);
   const seen=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return (await chrome.scripting.executeScript({target:{tabId:page.tabId},func:()=>ozPageCapture.observeScreen('Visible after scrolling')}))[0].result;})()`);
   assert.equal(seen.elements.find(e=>e.label==='Visible after scrolling')?.visibility,'visible',overflowOwner);
   assert.ok(!seen.elements.some(e=>e.label.includes('Actually clipped text')));
  }
 }finally{await browser.close();}
});

test('visible card sentences remain distinct beneath empty transparent hit areas',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  await browser.evaluate(browser.siteSession,`document.head.querySelectorAll('style,link').forEach(el=>el.remove());
    document.body.innerHTML='<main><ul><li style="position:relative;display:flex;width:500px;height:250px"><a href="#story" aria-label="Story link" style="position:absolute;inset:0;z-index:3"></a><div><h3>Story headline</h3><span style="display:block"><div><div id="sentence">A visible sentence below the headline.</div></div></span></div></li></ul></main>'`);
  const read=()=>browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return (await chrome.scripting.executeScript({target:{tabId:page.tabId},func:async()=>{
    const seen=ozPageCapture.observeScreen('sentence below the headline');const sentence=seen.elements.find(e=>e.label==='A visible sentence below the headline.');
    let detail;try{detail=sentence&&await ozPageCapture.observeScreenTargets(seen.view_id,[sentence.element_id]);}catch{}
    return {sentence,binding:detail?.binding};
  }}))[0].result;})()`);
  const clear=await read();assert.equal(clear.sentence?.visibility,'visible');assert.equal(clear.binding?.targets[0].selector,'#sentence');
  await browser.evaluate(browser.siteSession,`document.querySelector('a').style.background='white'`);
  const opaque=await read();assert.ok(!['visible','partial'].includes(opaque.sentence?.visibility));assert.equal(opaque.binding,undefined);
  await browser.evaluate(browser.siteSession,`document.querySelector('a').style.background='transparent';const s=document.createElement('style');s.textContent='a::after {content:"";position:absolute;inset:0;background:black}';document.head.append(s)`);
  const pseudo=await read();assert.ok(!['visible','partial'].includes(pseudo.sentence?.visibility));assert.equal(pseudo.binding,undefined);
 }finally{await browser.close();}
});

test('a field with a suffix button remains partially visible and exactly bindable',native,async()=>{
 const {browser,windowId}=await setup();
 try{
  await browser.evaluate(browser.siteSession,`document.head.querySelectorAll('style,link').forEach(el=>el.remove());
    document.body.innerHTML='<form style="position:relative;width:260px"><input id="search" aria-label="Address search" style="width:260px;height:36px;box-sizing:border-box"><button style="position:absolute;right:0;top:0;width:100px;height:36px;background:white">Locate</button></form>'`);
  const read=()=>browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return (await chrome.scripting.executeScript({target:{tabId:page.tabId},func:async()=>{
    const seen=ozPageCapture.observeScreen('Address search'),field=seen.elements.find(e=>e.label==='Address search');let detail;
    try{detail=await ozPageCapture.observeScreenTargets(seen.view_id,[field.element_id]);}catch{}
    return {field,binding:detail?.binding};
  }}))[0].result;})()`);
  const partial=await read();assert.equal(partial.field?.visibility,'partial');assert.equal(partial.binding?.targets[0].selector,'#search');
  await browser.evaluate(browser.siteSession,`document.querySelector('button').style.width='260px'`);
  const covered=await read();assert.ok(['covered','uncertain'].includes(covered.field?.visibility));assert.equal(covered.binding,undefined);
 }finally{await browser.close();}
});
