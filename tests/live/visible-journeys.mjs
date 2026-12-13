// Public acceptance through the installed native panel and actual model services.
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {openChrome,until} from '../browser/native-chrome.mjs';
import {auditDescription,auditRestoration} from './journey-audit.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const out=process.env.OZ_LIVE_OUTPUT||'/tmp/oz-visible-journeys',round=process.env.OZ_LIVE_ROUND||'development';
await mkdir(out,{recursive:true});
const fingerprint=createHash('sha256');
for(const folder of ['extension','services'])for(const file of (await readdir(`${root}/${folder}`,{recursive:true})).sort()){
 if(!/\.(js|html|css|json|py)$/.test(file)||file.includes('__pycache__'))continue;
 fingerprint.update(`${folder}/${file}\0`);fingerprint.update(await readFile(`${root}/${folder}/${file}`));
}
const source_sha256=fingerprint.digest('hex');
const cases={
 wai:{type:'focus',url:'https://www.w3.org/WAI/',match:'Test & Evaluate',request:'Move focus to the link for testing and evaluating accessibility.'},
 moma:{type:'text',url:'https://www.moma.org/',selector:'main h1',match:'Welcome',scroll:true,request:'Make just the Welcome to MoMA heading twice as large.'},
 momaCovered:{type:'text',url:'https://www.moma.org/',selector:'main h1',match:'Welcome',scroll:true,width:800,request:'Make just the Welcome to MoMA heading twice as large.'},
 momaDelayed:{type:'text',url:'https://www.moma.org/',selector:'main h1',match:'Welcome',scroll:true,delayed:true,request:'Make just the Welcome to MoMA heading 1.5 times as large.'},
 osm:{type:'focus',url:'https://www.openstreetmap.org/',selector:'input#query',request:'Move focus to the visible address search field.'},
 osmNarrow:{type:'focus',url:'https://www.openstreetmap.org/',selector:'input#query',width:760,request:'Move focus to the visible address search field.'},
 mta:{type:'focus',url:'https://www.mta.info/',match:'Check elevator and escalator status',area:'Quick links',scroll:true,request:'Move focus to the link in Quick links for checking elevator outages.'},
 ikea:{type:'focus',url:'https://www.ikea.com/us/en/',selector:'input#ikea-search-input',request:'Move focus to the visible product search field. I will type what to buy myself.'},
 govuk:{type:'focus',url:'https://www.gov.uk/search/all?keywords=passport',selector:'input[name="keywords"]',request:'Move focus to the visible search field containing the passport search.'},
 mdn:{type:'text',url:'https://developer.mozilla.org/en-US/docs/Web/CSS/display',selector:'main h1',request:'Make only the display page heading 1.5 times larger.'},
 wikipedia:{type:'text',url:'https://en.wikipedia.org/wiki/Accessibility',selector:'h1#firstHeading',request:'Make just the Accessibility article heading 1.5 times larger.'},
 openlibrary:{type:'focus',url:'https://openlibrary.org/',selector:'input[name="q"]',request:'Move focus to the visible book search field.'},
 ap:{type:'description',url:'https://apnews.com/',request:'Describe the visible headings and controls and their positions on this screen.'},
 ynet:{type:'text',url:'https://www.ynet.co.il/home/0,7340,L-8,00.html',selector:'h1',scroll:true,zoom:1.25,request:'הגדל רק את הכותרת הראשית שרואים במסך פי 1.5. השאר את יתר הטקסט ללא שינוי.'},
 guardianWide:{type:'text',url:'https://www.theguardian.com/international',guardian:true,scroll:true,width:1760,request:'Make only the sentence below the first headline in the News section 1.5 times larger.'},
 guardianNarrow:{type:'text',url:'https://www.theguardian.com/international',guardian:true,scroll:true,width:800,request:'Make only the sentence below the first headline in the News section 1.5 times larger.'},
 desmos:{type:'unsupported',url:'https://www.desmos.com/calculator',request:'Make only the number labels drawn on the graph axes twice as large.'},
 chart:{type:'description',url:'https://ourworldindata.org/grapher/life-expectancy',request:'Describe what is visible in this chart screen and which parts you cannot inspect.'},
};
const call=(fn,...args)=>`(${fn})(${args.map(value=>JSON.stringify(value)).join(',')})`;
const consentProbed=new Set();
const consentAccepted=new WeakSet();

