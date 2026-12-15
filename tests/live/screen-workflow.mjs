// Exercise real public screens through both live services and the configured models, without applying proposals.
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {openChrome,until} from '../browser/native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const out=process.env.OZ_SCREEN_OUTPUT||'/tmp/oz-visible-workflow-live';
await mkdir(out,{recursive:true});
const api='http://127.0.0.1:8005/inspection-requests';
const cases=[
 {name:'wai-focus',url:'https://www.w3.org/WAI/',request:'Move focus to the link for testing and evaluating accessibility.',width:1240},
 {name:'moma-heading',url:'https://www.moma.org/',scroll:'main h1',request:'Make just the Welcome to MoMA heading twice as large.',width:1240},
 {name:'osm-focus',url:'https://www.openstreetmap.org/',request:'Move focus to the visible address search field.',width:1240},
 {name:'moma-covered',url:'https://www.moma.org/',scroll:'main h1',request:'Make just the Welcome to MoMA heading twice as large.',width:800},
];
async function post(url,body){
 const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(245000)});
 const result=await response.json();if(!response.ok)throw new Error(JSON.stringify(result.error));return result;
}
for(const item of cases.filter(item=>!process.argv[2]||process.argv.slice(2).includes(item.name))){
 let browser,identity,currentStage='browser_start';
 const stages=[];let started=Date.now();
 try{
  browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN,{startUrl:item.url});
  currentStage='page_load';
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete" && document.body?.innerText.length > 100'),'Public page did not finish loading',300);
  currentStage='toolbar_and_window';
  const tab=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url.startsWith(item.url));
  await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
  const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
  const browserWindow=await browser.send('Browser.getWindowForTarget',{},browser.siteSession);
  await browser.send('Browser.setWindowBounds',{windowId:browserWindow.windowId,bounds:{width:item.width,height:1000,windowState:'normal'}});
  currentStage='font_loading';
  await browser.evaluate(browser.siteSession,'document.fonts.ready.then(()=>true)');
  if(item.scroll)await browser.evaluate(browser.siteSession,`document.querySelector(${JSON.stringify(item.scroll)})?.scrollIntoView({block:'center'})`);
  await delay(1200);
  currentStage='inspection_identity';
  const page=await browser.evaluate(browser.workerSession,`inspect(${windowId})`);
  currentStage='screen_capture';
  const captureStart=Date.now();
  const mapped=await browser.evaluate(browser.workerSession,`collectScreenRequest(${windowId},${JSON.stringify(page)},${JSON.stringify(item.request)})`);
  stages.push({stage:'screen_capture',ms:Date.now()-captureStart});
  await writeFile(`${out}/${item.name}.png`,Buffer.from(mapped.screen_observation.image.data,'base64'));
  const requestId=randomUUID();identity={request_id:requestId,session_id:mapped.sessionId};
  const initial={protocol_version:'context-v1',...identity,text:item.request,instructions:[],overview:mapped.overview,
    screen_observation:mapped.screen_observation,verified_focus:true,resumable_clarifications:true,structured_clarifications:true};
  currentStage='agent_selection';
  let before=Date.now();let reply=await post(api,initial);
  stages.push({stage:'screen_selection',status:reply.status,ms:Date.now()-before});
  for(let step=0;step<16&&['need_screen_targets','need_context'].includes(reply.status);step++){
   const continuation=reply.continuation;before=Date.now();
   if(reply.status==='need_screen_targets'){
    currentStage='browser_binding';
    const detail=await browser.evaluate(browser.workerSession,`collectScreenTargets(${windowId},${JSON.stringify(page)},${JSON.stringify(continuation.page_version)},${JSON.stringify(reply.view_id)},${JSON.stringify(reply.target_ids)})`);
    stages.push({stage:'browser_binding',ms:Date.now()-before,targets:detail.binding.targets});before=Date.now();
    currentStage='service_processing';
    reply=await post(`${api}/${requestId}/screen-targets`,{protocol_version:'context-v1',continuation,...detail});
   }else{
    currentStage='browser_context';
    const evidence=await browser.evaluate(browser.workerSession,`collectInspection(${windowId},${JSON.stringify(page)},${JSON.stringify(continuation.page_version)},${JSON.stringify(reply.requests)})`);
    stages.push({stage:'browser_context',ms:Date.now()-before,operations:reply.requests.map(r=>r.operation)});before=Date.now();
    currentStage='service_context';
    reply=await post(`${api}/${requestId}/context`,{protocol_version:'context-v1',continuation,evidence});
   }
   stages.push({stage:'service_processing',status:reply.status,ms:Date.now()-before});
  }
  const result={case:item.name,url:item.url,request:item.request,stages,status:reply.status,kind:reply.kind,
    question:reply.question,missing:reply.missing,action:reply.action,focus_target_id:reply.focus_target_id,
    screen_binding:reply.screen_binding,text_scale:reply.adaptation?.text_scale,total_ms:Date.now()-started,
    outcome:reply.status==='complete'?'proposal_only_no_effect':'not_completed'};
  await writeFile(`${out}/${item.name}-reply.json`,JSON.stringify(reply));
  await writeFile(`${out}/${item.name}-result.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }catch(error){const result={case:item.name,error:error.message,failed_stage:currentStage,stages,total_ms:Date.now()-started};await writeFile(`${out}/${item.name}-result.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
 finally{
  if(identity)await fetch(`${api}/${identity.request_id}?session_id=${identity.session_id}`,{method:'DELETE'}).catch(()=>{});
  await browser?.close();
 }
}
