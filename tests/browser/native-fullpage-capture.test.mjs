// Native full-page map, scrolled image geometry and privacy regressions after manual demonstration.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

async function load(browser){
 await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture load');
 for(const file of ['dom-map.js','visible-map.js'])await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
}

test('uncertain and hidden shadow paint retains known masks without blanking the document',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const result=await browser.evaluate(browser.siteSession,`(()=>{
   document.head.querySelectorAll('style,link').forEach(node=>node.remove());document.body.style.cssText='margin:0';
   document.body.innerHTML='<main><h1>Public article</h1><div id="host" style="filter:blur(1px)"></div><section style="margin-top:1300px"><input value="PRIVATE_FIELD"><iframe srcdoc="PRIVATE_FRAME"></iframe><p>Public ending</p></section></main>';
   const shadow=document.querySelector('#host').attachShadow({mode:'open'});shadow.innerHTML='<style>.hidden{display:none}.private::after{content:"Hidden shadow words"}</style><span class="private">Widget</span><div class="hidden"><span class="private"></span></div>';
   const index=ozDomMap.buildDomMap(document),map=ozVisibleMap.buildVisibleMap(document,index),seen=map.observeVisible('article',{fullPage:true});
   const box=document.querySelector('input').getBoundingClientRect();
   return {bounds:seen.document_bounds,masks:seen.redactions,privateRect:{x:box.x,y:box.y,width:box.width,height:box.height},hasPrivateText:JSON.stringify(seen).includes('PRIVATE_')};
  })()`);
  assert.equal(result.hasPrivateText,false);assert.ok(result.masks.length>=3);
  assert.ok(result.masks.some(mask=>mask.y<=result.privateRect.y&&mask.y+mask.height>=result.privateRect.y+result.privateRect.height));
  assert.ok(!result.masks.some(mask=>mask.width>=result.bounds.width&&mask.height>=result.bounds.height));
 }finally{await browser.close();}
});

