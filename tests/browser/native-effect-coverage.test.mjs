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

test('headline owners exclude introductory labels and visible extent excludes below-fold titles',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}.below{margin-top:1500px}</style>';
  document.body.innerHTML='<main id="cards"><article><span id="kicker">Introductory label</span><h2 id="title">Actual headline <em>nested text</em></h2><p>Summary</p></article><article class="below"><span>Another label</span><h2>Offscreen headline</h2></article></main>';
  const original=document.body.innerHTML;
  const targets=[{element_id:'cards',selector:'#cards'}];
  const obligation={obligation_id:'headlines',target_ids:['cards'],subject:'headlines',extent:'subtree',effects:[{property:'color',value:'red'}]};
  const visible=ozEffectCoverage.summarize(ozEffectCoverage.inventory({targets:targets.map(t=>({...t,node:document.querySelector(t.selector)})),obligations:[{...obligation,extent:'visible'}]}));
  ozPreview.prepareBinding('titles',['#cards'],{targets,obligations:[obligation]});
  const state=await ozPreview.apply({version:'red',url:location.href,origin:location.origin,required_selectors:[],binding_id:'titles'},async context=>{
   context.setTextStyle('#cards h2','color','red');
  });
  const colors={kicker:getComputedStyle(document.querySelector('#kicker')).color,title:getComputedStyle(document.querySelector('#title')).color};
  await ozPreview.undo();
  return {visible,state,colors,exactUndo:document.body.innerHTML===original};
 });
 assert.equal(result.visible.obligations[0].effects[0].expected,2);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].expected,3);
 assert.equal(result.state.effectReceipt.complete,true);assert.equal(result.colors.title,'rgb(255, 0, 0)');
 assert.notEqual(result.colors.kicker,'rgb(255, 0, 0)');assert.equal(result.exactUndo,true);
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

test('generic text aliases scale overlapping roots once, wrap, combine with styles and restore exact Undo',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#outer{font-size:20px;white-space:nowrap;height:22px;max-height:22px;overflow:hidden}#child{font-size:1.5em}#inner{font-size:.5em}#outside{font-size:18px;white-space:nowrap}</style>';
  document.body.innerHTML='<main id="outer" style="color:purple!important">Outer words <span id="child">Child words <em id="inner">Small words</em></span></main><aside id="outside">Outside words</aside>';
  const original=document.body.innerHTML,outside=document.querySelector('#outside'),outsideBefore=outside.outerHTML;
  const sizes=()=>['outer','child','inner'].map(id=>parseFloat(getComputedStyle(document.getElementById(id)).fontSize));
  const targets=[{element_id:'outer',selector:'#outer'},{element_id:'child',selector:'#child'}];
  const obligations=[{obligation_id:'all',target_ids:['outer','child'],subject:'text',extent:'subtree',effects:[{property:'font-size',value:2,mode:'multiply'},{property:'color',value:'black',mode:'set'}]}];
  const before=sizes();let retained;
  ozPreview.prepareBinding('generic',targets.map(t=>t.selector),{targets,obligations});
  const state=await ozPreview.apply({version:'generic',url:location.href,origin:location.origin,required_selectors:[],binding_id:'generic'},async context=>{
   retained=context;context.scaleText(2);context.allowTextWrap();context.setTextStyle('#outer','color','black');
  });
  const after=sizes(),wrap=['outer','child'].map(id=>{const node=document.getElementById(id),style=getComputedStyle(node);
   return {whiteSpace:style.whiteSpace,overflowWrap:style.overflowWrap,maxHeight:style.maxHeight,height:node.style.height};});
  const outsideUnchanged=outside.outerHTML===outsideBefore&&getComputedStyle(outside).fontSize==='18px'&&getComputedStyle(outside).whiteSpace==='nowrap';
  await ozPreview.undo();const exactUndo=document.body.innerHTML===original;
  retained.scaleText(3);retained.allowTextWrap();
  return {before,after,wrap,state,outsideUnchanged,exactUndo,lateCallsInert:document.body.innerHTML===original,version:ozPreview.status().version};
 });
 assert.deepEqual(result.before,[20,30,15]);assert.deepEqual(result.after,[40,60,30]);
 assert.deepEqual(result.wrap,Array(2).fill({whiteSpace:'normal',overflowWrap:'anywhere',maxHeight:'none',height:'auto'}));
 assert.equal(result.state.effectReceipt.complete,true);
 assert.deepEqual(result.state.effectReceipt.obligations[0].effects.map(effect=>[effect.expected,effect.satisfied]),[[3,3],[3,3]]);
 assert.equal(result.outsideUnchanged,true);assert.equal(result.exactUndo,true);assert.equal(result.lateCallsInert,true);
 assert.equal(result.version,null);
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

