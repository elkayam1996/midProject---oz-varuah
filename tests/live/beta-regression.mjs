// Public acceptance through the installed native panel and actual model services.
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {openChrome,until} from '../browser/native-chrome.mjs';
import {auditDescription} from './journey-audit.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
process.env.CHROME_FOR_TESTING_BIN ||= '/Users/elkayamelazar/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';
const out=process.env.OZ_LIVE_OUTPUT||'/tmp/oz-beta-regression',round=process.env.OZ_LIVE_ROUND||'beta-regression1';
await mkdir(out,{recursive:true});
let completed=[];try{completed=JSON.parse(await readFile(`${out}/${round}-matrix.json`,'utf8'));}catch{}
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
 wikipedia:{type:'text',url:'https://en.wikipedia.org/wiki/Accessibility',selector:'h1#firstHeading',factor:1.75,request:'Make just the Accessibility article heading exactly 1.75 times its current text size. Leave all other content unchanged.'},
 openlibrary:{type:'focus',url:'https://openlibrary.org/',selector:'input[name="q"]',request:'Move focus to the visible book search field.'},
 ap:{type:'description',url:'https://apnews.com/',request:'Describe the visible headings and controls and their positions on this screen.'},
 ynet:{type:'text',url:'https://www.ynet.co.il/home/0,7340,L-8,00.html',selector:'h1',scroll:true,zoom:1.25,request:'הגדל רק את הכותרת הראשית שרואים במסך פי 1.5. השאר את יתר הטקסט ללא שינוי.'},
 guardianWide:{type:'text',url:'https://www.theguardian.com/international',guardian:true,scroll:true,width:1760,request:'Make only the sentence below the first headline in the News section 1.5 times larger.'},
 guardianNarrow:{type:'text',url:'https://www.theguardian.com/international',guardian:true,scroll:true,width:800,request:'Make only the sentence below the first headline in the News section 1.5 times larger.'},
 desmos:{type:'unsupported',url:'https://www.desmos.com/calculator',request:'Make only the number labels drawn on the graph axes twice as large.'},
 chart:{type:'description',url:'https://ourworldindata.org/grapher/life-expectancy',request:'Describe what is visible in this chart screen and which parts you cannot inspect.'},
};
cases.wikipediaCustom={...cases.wikipedia};
cases.wikipedia={...cases.wikipedia,factor:1.5,request:'Make just the Accessibility article heading 1.5 times larger.'};
cases.wikipediaCombined={type:'text',generic:true,url:'https://en.wikipedia.org/wiki/Accessibility',width:1720,selector:'#vector-toc',factor:1.5,request:'Make only the visible Contents navigation group 1.5 times its current text size and use black text on a white background throughout that group. Leave the article and other controls unchanged.'};
cases.geektime={type:'text',geektime:true,allowDynamic:true,url:'https://www.geektime.co.il/',width:1720,zoom:0.8,factor:1.5,request:'הגדל פי 1.5 את כל הטקסט בשלוש הכתבות הראשונות תחת הכותרת ״הכי חדש״, כולל הכותרות, התקצירים והפרטים שלהן. השאר את יתר העמוד ללא שינוי.'};
cases.ynetSummary={...cases.ynet,width:1440,zoom:1,ynetSummary:true,allowDynamic:true,request:'הגדל רק את התקציר שמתחת לכותרת הראשית פי 1.5. השאר את הכותרת ואת שאר הטקסט ללא שינוי.'};
cases.walla={allowDynamic:true,type:'text',walla:true,anyEnlargement:true,url:'https://www.walla.co.il/',width:1440,scroll:true,request:'make the main article text bigger'};
cases.wikipediaCombined.contrast=true;
cases.mdnBroad={...cases.mdn,generic:true,broad:true,selector:'main#content',width:1720,factor:1.25,lineHeight:1.6,request:'Make all text throughout the entire main display article 1.25 times its current size, and set its line height to 1.6. Include the article sections below the fold. Keep links usable and leave the surrounding site navigation unchanged.'};
cases.govukBroad={...cases.govuk,type:'text',generic:true,broad:true,selector:'main#content',width:1720,factor:1.25,underline:true,request:'Make all text in the main search results area, including its filters, fields, and results, 1.25 times its current size, and underline all links within that area. Keep every field and control usable with its current value and state. Leave the site header and footer unchanged.'};
cases.geektimeBroad={...cases.geektime,generic:true,broad:true,factor:1.25,lineHeight:1.6,contrast:true,request:'בשלוש הכתבות הראשונות תחת הכי חדש, הגדל את כל הטקסט פי 1.25, הגדר גובה שורה 1.6, והצג טקסט שחור על רקע לבן לאורך כל שלושת הכרטיסים. השאר את הקישורים פעילים ואת יתר העמוד ללא שינוי.'};
cases.wikipediaBroad={...cases.wikipedia,generic:true,broad:true,selector:'main#content,#mw-panel-toc,#vector-appearance',multiRoot:true,width:1920,factor:1.25,request:'Make all text across the main Accessibility article, the Contents navigation group, and the Appearance panel 1.25 times its current size. Include all article text below the fold and every visible text label in those three regions. Keep links and controls usable. Leave the site header and footer unchanged.'};
cases.wallaHeadlines={type:'color',generic:true,broad:true,wallaColors:'headlines',url:'https://www.walla.co.il/',width:1720,color:'rgb(255, 0, 0)',request:'make all the different articles headlines red'};
cases.wallaCardsYellow={type:'color',generic:true,broad:true,wallaColors:'cards',url:'https://www.walla.co.il/',width:1720,color:'rgb(255, 255, 0)',request:'make the 3 articles under the main one yellow color for text'};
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
     const exact=/^(accept all(?: cookies)?|accept(?: additional| optional)? cookies|allow all(?: cookies)?|agree and continue|i agree|yes,? i accept|yes,? i['’]m happy|קבל(?:ת)? הכל|אישור כל העוגיות|הבנתי|מסכים)$/i;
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
 await until(()=>browser.evaluate(browser.siteSession,'document.readyState !== "loading" && document.fonts.status === "loaded" && document.body?.innerText.length > 30'),'Page and fonts did not finish loading',600);
 if(item.allowDynamic){
   await acceptCookieConsent(browser,log);
   await browser.evaluate(browser.siteSession,call(establishOracle,item,true));
   await delay(800);
   const current=await browser.evaluate(browser.siteSession,call(establishOracle,item,false));
   log('main_content_and_fonts_ready',{dynamicLayoutAllowed:true,targetVisible:current.expected?.visible,readyState:await browser.evaluate(browser.siteSession,'document.readyState')});
   return current;
 }
 let previous='',stable=0;
 for(let attempt=0;attempt<40;attempt++){
   if(attempt<6)await acceptCookieConsent(browser,log);
   await browser.evaluate(browser.siteSession,call(establishOracle,item,true));
   await delay(500);
   const current=await browser.evaluate(browser.siteSession,call(establishOracle,item,false));
   const stableFact=f=>f&&[f.tag,f.id,f.text,f.label,f.rect,f.rects,f.visible,f.covered];
   const signature=JSON.stringify([current.width,current.height,stableFact(current.expected),current.duplicates.map(stableFact)]);
   stable=signature===previous?stable+1:0;previous=signature;
   if(attempt>=5&&stable>=3){log('page_settled',{samples:attempt+1});return current;}
 }
 throw new Error('Loaded page target did not settle before submission');
}

/** Observe intended nodes before the Agent response, independently of the product mapper. */
function establishOracle(item,prepare=false){
 const clean=text=>(text||'').replace(/\s+/g,' ').trim();
 const bounds=el=>{let r=el.getBoundingClientRect();if(getComputedStyle(el).display==='contents'){
   const rects=[...el.querySelectorAll('*')].flatMap(child=>[...child.getClientRects()]).filter(rect=>rect.width>0&&rect.height>0);
   if(rects.length){const x=Math.min(...rects.map(r=>r.x)),y=Math.min(...rects.map(r=>r.y));r={x,y,width:Math.max(...rects.map(r=>r.right))-x,height:Math.max(...rects.map(r=>r.bottom))-y};}
 }return {x:r.x,y:r.y,width:r.width,height:r.height};};
 const visible=el=>{const r=bounds(el),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none'&&s.opacity!=='0'&&r.y+r.height>0&&r.x+r.width>0&&r.y<innerHeight&&r.x<innerWidth;};
 let candidates=[...document.querySelectorAll(item.selector||'a,button,input,h1,h2,h3')];
 if(item.match)candidates=candidates.filter(el=>clean(el.getAttribute('aria-label')||el.innerText).includes(item.match));
 if(item.area){const headings=[...document.querySelectorAll('h1,h2,h3,h4')].filter(el=>clean(el.textContent)===item.area);
   candidates=candidates.filter(el=>headings.some(h=>{let p=h.parentElement;for(let i=0;p&&i<4;i++,p=p.parentElement)if(p.contains(el))return true;return false;}));}
 let anchor,selectedRoots,leadRoot,leadHeadline,leadSummary;
 if(item.multiRoot)selectedRoots=candidates.filter(el=>el.getClientRects().length);
 if(item.walla){
  const leads=[...document.querySelectorAll('article[class*="mainItem"]')].filter(el=>el.getClientRects().length);
  leadRoot=leads.length===1?leads[0]:null;
  leadHeadline=leadRoot?.querySelector('h1,h2');leadSummary=leadRoot?.querySelector('p[class*="description"]');
  candidates=leadHeadline&&leadSummary?[leadRoot]:[];anchor=leadHeadline;
 }
 if(item.wallaColors){
  const articles=[...document.querySelectorAll('article')].filter(el=>bounds(el).width>100&&bounds(el).height>0
    &&getComputedStyle(el).visibility==='visible');
  const main=articles.find(el=>el.matches('[class*="mainItem"]'))||articles.find(el=>el.querySelector('h1'));
  if(item.wallaColors==='headlines'){
   selectedRoots=articles.map(article=>[...article.querySelectorAll('h1,h2,h3,h4,[itemprop~="headline"]')]
    .filter(el=>el.getClientRects().length&&clean(el.textContent))
    .sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize))[0]).filter(Boolean);
   selectedRoots=[...new Set(selectedRoots)];
  }else{
   const mainBox=main&&bounds(main);
   selectedRoots=mainBox?articles.filter(el=>el!==main&&!main.contains(el)&&bounds(el).y>=mainBox.y+mainBox.height-20)
    .sort((a,b)=>bounds(a).y-bounds(b).y||bounds(b).x-bounds(a).x).slice(0,3):[];
  }
  candidates=selectedRoots;anchor=main;
 }
 if(item.ynetSummary){
  leadHeadline=[...document.querySelectorAll('h1')].find(el=>el.getClientRects().length);
  leadRoot=leadHeadline?.closest('a');leadSummary=leadRoot?.querySelector('.slotSubTitle');
  candidates=leadSummary?[leadSummary]:[];anchor=leadHeadline;
 }
 if(item.geektime){
  const heading=[...document.querySelectorAll('h2')].find(el=>clean(el.textContent)==='הכי חדש'&&el.getClientRects().length);
  let group=heading?.parentElement;while(group&&!group.querySelector('article'))group=group.parentElement;
  candidates=[...group?.querySelectorAll('article')||[]].slice(0,3);selectedRoots=candidates;anchor=heading;
  if(prepare){heading?.scrollIntoView({block:'start',behavior:'instant'});scrollBy(0,-110);}
 }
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
 if(expected?.visible){const box=bounds(chosen),r={...box,left:box.x,top:box.y,right:box.x+box.width,bottom:box.y+box.height},hit=document.elementFromPoint(Math.max(0,r.left)+Math.min(r.width,innerWidth-r.left)/2,Math.max(0,r.top)+Math.min(r.height,innerHeight-r.top)/2);
   expected.pointerIntercepted=!!hit&&!chosen.contains(hit)&&!hit.contains(chosen);
   // A card's empty transparent link intercepts clicks without covering the independently observed sentence.
   const style=hit&&getComputedStyle(hit),emptyLink=hit?.localName==='a'&&!hit.childNodes.length;
   const noPaint=emptyLink&&style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.backgroundImage==='none'
     &&style.boxShadow==='none'&&style.filter==='none'&&style.backdropFilter==='none'&&style.maskImage==='none'
     &&style.outlineStyle==='none'&&['Top','Right','Bottom','Left'].every(side=>parseFloat(style['border'+side+'Width'])===0)
     &&['::before','::after'].every(p=>getComputedStyle(hit,p).content==='none');
   expected.covered=expected.pointerIntercepted&&!noPaint;}
 selectedRoots||=[chosen].filter(Boolean);
 // Independently include a semantic navigation wrapper only when it contains exactly this observed group's text.
 if(item.generic&&!item.multiRoot&&chosen){const nav=chosen.closest('nav');if(nav&&clean(nav.innerText)===clean(chosen.innerText))selectedRoots=[nav];}
 if(!prepare){globalThis.ozLiveExpected=chosen;globalThis.ozLiveExpectedRoots=selectedRoots;globalThis.ozLiveCase=item;
   globalThis.ozLiveControls=[...new Set(selectedRoots.flatMap(root=>[...root.querySelectorAll('a[href],button,input,select,textarea')]))].map(el=>({el,href:el.getAttribute('href'),type:el.getAttribute('type'),name:el.getAttribute('name'),role:el.getAttribute('role'),tabindex:el.getAttribute('tabindex'),value:el.value,checked:el.checked,selectedIndex:el.selectedIndex,disabled:el.disabled,readOnly:el.readOnly}));
   const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),owners=new Set(),samples=[];
   for(let node=walker.nextNode();node;node=walker.nextNode()){const el=node.parentElement;
     if(!node.data.trim()||owners.has(el)||el.closest('script,style,textarea,svg')||(!item.generic&&!visible(el)))continue;
     owners.add(el);samples.push({el,rendered:visible(el),size:parseFloat(getComputedStyle(el).fontSize),color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor,style:el.getAttribute('style'),expected:selectedRoots.some(root=>root.contains(el))});}
   globalThis.ozLiveSamples=samples;globalThis.ozLiveAllElements=[...document.querySelectorAll('*')].map(el=>({el,style:el.getAttribute('style'),expected:selectedRoots.some(root=>root.contains(el))}));}
 return {title:document.title,url:location.href,width:innerWidth,height:innerHeight,scroll_x:scrollX,scroll_y:scrollY,expected,expectedRoots:selectedRoots.map(describe),duplicates:candidates.map(describe),
   ...(leadRoot?{leadRoot:describe(leadRoot),leadHeadline:leadHeadline&&describe(leadHeadline),leadSummary:leadSummary&&describe(leadSummary)}:{}),
   facts:[...document.querySelectorAll('h1,h2,h3,h4,p,a,button,input,nav,main,section,article,header,footer,aside,form,[role]')].filter(visible).map(describe).slice(0,500),
   frames:document.querySelectorAll('iframe').length,canvases:document.querySelectorAll('canvas').length};
}
function audit(){const expected=globalThis.ozLiveExpected;
 const item=globalThis.ozLiveCase||{},samples=(globalThis.ozLiveSamples||[]).filter(s=>s.expected&&s.rendered);
 const properties=samples.map(s=>{const style=s.el.isConnected?getComputedStyle(s.el):null;return {tag:s.el.localName,id:s.el.id,connected:s.el.isConnected,font:style?.fontSize,color:style?.color,colorVerified:!!style&&style.color===item.color,lineHeight:style?.lineHeight,lineHeightVerified:!!style&&Math.abs(parseFloat(style.lineHeight)/parseFloat(style.fontSize)-(item.lineHeight||1.6))<.03};});
 const controls=(globalThis.ozLiveControls||[]).map(s=>{const el=s.el;const retained=el.isConnected&&['href','type','name','role','tabindex'].every(key=>el.getAttribute(key)===s[key])&&['value','checked','selectedIndex','disabled','readOnly'].every(key=>el[key]===s[key]);return {tag:el.localName,id:el.id,retained,link:s.href!==null,rendered:!!el.getClientRects().length,underline:el.isConnected&&getComputedStyle(el).textDecorationLine.includes('underline'),pointerUsable:el.isConnected&&getComputedStyle(el).pointerEvents!=='none'};});
 const visualSizes=samples.map(s=>{
   const fontRatio=s.el.isConnected?parseFloat(getComputedStyle(s.el).fontSize)/s.size:null;
   const scale=s.el.isConnected&&globalThis.ozLiveTextScale?globalThis.ozLiveTextScale(s.el):null;
   const effectiveFontRatio=scale&&s.scale?fontRatio*scale.zoom/s.scale.zoom:fontRatio;
   let glyphAfter=null;
   if(s.glyphBefore&&s.textNode?.isConnected&&s.textNode.data===s.originalText){
     const range=document.createRange();range.setStart(s.textNode,s.glyphStart);range.setEnd(s.textNode,s.glyphEnd);
     const r=range.getBoundingClientRect();glyphAfter={width:r.width,height:r.height};
   }
   const glyphRatio=glyphAfter&&glyphAfter.width>0&&glyphAfter.height>0?{width:glyphAfter.width/s.glyphBefore.width,height:glyphAfter.height/s.glyphBefore.height}:null;
   return {tag:s.el.localName,id:s.el.id,classes:String(s.el.className||''),text:s.el.textContent?.replace(/\s+/g,' ').trim().slice(0,100),fontRatio,effectiveFontRatio,scaleBefore:s.scale,scaleAfter:scale,transformRetained:!s.scale||JSON.stringify(scale?.transforms)===JSON.stringify(s.scale.transforms),glyphBefore:s.glyphBefore||null,glyphAfter,glyphRatio};
 });
 const differences=(globalThis.ozLiveSamples||[]).filter(s=>s.el.isConnected&&Math.abs(parseFloat(getComputedStyle(s.el).fontSize)-s.size)>.1)
   .map(s=>({expected:s.expected,rendered:s.rendered,before:s.size,after:parseFloat(getComputedStyle(s.el).fontSize)}));
 const colors=(globalThis.ozLiveSamples||[]).filter(s=>s.el.isConnected&&(getComputedStyle(s.el).color!==s.color||getComputedStyle(s.el).backgroundColor!==s.background)).map(s=>({expected:s.expected,before:[s.color,s.background],after:[getComputedStyle(s.el).color,getComputedStyle(s.el).backgroundColor]}));
 const styles=(globalThis.ozLiveAllElements||[]).filter(s=>s.el.isConnected&&s.el.getAttribute('style')!==s.style).map(s=>{
   const before=document.createElement('span').style;before.cssText=s.style||'';const after=s.el.style;
   const changedProperties=[...new Set([...before,...after])].filter(key=>before.getPropertyValue(key)!==after.getPropertyValue(key)||before.getPropertyPriority(key)!==after.getPropertyPriority(key));
   return {tag:s.el.localName,id:s.el.id,expected:s.expected,before:s.style,after:s.el.getAttribute('style'),changedProperties};});
 const contrast=(globalThis.ozLiveSamples||[]).filter(s=>s.expected&&s.rendered).map(s=>{
   if(!s.el.isConnected)return {verified:false,reason:'detached'};
   let background=null,reason=null;
   for(let el=s.el;el;el=el.parentElement){const style=getComputedStyle(el);
     if(style.backgroundImage!=='none'||style.opacity!=='1'){reason='image_or_alpha';break;}
     if(['transparent','rgba(0, 0, 0, 0)'].includes(style.backgroundColor))continue;
     background=style.backgroundColor;break;
   }
   const foreground=getComputedStyle(s.el).color;
   return {foreground,background,verified:!reason&&foreground==='rgb(0, 0, 0)'&&background==='rgb(255, 255, 255)',reason};
 });
 return {visualSizes,properties,controls,controlsRetained:controls.every(s=>s.retained),linksUsable:controls.filter(s=>s.link&&s.rendered).every(s=>s.retained&&s.pointerUsable),lineHeightVerified:properties.length>0&&properties.every(s=>s.lineHeightVerified),underlinesVerified:controls.some(s=>s.link&&s.rendered)&&controls.filter(s=>s.link&&s.rendered).every(s=>s.underline),colors,styles,differences,contrast,contrastVerified:contrast.length>0&&contrast.every(sample=>sample.verified),expectedRenderedCount:(globalThis.ozLiveSamples||[]).filter(s=>s.expected&&s.rendered).length,expectedRenderedChanged:differences.filter(d=>d.expected&&d.rendered).length,expectedChanged:differences.filter(d=>d.expected).length,outsideChanged:differences.filter(d=>!d.expected).length,
   expectedCount:(globalThis.ozLiveSamples||[]).filter(s=>s.expected).length,
   detached:(globalThis.ozLiveSamples||[]).filter(s=>!s.el.isConnected).length,
   selectedDetached:(globalThis.ozLiveAllElements||[]).filter(s=>s.expected&&!s.el.isConnected).length,
   outsideDetached:(globalThis.ozLiveAllElements||[]).filter(s=>!s.expected&&!s.el.isConnected).length,
   selectedStylesRestored:(globalThis.ozLiveAllElements||[]).filter(s=>s.expected).every(s=>!s.el.isConnected||s.el.getAttribute('style')===s.style),
   stylesRestored:(globalThis.ozLiveAllElements||[]).every(s=>!s.el.isConnected||s.el.getAttribute('style')===s.style),
   focusMatches:!!expected&&document.activeElement===expected,pageFocused:document.hasFocus(),targetConnected:(globalThis.ozLiveExpectedRoots||[expected]).every(node=>node?.isConnected)};}

