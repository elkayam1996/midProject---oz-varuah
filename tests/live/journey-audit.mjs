// Independent acceptance rules: ambiguous observations and incomplete restoration never become successes.
const words=value=>String(value??'').replace(/\s+/g,' ').trim();
const bounds=rects=>({x:Math.min(...rects.map(r=>r.x)),y:Math.min(...rects.map(r=>r.y)),
 right:Math.max(...rects.map(r=>r.x+r.width)),bottom:Math.max(...rects.map(r=>r.y+r.height))});
const equal=(a,b)=>['x','y','right','bottom'].every(key=>Math.abs(a[key]-b[key])<0.1);

/** Correlate issued IDs to one independently observed node, then check every claim and rendered sentence. */
export function auditDescription(reply,oracle,screen){
 const claims=reply?.description_claims,unsupported=[];
 if(!Array.isArray(claims)||!claims.length||screen?.view_id!==reply.screen_view_id)return {verified:false,unsupported:['Missing correlated claims']};
 const issued=new Map(screen.elements.map(e=>[e.element_id,e]));
 const resolve=id=>{
  const e=issued.get(id);if(!e||!['visible','partial'].includes(e.visibility))return null;
  const candidates=oracle.facts.filter(f=>equal(bounds(e.rects),bounds(f.rects?.length?f.rects:[f.rect]))
    &&(words(f.label)===words(e.label)||f.aliases?.some(alias=>words(alias)===words(e.label))));
  return candidates.length===1?{observed:e,fact:candidates[0]}:null;
 };
 const label=e=>e.kind==='control'&&!e.label_complete?`The ${e.role||'control'} control (name unavailable)`
   :`“${e.label}”${e.label_complete?'':' (partial text)'}`;
 const terms={contains:'contains',above:'is above',below:'is below',left_of:'is to the left of',right_of:'is to the right of'};
 const sentences=[];
 for(const claim of claims){
  const a=resolve(claim.subject_id),b=claim.object_id?resolve(claim.object_id):null;
  if(!a||(claim.relation!=='present'&&!b)){unsupported.push(claim);continue;}
  if(claim.relation==='present'){
   if(claim.object_id)unsupported.push(claim);
   sentences.push(`${label(a.observed)} is visible on the screen.`);continue;
  }
  const x=bounds(a.fact.rects?.length?a.fact.rects:[a.fact.rect]),y=bounds(b.fact.rects?.length?b.fact.rects:[b.fact.rect]);
  const supports={above:x.bottom<=y.y,below:x.y>=y.bottom,left_of:x.right<=y.x,right_of:x.x>=y.right,
   contains:a.observed.kind==='group'&&b.fact.ancestors?.includes(a.fact.oracle_id)&&x.x<=y.x&&x.y<=y.y&&x.right>=y.right&&x.bottom>=y.bottom};
  if(supports[claim.relation]!==true)unsupported.push(claim);
  sentences.push(`${label(a.observed)} ${terms[claim.relation]} ${label(b.observed)}.`);
 }
 const prefix=screen.coverage.complete?'':'This describes only the part of the screen that could be checked. '
   +[...new Set(screen.coverage.gaps.map(g=>g.reason))].join('; ')+'. ';
 const proseMatches=reply.description===prefix+sentences.join(' ');
 return {claims:claims.length,verified:!unsupported.length&&proseMatches,proseMatches,unsupported};
}

/** Require product restoration plus an unchanged independently observed target and sampled page. */
export function auditRestoration(observed,state){
 return observed.targetConnected===true&&observed.detached===0&&observed.differences.length===0&&observed.stylesRestored===true
  &&state?.version===null&&!state.cleanupPending&&!state.error&&state.receipt?.restoration==='restored';
}
