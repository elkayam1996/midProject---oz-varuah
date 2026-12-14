// Verify original-owner measurements, tracked descendant styles and exact Undo in native Chrome.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {openChrome,until} from './native-chrome.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url));
const native={skip:!process.env.CHROME_FOR_TESTING_BIN&&'Set CHROME_FOR_TESTING_BIN.',timeout:90_000};

/** Run one isolated fixture with the production inventory and journal. */
async function fixture(run,files=[]){
 const browser=await openChrome(root,process.env.CHROME_FOR_TESTING_BIN);
 try{
  await until(()=>browser.evaluate(browser.siteSession,'document.readyState === "complete"'),'Fixture did not load');
  for(const file of ['effect-coverage.js','executor.js',...files])
   await browser.evaluate(browser.siteSession,await readFile(new URL('../../extension/'+file,import.meta.url),'utf8'));
  return await browser.evaluate(browser.siteSession,`(${run.toString()})()`);
 }finally{await browser.close();}
}

test('three cards count actual text owners, override child colors and restore exact Undo',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial;color:#123}.cards{display:contents}.cards h2{color:blue!important}.cards p{color:green}.cards a{color:purple}.below{margin-top:1500px}</style>';
  document.body.innerHTML='<article id="main"><h1>Main story</h1><p>Main copy</p></article><section class="cards">'+[1,2,3].map(n=>'<article id="card'+n+'" class="'+(n===3?'below':'')+'"><span>Kicker '+n+'</span><h2>Headline '+n+'</h2><p>Card copy</p><a href="#">Read more</a></article>').join('')+'</section>';
  const original=document.body.innerHTML,main=document.querySelector('#main').outerHTML;
  const targets=[1,2,3].map(n=>({element_id:'card-'+n,selector:'#card'+n}));
  const obligations=[{obligation_id:'yellow',target_ids:targets.map(t=>t.element_id),source_phrase:'all text in the three cards yellow',extent:'subtree',subject:'text',effects:[{property:'color',value:'yellow',mode:'set'}]}];
  const options={targets,obligations,correlation:{request_id:'three-cards',document_id:'doc',page_version:'page'}};
  const command={version:'parents',url:location.href,origin:location.origin,required_selectors:[],binding_id:'originals'};
  ozPreview.prepareBinding(command.binding_id,targets.map(t=>t.selector),options);
  const parent=await ozPreview.apply(command,async context=>{for(const t of targets)context.setStyle(t.selector,'color','yellow');});
  await ozPreview.undo();
  ozPreview.prepareBinding(command.binding_id,targets.map(t=>t.selector),options);
  const all=await ozPreview.apply({...command,version:'children'},async context=>{for(const t of targets)context.setTextStyle(t.selector,'color','yellow');});
  const mainUnchanged=document.querySelector('#main').outerHTML===main;
  await ozPreview.undo();
  return {parent:parent.effectReceipt,all:all.effectReceipt,mainUnchanged,exactUndo:document.body.innerHTML===original,scrollY};
 });
 const first=result.parent.obligations[0].effects[0],last=result.all.obligations[0].effects[0];
 assert.equal(first.expected,12);assert.equal(first.satisfied,3);assert.equal(first.unsatisfied,9);
 assert.equal(first.samples.length,5);assert.equal(result.parent.has_gaps,true);
 assert.equal(last.expected,12);assert.equal(last.satisfied,12);assert.equal(result.all.complete,true);
 assert.equal(result.mainUnchanged,true);assert.equal(result.exactUndo,true);assert.equal(result.scrollY,0);
});