test('generic text aliases reject detached original bindings before changing replacement elements',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>#root{font-size:20px;white-space:nowrap}</style>';
  document.body.innerHTML='<main id="root">Original words <span style="font-size:1.5em">Relative words</span></main><aside>Outside words</aside>';
  const original=document.querySelector('#root'),originalMarkup=original.outerHTML;
  ozPreview.prepareBinding('detached',['#root']);
  const replacement=original.cloneNode(true);original.replaceWith(replacement);
  const before=document.body.innerHTML;let ran=false;
  const error=await ozPreview.apply({version:'detached',url:location.href,origin:location.origin,required_selectors:[],binding_id:'detached'},async context=>{
   ran=true;context.scaleText(2);context.allowTextWrap();
  }).then(()=>null,error=>error.message);
  return {error,ran,originalUnchanged:original.outerHTML===originalMarkup,replacementUnchanged:document.body.innerHTML===before,status:ozPreview.status()};
 });
 assert.match(result.error,/selected original target changed/);assert.equal(result.ran,false);
 assert.equal(result.originalUnchanged,true);assert.equal(result.replacementUnchanged,true);assert.equal(result.status.version,null);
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

test('a correction keeps the first-Preview relative baseline when original roots are rebound',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#text{font-size:20px}</style>';
  document.body.innerHTML='<main id="root"><p id="text">Original text</p></main>';
  const targets=[{element_id:'root',node:document.querySelector('#root')}];
  const obligations=[{obligation_id:'scale',target_ids:['root'],subject:'text',extent:'subtree',effects:[{property:'font-size',value:2,mode:'multiply'}]}];
  const correlation={request_id:'logical-request',document_id:'doc',page_version:'v',binding_id:'first'};
  const first=ozEffectCoverage.baseline(ozEffectCoverage.inventory({targets,obligations}),correlation);
  document.querySelector('#text').style.fontSize='40px';
  const second=ozEffectCoverage.baseline(ozEffectCoverage.inventory({targets,obligations}),{...correlation,binding_id:'replacement'});
  return {first:ozEffectCoverage.measure(first),second:ozEffectCoverage.measure(second)};
 });
 assert.equal(result.first.complete,true);assert.equal(result.second.complete,true);
});

test('packaged text scaling includes effect receipts without replacing appearance warnings or Undo',native,async()=>{
 const result=await fixture(async()=>{
  document.documentElement.dir='ltr';document.head.innerHTML='';
  document.body.style.cssText='margin:0;font:16px Arial';
  document.body.innerHTML='<main><div style="height:22px;overflow:hidden;width:150px"><p id="target" style="font-size:16px;margin:0">Selected words</p></div><div style="height:150px">Neighbor outside selected root</div></main>';
  const original=document.body.innerHTML;
  const seen=ozPageCapture.observeScreen('Selected words'),item=seen.elements.find(e=>e.label==='Selected words'&&e.kind==='text');
  const obligations=[{obligation_id:'enlarge',target_ids:[item.element_id],source_phrase:'double selected words',subject:'text',extent:'subtree',effects:[{property:'font-size',value:2,mode:'multiply'}]}];
  const detail=await ozPageCapture.observeScreenTargets(seen.view_id,[item.element_id],obligations,'adaptation');
  const command={url:location.href,pageVersion:seen.page_version,version:'text-scale',required_selectors:[],requestId:'text-scale',obligations,
    screenBinding:detail.binding,text_scale:{selector:detail.binding.targets[0].selector,element_ids:[item.element_id],factor:2,wrap:false}};
  const state=await ozTextScale.apply(command),polled=ozTextScale.status();
  const undo=await ozTextScale.undo();
  return {state,polled,undo,exactUndo:document.body.innerHTML===original};
 },['dom-map.js','visible-map.js','css-map.js','capture.js','text-scale.js']);
 assert.equal(result.state.version,'text-scale');assert.equal(result.state.effectReceipt.complete,true);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].expected,1);
 assert.equal(result.state.acceptedWithWarnings,true);assert.equal(result.state.receipt.outcome,'accepted_with_warnings');
 assert.equal(result.polled.effectReceipt.complete,true);assert.equal(result.undo.version,null);
 assert.equal(result.undo.receipt.restoration,'restored');assert.equal(result.exactUndo,true);
});