/** Retain the original intended roots, but measure effect and restoration from the actual pre-write page. */
function refreshEffectBaseline(includeHidden){
 const roots=globalThis.ozLiveExpectedRoots||[],item=globalThis.ozLiveCase||{};
 const excluded=[];
 const rendered=(el,textNode)=>{const s=getComputedStyle(el);let boxes;
   if(textNode){const range=document.createRange();range.selectNodeContents(textNode);boxes=[...range.getClientRects()];}else boxes=[...el.getClientRects()];
   let reason=s.visibility!=='visible'?'visibility':!boxes.some(r=>r.width>0&&r.height>0)?'no_rendered_box':null,ancestor=el;
   for(let parent=el;!reason&&parent;parent=parent.parentElement){const style=getComputedStyle(parent);
     if(style.display==='none'||Number(style.opacity)===0||style.contentVisibility==='hidden'){reason=style.display==='none'?'display':Number(style.opacity)===0?'opacity':'content_visibility';ancestor=parent;}}
   if(reason&&roots.some(root=>root.contains(el)))excluded.push({tag:el.localName,id:el.id,reason,ancestor:{tag:ancestor.localName,id:ancestor.id,classes:String(ancestor.className||'')}});
   return !reason;};
 // Independent visual-scale evidence: translations may move text, but inverse scaling cannot count as enlargement.
 globalThis.ozLiveTextScale=el=>{let zoom=1;const transforms=[];
   for(let parent=el;parent;parent=parent.parentElement){const style=getComputedStyle(parent),z=style.zoom.endsWith('%')?parseFloat(style.zoom)/100:parseFloat(style.zoom);if(Number.isFinite(z))zoom*=z;
     if(style.transform!=='none'){const m=new DOMMatrixReadOnly(style.transform),linear=[m.m11,m.m12,m.m13,m.m21,m.m22,m.m23,m.m31,m.m32,m.m33];if(linear.some((value,index)=>Math.abs(value-(index%4===0?1:0))>1e-8))transforms.push(linear);}
     if(style.scale&&style.scale!=='none'){const scales=style.scale.split(/\s+/).map(value=>value.endsWith('%')?parseFloat(value)/100:Number(value));if(scales.some(value=>Math.abs(value-1)>1e-8))transforms.push(scales);}}
   return {zoom,transforms};};
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none'&&s.opacity!=='0'&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;};
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),owners=new Set(),samples=[];
 for(let node=walker.nextNode();node;node=walker.nextNode()){
   const el=node.parentElement;
   if(el.closest('script,style,textarea,svg,[contenteditable]:not([contenteditable="false" i])')||!node.data.trim()||owners.has(el)||(!includeHidden&&!visible(el)))continue;
   owners.add(el);const style=getComputedStyle(el);
   const glyphStart=node.data.search(/\S/u),glyphEnd=glyphStart+(node.data.codePointAt(glyphStart)>0xffff?2:1);
   const range=document.createRange();range.setStart(node,glyphStart);range.setEnd(node,glyphEnd);const glyphRect=range.getBoundingClientRect();
   const glyphBefore=glyphRect.width>0&&glyphRect.height>0?{width:glyphRect.width,height:glyphRect.height}:null;
   samples.push({el,textNode:node,originalText:node.data,glyphStart,glyphEnd,glyphBefore,rendered:item.broad?rendered(el,node):visible(el),scale:globalThis.ozLiveTextScale(el),size:parseFloat(style.fontSize),color:style.color,background:style.backgroundColor,style:el.getAttribute('style'),expected:roots.some(root=>root.contains(el))});
 }
 if(item.broad)for(const el of document.querySelectorAll('input:not([type=hidden]),select,textarea'))if(!owners.has(el)&&rendered(el)){
   const style=getComputedStyle(el);samples.push({el,rendered:true,scale:globalThis.ozLiveTextScale(el),size:parseFloat(style.fontSize),color:style.color,background:style.backgroundColor,style:el.getAttribute('style'),expected:roots.some(root=>root.contains(el))});
 }
 globalThis.ozLiveSamples=samples;
 globalThis.ozLiveAllElements=[...document.querySelectorAll('*')].map(el=>({el,style:el.getAttribute('style'),expected:roots.some(root=>root.contains(el))}));
 return {originalRootsConnected:roots.length>0&&roots.every(root=>root.isConnected),selectedOwners:samples.filter(s=>s.expected).map(s=>({size:s.size,color:s.color,background:s.background,rendered:s.rendered})),excludedOwners:excluded,outsideOwners:samples.filter(s=>!s.expected).length};
}
function state(){const by=id=>document.getElementById(id);return {status:by('status').textContent,heading:by('result').hidden?'':by('result-title').textContent,
 result:by('result-text').textContent,preview:by('preview-status').textContent,busy:!by('cancel-request').hidden,
 send:!by('send').disabled,previewReady:!by('preview').hidden&&!by('preview').disabled,
 focusReady:!by('focus-target').hidden&&!by('focus-target').disabled,readingReady:!by('read-target').hidden&&!by('read-target').disabled,
 keepReady:!!by('keep-clipped-preview')&&!by('keep-clipped-preview').hidden&&!by('keep-clipped-preview').disabled,smallerReady:!by('smaller-preview').hidden&&!by('smaller-preview').disabled,undoReady:!by('undo-preview').hidden&&!by('undo-preview').disabled,
 reading:by('reading-view').hidden?null:by('reading-content').innerText,previewError:by('preview-status').hasAttribute('data-error')};}