test('overlapping roots multiply relative font and line-height once from their original baselines',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#outer{font-size:20px;line-height:30px}#child{font-size:1.5em;line-height:1.2}</style>';
  document.body.innerHTML='<main id="outer">Outer words <span id="child">Child words <em id="inner" style="font-size:.5em">Small words</em></span></main>';
  const original=document.body.innerHTML;
  const targets=[{element_id:'outer',selector:'#outer'},{element_id:'child',selector:'#child'}];
  const effects=[{property:'font-size',value:2,mode:'multiply'},{property:'line-height',value:1.5,mode:'multiply'}];
  const obligations=[{obligation_id:'all',target_ids:['outer','child'],subject:'text',extent:'subtree',effects},
   {obligation_id:'nested',target_ids:['child'],subject:'text',extent:'subtree',effects}];
  const sizes=()=>['outer','child','inner'].map(id=>{const s=getComputedStyle(document.getElementById(id));return [parseFloat(s.fontSize),parseFloat(s.lineHeight)];});
  const before=sizes();
  ozPreview.prepareBinding('overlap',targets.map(t=>t.selector),{targets,obligations});
  const state=await ozPreview.apply({version:'multiply',url:location.href,origin:location.origin,required_selectors:[],binding_id:'overlap'},async context=>{
   for(const target of targets){context.setTextStyle(target.selector,'font-size',2,'multiply');context.setTextStyle(target.selector,'line-height',1.5,'multiply');}
  });
  const after=sizes();await ozPreview.undo();
  return {before,after,state,exactUndo:document.body.innerHTML===original};
 });
 assert.deepEqual(result.after,result.before.map(([font,line])=>[font*2,line*1.5]));
 assert.equal(result.state.effectReceipt.complete,true);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].expected,3);
 assert.equal(result.state.effectReceipt.obligations[1].effects[0].expected,2);
 assert.equal(result.exactUndo,true);
});

test('generic text aliases cannot write through retained calls after cancellation',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>#root{font-size:20px;white-space:nowrap}</style>';
  document.body.innerHTML='<main id="root">Original words <span style="font-size:1.5em">Relative words</span></main><aside>Outside words</aside>';
  const original=document.body.innerHTML;let retained,release;
  ozPreview.prepareBinding('cancel',['#root']);
  const pending=ozPreview.apply({version:'cancel',url:location.href,origin:location.origin,required_selectors:[],binding_id:'cancel',operation_id:'cancel-operation'},async context=>{
   retained=context;context.scaleText(2);context.allowTextWrap();await new Promise(resolve=>{release=resolve;});
  }).then(()=>null,error=>error.message);
  const applied=document.body.innerHTML!==original;
  await ozPreview.cancel('cancel-operation');const error=await pending;
  retained.scaleText(3);retained.allowTextWrap();release();
  return {applied,error,exactUndo:document.body.innerHTML===original,status:ozPreview.status()};
 });
 assert.equal(result.applied,true);assert.match(result.error,/cancelled/);
 assert.equal(result.exactUndo,true);assert.equal(result.status.version,null);assert.equal(result.status.cleanupPending,false);
});

test('effective zoom, existing background and underline are measured; unsupported and obscured effects stay unknown',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#root{background:white}#root a{text-decoration:underline}#unknown{filter:blur(1px)}</style>';
  document.body.innerHTML='<main id="root"><a id="link" href="#">Existing link</a><p id="copy">Text</p><input value="PRIVATE_FIELD"><textarea>PRIVATE_AREA</textarea><p id="unknown">Filtered words</p></main>';
  const root=document.querySelector('#root');
  const obligations=[{obligation_id:'size',target_ids:['root'],subject:'text',extent:'subtree',effects:[{property:'font-size',value:2,mode:'multiply'},{property:'background-color',value:'white'},{property:'padding',value:'2px'}]},
   {obligation_id:'links',target_ids:['root'],subject:'links',extent:'subtree',effects:[{property:'text-decoration',value:'underline'}]},
   {obligation_id:'unknown',target_ids:['unknown'],subject:'text',extent:'subtree',effects:[{property:'color',value:'black'}]}];
  const inventory=ozEffectCoverage.inventory({targets:[{element_id:'root',node:root},{element_id:'unknown',node:document.querySelector('#unknown')}],obligations});
  const baseline=ozEffectCoverage.baseline(inventory);
  root.style.zoom='2';
  const enlarged=ozEffectCoverage.measure(baseline);
  root.style.zoom='1';document.querySelector('#copy').remove();
  const removed=ozEffectCoverage.measure(baseline);
  return {enlarged,removed,diagnostic:JSON.stringify(enlarged)};
 });
 const effects=result.enlarged.obligations[0].effects;
 assert.equal(effects[0].expected,5);assert.equal(effects[0].satisfied,5);
 assert.equal(effects[1].satisfied,4);assert.equal(effects[1].unknown,1);
 assert.equal(effects[2].unknown,5);assert.equal(effects[2].method,'unmeasured');
 assert.equal(result.enlarged.obligations[1].effects[0].satisfied,1);
 assert.equal(result.enlarged.obligations[2].effects[0].unknown,1);
 assert.equal(result.removed.obligations[0].effects[0].unavailable,1);
 assert.ok(!result.diagnostic.includes('PRIVATE_'));assert.ok(!result.diagnostic.includes('Existing link'));
});

