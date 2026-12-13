// Observe prepared widget effects on deployed public pages in fresh native Chrome profiles.
import {fileURLToPath} from 'node:url';
import {openChrome, until} from '../browser/native-chrome.mjs';
const root=fileURLToPath(new URL('../..',import.meta.url));
if (!process.env.CHROME_FOR_TESTING_BIN) throw new Error('Set CHROME_FOR_TESTING_BIN.');
for (const url of ['https://shemshem.co.il/','https://nagish.co.il/']) {
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN,{startUrl:url});
 try {
  await until(()=>browser.evaluate(browser.siteSession,'location.protocol === "https:" && document.readyState === "complete" && document.body?.innerText.length > 50'),'Public page not loaded');
  // The deployed WordPress site defers scripts until a real user interaction.
  await browser.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:200,y:200},browser.siteSession);
  await browser.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9},browser.siteSession);
  await browser.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9},browser.siteSession);
  await until(()=>browser.evaluate(browser.siteSession,'!!document.querySelector("#NagishLiText, #pojo-a11y-toolbar")'),'Deployed widget unavailable');
  console.log(JSON.stringify({url,stage:'controls',details:await browser.evaluate(browser.siteSession,`(() => ({
    scripts:[...document.scripts].map(el=>el.src).filter(src=>/nagishli|pojo-accessibility/i.test(src)),
    controls:[...document.querySelectorAll('#NagishLiText li,#NagishLiColors li,#pojo-a11y-toolbar [data-action]')].map(el=>({tag:el.localName,text:el.textContent.trim().slice(0,80),action:el.getAttribute('data-action'),cls:el.className,html:el.outerHTML.slice(0,1000)})),
  }))()`)}));
  await browser.evaluate(browser.siteSession,`(() => {
    globalThis.widgetSamples=[...document.querySelectorAll('h1,h2,h3,p,a,span,input')].filter(el=>el.getClientRects().length && !el.closest('#NagishLiTag,#pojo-a11y-toolbar') && (el.textContent.trim() || el.localName==='input')).slice(0,100).map(el=>({el,inline:el.getAttribute('style'),size:getComputedStyle(el).fontSize,color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor,text:el.textContent,value:el.value}));
    globalThis.widgetRead=()=>({bodyClasses:document.body.className,rootStyle:document.documentElement.getAttribute('style'),samples:widgetSamples.length,changed:widgetSamples.flatMap((sample,index)=>{const el=sample.el;const style=getComputedStyle(el);return style.fontSize!==sample.size||style.color!==sample.color||style.backgroundColor!==sample.background||el.getAttribute('style')!==sample.inline ? [{index,tag:el.localName,before:sample.size,after:style.fontSize,inlineRestored:el.getAttribute('style')===sample.inline,colorChanged:style.color!==sample.color,backgroundChanged:style.backgroundColor!==sample.background}] : []}),textPreserved:widgetSamples.every(sample=>sample.el.textContent===sample.text),valuesPreserved:widgetSamples.every(sample=>sample.el.value===sample.value)});
  })()`);
  for (const action of ['larger','normal','contrast','reset']) {
   const result=await browser.evaluate(browser.siteSession,`(async () => {
    const action=${JSON.stringify(action)};
    const textMenu=document.querySelector('#NagishLiText');
    let button;
    if(textMenu) {
      const menu=document.querySelector(action==='contrast'||action==='reset'?'#NagishLiColors':'#NagishLiText');
      const label=action==='larger'?'גדול יותר':action==='contrast'?'כבדי ראייה':'רגיל';
      button=[...menu.querySelectorAll('li')].find(el=>el.textContent.includes(label))?.querySelector(':scope > div');
    } else {
      const wanted={larger:'resize-plus',normal:'reset',contrast:'high-contrast',reset:'reset'}[action];
      button=[...document.querySelectorAll('#pojo-a11y-toolbar [data-action]')].find(el=>el.getAttribute('data-action')===wanted);
    }
    if(!button) return {action,unavailable:true};
    const before=performance.now();button.click();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {action,activation:'DOM click on deployed widget control',elapsedMs:Math.round(performance.now()-before),...widgetRead()};
   })()`);
   console.log(JSON.stringify({url,stage:'effect',...result}));
  }
 } catch(error) {console.log(JSON.stringify({url,stage:'blocked',message:error.message}));}
 finally {await browser.close();}
}