/** User-authorized setup: accept cookie consent once in each fresh test profile, including CMP frames. */
async function acceptCookieConsent(browser,log){
 if(consentAccepted.has(browser))return;
 const surfaces=[{session:browser.siteSession}];
 for(const target of (await browser.targets()).filter(t=>t.type==='iframe'&&/privacy|consent|cookie|cmp|sourcepoint/i.test(t.url))){
   const session=await browser.attach(target.targetId).catch(()=>null);
   if(session)surfaces.push({session}); // Consent frames may remove themselves between listing and attachment.
 }
 // Same-site cross-origin CMP frames can share the main renderer and have no separate CDP target.
 const frames=(node)=>[node.frame,...(node.childFrames||[]).flatMap(frames)];
 const tree=await browser.send('Page.getFrameTree',{},browser.siteSession);
 if(process.env.OZ_CONSENT_PROBE==='1')log('consent_frames',{frames:frames(tree.frameTree).map(frame=>({id:frame.id,url:frame.url}))});
 for(const frame of frames(tree.frameTree).slice(1).filter(frame=>/privacy|consent|cookie|cmp|sourcepoint/i.test(frame.url))){
   const world=await browser.send('Page.createIsolatedWorld',{frameId:frame.id,worldName:'authorized-consent-setup'},browser.siteSession).catch(error=>{
     if(process.env.OZ_CONSENT_PROBE==='1')log('consent_frame_error',{message:error.message});return null;});
   if(world)surfaces.push({session:browser.siteSession,contextId:world.executionContextId});
 }
 for(const {session,contextId} of surfaces){
   const evaluate=async expression=>{
     if(!contextId)return browser.evaluate(session,expression);
     const response=await browser.send('Runtime.evaluate',{expression,contextId,returnByValue:true,awaitPromise:true},session);
     if(response.exceptionDetails)throw new Error(response.exceptionDetails.text);
     return response.result.value;
   };
   const accepted=await evaluate(call(()=>{
     const consent=/cookie|consent|privacy|פרטיות|עוגיות/i;
     if(!consent.test(document.body?.innerText||''))return null;
     const exact=/^(accept all(?: cookies)?|accept(?: additional| optional)? cookies|allow all(?: cookies)?|agree and continue|i agree|yes,? i accept|yes,? i['’]m happy|קבל(?:ת)? הכל|אישור כל העוגיות)$/i;
     const buttons=[...document.querySelectorAll('button,[role=button],input[type=button]')];
     const button=buttons.find(el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
       &&exact.test((el.innerText||el.value||el.getAttribute('aria-label')||'').trim()));
     if(!button)return null;const label=(button.innerText||button.value||button.getAttribute('aria-label')).trim();button.click();return label;
   })).catch(()=>null);
   if(accepted){consentAccepted.add(browser);log('cookie_consent_accepted',{label:accepted});await delay(800);return;}
   const probeKey=session+':'+contextId;
   if(process.env.OZ_CONSENT_PROBE==='1'&&!consentProbed.has(probeKey)){
     consentProbed.add(probeKey);
     log('consent_probe',await evaluate(call(()=>({url:location.href,
       text:document.body?.innerText.slice(0,900),frames:[...document.querySelectorAll('iframe')].map(el=>({src:el.src,title:el.title})),
       buttons:[...document.querySelectorAll('button,[role=button],input[type=button]')].filter(el=>el.getClientRects().length).map(el=>el.innerText||el.value||el.getAttribute('aria-label')).slice(0,30)}))).catch(error=>({error:error.message})));
   }
 }
}

/** Wait for completed loading, fonts and stable target geometry after consent and scrolling. */
async function settlePage(browser,item,log){
 await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete" && document.fonts.status === "loaded" && document.body?.innerText.length > 30'),'Page and fonts did not finish loading',600);
 let previous='',stable=0;
 for(let attempt=0;attempt<40;attempt++){
   if(attempt<6)await acceptCookieConsent(browser,log);
   await browser.evaluate(browser.siteSession,call(establishOracle,item,true));
   await delay(500);
   const current=await browser.evaluate(browser.siteSession,call(establishOracle,item,false));
   const signature=JSON.stringify([current.width,current.height,current.expected,current.duplicates]);
   stable=signature===previous?stable+1:0;previous=signature;
   if(attempt>=5&&stable>=3){log('page_settled',{samples:attempt+1});return current;}
 }
 throw new Error('Loaded page target did not settle before submission');
}

/** Observe intended nodes before the Agent response, independently of the product mapper. */
function establishOracle(item,prepare=false){
 const clean=text=>(text||'').replace(/\s+/g,' ').trim();
 const bounds=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none'&&s.opacity!=='0'&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;};
 let candidates=[...document.querySelectorAll(item.selector||'a,button,input,h1,h2,h3')];
 if(item.match)candidates=candidates.filter(el=>clean(el.getAttribute('aria-label')||el.innerText).includes(item.match));
 if(item.area){const headings=[...document.querySelectorAll('h1,h2,h3,h4')].filter(el=>clean(el.textContent)===item.area);
   candidates=candidates.filter(el=>headings.some(h=>{let p=h.parentElement;for(let i=0;p&&i<4;i++,p=p.parentElement)if(p.contains(el))return true;return false;}));}
 let anchor;
 if(item.guardian){const news=[...document.querySelectorAll('main h2')].find(el=>clean(el.textContent)==='News');
   let group=news?.parentElement;for(let i=0;group&&!group.querySelector('h3')&&i<5;i++)group=group.parentElement;
   const title=group?.querySelector('h3');anchor=title;
   const sentence=title?.parentElement?.parentElement?.querySelector(':scope > span > div > div');candidates=sentence?[sentence]:[];}
 const chosen=candidates.find(visible)||candidates.find(el=>el.getClientRects().length)||candidates[0];
 if(prepare&&item.scroll)(chosen?.getClientRects().length?chosen:anchor)?.scrollIntoView({block:'center'});
 const nodeIds=new Map([...document.querySelectorAll('*')].map((el,i)=>[el,'oracle-'+i]));
 const describe=el=>({oracle_id:nodeIds.get(el),ancestors:(()=>{const ids=[];for(let p=el.parentElement;p;p=p.parentElement)ids.push(nodeIds.get(p));return ids;})(),
   tag:el.localName,id:el.id,text:clean(el.innerText),label:clean(el.getAttribute('aria-label')||el.getAttribute('placeholder')||el.innerText).slice(0,240),
   aliases:[el.getAttribute('role'),el.matches('nav,main,section,article,header,footer,aside,form')?el.localName:null,
     ...[...(el.labels||[])].map(label=>clean(label.textContent))].filter(Boolean),rect:bounds(el),
   rects:[...el.getClientRects()].map(r=>({x:r.x,y:r.y,width:r.width,height:r.height})),visible:visible(el)});
 const expected=chosen?describe(chosen):null;
 if(expected?.visible){const r=chosen.getBoundingClientRect(),hit=document.elementFromPoint(Math.max(0,r.left)+Math.min(r.width,innerWidth-r.left)/2,Math.max(0,r.top)+Math.min(r.height,innerHeight-r.top)/2);
   expected.pointerIntercepted=!!hit&&!chosen.contains(hit)&&!hit.contains(chosen);
   // A card's empty transparent link intercepts clicks without covering the independently observed sentence.
   const style=hit&&getComputedStyle(hit),emptyLink=hit?.localName==='a'&&!hit.childNodes.length;
   const noPaint=emptyLink&&style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.backgroundImage==='none'
     &&style.boxShadow==='none'&&style.filter==='none'&&style.backdropFilter==='none'&&style.maskImage==='none'
     &&style.outlineStyle==='none'&&['Top','Right','Bottom','Left'].every(side=>parseFloat(style['border'+side+'Width'])===0)
     &&['::before','::after'].every(p=>getComputedStyle(hit,p).content==='none');
   expected.covered=expected.pointerIntercepted&&!noPaint;}
 if(!prepare){globalThis.ozLiveExpected=chosen;
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),owners=new Set(),samples=[];
   for(let node=walker.nextNode();node;node=walker.nextNode()){const el=node.parentElement;
     if(!node.data.trim()||owners.has(el)||el.closest('script,style,textarea,svg')||!visible(el))continue;
     owners.add(el);samples.push({el,size:parseFloat(getComputedStyle(el).fontSize),style:el.getAttribute('style'),expected:!!chosen?.contains(el)});}
   globalThis.ozLiveSamples=samples;}
 return {title:document.title,url:location.href,width:innerWidth,height:innerHeight,scroll_x:scrollX,scroll_y:scrollY,expected,duplicates:candidates.map(describe),
   facts:[...document.querySelectorAll('h1,h2,h3,h4,p,a,button,input,nav,main,section,article,header,footer,aside,form,[role]')].filter(visible).map(describe).slice(0,500),
   frames:document.querySelectorAll('iframe').length,canvases:document.querySelectorAll('canvas').length};
}
function audit(){const expected=globalThis.ozLiveExpected;
 const differences=(globalThis.ozLiveSamples||[]).filter(s=>s.el.isConnected&&Math.abs(parseFloat(getComputedStyle(s.el).fontSize)-s.size)>.1)
   .map(s=>({expected:s.expected,before:s.size,after:parseFloat(getComputedStyle(s.el).fontSize)}));
 return {differences,expectedChanged:differences.filter(d=>d.expected).length,outsideChanged:differences.filter(d=>!d.expected).length,
   expectedCount:(globalThis.ozLiveSamples||[]).filter(s=>s.expected).length,
   detached:(globalThis.ozLiveSamples||[]).filter(s=>!s.el.isConnected).length,
   stylesRestored:(globalThis.ozLiveSamples||[]).every(s=>!s.el.isConnected||s.el.getAttribute('style')===s.style),
   focusMatches:!!expected&&document.activeElement===expected,pageFocused:document.hasFocus(),targetConnected:!!expected?.isConnected};}
function state(){const by=id=>document.getElementById(id);return {status:by('status').textContent,heading:by('result').hidden?'':by('result-title').textContent,
 result:by('result-text').textContent,preview:by('preview-status').textContent,busy:!by('cancel-request').hidden,
 send:!by('send').disabled,previewReady:!by('preview').hidden&&!by('preview').disabled,
 focusReady:!by('focus-target').hidden&&!by('focus-target').disabled,readingReady:!by('read-target').hidden&&!by('read-target').disabled,
 smallerReady:!by('smaller-preview').hidden&&!by('smaller-preview').disabled,undoReady:!by('undo-preview').hidden&&!by('undo-preview').disabled,
 reading:by('reading-view').hidden?null:by('reading-content').innerText,previewError:by('preview-status').hasAttribute('data-error')};}

async function run(name){
 const item={width:1240,...cases[name]},result={case:name,round,source_sha256,type:item.type,url:item.url,request:item.request,events:[],outcome:'not_completed'};
 const requestedFactor=item.request.includes('twice')?2:1.5;
 const factorMatches=(observed,factor)=>observed.targetConnected&&observed.expectedChanged>0&&observed.expectedChanged===observed.expectedCount&&observed.outsideChanged===0
   &&observed.differences.every(d=>Math.abs(d.after/d.before-factor)<.02);
 let browser,panel;const flush=[],started=Date.now();let stage='browser_start';
 const log=(event,value)=>{result.events.push({event,...value});console.log(JSON.stringify({case:name,round,event,...value}));};
 try{
   browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN,{startUrl:item.url});stage='page_load';
   await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete" && document.body?.innerText.length > 30'),'Public page did not load',600);
   const win=await browser.send('Browser.getWindowForTarget',{},browser.siteSession);
   await browser.send('Browser.setWindowBounds',{windowId:win.windowId,bounds:{width:item.width,height:1000,windowState:'normal'}});
   await browser.send('Page.bringToFront',{},browser.siteSession);
   await acceptCookieConsent(browser,log);
   const tabs=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos;
   const url=await browser.evaluate(browser.siteSession,'location.href'),tab=tabs.find(t=>t.url===url)||tabs[0];
   stage='toolbar';await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
   const target=await until(async()=>(await browser.targets()).find(t=>t.url===`chrome-extension://${browser.extensionId}/panel.html`),'Native panel unavailable');
   panel=await browser.attach(target.targetId);
   const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
   const windowState=await browser.evaluate(browser.workerSession,`chrome.windows.get(${windowId})`);
   log('browser_window',{focused:windowState.focused,state:windowState.state});
   if(!windowState.focused)await browser.evaluate(browser.workerSession,`chrome.windows.update(${windowId},{focused:true})`);
   if(item.zoom)await browser.evaluate(browser.workerSession,`chrome.tabs.query({active:true,windowId:${windowId}}).then(([tab])=>chrome.tabs.setZoom(tab.id,${item.zoom}))`);
   stage='page_settle';
   const oracle=await settlePage(browser,item,log);result.oracle=oracle;
   log('before',{expected:oracle.expected,viewport:[oracle.width,oracle.height],frames:oracle.frames,canvases:oracle.canvases});
   if(process.env.OZ_TARGET_PROBE==='1'){
     log('target_probe',await browser.evaluate(browser.siteSession,call(()=>{
       const target=globalThis.ozLiveExpected;if(!target)return {missing:true};
       const r=target.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
       const describe=el=>({tag:el.localName,id:el.id,classes:el.className,text:el.innerText?.slice(0,160),
         rect:el.getBoundingClientRect().toJSON(),client:[el.clientWidth,el.clientHeight,el.clientLeft,el.clientTop],styles:Object.fromEntries(['position','zIndex','background','opacity','pointerEvents','display','visibility','overflowX','overflowY','transform'].map(key=>[key,getComputedStyle(el)[key]])),
         pseudo:['::before','::after'].map(p=>Object.fromEntries(['content','position','inset','width','height','background','pointerEvents'].map(key=>[key,getComputedStyle(el,p)[key]])))});
       const parents=[];for(let el=target;el&&parents.length<16;el=el.parentElement)parents.push(describe(el));
       const paintOnly=[...document.querySelectorAll('*')].filter(el=>{const s=getComputedStyle(el),b=el.getBoundingClientRect();return s.pointerEvents==='none'
         &&(s.backgroundImage!=='none'||!['rgba(0, 0, 0, 0)','transparent',''].includes(s.backgroundColor))&&b.x<r.right&&b.right>r.x&&b.y<r.bottom&&b.bottom>r.y;})
         .map(el=>{const chain=[];for(let p=el;p&&chain.length<12;p=p.parentElement)chain.push(describe(p));return chain;});
       return {parents,hits:document.elementsFromPoint(x,y).slice(0,8).map(describe),
         samples:[.2,.5,.8].map(f=>describe(document.elementFromPoint(r.x+r.width*f,y))),paintOnly,html:target.outerHTML};
     })));
   }
   await browser.send('Network.enable',{maxPostDataSize:8000000},panel);const requests=new Map();
   browser.listeners.push(event=>{if(event.sessionId!==panel)return;const p=event.params;
     if(event.method==='Network.requestWillBeSent'&&p.request.url.startsWith('http://127.0.0.1:8005/inspection-requests')&&p.request.method==='POST'){
       requests.set(p.requestId,{at:Date.now(),route:new URL(p.request.url).pathname});
       if(p.request.postData){const payload=JSON.parse(p.request.postData),screen=payload.screen_observation;
         if(screen)result.screen={view_id:screen.view_id,viewport:screen.viewport,elements:screen.elements,coverage:screen.coverage};}
     }
     if(event.method==='Network.loadingFinished'&&requests.has(p.requestId)){const request=requests.get(p.requestId);requests.delete(p.requestId);
       flush.push((async()=>{const raw=await browser.send('Network.getResponseBody',{requestId:p.requestId},panel);
         const reply=JSON.parse(raw.base64Encoded?Buffer.from(raw.body,'base64').toString():raw.body);
         const request_id=reply.request_id||reply.continuation?.request_id||reply.need_screen_targets?.continuation?.request_id||request.route.match(/inspection-requests\/([^/]+)/)?.[1];
         if(request_id)result.request_ids=[...new Set([...(result.request_ids||[]),request_id])];
         log('protocol',{route:request.route,status:reply.status,kind:reply.kind,request_id,ms:Date.now()-request.at,error:reply.error?.code,missing:reply.missing});
         if(reply.status==='complete')result.reply=reply;})().catch(error=>log('trace_error',{message:error.message})));}});
   stage='panel_ready';
   let ready=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.send||/granted access|toolbar/i.test(s.status)?s:null;},'Send unavailable',120);
   if(!ready.send){
     log('toolbar_permission_retry',{message:ready.status});
     await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
     await until(async()=>(await browser.evaluate(panel,call(state))).send,'Send unavailable after toolbar permission',120);
   }
   if(process.env.OZ_CAPTURE_PROBE==='1'){
     result.outcome='capture_diagnostic';
     for(const condition of ['foreground','covered','restored']){
       if(condition==='covered')await browser.evaluate(browser.workerSession,'chrome.windows.create({url:"about:blank",focused:true,width:1600,height:1200})');
       if(condition==='restored')await browser.evaluate(browser.workerSession,`chrome.windows.update(${windowId},{focused:true})`);
       await delay(800);
       for(let trial=1;trial<=2;trial++){
         const visible=await browser.evaluate(browser.siteSession,'({visibility:document.visibilityState,focused:document.hasFocus()})');
         const capture=await browser.evaluate(browser.workerSession,`(async()=>{const start=Date.now();try{return await captureScreenPixels(${windowId}).then(data=>({bytes:data.length,ms:Date.now()-start}));}catch(e){return {error:e.message,ms:Date.now()-start};}})()`);
         log('capture_probe',{condition,trial,...visible,...capture});await delay(700);
       }
     }
     return;
   }
   stage='request_visibility';
   await browser.evaluate(browser.workerSession,`chrome.windows.update(${windowId},{focused:true})`);
   await browser.send('Page.bringToFront',{},browser.siteSession);
   await until(()=>browser.evaluate(browser.siteSession,'document.visibilityState === "visible"'),'Test page was not visible before Send',120);
   stage='request';const sent=Date.now();
   await browser.evaluate(panel,call(text=>{const input=document.getElementById('request');input.value=text;input.dispatchEvent(new Event('input'));document.getElementById('request-form').requestSubmit();},item.request));
   let view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return !s.busy&&s.status?s:null;},'No terminal result',2450);
   result.request_ms=Date.now()-sent;log('reply',view);
   await Promise.allSettled(flush);
   if(item.type==='description'&&view.heading==='Page description'){
     result.description=auditDescription(result.reply,oracle,result.screen);result.outcome=result.description.verified?'description_verified':'description_review_needed';
   }else if(item.type==='focus'&&view.focusReady){stage='focus';await browser.evaluate(panel,'document.getElementById("focus-target").click()');await delay(1200);
     const observed=await browser.evaluate(browser.siteSession,call(audit));log('focus_audit',observed);
     result.outcome=observed.focusMatches&&observed.pageFocused?'focus_completed':'focus_failed';
   }else if(item.type==='text'&&(view.previewReady||view.readingReady)){
     if(!oracle.expected?.visible||oracle.expected.covered)result.outcome='unexpected_target_proposal';
     else{
       if(view.readingReady){stage='reading';await browser.evaluate(panel,'document.getElementById("read-target").click()');
         view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.reading||s.previewError?s:null;},'Reading did not finish');
         result.readingMatches=!!view.reading&&view.reading.replace(/\s+/g,' ').trim()===(oracle.expected.text||oracle.expected.label);
         log('reading',{matches:result.readingMatches,status:view.preview});await browser.evaluate(panel,'document.getElementById("close-reading").click()');}
       if(view.previewReady){stage='preview';if(item.delayed)await browser.evaluate(browser.siteSession,'scrollBy(0,100)');
         await browser.evaluate(panel,'document.getElementById("preview").click()');
         view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.preview&&!/Applying preview/.test(s.preview)?s:null;},'Preview did not finish');
         let observed=await browser.evaluate(browser.siteSession,call(audit));log('preview_audit',{...observed,message:view.preview});
         result.outcome=item.delayed?(observed.differences.length===0&&view.previewError?'stale_preview_rejected':'stale_preview_failed'):
           factorMatches(observed,requestedFactor)&&!view.previewError?'effect_verified':'effect_not_completed';
         for(let n=0;n<2&&view.smallerReady&&!view.undoReady;n++){stage='recovery';await browser.evaluate(panel,'document.getElementById("smaller-preview").click()');
           view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.preview&&!/Applying preview/.test(s.preview)?s:null;},'Recovery did not finish');
           observed=await browser.evaluate(browser.siteSession,call(audit));log('recovery_audit',{...observed,message:view.preview});
           const actualFactor=observed.differences.find(d=>d.expected)?.after/observed.differences.find(d=>d.expected)?.before;
           if(actualFactor<requestedFactor&&[1.25,1.5].some(f=>factorMatches(observed,f))&&!view.previewError)result.outcome='recovery_verified';}
         if(view.undoReady){stage='undo';await browser.evaluate(panel,'document.getElementById("undo-preview").click()');
           await until(async()=>/undone|cleanup/i.test((await browser.evaluate(panel,call(state))).preview),'Undo did not finish');
           const restored=await browser.evaluate(browser.siteSession,call(audit));log('undo_audit',restored);
           const execution=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return (await chrome.scripting.executeScript({target:{tabId:page.tabId},func:()=>ozTextScale.status()}))[0].result;})()`);
           result.receipt=execution.receipt;result.undo=auditRestoration(restored,execution);
           if(['effect_verified','recovery_verified'].includes(result.outcome))result.outcome=result.undo?result.outcome+'_and_undone':'undo_failed';}
       }else result.outcome=result.readingMatches?'reading_only':'reading_failed';
     }
   }else result.outcome=view.heading==='The Agent needs clarification'?'clarification':view.status.includes('changed')?'stale_request_rejected':view.heading==='Page details unavailable'?'unavailable':'not_completed';
   const receipts=await browser.evaluate(browser.workerSession,'chrome.storage.session.get(null)').catch(()=>({}));
   result.receipt??=Object.values(receipts).find(value=>value?.result?.executionReceipt)?.result.executionReceipt;
 }catch(error){result.error=error.message;result.failed_stage=stage;
   if(panel)result.panelAtFailure=await browser.evaluate(panel,call(state)).catch(()=>null);
   log('error',{stage,message:error.message,panel:result.panelAtFailure});}
 finally{await Promise.allSettled(flush);result.total_ms=Date.now()-started;
   await writeFile(`${out}/${round}-${name}.json`,JSON.stringify(result,null,2));
   console.log(JSON.stringify({case:name,round,outcome:result.outcome,total_ms:result.total_ms,error:result.error}));await browser?.close();}
}
const names=process.argv.slice(2);if(names.some(name=>!cases[name]))throw new Error('Unknown case');
for(const name of names.length?names:Object.keys(cases))await run(name);
