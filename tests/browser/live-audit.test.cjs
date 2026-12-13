const test=require('node:test');const assert=require('node:assert/strict');
test('public description audit checks exact IDs and all prose instead of any same-label pair',async()=>{
 const {auditDescription}=await import('../live/journey-audit.mjs');
 const rect=(x,y)=>({x,y,width:20,height:10});
 const facts=[{oracle_id:'a',label:'Read more',rect:rect(0,50),tag:'a',aliases:[],ancestors:[]},
  {oracle_id:'b',label:'Read more',rect:rect(0,0),tag:'a',aliases:[],ancestors:[]},
  {oracle_id:'c',label:'News',rect:rect(0,25),tag:'h2',aliases:[],ancestors:[]}];
 const elements=facts.map(f=>({element_id:f.oracle_id,label:f.label,kind:f.tag==='a'?'control':'heading',role:f.tag==='a'?'link':'heading',rects:[f.rect],label_complete:true,visibility:'visible'}));
 const screen={view_id:'view',elements,coverage:{complete:true,gaps:[]}};
 const reply={screen_view_id:'view',description_claims:[{subject_id:'a',relation:'above',object_id:'c'}],description:'“Read more” is above “News”.'};
 assert.equal(auditDescription(reply,{facts},screen).verified,false);
 reply.description_claims[0].subject_id='b';assert.equal(auditDescription(reply,{facts},screen).verified,true);
 reply.description+=' An invented assertion.';assert.equal(auditDescription(reply,{facts},screen).verified,false);
});
test('public Undo requires a restored receipt, retained target and complete independent audit',async()=>{
 const {auditRestoration}=await import('../live/journey-audit.mjs');
 const baseline={differences:[],stylesRestored:true,targetConnected:true,detached:0};
 assert.equal(auditRestoration(baseline,{version:null,cleanupPending:true,receipt:{restoration:'cleanup_incomplete'}}),false);
 assert.equal(auditRestoration({...baseline,detached:1},{version:null,receipt:{restoration:'restored'}}),false);
 assert.equal(auditRestoration(baseline,{version:null,receipt:{restoration:'restored'}}),true);
 assert.equal(auditRestoration(baseline,{}),false);
});
test('public description audit distinguishes adjacent fractional boxes but rejects exact duplicates',async()=>{
 const {auditDescription}=await import('../live/journey-audit.mjs');
 const rect={x:41,y:582.1875,width:451.6484375,height:15.59375};
 const facts=[{oracle_id:'paragraph',label:'Data source',rect},{oracle_id:'link',label:'Data source',rect:{...rect,y:581.6875,height:16}}];
 const screen={view_id:'view',coverage:{complete:true,gaps:[]},elements:[{element_id:'text',kind:'text',label:'Data source',label_complete:true,visibility:'visible',rects:[rect]}]};
 const reply={screen_view_id:'view',description_claims:[{subject_id:'text',relation:'present'}],description:'“Data source” is visible on the screen.'};
 assert.equal(auditDescription(reply,{facts},screen).verified,true);
 facts[1].rect=rect;assert.equal(auditDescription(reply,{facts},screen).verified,false);
});