test('normal line-height stays unknown while useful font and color changes remain active and undoable',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#copy{line-height:normal}</style>';
  document.body.innerHTML='<main id="root"><p id="copy">Ordinary text</p></main>';
  const original=document.body.innerHTML;
  const targets=[{element_id:'root',selector:'#root'}];
  const obligations=[{obligation_id:'readable',target_ids:['root'],subject:'text',extent:'subtree',effects:[
   {property:'font-size',value:2,mode:'multiply'},{property:'line-height',value:1.5,mode:'multiply'},{property:'color',value:'red',mode:'set'}]}];
  ozPreview.prepareBinding('normal',['#root'],{targets,obligations});
  const state=await ozPreview.apply({version:'normal',url:location.href,origin:location.origin,required_selectors:[],binding_id:'normal'},async context=>{
   context.setTextStyle('#root','font-size',2,'multiply');context.setTextStyle('#root','color','red');
   context.setTextStyle('#root','line-height',1.5,'multiply');
  });
  const style=getComputedStyle(document.querySelector('#copy'));
  const actual={font:style.fontSize,color:style.color,line:style.lineHeight};
  await ozPreview.undo();
  return {state,actual,exactUndo:document.body.innerHTML===original};
 });
 assert.equal(result.state.version,'normal');assert.equal(result.actual.font,'32px');assert.equal(result.actual.color,'rgb(255, 0, 0)');
 assert.equal(result.state.effectReceipt.obligations[0].effects[1].unknown,1);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].satisfied,1);
 assert.equal(result.state.effectReceipt.obligations[0].effects[2].satisfied,1);assert.equal(result.exactUndo,true);
});

test('SVG color coverage measures painted fill instead of an ineffective inherited HTML color',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='';document.body.innerHTML='<main id="root"><svg width="200" height="50"><text x="5" y="30" fill="black">Graphic label</text></svg></main>';
  const targets=[{element_id:'root',selector:'#root'}];
  ozPreview.prepareBinding('svg',['#root'],{targets,obligations:[{obligation_id:'yellow',target_ids:['root'],subject:'text',extent:'subtree',effects:[{property:'color',value:'yellow',mode:'set'}]}]});
  const state=await ozPreview.apply({version:'svg',url:location.href,origin:location.origin,required_selectors:[],binding_id:'svg'},async context=>context.setTextStyle('#root','color','yellow'));
  const fill=getComputedStyle(document.querySelector('text')).fill;
  await ozPreview.undo();return {state,fill};
 });
 assert.equal(result.fill,'rgb(0, 0, 0)');assert.equal(result.state.effectReceipt.obligations[0].effects[0].expected,1);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].satisfied,0);
 assert.equal(result.state.effectReceipt.obligations[0].effects[0].unsatisfied,1);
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