test('scrolled native overview and detail images preserve coordinates and redact pixels below the fold',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture load');
  const tab=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url.includes('text-scale-home'));
  await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
  const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
  await browser.evaluate(browser.siteSession,`(()=>{
   document.documentElement.dir='ltr';document.head.querySelectorAll('style,link').forEach(node=>node.remove());document.body.style.cssText='margin:0;font:20px Arial';
   document.body.innerHTML='<main style="height:3000px"><h1>Whole article</h1><div style="position:absolute;left:20px;top:1000px;width:150px;height:100px;background:rgb(0,0,255)"></div><input value="PRIVATE_FIELD" style="position:absolute;left:20px;top:1400px;width:200px;height:60px"><iframe srcdoc="PRIVATE_FRAME" style="position:absolute;left:20px;top:1800px;width:200px;height:100px"></iframe><h2 style="position:absolute;top:2600px">Last heading</h2></main>';scrollTo(0,400);
  })()`);
  await browser.evaluate(browser.siteSession,'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
   const page=await inspect(${windowId}),seen=await collectScreenObservation(${windowId},page,'whole article');
   const detail=await collectScreenDetails(${windowId},page,seen.page_version,seen.view_id,{x:0,y:1300,width:500,height:700});
   const pixel=async(image,x,y)=>{const bitmap=await createImageBitmap(await(await fetch('data:image/png;base64,'+image.data)).blob());const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return [...ctx.getImageData(Math.floor((x-image.bounds.x)*image.scale_x),Math.floor((y-image.bounds.y)*image.scale_y),1,1).data];};
   const [current]=await chrome.scripting.executeScript({target:{tabId:page.tabId},world:'ISOLATED',func:()=>({x:scrollX,y:scrollY,w:innerWidth,h:innerHeight})});
   return {viewport:seen.viewport,image:{width:seen.image.width,height:seen.image.height,bounds:seen.image.bounds},page:seen.page_image&&{width:seen.page_image.width,height:seen.page_image.height,bounds:seen.page_image.bounds},field:await pixel(seen.page_image,70,1430),frame:await pixel(seen.page_image,70,1830),public:await pixel(seen.page_image,70,1030),detail:await pixel(detail,70,1430),current:current.result,hasPrivateText:JSON.stringify(seen.elements).includes('PRIVATE_')};
  })()`);
  assert.ok(result.page);assert.ok(result.page.height<=4001);assert.equal(result.current.y,400);
  assert.equal(result.viewport.height,result.current.h);assert.equal(result.image.bounds.y,400);
  assert.equal(result.image.width,result.viewport.visual_width*result.viewport.device_pixel_ratio);
  assert.deepEqual(result.field,[119,119,119,255]);assert.deepEqual(result.frame,[119,119,119,255]);assert.deepEqual(result.detail,[119,119,119,255]);
  assert.ok(result.public[0]<20&&result.public[1]<20&&result.public[2]>220,'public blue pixels remain visible through color-profile conversion');assert.equal(result.hasPrivateText,false);
 }finally{await browser.close();}
});

test('a real resize during document capture invalidates coordinates even after restoring the window',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const original=await browser.evaluate(browser.siteSession,`(()=>{
   document.body.innerHTML='<main><h1>Stable public heading</h1></main>';
   const index=ozDomMap.buildDomMap(document);globalThis.captureMap=ozVisibleMap.buildVisibleMap(document,index);
   globalThis.captureSeen=captureMap.observeVisible('heading',{fullPage:true});captureMap.beginPixelCapture(captureSeen.view_id);
   return {width:innerWidth,height:innerHeight,dpr:devicePixelRatio};
  })()`);
  await browser.send('Emulation.setDeviceMetricsOverride',{width:original.width-100,height:original.height,deviceScaleFactor:original.dpr,mobile:false},browser.siteSession);
  await browser.evaluate(browser.siteSession,'new Promise(requestAnimationFrame)');
  await browser.send('Emulation.clearDeviceMetricsOverride',{},browser.siteSession);
  const current=await browser.evaluate(browser.siteSession,'captureMap.endPixelCapture(captureSeen.view_id)');
  assert.equal(current,false,'restoring external dimensions cannot erase the real resize history');
 }finally{await browser.close();}
});

test('full-page bounds include the negative document origin of an overflowing RTL page',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await load(browser);
  const result=await browser.evaluate(browser.siteSession,`(()=>{
   document.head.querySelectorAll('style,link').forEach(node=>node.remove());document.documentElement.dir='rtl';document.body.style.cssText='margin:0';
   document.body.innerHTML='<main style="width:2400px;text-align:left"><h1>Far left document heading</h1><input aria-label="Protected field" value="PRIVATE_FIELD" style="position:absolute;left:-1000px;width:120px"></main>';
   const index=ozDomMap.buildDomMap(document),map=ozVisibleMap.buildVisibleMap(document,index),seen=map.observeVisible('Far left document heading',{fullPage:true});
   const field=document.querySelector('input').getBoundingClientRect();
   return {bounds:seen.document_bounds,width:innerWidth,field:{x:field.x+scrollX,y:field.y+scrollY,width:field.width,height:field.height},masks:seen.redactions,heading:seen.elements.find(e=>e.kind==='heading')};
  })()`);
  assert.ok(result.bounds.x<0);assert.equal(result.bounds.x+result.bounds.width,result.width);
  assert.equal(result.heading.label,'Far left document heading');
  assert.ok(result.masks.some(mask=>mask.x<=result.field.x&&mask.x+mask.width>=result.field.x+result.field.width));
 }finally{await browser.close();}
});

test('a covered original window captures CDP viewport overview and detail while native fallback stays guarded',native,async()=>{
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture load');
  const page=(await browser.targets()).find(target=>target.type==='page'&&target.url.includes('text-scale-home'));
  const original=await browser.send('Browser.getWindowForTarget',{targetId:page.targetId});
  const bounds={left:80,top:80,width:900,height:700,windowState:'normal'};
  await browser.send('Browser.setWindowBounds',{windowId:original.windowId,bounds});
  const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(window=>window.id)');
  await browser.evaluate(browser.siteSession,`(()=>{
   document.documentElement.dir='ltr';document.head.innerHTML='<style>body{margin:0;background:white;color:black;font:24px Arial}main{height:2200px}.blue{position:absolute;left:20px;top:200px;width:300px;height:200px;background:rgb(0,0,255)}input{position:absolute;left:20px;top:1800px;width:200px;height:60px}</style>';
   document.body.innerHTML='<main><h1>Covered public page</h1><div class="blue"></div><input value="PRIVATE_FIELD"></main>';scrollTo(0,100);
  })()`);
  await browser.evaluate(browser.workerSession,`inspect(${windowId}).then(page=>{globalThis.originalCoveredPage=page;})`);
  const cover=await browser.send('Target.createTarget',{url:'data:text/html,<body style="background:red">Cover window</body>',newWindow:true});
  const coverWindow=await browser.send('Browser.getWindowForTarget',{targetId:cover.targetId});
  await browser.send('Browser.setWindowBounds',{windowId:coverWindow.windowId,bounds});
  await browser.send('Target.activateTarget',{targetId:cover.targetId});
  await until(()=>browser.evaluate(browser.siteSession,'document.visibilityState === "hidden"'),'The original window must be covered');
  const result=await browser.evaluate(browser.workerSession,`(async()=>{
   const seen=await collectScreenObservation(${windowId},originalCoveredPage,'whole public page');
   const detail=await collectScreenDetails(${windowId},originalCoveredPage,seen.page_version,seen.view_id,{x:0,y:1700,width:500,height:400});
   const pixel=async(image,x,y)=>{const bitmap=await createImageBitmap(await(await fetch('data:image/png;base64,'+image.data)).blob());const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return [...ctx.getImageData(Math.floor((x-image.bounds.x)*image.scale_x),Math.floor((y-image.bounds.y)*image.scale_y),1,1).data];};
   let fallback;try{await collectScreenObservation(${windowId},originalCoveredPage,'public page',{fullPage:false});}catch(error){fallback=error.code;}
   const current=await inspect(${windowId});
   return {viewport:seen.viewport,image:{width:seen.image.width,height:seen.image.height,bounds:seen.image.bounds},overview:!!seen.page_image,public:await pixel(seen.image,70,250),field:await pixel(seen.page_image,70,1830),detail:await pixel(detail,70,1830),visibility:current.visibilityState,fallback};
  })()`);
  assert.equal(result.visibility,'hidden');assert.equal(result.fallback,'PAGE_NOT_VISIBLE');
  assert.equal(result.viewport.scroll_y,100);assert.equal(result.image.bounds.y,100);assert.equal(result.overview,true);
  assert.equal(result.image.width,result.viewport.visual_width*result.viewport.device_pixel_ratio);
  assert.equal(result.image.height,result.viewport.visual_height*result.viewport.device_pixel_ratio);
  assert.ok(result.public[0]<20&&result.public[1]<20&&result.public[2]>220);
  assert.deepEqual(result.field,[119,119,119,255]);assert.deepEqual(result.detail,[119,119,119,255]);
 }finally{await browser.close();}
});