test('masked form controls remain text owners without exporting values and preserve live state on Undo',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body,input,textarea,select{font:16px Arial;color:black}</style>';
  document.body.innerHTML='<main id="root"><label>Label <input id="input" value="PRIVATE_INPUT"></label><textarea id="area">PRIVATE_AREA</textarea><select id="select"><option>PRIVATE_OPTION</option></select><input id="password" type="password" value="PRIVATE_PASSWORD"></main>';
  document.querySelector('#input').value='PRIVATE_LIVE';
  const nodes=['input','area','select','password'].map(id=>document.getElementById(id));
  const values=nodes.map(node=>node.value),original=document.body.innerHTML;
  const targets=[{element_id:'root',selector:'#root'}];
  ozPreview.prepareBinding('fields',['#root'],{targets,obligations:[{obligation_id:'readable',target_ids:['root'],subject:'text',extent:'subtree',effects:[{property:'font-size',value:2,mode:'multiply'},{property:'color',value:'red',mode:'set'}]}]});
  const state=await ozPreview.apply({version:'fields',url:location.href,origin:location.origin,required_selectors:[],binding_id:'fields'},async context=>{
   context.setTextStyle('#root','font-size',2,'multiply');context.setTextStyle('#root','color','red');
  });
  const styles=nodes.map(node=>({font:getComputedStyle(node).fontSize,color:getComputedStyle(node).color}));
  const valuesUnchanged=nodes.every((node,index)=>node.value===values[index]);
  await ozPreview.undo();
  return {state,styles,valuesUnchanged,exactUndo:document.body.innerHTML===original,undoValuesUnchanged:nodes.every((node,index)=>node.value===values[index])};
 });
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].expected,5);
 assert.equal(result.state.effectReceipt.complete,true);
 assert.ok(result.styles.every(style=>style.font==='32px'&&style.color==='rgb(255, 0, 0)'));
 assert.equal(result.valuesUnchanged,true);assert.equal(result.undoValuesUnchanged,true);assert.equal(result.exactUndo,true);
 assert.ok(!JSON.stringify(result.state.effectReceipt).includes('PRIVATE_'));
});

test('elements text effects include SVG paint and safe controls without reading or reporting field values',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body,button,input,textarea,select{font:16px Arial;color:black}.empty{width:30px;height:20px;color:purple}</style>';
  document.body.innerHTML='<main id="root"><div class="empty"></div><button>Visible button</button><input value="PRIVATE_INPUT"><textarea>PRIVATE_AREA</textarea><select><option>PRIVATE_OPTION</option></select><svg width="200" height="60"><text x="0" y="25" fill="red">Graphic<tspan> label</tspan></text></svg><p>Visible copy</p></main>';
  for(const node of document.querySelectorAll('input,textarea,select'))Object.defineProperty(node,'value',{get(){throw new Error('Field value was read');},set(){throw new Error('Field value was written');},configurable:true});
  const root=document.querySelector('#root'),obligations=[{obligation_id:'black',target_ids:['root'],subject:'elements',extent:'subtree',effects:[{property:'color',value:'black'}]}];
  const baseline=ozEffectCoverage.baseline(ozEffectCoverage.inventory({targets:[{element_id:'root',node:root}],obligations}));
  const receipt=ozEffectCoverage.measure(baseline);
  return {receipt,diagnostic:JSON.stringify(receipt),located:receipt.obligations[0].effects[0].samples.every(sample=>root.querySelector(sample.relative_selector)?.localName===sample.tag)};
 });
 const effect=result.receipt.obligations[0].effects[0];
 assert.equal(effect.expected,7);assert.equal(effect.satisfied,5);assert.equal(effect.unsatisfied,2);assert.equal(result.located,true);
 assert.deepEqual(effect.samples.map(sample=>sample.tag).sort(),['text','tspan']);
 assert.ok(effect.samples.every(sample=>JSON.stringify(sample.actual)==='[255,0,0,1]'&&JSON.stringify(sample.expected)==='[0,0,0,1]'));
 assert.ok(!result.diagnostic.includes('PRIVATE_'));assert.ok(!result.diagnostic.includes('Visible copy'));assert.ok(!result.diagnostic.includes('Graphic'));
});
