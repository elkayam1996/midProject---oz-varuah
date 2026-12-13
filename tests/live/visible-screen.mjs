// Public-site stage gate for the production visible mapper, screenshot capture and exact binding.
// Run with CHROME_FOR_TESTING_BIN. Redacted images and detailed evidence stay in /tmp.
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {openChrome,until} from '../browser/native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
const out=process.env.OZ_SCREEN_OUTPUT||'/tmp/oz-visible-screen-public';
await mkdir(out,{recursive:true});
const cases=[
 {name:'wai-wide',url:'https://www.w3.org/WAI/',selector:'a[href*="/WAI/test-evaluate/"]',request:'Select the navigation link for testing and evaluating accessibility.',width:1240},
 {name:'moma-wide',url:'https://www.moma.org/',selector:'main h1',scroll:true,request:'Select just the heading that welcomes me to the museum.',width:1240},
 {name:'osm-wide',url:'https://www.openstreetmap.org/',selector:'#query',request:'Select the visible address search box.',width:1240},
 {name:'moma-narrow',url:'https://www.moma.org/',selector:'main h1',scroll:true,request:'Select just the heading that welcomes me to the museum.',width:800},
 {name:'wai-zoom',url:'https://www.w3.org/WAI/',selector:'a[href*="/WAI/test-evaluate/"]',request:'Select the navigation link for testing and evaluating accessibility.',width:1240,zoom:1.25},
];
for(const item of cases){
 let browser;
 const started=Date.now();
 try{
  browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN,{startUrl:item.url});
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete" && document.body?.innerText.length > 100'),'Public page did not finish loading',300);
  const tab=(await browser.send('Target.getTargets',{filter:[{type:'tab'}]})).targetInfos.find(t=>t.url.startsWith(item.url));
  await browser.send('Extensions.triggerAction',{id:browser.extensionId,targetId:tab.targetId});
  const windowId=await browser.evaluate(browser.workerSession,'chrome.windows.getLastFocused().then(w=>w.id)');
  const browserWindow=await browser.send('Browser.getWindowForTarget',{},browser.siteSession);
  await browser.send('Browser.setWindowBounds',{windowId:browserWindow.windowId,bounds:{width:item.width,height:1000,windowState:'normal'}});
  if(item.zoom)await browser.evaluate(browser.workerSession,`chrome.tabs.query({active:true,windowId:${windowId}}).then(([t])=>chrome.tabs.setZoom(t.id,${item.zoom}))`);
  await browser.evaluate(browser.siteSession,'document.fonts.ready.then(()=>true)');
  if(item.scroll)await browser.evaluate(browser.siteSession,`document.querySelector(${JSON.stringify(item.selector)})?.scrollIntoView({block:'center'})`);
  await delay(1200);
  const expected=await browser.evaluate(browser.siteSession,`(() => {
   const el=[...document.querySelectorAll(${JSON.stringify(item.selector)})].find(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight});
   if(!el)return null;const r=el.getBoundingClientRect();return {label:(el.innerText||el.getAttribute('aria-label')||el.getAttribute('placeholder')||'').trim(),rect:{x:r.x,y:r.y,width:r.width,height:r.height},tag:el.localName};
  })()`);
  const captureStart=Date.now();
  const seen=await browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return collectScreenObservation(${windowId},page,${JSON.stringify(item.request)});})()`);
  const captureMs=Date.now()-captureStart;
  await writeFile(`${out}/${item.name}.png`,Buffer.from(seen.image.data,'base64'));
  await writeFile(`${out}/${item.name}-observation.json`,JSON.stringify(seen));
  const candidate=expected&&seen.elements.find(e=>Math.abs(e.rects[0].x-expected.rect.x)<1&&Math.abs(e.rects[0].y-expected.rect.y)<1&&e.kind===(expected.tag==='h1'?'heading':'control'));
  let bound,detailMs;
  if(candidate){
   const detailStart=Date.now();
   bound=await browser.evaluate(browser.workerSession,`(async()=>{
    const page=await inspect(${windowId});const [r]=await chrome.scripting.executeScript({target:{tabId:page.tabId,documentIds:[page.chromeDocumentId]},world:'ISOLATED',args:[${JSON.stringify(seen.view_id)},[${JSON.stringify(candidate.element_id)}],${JSON.stringify(item.selector)}],func:async(view,ids,expectedSelector)=>{try{const detail=await ozPageCapture.observeScreenTargets(view,ids);const expected=[...document.querySelectorAll(expectedSelector)].find(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight});return {...detail,exact_node:document.querySelector(detail.binding.targets[0].selector)===expected,expected_selector_count:document.querySelectorAll(expectedSelector).length};}catch(error){return {error:error.message};}}});return r.result;
   })()`);
   detailMs=Date.now()-detailStart;
   await writeFile(`${out}/${item.name}-detail.json`,JSON.stringify(bound));
  }
  const {data,...image}=seen.image;
  const result={case:item.name,url:item.url,request:item.request,expected,candidate:candidate||null,exact_node:bound?.exact_node??false,binding_error:bound?.error,expected_selector_count:bound?.expected_selector_count,candidate_count:seen.elements.length,coverage:seen.coverage,viewport:seen.viewport,image,capture_ms:captureMs,detail_ms:detailMs,total_ms:Date.now()-started,png:`${out}/${item.name}.png`};
  await writeFile(`${out}/${item.name}-result.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
 }catch(error){const result={case:item.name,url:item.url,error:error.message,total_ms:Date.now()-started};await writeFile(`${out}/${item.name}-result.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
 finally{await browser?.close();}
}