async function enableScripts(browser,log) {
  const { evaluate, extensionId, targets, attach } = browser;
  const detailsTab = await evaluate(browser.workerSession, `chrome.tabs.create({url:'chrome://extensions/?id=${extensionId}',active:false})`);
  log('permission setup', 'Opened extension settings');
  const target = await until(async () => (await targets()).find(t => t.url.startsWith('chrome://extensions')), 'Extension settings missing');
  const session = await attach(target.targetId);
  await browser.send('Page.bringToFront', {}, session);
  await until(() => evaluate(session, `Boolean(document.querySelector('extensions-manager')?.shadowRoot?.querySelector('extensions-detail-view')?.shadowRoot?.querySelector('#allow-user-scripts'))`), 'User-script toggle missing');
  const togglePoint = await evaluate(session, `(() => {
    const row=document.querySelector('extensions-manager').shadowRoot.querySelector('extensions-detail-view').shadowRoot.querySelector('#allow-user-scripts');
    const toggle=row.shadowRoot.querySelector('#crToggle');
    row.scrollIntoView({block:'center'});
    const r=toggle.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  await browser.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...togglePoint},session);
  await browser.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...togglePoint},session);
  await until(() => evaluate(session, `document.querySelector('extensions-manager').shadowRoot.querySelector('extensions-detail-view').shadowRoot.querySelector('#allow-user-scripts').shadowRoot.querySelector('#crToggle').checked`), 'User-script access was not enabled');
  log('toggle detail',await evaluate(session, `(() => {const d=document.querySelector('extensions-manager').shadowRoot.querySelector('extensions-detail-view');return {id:d.data?.id, name:d.data?.name, userScriptsAccess:d.data?.userScriptsAccess};})()`));
  await browser.evaluate(session, 'new Promise(resolve=>setTimeout(resolve,200))');
  if (await evaluate(browser.workerSession, 'typeof chrome.userScripts?.execute === "function"')) {
    log('permission setup','User-script API ready');
    await evaluate(browser.workerSession, `chrome.tabs.remove(${detailsTab.id})`);
    return;
  }
  log('permission setup', 'Enabled user scripts; reloading extension');
  await evaluate(browser.workerSession, 'chrome.runtime.reload()').catch(() => {});
  const wake = await browser.send('Target.createTarget', {url:`chrome-extension://${extensionId}/panel.html`,background:true});
  const loaded = await until(async () => {
    const worker = (await targets()).find(t => t.type === 'service_worker' && t.url === `chrome-extension://${extensionId}/background.js`);
    if (!worker) return null;
    try {
      const session = await attach(worker.targetId);
      const access = await evaluate(session, '({name:chrome.runtime.getManifest().name,execute:typeof chrome.userScripts?.execute,api:typeof chrome.userScripts})');
      if (access.execute === 'function') return session;
      if (!browser.accessReported) {log('worker access',access);browser.accessReported=true;}
    } catch(error) { console.error('Worker check:',error.message); }
    return null;
  }, 'User-script API not ready after reload');
  browser.workerSession = loaded;
  await browser.send('Target.closeTarget', {targetId:wake.targetId});
  await evaluate(loaded, `chrome.tabs.remove(${detailsTab.id})`);
}

async function executionState(browser,windowId,generic){
 return browser.evaluate(browser.workerSession,`(async()=>{const page=await inspect(${windowId});return ${generic?'executePreview(page,"ozPreview.status()")':'(await chrome.scripting.executeScript({target:{tabId:page.tabId},func:()=>ozTextScale.status()}))[0].result'};})()`);
}
async function run(name){
 const item={width:1240,...cases[name]},result={case:name,round,source_sha256,type:item.type,url:item.url,request:item.request,events:[],outcome:'not_completed'};
 let requestedFactor=item.factor||(item.request.includes('twice')?2:1.5);
 const factorMatches=(observed,factor)=>result.scopeVerified&&(!item.anyEnlargement||factor>1)&&observed.targetConnected&&observed.selectedDetached===0&&observed.outsideChanged===0&&observed.visualSizes?.length>0
   &&observed.visualSizes.every(sample=>Math.abs(sample.effectiveFontRatio-factor)<.002&&sample.transformRetained
     &&(!sample.glyphBefore||sample.glyphAfter&&sample.glyphAfter.width>0&&sample.glyphAfter.height>0
       &&(factor>1?sample.glyphAfter.width>=sample.glyphBefore.width-1&&sample.glyphAfter.height>=sample.glyphBefore.height-1
         &&Math.max(sample.glyphAfter.width-sample.glyphBefore.width,sample.glyphAfter.height-sample.glyphBefore.height)>1
         :Math.abs(sample.glyphRatio.width-factor)<.03&&Math.abs(sample.glyphRatio.height-factor)<.03)));
 const visualFactorAudit=(observed,factor)=>({requestedFactor:factor,owners:observed.visualSizes?.length||0,glyphMeasured:observed.visualSizes?.filter(s=>s.glyphRatio).length||0,glyphExact:observed.visualSizes?.filter(s=>s.glyphRatio&&Math.abs(s.glyphRatio.width-factor)<.03&&Math.abs(s.glyphRatio.height-factor)<.03).length||0,fontExact:observed.visualSizes?.filter(s=>Math.abs(s.fontRatio-factor)<.02).length||0,unverified:observed.visualSizes?.filter(s=>!s.glyphRatio&&Math.abs(s.fontRatio-factor)>=.02).length||0});
 let browser,panel;const flush=[],started=Date.now();let stage='browser_start';
 // Dynamic ads may change unrelated inline declarations; audit the requested properties independently.
 const checkedProperties=new Set(['all',...(item.type==='text'?['font-size','zoom']:[]),...(item.type==='color'||item.contrast?['color']:[]),...(item.contrast?['background','background-color']:[]),...(item.lineHeight?['line-height']:[]),...(item.underline?['text-decoration','text-decoration-line']:[])]);
 const requestedProperties=observed=>(!item.contrast||observed.contrastVerified)&&(!item.lineHeight||observed.lineHeightVerified)&&(!item.underline||observed.underlinesVerified)&&(!item.broad||(observed.controlsRetained&&observed.linksUsable))&&(!item.generic||(!observed.colors.some(change=>!change.expected)&&!observed.styles.some(change=>!change.expected&&change.changedProperties.some(property=>checkedProperties.has(property)))));
 const log=(event,value)=>{if(typeof value==='string')value={message:value};result.events.push({event,...value});const output=value?.styles?{...value,styles:value.styles.length,colors:value.colors.length,differences:value.differences.length,contrast:value.contrast.length,properties:value.properties.length,controls:value.controls.length,visualSizes:value.visualSizes.length}:event==='preview_baseline'?{...value,selectedOwners:value.selectedOwners.length}:event==='before'?{...value,expected:value.expected?{...value.expected,text:value.expected.text.slice(0,240)}:null}:value;console.log(JSON.stringify({case:name,round,event,...output}));};
 try{
   browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN,{startUrl:item.url});if(item.generic||['text','color'].includes(item.type))await enableScripts(browser,log);stage='page_load';
   await until(()=>browser.evaluate(browser.siteSession,'document.readyState !== "loading" && document.body?.innerText.length > 30'),'Public page did not load',600);
   log('main_content_ready',await browser.evaluate(browser.siteSession,'({readyState:document.readyState,fonts:document.fonts.status})'));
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
   if(item.ynetSummary&&oracle.expected?.text){item.request=`הגדל רק את התקציר שמתחת לכותרת הראשית, שמתחיל במילים ״${oracle.expected.text.slice(0,45)}״, פי 1.5. השאר את הכותרת ואת שאר הטקסט ללא שינוי.`;result.request=item.request;}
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
         if(payload.evidence){
           const details=JSON.stringify(payload,(key,value)=>['screen_images','screen_observation'].includes(key)?undefined:value);
           // Public-site diagnostic evidence is already field-redacted by capture; never persist screenshot bytes here.
           flush.push(writeFile(`${out}/${round}-${name}-evidence-${requests.size}-${result.events.length}.json`,details));
         }
         if(screen)result.screen={view_id:screen.view_id,viewport:screen.viewport,elements:screen.elements,coverage:screen.coverage,
           page_image:screen.page_image?{width:screen.page_image.width,height:screen.page_image.height,bounds:screen.page_image.bounds}:null,
           document_bounds:screen.document_bounds};}
     }
     if(event.method==='Network.loadingFinished'&&requests.has(p.requestId)){const request=requests.get(p.requestId);requests.delete(p.requestId);
       flush.push((async()=>{const raw=await browser.send('Network.getResponseBody',{requestId:p.requestId},panel);
         const reply=JSON.parse(raw.base64Encoded?Buffer.from(raw.body,'base64').toString():raw.body);
         const request_id=reply.request_id||reply.continuation?.request_id||reply.need_screen_targets?.continuation?.request_id||request.route.match(/inspection-requests\/([^/]+)/)?.[1];
         if(request_id)result.request_ids=[...new Set([...(result.request_ids||[]),request_id])];
         log('protocol',{route:request.route,status:reply.status,kind:reply.kind,request_id,ms:Date.now()-request.at,error:reply.error?.code,missing:reply.missing});
         result.lastReply=reply;if(reply.status==='complete')result.reply=reply;})().catch(error=>log('trace_error',{message:error.message})));}});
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
   if(result.reply?.screen_binding){result.selectedAudit=await browser.evaluate(browser.siteSession,call(targets=>targets.map(target=>{const nodes=[...document.querySelectorAll(target.selector)];return {...target,matches:nodes.length,insideExpected:nodes.every(node=>globalThis.ozLiveExpectedRoots.some(root=>root.contains(node))),labels:nodes.map(node=>node.innerText?.replace(/\s+/g,' ').trim().slice(0,180))};}),result.reply.screen_binding.targets));result.scopeVerified=result.selectedAudit.length>0&&result.selectedAudit.every(target=>target.matches===1&&target.insideExpected);log('selected_scope',result.selectedAudit);}
   if(name==='walla'&&result.reply?.adaptation?.text_scale)requestedFactor=result.reply.adaptation.text_scale.factor;
   if(item.type==='description'&&view.heading==='Page description'){
     result.description=auditDescription(result.reply,oracle,result.screen);result.outcome=result.description.verified?'description_verified':'description_review_needed';
   }else if(item.type==='focus'&&view.focusReady){stage='focus';await browser.evaluate(panel,'document.getElementById("focus-target").click()');await delay(1200);
     const observed=await browser.evaluate(browser.siteSession,call(audit));log('focus_audit',observed);
     result.outcome=observed.focusMatches&&observed.pageFocused?'focus_completed':'focus_failed';
   }else if(['text','color'].includes(item.type)&&(view.previewReady||view.readingReady)){
     if(!oracle.expected)result.outcome='harness_oracle_unavailable';
     else if((!item.broad&&!oracle.expected.visible)||oracle.expected.covered)result.outcome='proposed_target_not_visible';
     else{
       if(view.readingReady){stage='reading';await browser.evaluate(panel,'document.getElementById("read-target").click()');
         view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.reading||s.previewError?s:null;},'Reading did not finish');
         result.readingMatches=!!view.reading&&view.reading.replace(/\s+/g,' ').trim()===(item.geektime?oracle.expectedRoots.map(root=>root.text).join(' '):(oracle.expected.text||oracle.expected.label));
         log('reading',{matches:result.readingMatches,status:view.preview});await browser.evaluate(panel,'document.getElementById("close-reading").click()');}
       if(view.previewReady){stage='preview';if(item.delayed)await browser.evaluate(browser.siteSession,'scrollBy(0,100)');
         result.prePreviewDrift=await browser.evaluate(browser.siteSession,call(audit));log('pre_preview_drift',result.prePreviewDrift);
         result.previewBaseline=await browser.evaluate(browser.siteSession,call(refreshEffectBaseline,Boolean(item.generic)));log('preview_baseline',result.previewBaseline);
         await browser.evaluate(panel,'document.getElementById("preview").click()');
         view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return s.preview&&!/Applying preview/.test(s.preview)?s:null;},'Preview did not finish');
         view=await until(async()=>{const s=await browser.evaluate(panel,call(state));return !s.busy&&!/Applying|Undoing/.test(s.preview)?s:null;},'Preview correction did not finish',2450);
         await delay(700);let observed=await browser.evaluate(browser.siteSession,call(audit));result.previewAudit=observed;log('preview_audit',{...observed,message:view.preview});
         const matches=observed=>item.type==='color'?observed.properties.length>0&&observed.properties.every(p=>p.colorVerified)&&observed.colors.every(c=>c.expected)&&observed.selectedDetached===0:factorMatches(observed,requestedFactor);
         result.outcome=matches(observed)&&!view.previewError?'effect_verified':'effect_not_completed';
         if(result.outcome==='effect_verified'&&!requestedProperties(observed))result.outcome='combined_effect_not_verified';
         if(view.undoReady){
           const execution=await executionState(browser,windowId,item.generic);
           result.appliedState=execution;result.appliedReceipt=execution.receipt;log('applied_state',execution);
           if(factorMatches(observed,requestedFactor)&&execution.receipt?.outcome==='accepted_with_warnings')result.outcome='accepted_with_warnings';
           for(const [surface,session] of [['page',browser.siteSession],['panel',panel]]){
             const picture=await browser.send('Page.captureScreenshot',{format:'png'},session);
             await writeFile(`${out}/${round}-${name}-${surface}.png`,Buffer.from(picture.data,'base64'));
           }
           await delay(1500);view=await browser.evaluate(panel,call(state));
           const settled=await browser.evaluate(browser.siteSession,call(audit));result.settledPreviewAudit=settled;
           result.visualFactorAudit=visualFactorAudit(settled,requestedFactor);log('visual_factor_audit',result.visualFactorAudit);
           const settledState=await executionState(browser,windowId,item.generic);result.settledState=settledState;result.initialEffectOutcome=result.outcome;
           log('applied_poll',{...settled,message:view.preview,undoReady:view.undoReady,previewError:view.previewError});
           await Promise.allSettled(flush);
           const effect=settledState.version===result.reply?.adaptation?.version&&!settledState.cleanupPending&&matches(settled)&&!settledState.error;
           const contrast=requestedProperties(settled);
           result.outcome=effect&&contrast?(settledState.receipt?.outcome==='accepted_with_warnings'?'accepted_with_warnings':'effect_verified')
             :effect?'combined_effect_not_verified':'effect_not_completed';
         }
         if(view.undoReady){stage='undo';await browser.evaluate(panel,'document.getElementById("undo-preview").click()');
           await until(async()=>/undone|cleanup/i.test((await browser.evaluate(panel,call(state))).preview),'Undo did not finish');
           await delay(700);
           const restored=await browser.evaluate(browser.siteSession,call(audit));log('undo_audit',restored);
           const execution=await executionState(browser,windowId,item.generic);
           result.undoAudit=restored;result.undoState=execution;result.receipt=execution.receipt;result.undo=(!item.broad||restored.controlsRetained)&&restored.targetConnected&&restored.selectedDetached===0&&restored.differences.filter(d=>d.expected).length===0&&restored.colors.filter(c=>c.expected).length===0&&restored.selectedStylesRestored&&execution.version===null&&!execution.cleanupPending&&(item.generic||execution.receipt?.restoration==='restored');
           if(['effect_verified','recovery_verified','accepted_with_warnings'].includes(result.outcome))result.outcome=result.undo?result.outcome+'_and_undone':'undo_failed';}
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
   completed.push({case:name,type:item.type,url:item.url,outcome:result.outcome,request_ms:result.request_ms,total_ms:result.total_ms,error:result.error,failed_stage:result.failed_stage,readingMatches:result.readingMatches,undo:result.undo,request_ids:result.request_ids,artifact:`${out}/${round}-${name}.json`});
   await writeFile(`${out}/${round}-matrix.json`,JSON.stringify(completed,null,2));
   console.log(JSON.stringify({case:name,round,outcome:result.outcome,total_ms:result.total_ms,error:result.error}));await browser?.close();}
}
const names=process.argv.slice(2);if(names.some(name=>!cases[name]))throw new Error('Unknown case');
for(const name of names.length?names:Object.keys(cases))await run(name);