test('elements obligations measure text properties on painted text and backgrounds on every original element',native,async()=>{
 const result=await fixture(async()=>{
  document.documentElement.dir='ltr';
  document.head.innerHTML='<style>body{font:16px Arial}#cards{background:white;color:purple}p{color:black;font-size:20px;line-height:30px;text-decoration:underline}.empty{display:inline-block;width:20px;height:12px;color:purple;font-size:8px;line-height:8px}</style>';
  document.body.innerHTML='<main id="cards"><p>Public owner</p>'+[0,1,2].map(c=>'<article>'+Array.from({length:5},(_,i)=>'<p>Card '+c+' owner '+i+'</p>').join('')+'</article>').join('')+Array.from({length:24},(_,i)=>'<div class="empty" style="background:'+(i<4?'green':'white')+'"></div>').join('')+'</main>';
  const targets=[{element_id:'cards',node:document.querySelector('#cards')}];
  const obligations=[{obligation_id:'readable',target_ids:['cards'],subject:'elements',extent:'subtree',effects:[
   {property:'color',value:'black'},{property:'font-size',value:20},{property:'line-height',value:'30px'},
   {property:'text-decoration-line',value:'underline'},{property:'background-color',value:'white'}]}];
  const inventory=ozEffectCoverage.inventory({targets,obligations}),baseline=ozEffectCoverage.baseline(inventory);
  const before=ozEffectCoverage.measure(baseline),summary=ozEffectCoverage.summarize(inventory);
  const samples=before.obligations[0].effects.at(-1).samples;
  const located=samples.every(sample=>sample.target_id==='cards'&&targets[0].node.querySelector(sample.relative_selector)?.matches('.empty'));
  for(const sample of samples)targets[0].node.querySelector(sample.relative_selector).style.backgroundColor='white';
  return {summary,before,after:ozEffectCoverage.measure(baseline),located};
 });
 const effects=result.before.obligations[0].effects;
 for(const effect of effects.slice(0,4)){assert.equal(effect.expected,16);assert.equal(effect.satisfied,16);assert.equal(effect.unsatisfied,0);}
 assert.deepEqual(result.summary.obligations[0].effects.map(effect=>effect.expected),[16,16,16,16,44]);
 assert.equal(effects[4].expected,44);assert.equal(effects[4].satisfied,40);assert.equal(effects[4].unsatisfied,4);
 assert.equal(result.located,true);assert.equal(result.after.complete,true);
 for(const sample of effects[4].samples){assert.equal(sample.tag,'div');assert.deepEqual(sample.actual,[0,128,0,1]);assert.deepEqual(sample.expected,[255,255,255,1]);}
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

test('diagnostic selectors are frozen at baseline and use the nearest original root without mutable IDs',native,async()=>{
 const result=await fixture(async()=>{
  document.head.innerHTML='<style>body{font:16px Arial}#nested{color:blue}</style>';
  document.body.innerHTML='<main id="outer"><section id="nested">Root text<p id="owner" class="before">Child text</p></section></main>';
  const outer=document.querySelector('#outer'),nested=document.querySelector('#nested'),owner=document.querySelector('#owner');
  const inventory=ozEffectCoverage.inventory({targets:[{element_id:'outer',node:outer},{element_id:'nested',node:nested}],
   obligations:[{obligation_id:'red',target_ids:['outer','nested'],subject:'elements',extent:'subtree',effects:[{property:'color',value:'red'},{property:'padding',value:'2px'}]}]});
  const baseline=ozEffectCoverage.baseline(inventory),before=ozEffectCoverage.measure(baseline);
  owner.id='changed-owner';owner.className='after';
  const firstLocation=before.obligations[0].effects[0].samples.find(sample=>sample.tag==='p').relative_selector;
  const locatedAfterRename=nested.querySelector(firstLocation)===owner;
  nested.insertBefore(document.createElement('i'),owner);
  const after=ozEffectCoverage.measure(baseline);
  return {before,after,locatedAfterRename,diagnostic:JSON.stringify(after)};
 });
 const samples=result.after.obligations[0].effects[0].samples;
 assert.equal(samples.length,2);assert.ok(samples.every(sample=>sample.target_id==='nested'));
 assert.equal(samples.find(sample=>sample.tag==='section').relative_selector,':scope');
 assert.equal(samples.find(sample=>sample.tag==='p').relative_selector,':scope > :nth-child(1)');
 assert.equal(result.locatedAfterRename,true);
 assert.equal(samples.find(sample=>sample.tag==='p').relative_selector,result.before.obligations[0].effects[0].samples.find(sample=>sample.tag==='p').relative_selector);
 assert.ok(samples.every(sample=>JSON.stringify(sample.actual)==='[0,0,255,1]'&&JSON.stringify(sample.expected)==='[255,0,0,1]'));
 assert.ok(result.after.obligations[0].effects[1].samples.every(sample=>!Object.hasOwn(sample,'actual')&&!Object.hasOwn(sample,'expected')));
 for(const value of ['changed-owner','before','after','Child text','Root text'])assert.ok(!result.diagnostic.includes(value));
});
