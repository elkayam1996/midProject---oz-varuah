// Native API boundaries can stall; a timed-out capture must not block every later request.
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
test('a stalled Chrome screenshot has a bounded deadline and releases the next queued capture',async()=>{
 const timers=[];let calls=0,now=10000,finishFirst;
 const context=vm.createContext({CAPTURE_TIMEOUT:15000,Date:{now:()=>now+=1000},
   setTimeout(fn,ms){const timer={fn,ms};timers.push(timer);return timer;},clearTimeout(){},
   chrome:{tabs:{captureVisibleTab:()=>++calls===1?new Promise(resolve=>finishFirst=resolve):Promise.resolve('second-screen')}}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 const first=vm.runInContext('captureScreenPixels(1)',context);
 const observed=first.catch(error=>error);
 await new Promise(setImmediate);
 const deadline=timers.find(timer=>timer.ms===15000);
 assert.ok(deadline,'the Chrome screenshot call needs a deadline');deadline.fn();
 const failure=await observed;assert.equal(failure.code,'SCREEN_CAPTURE_TIMEOUT');assert.match(failure.message,/screenshot/i);
 assert.equal(await vm.runInContext('captureScreenPixels(1)',context),'second-screen');
 finishFirst('obsolete-screen');await new Promise(setImmediate);
 assert.equal(await vm.runInContext('captureScreenPixels(1)',context),'second-screen');
});

test('native screenshot fallback rejects a hidden page while a visible page remains eligible',async()=>{
 let visibilityState='hidden';
 const page={tabId:7,url:'https://public.test/',documentId:'document'};
 const context=vm.createContext({activeTab:async()=>({id:7,url:page.url}),sameRoute:(a,b)=>a===b,
   inspect:async()=>({...page,visibilityState}),samePage:(a,b)=>a.documentId===b.documentId});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 context.page=page;
 await assert.rejects(vm.runInContext('checkScreenPage(1,page,{requireVisible:true})',context),error=>
   error.code==='PAGE_NOT_VISIBLE'&&/bring.*view/i.test(error.message));
 visibilityState='visible';
 assert.equal((await vm.runInContext('checkScreenPage(1,page,{requireVisible:true})',context)).documentId,'document');
});

test('dynamic capture uses current privacy masks and retries viewport movement without demanding a static map',async()=>{
 const page={tabId:7,url:'https://public.test/',documentId:'document',chromeDocumentId:'chrome-document',observationVersion:'inspection'};
 const initial={view_id:'view',page_version:'inspection',redactions:[{x:0,y:0,width:10,height:10}],elements:[{element_id:'original'}]};
 const masks=[{x:0,y:0,width:100,height:10}];
 let mappings=0,captures=0,checks=0,redacted;
 const context=vm.createContext({CAPTURE_TIMEOUT:15000,setTimeout,clearTimeout,changed:'changed',
   activeTab:async()=>({id:7,url:page.url}),sameRoute:(a,b)=>a===b,inspect:async()=>({...page,visibilityState:'visible'}),
   samePage:(a,b)=>a.documentId===b.documentId,
   chrome:{scripting:{executeScript:async({func})=>{
     const source=func.toString();
     if(source.includes('observeScreen')){mappings++;return [{documentId:page.chromeDocumentId,result:initial}];}
     assert.ok(source.includes('screenCaptureSafety'),'capture must not use strict description comparison');
     return [{documentId:page.chromeDocumentId,result:{current:++checks>1,redactions:masks}}];
   }}},page});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 context.captureScreenPixels=async()=>{captures++;return 'worker-local-pixels';};
 context.redactScreenImage=async(raw,observation)=>{assert.equal(raw,'worker-local-pixels');redacted=observation.redactions;return {redactions:redacted};};
 const result=await vm.runInContext('collectScreenObservation(1,page,"main article")',context);
 assert.equal(mappings,2);assert.equal(captures,2);
 assert.deepEqual(redacted,masks);
 assert.equal(result.elements[0].element_id,'original');
 assert.equal(result.image.redactions,masks);
});

/** Model an original active tab covered by another OS window after its screenshot was captured. */
function coveredDocument(){
 const page={tabId:7,url:'https://public.test/',documentId:'document',chromeDocumentId:'chrome-document',observationVersion:'inspection'};
 const state={page:{...page,visibilityState:'hidden'},tab:{id:7,url:page.url},injections:0,items:[{element_id:'a',vertical:'top',horizontal:'left'}],args:[]};
 const context=vm.createContext({page,CAPTURE_TIMEOUT:15000,setTimeout,clearTimeout,changed:'changed',inspectionReplaced:'inspection replaced',
   activeTab:async()=>state.tab,sameRoute:(a,b)=>a===b,inspect:async()=>state.page,samePage:(a,b)=>a.documentId===b.documentId,
   chrome:{scripting:{executeScript:async({func,args})=>{
     state.injections++;state.args.push(args);state.afterInjection?.();
     return [{documentId:state.injectionDocumentId??page.chromeDocumentId,
       result:func.toString().includes('checkScreenView')?state.items:state.bindingResult??{binding:{binding_id:'original'}}}];
   }}}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 const bind=()=>vm.runInContext("collectScreenTargets(1,page,'inspection','view',['target'])",context);
 const lines=[{part:'main',intro:'Main:',items:[{element_id:'a',name:'“A”'}]}];
 context.lines=lines;
 const describe=()=>vm.runInContext("checkScreenDescription(1,page,'inspection','view',lines)",context);
 return {state,context,bind,describe};
}

test('covered original documents can bind targets and check descriptions without capturing new pixels',async()=>{
 const {state,context,bind,describe}=coveredDocument();
 assert.equal((await bind()).binding.binding_id,'original');
 assert.equal(JSON.stringify((await describe()).items),JSON.stringify(state.items));
 assert.equal(state.injections,2);
 assert.equal(JSON.stringify(state.args[1]),JSON.stringify(['view',context.lines]),'the described lines go to the page unchanged');
 await assert.rejects(vm.runInContext("collectScreenObservation(1,page,'describe')",context),error=>error.code==='PAGE_NOT_VISIBLE');
 assert.equal(state.injections,2,'hidden native fallback must stop before mapping or screenshot calls');
});

test('covered DOM checks still reject changed tab route document and inspection identities',async()=>{
 for(const change of ['tab','route','document','inspection']){
   const {state,bind,describe}=coveredDocument();
   if(change==='tab')state.tab.id=8;
   if(change==='route')state.tab.url='https://public.test/other';
   if(change==='document')state.page.documentId='replacement';
   if(change==='inspection')state.page.observationVersion='new-inspection';
   await assert.rejects(bind(),/changed|inspection replaced/,change);
   await assert.rejects(describe(),/changed|inspection replaced/,change);
   assert.equal(state.injections,0);
 }
});

test('covered DOM checks retain target refusals and recheck identities after injection',async()=>{
 let fixture=coveredDocument();fixture.state.bindingResult={error:'The selected original target changed.'};
 await assert.rejects(fixture.bind(),/selected original target changed/);
 fixture.state.items=null;assert.equal((await fixture.describe()).items,null);
 fixture=coveredDocument();fixture.state.injectionDocumentId='replacement-document';
 await assert.rejects(fixture.bind(),/inspection replaced/);assert.equal((await fixture.describe()).items,null);
 fixture=coveredDocument();fixture.state.afterInjection=()=>{fixture.state.page.observationVersion='new-inspection';};
 await assert.rejects(fixture.bind(),/inspection replaced/);
});

/** Exercise debugger lifetimes without granting a real tab or exposing image bytes. */
function debuggerFixture(overrides={}){
 const calls=[],timers=[];
 const context=vm.createContext({CAPTURE_TIMEOUT:15000,AbortController,
  setTimeout(fn,ms){const timer={fn,ms};timers.push(timer);if(ms===250)queueMicrotask(fn);return timer;},clearTimeout(){},
  chrome:{debugger:{attach:async()=>{calls.push('attach');},detach:async()=>{calls.push('detach');},
   sendCommand:async(_,method,params)=>{calls.push({method,params});return method==='Page.getLayoutMetrics'
    ?{cssContentSize:{x:0,y:0,width:1200,height:5000}}:{data:'local-only'};},...overrides},
   scripting:{executeScript:async()=>[{documentId:'chrome-doc',result:true}]}},
  page:{tabId:42,chromeDocumentId:'chrome-doc'},observation:{view_id:'view',viewport:{device_pixel_ratio:2},document_bounds:{x:0,y:0,width:1200,height:5000}}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 return {context,calls,timers,capture:()=>vm.runInContext('captureDocumentPixels(page,observation)',context)};
}

test('document screenshot uses document clips and a bounded physical scale then always detaches',async()=>{
 const fixture=debuggerFixture();const result=await fixture.capture();
 assert.equal(result.bounds.height,5000);
 const shot=fixture.calls.find(call=>call.method==='Page.captureScreenshot');
 assert.equal(shot.params.captureBeyondViewport,true);assert.equal(shot.params.clip.scale,0.4);
 assert.equal(shot.params.clip.height,5000);assert.equal(fixture.calls.at(-1),'detach');
 for(const method of ['Page.getLayoutMetrics','Page.captureScreenshot']){
  let detached=0;
  const failing=debuggerFixture({detach:async()=>{detached++;},sendCommand:async(_,name)=>{
   if(name===method)throw new Error('native failure');return {cssContentSize:{x:0,y:0,width:1200,height:5000}};
  }});
  await assert.rejects(failing.capture(),/native failure/);assert.equal(detached,1,method);
 }
});

test('a timed-out debugger attachment is quarantined and detached on late success',async()=>{
 let finish,attaches=0,detaches=0;
 const fixture=debuggerFixture({attach:()=>{attaches++;return new Promise(resolve=>finish=resolve);},detach:async()=>{detaches++;}});
 const pending=fixture.capture().catch(error=>error);await new Promise(setImmediate);
 fixture.timers.find(timer=>timer.ms===15000).fn();
 assert.equal((await pending).code,'SCREEN_CAPTURE_TIMEOUT');
 await assert.rejects(fixture.capture(),/unavailable/);assert.equal(attaches,1);
 finish();await new Promise(setImmediate);assert.equal(detaches,1);
 fixture.context.chrome.debugger.attach=async()=>{attaches++;};await fixture.capture();
 assert.equal(attaches,2);assert.equal(detaches,2);
});

test('cancellation detaches an active document capture and never returns late pixels',async()=>{
 let finish,detaches=0;
 const fixture=debuggerFixture({detach:async()=>{detaches++;},sendCommand:async(_,method)=>method==='Page.getLayoutMetrics'
  ?{cssContentSize:{x:0,y:0,width:1200,height:5000}}:new Promise(resolve=>finish=resolve)});
 const promise=vm.runInContext('globalThis.controller=new AbortController();captureDocumentPixels(page,observation,observation.document_bounds,{signal:controller.signal})',fixture.context).catch(error=>error);
 await new Promise(setImmediate);fixture.context.controller.abort();
 assert.equal((await promise).code,'SCREEN_CAPTURE_CANCELLED');assert.equal(detaches,1);
 finish({data:'obsolete'});await new Promise(setImmediate);assert.equal(detaches,1);
});

test('image redaction translates layout viewport rectangles into document clip pixels',async()=>{
 const fills=[];
 const context=vm.createContext({fetch:async()=>({blob:async()=>({})}),createImageBitmap:async()=>({width:500,height:1500,close(){}}),
  OffscreenCanvas:class{getContext(){return {drawImage(){},set fillStyle(_){},fillRect(...args){fills.push(args);}};}async convertToBlob(){return {size:1,arrayBuffer:async()=>new Uint8Array([1]).buffer};}},btoa:()=>'',Uint8Array,
  observation:{viewport:{scroll_x:0,scroll_y:700,device_pixel_ratio:1,visual_scale:1},redactions:[{x:20,y:800,width:100,height:30}]},
  bounds:{x:0,y:0,width:1000,height:3000}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 const image=await vm.runInContext('redactScreenImage("ephemeral",observation,bounds)',context);
 assert.deepEqual(fills,[[9,749,52,17]]);assert.equal(image.scale_y,0.5);assert.equal(image.bounds.height,3000);
});

test('unavailable document capture returns a fresh viewport with an explicit visual coverage gap',async()=>{
 const page={tabId:7,url:'https://public.test/',documentId:'document',chromeDocumentId:'chrome-doc',observationVersion:'inspection'};
 const observation={view_id:'view',page_version:'inspection',viewport:{scroll_x:0,scroll_y:700},document_bounds:{x:0,y:0,width:1000,height:3000},redactions:[],coverage:{complete:true,gaps:[]},elements:[]};
 const context=vm.createContext({page,CAPTURE_TIMEOUT:15000,setTimeout,clearTimeout,
  activeTab:async()=>({id:7,url:page.url}),sameRoute:(a,b)=>a===b,inspect:async()=>({...page,visibilityState:'visible'}),samePage:()=>true,
  chrome:{debugger:{attach:async()=>{throw new Error('another debugger');}},scripting:{executeScript:async({func})=>[{documentId:'chrome-doc',result:func.toString().includes('observeScreen')?observation:{current:true,redactions:[]}}]}}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 context.captureScreenPixels=async()=>'viewport';context.redactScreenImage=async()=>({format:'png'});
 const seen=await vm.runInContext('collectScreenObservation(1,page,"article")',context);
 assert.equal(seen.image.format,'png');assert.equal(seen.page_image,undefined);assert.equal(seen.coverage.complete,false);
 assert.match(seen.coverage.gaps[0].reason,/only the current viewport image/);assert.equal(seen.coverage.gaps[0].rect.y,-700);
});

/** A native-tab screenshot that never settles must not be needed when a CDP viewport exists. */
function batchFixture(overviewStalls=false,visibilityState='visible'){
 const calls=[];let nativeCalls=0;
 const page={tabId:7,url:'https://public.test/',documentId:'document',chromeDocumentId:'chrome-doc',observationVersion:'inspection'};
 const state={visibilityState,documentId:page.documentId,current:true};
 const observation={view_id:'view',page_version:'inspection',viewport:{scroll_x:0,scroll_y:200,device_pixel_ratio:2},document_bounds:{x:0,y:0,width:1000,height:3000},redactions:[],coverage:{complete:true,gaps:[]},elements:[]};
 const context=vm.createContext({page,CAPTURE_TIMEOUT:30,setTimeout:(fn,ms)=>setTimeout(fn,ms===250?0:ms),clearTimeout,
  activeTab:async()=>({id:7,url:page.url}),sameRoute:(a,b)=>a===b,inspect:async()=>({...page,...state}),samePage:(a,b)=>a.documentId===b.documentId,
  chrome:{tabs:{captureVisibleTab:()=>{nativeCalls++;return new Promise(()=>{});}},debugger:{
   attach:async()=>{calls.push('attach');},detach:async()=>{calls.push('detach');},
   sendCommand:async(_,method,params)=>{
    if(method==='Page.getLayoutMetrics')return {cssContentSize:{x:0,y:0,width:1000,height:3000}};
    calls.push(params.captureBeyondViewport?'overview':'viewport');state.onPixels?.();
    if(params.captureBeyondViewport&&overviewStalls)return new Promise(()=>{});
    return {data:params.captureBeyondViewport?'overview-pixels':'viewport-pixels'};
   }},scripting:{executeScript:async({func})=>{
    const source=func.toString();
    if(source.includes('observeScreen(')){calls.push('map');return [{documentId:'chrome-doc',result:observation}];}
    return [{documentId:'chrome-doc',result:source.includes('screenCaptureSafety')?{current:state.current,redactions:[]}:true}];
   }}}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 context.redactScreenImage=async raw=>({format:'png',source:raw});
 return {context,state,calls,nativeCalls:()=>nativeCalls,capture:()=>vm.runInContext('collectScreenObservation(1,page,"article")',context)};
}

test('one debugger session maps after attachment and supplies both images without native-tab capture',async()=>{
 const fixture=batchFixture(),seen=await fixture.capture();
 assert.deepEqual(fixture.calls,['attach','map','viewport','overview','detach']);
 assert.equal(fixture.nativeCalls(),0);assert.match(seen.image.source,/viewport-pixels$/);assert.match(seen.page_image.source,/overview-pixels$/);
});

test('an overview timeout preserves the readable CDP viewport instead of calling a stalled native fallback',async()=>{
 const fixture=batchFixture(true),seen=await fixture.capture();
 assert.deepEqual(fixture.calls,['attach','map','viewport','overview','detach']);
 assert.equal(fixture.nativeCalls(),0);assert.match(seen.image.source,/viewport-pixels$/);
 assert.equal(seen.page_image,undefined);assert.equal(seen.coverage.complete,false);
 assert.match(seen.coverage.gaps[0].reason,/only the current viewport image/);
});

test('covered original documents capture both CDP images while hidden native fallback is rejected',async()=>{
 const fixture=batchFixture(false,'hidden'),seen=await fixture.capture();
 assert.match(seen.image.source,/viewport-pixels$/);assert.match(seen.page_image.source,/overview-pixels$/);
 assert.equal(fixture.nativeCalls(),0);
 fixture.context.chrome.debugger.attach=async()=>{throw new Error('another debugger');};
 await assert.rejects(fixture.capture(),error=>error.code==='PAGE_NOT_VISIBLE');
 assert.equal(fixture.nativeCalls(),0,'a failed CDP attempt cannot enter a hidden native fallback');
});

test('covered CDP capture still rejects viewport movement and navigation',async()=>{
 const moved=batchFixture(false,'hidden');moved.state.current=false;
 await assert.rejects(vm.runInContext('captureScreenBatch(1,page,"article")',moved.context),error=>error.code==='VIEW_UNSTABLE');
 assert.equal(moved.calls.filter(call=>call==='map').length,2);
 const navigated=batchFixture(false,'hidden');navigated.state.onPixels=()=>{navigated.state.documentId='replacement';};
 navigated.context.changed='page changed';
 await assert.rejects(navigated.capture(),/page changed/);assert.equal(navigated.nativeCalls(),0);
});

test('viewport settling uses timers when animation frames are paused and cancels pending frames',async()=>{
 let now=0,nextFrame=0;const frames=new Set(),timers=new Set();
 const context=vm.createContext({document:{contentType:'text/html'},innerWidth:800,innerHeight:600,scrollX:0,scrollY:0,visualViewport:{width:800,height:600},performance:{now:()=>now},
  requestAnimationFrame:()=>{frames.add(++nextFrame);return nextFrame;},cancelAnimationFrame:id=>frames.delete(id),
  setTimeout(fn,ms){const timer={};timers.add(timer);queueMicrotask(()=>{if(timers.has(timer)){now+=ms;fn();}});return timer;},clearTimeout:timer=>timers.delete(timer),
  ozCssMap:{buildCssMap:()=>({})},ozDomMap:{buildDomMap:()=>({current:()=>({}),observe:()=>({page_version:'inspection'})})}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/capture.js'),'utf8'),context);
 await vm.runInContext('ozPageCapture.waitForScreenViewport()',context);
 assert.equal(now,150);assert.equal(frames.size,0);assert.equal(timers.size,0);
});

test('readable document details use the larger edge while respecting the eight-million-pixel budget',async()=>{
 const fixture=debuggerFixture();
 await vm.runInContext('captureDocumentPixels(page,observation,observation.document_bounds,{detail:true})',fixture.context);
 const clip=fixture.calls.find(call=>call.method==='Page.captureScreenshot').params.clip;
 const physicalWidth=clip.width*2*clip.scale,physicalHeight=clip.height*2*clip.scale;
 assert.ok(physicalHeight<=6000);assert.ok(physicalWidth*physicalHeight<=8_000_001);
 assert.ok(physicalHeight>4000,'detail evidence remains larger than the overview when the pixel budget allows');
 assert.equal(clip.width,1200);assert.equal(clip.height,5000);
});

test('oversized PNGs scale the whole image and repaint masks with unchanged document bounds',async()=>{
 const canvases=[];let closed=false;
 const context=vm.createContext({fetch:async()=>({blob:async()=>({})}),createImageBitmap:async()=>({width:10000,height:5000,close(){closed=true;}}),
  OffscreenCanvas:class{
   constructor(width,height){this.width=width;this.height=height;this.fills=[];this.draws=[];canvases.push(this);}
   getContext(){return {drawImage:(_,...args)=>this.draws.push(args),fillRect:(...args)=>this.fills.push(args)};}
   async convertToBlob(){return {size:canvases.length===1?8_000_000:2_000_000,arrayBuffer:async()=>new Uint8Array([1]).buffer};}
  },btoa:()=>'',Uint8Array,
  observation:{viewport:{scroll_x:0,scroll_y:700,device_pixel_ratio:2,visual_scale:1},redactions:[{x:900,y:300,width:120,height:40}]},
  bounds:{x:0,y:0,width:10000,height:5000}});
 vm.runInContext(readFileSync(resolve(__dirname,'../../extension/screen-capture.js'),'utf8'),context);
 const image=await vm.runInContext('redactScreenImage("ephemeral",observation,bounds)',context);
 assert.equal(canvases.length,2);assert.equal(canvases[0].width,8000);assert.equal(canvases[0].height,4000);
 assert.ok(image.width<8000);assert.ok(image.height<4000);assert.equal(closed,true);
 assert.equal(image.bounds.width,10000);assert.equal(image.bounds.height,5000);
 assert.equal(image.scale_x,image.width/10000);assert.equal(image.scale_y,image.height/5000);
 for(const canvas of canvases){
  assert.deepEqual(canvas.draws,[[0,0,canvas.width,canvas.height]],'scaling draws the complete source with no crop rectangle');
  const [left,top,width,height]=canvas.fills[0],sx=canvas.width/10000,sy=canvas.height/5000;
  assert.ok(left<=900*sx&&left+width>=1020*sx);assert.ok(top<=1000*sy&&top+height>=1040*sy);
 }
});
