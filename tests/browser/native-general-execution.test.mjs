// Verify generic selected-subtree adaptation and Undo against Chrome's native DOM.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

/** Load the packaged generic executor with a selected container, text and ordinary controls. */
async function setup(browser){
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
  await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/executor.js',import.meta.url),'utf8'));
  await browser.evaluate(browser.siteSession,`document.body.innerHTML='<main id="selected"><p id="copy" style="font-size:16px">Original text</p><button id="button"><span id="label">Original action</span></button><input id="input" value="Typed value"><p id="other">Updating site content</p></main><p id="outside">Outside</p>';
    globalThis.command={url:location.href,origin:location.origin,version:'generic',required_selectors:['#selected'],binding_id:'originals'};`);
}

test('generic enlargement and contrast traverse original descendants despite benign page drift',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await setup(browser);
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      const selected=document.querySelector('#selected'),copy=document.querySelector('#copy'),button=document.querySelector('#button');
      ozPreview.prepareBinding(command.binding_id,['#selected']);
      selected.style.cssText='padding:40px;margin-top:30px';selected.className='new-layout';
      document.querySelector('#other').textContent='Unrelated site content updated';
      const before=document.body.innerHTML;let clicks=0;button.addEventListener('click',()=>clicks++);
      await ozPreview.apply(command,async context=>{
        context.setStyle(copy,'font-size','28px');context.setStyle(copy,'color','black');
        context.setStyle(copy,'background-color','white');context.setStyle(button,'font-size','24px');
      });
      button.click();const during={font:getComputedStyle(copy).fontSize,color:getComputedStyle(copy).color,
        buttonFont:getComputedStyle(button).fontSize,value:document.querySelector('#input').value,clicks};
      await ozPreview.undo();return {during,exactUndo:document.body.innerHTML===before};
    })()`);
    assert.deepEqual(result.during,{font:'28px',color:'rgb(0, 0, 0)',buttonFont:'24px',value:'Typed value',clicks:1});
    assert.equal(result.exactUndo,true);
  }finally{await browser.close();}
});

test('generic runtime refuses replaced text or controls and writes outside original subtrees',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await setup(browser);
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      const results=[];
      for(const mode of ['outside','new-child','moved-child','replaced-child','text','control-label','root-replaced']){
        document.body.innerHTML='<main id="selected"><p id="copy">Original text</p><button id="button"><span>Original action</span></button></main><aside id="outside">Outside</aside>';
        const original=document.body.innerHTML;const selected=document.querySelector('#selected'),copy=document.querySelector('#copy');
        ozPreview.prepareBinding(command.binding_id,['#selected']);let target=copy;
        if(mode==='outside')target=document.querySelector('#outside');
        if(mode==='new-child'){target=document.createElement('p');target.textContent='New site child';selected.append(target);}
        if(mode==='moved-child')document.querySelector('#outside').append(copy);
        if(mode==='replaced-child'){target=copy.cloneNode(true);copy.replaceWith(target);}
        if(mode==='text')copy.firstChild.data='Changed original words';
        if(mode==='control-label'){target=document.querySelector('#button');target.firstChild.textContent='Changed action';}
        if(mode==='root-replaced')selected.replaceWith(selected.cloneNode(true));
        const before=document.body.innerHTML;let error;
        try{await ozPreview.apply(command,async context=>context.setStyle(target,'color','red'));}catch(failure){error=failure.message;}
        results.push({mode,error,unchanged:document.body.innerHTML===before,version:ozPreview.status().version});
      }
      return results;
    })()`);
    for(const item of result){assert.match(item.error,/original|changed/);assert.equal(item.unchanged,true,item.mode);assert.equal(item.version,null);}
  }finally{await browser.close();}
});

test('generic insertion, removal and subtree moves preserve original nodes and Undo',native,async()=>{
  const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
  try{
    await setup(browser);
    const result=await browser.evaluate(browser.siteSession,`(async()=>{
      const selected=document.querySelector('#selected'),copy=document.querySelector('#copy'),button=document.querySelector('#button');
      const before=document.body.innerHTML;ozPreview.prepareBinding(command.binding_id,['#selected']);let resizeCalls=0;
      await ozPreview.apply(command,async context=>{
        context.listen(window,'resize',()=>resizeCalls++);
        context.removeNode(button);context.setStyle(button,'font-size','24px');context.insertNode(selected,button,copy);
        const fragment=document.createDocumentFragment(),note=document.createElement('p');note.textContent='Preview note';fragment.append(note);
        context.insertNode(selected,fragment);context.setStyle(note,'color','black');
      });
      const sameButton=document.querySelector('#button')===button;
      window.dispatchEvent(new Event('resize'));const duringResize=resizeCalls;
      await ozPreview.undo();window.dispatchEvent(new Event('resize'));
      return {sameButton,exactUndo:document.body.innerHTML===before,duringResize,afterUndoResize:resizeCalls};
    })()`);
    assert.equal(result.sameButton,true);assert.equal(result.exactUndo,true);
    assert.equal(result.duringResize,1);assert.equal(result.afterUndoResize,1);
  }finally{await browser.close();}
});
