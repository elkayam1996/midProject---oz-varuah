// Map rendered document regions to original DOM nodes while retaining independent viewport facts.
(() => {
  if (globalThis.ozVisibleMap) return;
  const headingSelector = 'h1,h2,h3,h4,h5,h6,[role="heading"]';
  const controlSelector = 'a[href],button,input,select,textarea,summary,[role="button"],[role="link"],[role="searchbox"],[role="textbox"],[role="combobox"],[role="tab"]';
  const groupSelector = 'main,section,article,nav,header,footer,aside,form,dialog,[role="dialog"],[role="region"],[role="navigation"],[role="main"],[role="article"],[role="complementary"]';
  const pageGroupSelector = 'ul,ol,dl,fieldset,table,[role="group"],[role="list"],[role="listitem"],[role="radiogroup"],[role="tree"],[role="grid"]';
  const textOwnerSelector = 'p,li,blockquote,dt,dd,th,td';
  const protectedSelector = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])';
  const ignoredSelector = 'script,style,template,noscript,svg,textarea,select,[contenteditable]:not([contenteditable="false"])';
  const LIMIT = 2000;
  // For an item that was found but that an open dialog is in front of.
  const BEHIND_DIALOG = "It's under the site's message. Close the message, then ask again."; // the words the panel uses for a covered item
  // For an item that was found but that the page is not showing now, such as a bar that hides while scrolling.
  const NOT_SHOWN = 'I found it, but the page is not showing it right now. Scroll to the top of the page, or open the menu that holds it, then ask again.';
  const ITEM_CHANGED = 'That item changed on the page before I could use it. Send the request again.';
  const landmarkRoles = {dialog:'dialog',main:'main',nav:'navigation',header:'banner',footer:'contentinfo',form:'form',aside:'complementary'};
  const rect = ({x,y,width,height}) => ({x,y,width,height});
  // One space for each run of white space, trimmed. A page can hold half of a two-part character, such as a cut emoji,
  // and the service refuses a whole request that carries one, so it is replaced.
  const compact = value => String(value ?? '').replace(/\s+/g,' ').trim().toWellFormed();
  const overlap = (a,b) => {
    const x=Math.max(a.x,b.x), y=Math.max(a.y,b.y);
    return {x,y,width:Math.max(0,Math.min(a.x+a.width,b.x+b.width)-x),height:Math.max(0,Math.min(a.y+a.height,b.y+b.height)-y)};
  };
  const fits = (a,b) => a.x>=b.x-0.5 && a.y>=b.y-0.5 && a.x+a.width<=b.x+b.width+0.5 && a.y+a.height<=b.y+b.height+0.5;

  const everywhere = {x:-1e9,y:-1e9,width:2e9,height:2e9};
  const meets = (boxes,clip) => boxes.some(box=>{const part=overlap(box,clip);return part.width&&part.height;});

  /** Input: one or more rectangles. Work: enclose them all. Output: the smallest rectangle covering them. */
  const envelope = boxes => {
    const x=Math.min(...boxes.map(box=>box.x)),y=Math.min(...boxes.map(box=>box.y));
    return {x,y,width:Math.max(...boxes.map(box=>box.x+box.width))-x,height:Math.max(...boxes.map(box=>box.y+box.height))-y};
  };

  /** Detect opposing percentage insets that leave no painted area on at least one axis. */
  function hasEmptyInset(clipPath) {
    const inset=/^inset\(([^()]*)\)(?: [\w-]+)?$/.exec(clipPath);
    if(!inset)return false;
    const [top,right=top,bottom=top,left=right]=inset[1].split(' round ',1)[0].trim().split(/\s+/);
    const percentage=value=>value.endsWith('%')?parseFloat(value):NaN;
    return percentage(top)+percentage(bottom)>=100||percentage(left)+percentage(right)>=100;
  }

  /** Own one active screen observation and resolve its issued references locally. */
  function buildVisibleMap(document, domIndex) {
    const view=document.defaultView;
    let active;
    let viewportRevision=0,paintOnly=[],pixelCapture;
    const moved=()=>viewportRevision++;
    // A ticker or nested scroller does not change the screenshot's coordinate system.
    document.addEventListener('scroll',event=>{
      if(event.target===document||event.target===view||event.target===document.scrollingElement)moved();
    },true);
    document.addEventListener('visibilitychange',moved);
    const resized=()=>{
      if(!pixelCapture){moved();return;}
      // Only Chrome's synthetic 1x1/restored viewport is tolerated. Other resize shapes stay invalidating.
      const current=viewport(),synthetic=current.width<=1&&current.height<=1;
      if(!synthetic&&JSON.stringify(current)!==JSON.stringify(pixelCapture.viewport))moved();
      pixelCapture.masks.push(...boundaries([...document.querySelectorAll('*')],active.fullPage).masks);
    };
    view.addEventListener('resize',resized);
    view.visualViewport?.addEventListener('scroll',moved);
    view.visualViewport?.addEventListener('resize',resized);
    const bindings=new Map();

    /** Record CSS-pixel viewport dimensions and the independent device scale. */
    function viewport() {
      const visual=view.visualViewport;
      return {width:view.innerWidth,height:view.innerHeight,scroll_x:view.scrollX,scroll_y:view.scrollY,
        visual_width:visual?.width??view.innerWidth,visual_height:visual?.height??view.innerHeight,
        visual_offset_x:visual?.offsetLeft??0,visual_offset_y:visual?.offsetTop??0,
        visual_scale:visual?.scale??1,device_pixel_ratio:view.devicePixelRatio||1};
    }
    function viewportRect() {
      const v=viewport();return {x:v.visual_offset_x,y:v.visual_offset_y,width:v.visual_width,height:v.visual_height};
    }

    /** Bound loaded document pixels in document CSS coordinates, without scrolling or loading more content. */
    function documentBounds() {
      const root=document.documentElement,body=document.body;
      const width=Math.max(view.innerWidth,root.scrollWidth,body?.scrollWidth||0);
      // Root RTL overflow extends left of document zero; preserve that document-coordinate origin.
      const x=view.getComputedStyle(root).direction==='rtl'?Math.min(0,view.innerWidth-width):0;
      return {x,y:0,width,height:Math.max(view.innerHeight,root.scrollHeight,body?.scrollHeight||0)};
    }
    function captureRect(fullPage=false) {
      const bounds=documentBounds();return fullPage?{...bounds,x:bounds.x-view.scrollX,y:bounds.y-view.scrollY}:viewportRect();
    }

    /** Intersect rendered document geometry with local clipping ancestors, preserving root scrolling.
     *  With `held` ({boxes}: where an item is drawn), answer for an item the person may have to scroll to: a box they
     *  can scroll cuts only what lies beyond its scroll distance, and from there outward that box is what has to be on
     *  the page, so it takes the item's place in held.boxes. */
    function clipFor(element, includeSelfOverflow=true, fullPage=false, held=null) {
      let clip=held?everywhere:captureRect(fullPage);
      for(let node=element;node;node=node.parentElement){
        const style=view.getComputedStyle(node);
        // Accessibility-tree exclusions do not hide rendered pixels.
        if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'
          ||style.contentVisibility==='hidden'||Number(style.opacity)===0)return null;
        // An empty clip leaves client rects behind while suppressing the element's paint.
        if(style.display!=='contents'&&hasEmptyInset(style.clipPath))return null;
        // Root overflow applies to the viewport, not a scroll-offset client rectangle.
        const rootStyle=node===document.body?view.getComputedStyle(document.documentElement):null;
        const viewportOverflow=node===document.documentElement||(node===document.body
          &&rootStyle.overflowX==='visible'&&rootStyle.overflowY==='visible'
          &&rootStyle.contain==='none'&&style.contain==='none');
        if(!viewportOverflow&&(includeSelfOverflow||node!==element)&&/hidden|clip|auto|scroll/.test(style.overflowX+' '+style.overflowY)){
          const bounds=node.getBoundingClientRect();
          const box={x:bounds.x+node.clientLeft,y:bounds.y+node.clientTop,width:node.clientWidth,height:node.clientHeight};
          const room=held&&box.width&&box.height;
          const scrollsX=room&&/auto|scroll/.test(style.overflowX),scrollsY=room&&/auto|scroll/.test(style.overflowY);
          // Its content lies up to the scroll distance away, on either side: right-to-left and reversed boxes scroll
          // to negative positions. The scale turns the box's own pixels into window pixels.
          const scale=bounds.width/node.offsetWidth||1;
          if(scrollsX){const far=node.scrollWidth-node.clientWidth;box.x-=(node.scrollLeft+far)*scale;box.width=(box.width+2*far)*scale;}
          if(scrollsY){const far=node.scrollHeight-node.clientHeight;box.y-=(node.scrollTop+far)*scale;box.height=(box.height+2*far)*scale;}
          if(/hidden|clip|auto|scroll/.test(style.overflowX)){
            const x=Math.max(clip.x,box.x),right=Math.min(clip.x+clip.width,box.x+box.width);
            clip={...clip,x,width:Math.max(0,right-x)};
          }
          if(/hidden|clip|auto|scroll/.test(style.overflowY)){
            const y=Math.max(clip.y,box.y),bottom=Math.min(clip.y+clip.height,box.y+box.height);
            clip={...clip,y,height:Math.max(0,bottom-y)};
          }
          if(scrollsX||scrollsY){
            if(!meets(held.boxes,clip))return null;
            held.boxes=[rect(bounds)];clip=everywhere;
          }
        }
      }
      if(held)clip=overlap(clip,captureRect(fullPage));
      return clip.width&&clip.height?clip:null;
    }

    /** Input: an element, the rectangles it is drawn in, and `reach` as for shows().
     *  Work: apply clipFor to them. Output: the rectangle that has to be on the page, or null. */
    function shownAt(element, rects, reach) {
      const held={boxes:rects.map(rect).filter(box=>box.width&&box.height)};
      const clip=clipFor(element,false,reach,reach?held:null);
      return clip&&meets(held.boxes,clip)?envelope(held.boxes):null;
    }

    /** Input: an element of the page, and `reach`: true to count what the person can scroll to, false for the window
     *  as it is now.
     *  Work: say whether the page shows it, by observation's own clipping rule. An element with display: contents is
     *  drawn by its text and its children.
     *  Output: the rectangle that has to be on the page for it to be seen (the element, or the outermost scroll box
     *  holding it), or null when the page does not show it. */
    function shows(element, reach=true) {
      if(view.getComputedStyle(element).display!=='contents')return shownAt(element,[...element.getClientRects()],reach);
      for(const child of element.childNodes){
        let found=null;
        if(child.nodeType===1)found=shows(child,reach);
        else if(child.nodeType===3&&child.textContent.trim()){
          const range=document.createRange();range.selectNodeContents(child);
          found=shownAt(element,[...range.getClientRects()],reach);
        }
        if(found)return found;
      }
      return null;
    }

    /** Recognize empty hit areas with no paint; this does not authorize pointer activation through them. */
    function transparentHitArea(element) {
      if(!element?.matches('a,div,span')||element.childElementCount||compact(element.textContent))return false;
      const style=view.getComputedStyle(element),clear=color=>['rgba(0, 0, 0, 0)','transparent',''].includes(color);
      if(!clear(style.backgroundColor)||style.backgroundImage!=='none'||style.boxShadow!=='none'
        ||style.filter!=='none'||(style.backdropFilter&&style.backdropFilter!=='none')
        ||(style.maskImage&&style.maskImage!=='none')||style.outlineStyle!=='none')return false;
      if(['Top','Right','Bottom','Left'].some(side=>parseFloat(style['border'+side+'Width'])>0&&!clear(style['border'+side+'Color'])))return false;
      return ['::before','::after'].every(pseudo=>['none','normal'].includes(view.getComputedStyle(element,pseudo).content));
    }

    /** Sample painted stacking while allowing non-hit-testable text to remain observable. */
    function exposure(element, boxes) {
      // Hit testing ignores click-through paint. Refuse uncertain overlaps instead of certifying text behind them.
      if(paintOnly.some(other=>other.element!==element&&!other.element.contains(element)&&!element.contains(other.element)
        &&boxes.some(box=>other.boxes.some(cover=>{const part=overlap(box,cover);return part.width&&part.height;}))))return 'uncertain';
      let clear=0,blocked=0,uncertain=0;
      for(const box of boxes.slice(0,12)){
        for(const fraction of [0.2,0.5,0.8]){
          const x=box.x+box.width*fraction,y=box.y+box.height/2;
          let hit=document.elementFromPoint(x,y);
          if(hit&&!element.contains(hit)&&transparentHitArea(hit))
            hit=document.elementsFromPoint(x,y).find(node=>element.contains(node)||!transparentHitArea(node));
          if(hit&&(element===hit||element.contains(hit)))clear++;
          else if(view.getComputedStyle(element).pointerEvents==='none'&&hit?.contains(element))clear++;
          else if(hit&&hit.contains(element))uncertain++;
          else blocked++;
        }
      }
      return !clear ? (uncertain?'uncertain':'covered') : blocked||uncertain?'partial':'visible';
    }

    /** Read only text fragments with rendered rectangles inside the clipping boundary. */
    function visibleText(element, clip, fullPage=false) {
      const walker=document.createTreeWalker(element,view.NodeFilter.SHOW_TEXT);
      let text='',complete=true; const painted=[];
      for(let node=walker.nextNode();node;node=walker.nextNode()){
        if(!node.data.trim())continue;
        const owner=node.parentElement;
        const ownerClip=clipFor(owner,true,fullPage);
        if(owner.closest(ignoredSelector)||!ownerClip){complete=false;continue;}
        const textClip=overlap(clip,ownerClip);
        // A text line's rectangle is taller than its line-height, so inside a clipping headline the first and last
        // lines stick out by a few pixels: allow 15% of the rectangle's own height vertically, nothing sideways.
        const inside=box=>fits(box,{x:textClip.x,y:textClip.y-box.height*0.15,width:textClip.width,height:textClip.height+box.height*0.3});
        const range=document.createRange();range.selectNodeContents(node);
        const boxes=[...range.getClientRects()].filter(r=>r.width&&r.height);
        if(boxes.length&&boxes.every(inside)){text+=' '+node.data;painted.push(...boxes.map(rect));continue;}
        complete=false;
        if(!boxes.some(box=>overlap(box,textClip).width&&overlap(box,textClip).height))continue;
        // Character ranges are needed only for partially clipped text, not every visible label.
        // A space at a line wrap has no rectangle; keep one space where it separated two kept characters.
        let fragment='',gap=false;
        for(let offset=0;offset<node.length;offset++){
          range.setStart(node,offset);range.setEnd(node,offset+1);
          const pieces=[...range.getClientRects()].filter(r=>r.width&&r.height);
          if(!pieces.length&&/\s/.test(node.data[offset])){gap=true;continue;}
          if(pieces.length&&pieces.every(inside)){fragment+=(gap&&fragment?' ':'')+node.data[offset];gap=false;painted.push(...pieces.map(rect));}
        }
        text+=' '+fragment;
      }
      return {text:compact(text),complete,painted};
    }

    /** Describe one rendered node, keeping name evidence separate from editable values. */
    function describe(element,fullPage=false,inferredGroup=false) {
      const clip=clipFor(element,false,fullPage);
      const excluded=element.closest(ignoredSelector);
      // A field's editable contents are protected; its outer control, label and geometry are still observable.
      if(!clip||(excluded&&!(excluded===element&&element.matches(controlSelector)))||!(element instanceof view.HTMLElement))return null;
      let boxes=[...element.getClientRects()].map(rect).filter(box=>box.width&&box.height);
      let geometrySource='own',descendantPaint;
      const boxless=fullPage&&view.getComputedStyle(element).display==='contents';
      if(!boxes.length&&boxless){
        boxes=[...element.querySelectorAll('*')].flatMap(child=>{
          const childClip=clipFor(child,false,true);
          return childClip?[...child.getClientRects()].map(box=>overlap(rect(box),childClip)).filter(box=>box.width&&box.height):[];
        });
        if(boxes.length){
          descendantPaint=boxes;
          const x=Math.min(...boxes.map(box=>box.x)),y=Math.min(...boxes.map(box=>box.y));
          boxes=[{x,y,width:Math.max(...boxes.map(box=>box.x+box.width))-x,height:Math.max(...boxes.map(box=>box.y+box.height))-y}];
          geometrySource='descendants';
        }
      }
      const visible=boxes.map(box=>overlap(box,clip)).filter(box=>box.width&&box.height);
      if(!visible.length)return null;
      let role=domIndex.screenRole(element);
      const kind=element.matches(headingSelector)?'heading':element.matches(controlSelector)?'control'
        :element.matches(groupSelector)||boxless||inferredGroup||(fullPage&&element.matches(pageGroupSelector))?'group':element.localName==='img'?'media':'text';
      let label, labelComplete=true, painted=descendantPaint??visible;
      if(kind==='control'){
        const name=domIndex.screenName(element);
        label=name.status==='named'?name.value:role||element.localName;
        labelComplete=name.status==='named';
        // Image/icon-only controls may have a safe accessible name but no visible text.
      }else if(kind==='group'){
        // A group's own tag or role is only a descriptor: its name is complete only when the page gave it an aria-label.
        const named=compact(element.getAttribute('aria-label'));
        label=named||element.getAttribute('role')||element.localName;labelComplete=Boolean(named);
        // A native landmark or dialog has no authored role; report the one it implies so a description can tell them apart.
        role??=landmarkRoles[element.localName]??null;
      }else if(kind==='media')label=element.getAttribute('alt');
      else{const content=visibleText(element,clip,fullPage);label=content.text;labelComplete=content.complete;painted=content.painted;}
      if(!compact(label))return null;
      const onScreen=painted.map(box=>overlap(box,viewportRect())).filter(box=>box.width&&box.height);
      const inViewport=visible.some(box=>{const part=overlap(box,viewportRect());return part.width&&part.height;});
      // Hit testing is a viewport API. Offscreen rendered content is eligible only for adaptation.
      let visibility=onScreen.length?exposure(element,onScreen):'visible';
      // Partly occluded prose has no trustworthy full transcription. A control's safe accessible name
      // remains independent of its pixels; a suffix button can cover part of a usable input's box.
      if(visibility==='partial'&&!['group','control'].includes(kind))visibility='uncertain';
      if(fullPage&&inViewport&&painted.some(box=>!fits(box,viewportRect()))&&visibility==='visible')visibility='partial';
      // Only a word for how a combobox is used, never the field's value: search input, other typing field, or neither.
      const typing=role!=='combobox'?null:element.matches('input[type="search"]')?'search'
        :(element.matches('input:not([type="button"],[type="submit"],[type="reset"],[type="image"],[type="checkbox"],[type="radio"],[type="range"],[type="color"],[type="file"],[type="hidden"]),textarea')
          ||element.matches('[contenteditable]:not([contenteditable="false"])'))?'text':null;
      return {element_id:domIndex.elementId(element),kind,label:compact(label),...(role?{role}:{}),...(typing?{typing}:{}),
        rects:visible,visibility:visibility==='visible'&&boxes.some(box=>!fits(box,clip))?'partial':visibility,
        label_complete:labelComplete,in_viewport:inViewport,geometry_source:geometrySource};
    }

    /** Bound private painted descendants, including overflow and author shadow trees, without reading their values. */
    function privateBounds(element,fullPage=false) {
      const boxes=[];
      const add=box=>{const clipped=overlap(rect(box),captureRect(fullPage));if(clipped.width&&clipped.height)boxes.push(clipped);};
      const visit=node=>{
        if(node.nodeType===3){const range=document.createRange();range.selectNodeContents(node);[...range.getClientRects()].forEach(add);return;}
        if(node.nodeType!==1&&node.nodeType!==11)return;
        if(node.nodeType===1){
          const style=view.getComputedStyle(node);
          // Hidden shadow dropdowns and their pseudo elements cannot paint private pixels.
          if(style.display==='none'||Number(style.opacity)===0)return;
          [...node.getClientRects()].forEach(add);
          if(style.contentVisibility==='hidden')return;
          if(domIndex.screenHasShadow(node)){
            let root=node.shadowRoot;
            try{root??=globalThis.chrome?.dom?.openOrClosedShadowRoot(node);}catch{}
            if(root)visit(root);
          }
        }
        for(const child of node.childNodes)visit(child);
      };
      visit(element);
      if(!boxes.length)return null;
      const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
      return {x,y,width:Math.max(...boxes.map(b=>b.x+b.width))-x,height:Math.max(...boxes.map(b=>b.y+b.height))-y};
    }

    /** Detect known uninspectable surfaces and redact values before any pixel upload. */
    function boundaries(elements,fullPage=false) {
      const redactions=[],gaps=[],masks=[];
      for(const element of elements){
        const frame=element.matches('iframe,frame');
        const shadow=domIndex.screenHasShadow(element);
        const value=element.matches(protectedSelector);
        // Mask a protected surface conservatively even when accessibility/visibility flags conflict.
        const clip=value||frame||shadow?captureRect(fullPage):clipFor(element,false,fullPage);if(!clip)continue;
        const box=value||frame||shadow?privateBounds(element,fullPage):overlap(rect(element.getBoundingClientRect()),clip);
        if(!box?.width||!box.height)continue;
        if(value||frame||shadow){redactions.push(box);masks.push({element,box});}
        if(frame||shadow||element.localName==='canvas')gaps.push({rect:box,reason:frame?'Frame contents are unbound and masked.'
          :shadow?'Shadow content is unbound and masked.':'Canvas pixels do not provide editable text targets.'});
      }
      return {redactions,gaps,masks};
    }

    /** Infer ordinary card/container roots from meaningful child branches, avoiding one-child layout wrappers. */
    function inferredGroups(elements) {
      const meaningful=`${headingSelector},${controlSelector},${groupSelector},${pageGroupSelector},${textOwnerSelector},img`;
      return new Set(elements.filter(element=>{
        if(!['div','li'].includes(element.localName)&&!element.localName.includes('-'))return false;
        const children=[...element.children].filter(child=>{
          const style=view.getComputedStyle(child);
          return style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)!==0
            &&(child.matches(meaningful)||child.querySelector(meaningful));
        });
        const directText=[...element.childNodes].some(node=>node.nodeType===3&&node.data.trim());
        return children.length>1||(children.length===1&&directText&&Boolean(children[0].matches(headingSelector)||children[0].querySelector(headingSelector)));
      }));
    }

    /** Map rendered content, retaining selected nodes when rechecking an adaptation. */
    function scan(query,fullPage=false,selected=null) {
      const all=[...document.querySelectorAll('*')],inferred=fullPage?inferredGroups(all):new Set();
      const records=new Map(),renderedHeadings=new Map();
      const {redactions,gaps,masks}=boundaries(all,fullPage);
      paintOnly=all.filter(element=>{
        const style=view.getComputedStyle(element);
        return style.pointerEvents==='none'&&style.display!=='none'&&style.visibility!=='hidden'&&Number(style.opacity)>0
          &&(style.backgroundImage!=='none'||!['rgba(0, 0, 0, 0)','transparent',''].includes(style.backgroundColor));
      }).map(element=>({element,boxes:[...element.getClientRects()].map(rect)}));
      for(const element of all){
        if(element.matches('iframe,frame,canvas')||domIndex.screenHasShadow(element))continue;
        const semantic=element.matches(`${headingSelector},${controlSelector},${groupSelector},${textOwnerSelector},img`)
          ||(fullPage&&(view.getComputedStyle(element).display==='contents'||element.matches(pageGroupSelector)||inferred.has(element)));
        const directText=[...element.childNodes].some(node=>node.nodeType===3&&node.data.trim());
        if(!semantic&&!directText)continue;
        // Inline descendants belong to the nearest readable block/control/heading, avoiding duplicate names.
        const enclosing=element.parentElement?.closest(`${headingSelector},${controlSelector},p,li,blockquote`);
        if(!semantic&&enclosing&&records.has(domIndex.elementId(enclosing))){
          let inline=true;
          for(let node=element;node&&node!==enclosing;node=node.parentElement)
            if(!['inline','contents'].includes(view.getComputedStyle(node).display)){inline=false;break;}
          if(inline)continue;
        }
        const fact=describe(element,fullPage,inferred.has(element));if(!fact)continue;
        if(fact.kind==='control'&&!fact.label_complete)
          gaps.push({rect:fact.rects[0],reason:'This visible control is mapped by role and position, but its accessible name is unavailable. Its label is only a descriptor.'});
        if(fact.visibility==='uncertain')gaps.push({rect:fact.rects[0],reason:'Paint or occlusion makes viewport exposure uncertain in this area.'});
        records.set(fact.element_id,{element,fact});
        if(fact.kind==='heading')renderedHeadings.set(element,fact);
      }
      if(fullPage){
        for(const element of all){
          const style=view.getComputedStyle(element);
          if(style.contentVisibility==='auto'&&typeof element.checkVisibility==='function'&&!element.checkVisibility({contentVisibilityAuto:true})){
            const box=rect(element.getBoundingClientRect());
            if(box.width&&box.height)gaps.push({rect:box,reason:'This content is skipped by the browser until it is near the viewport; its unloaded details are unavailable.'});
          }
          if(element!==document.body&&element!==document.documentElement&&/auto|scroll/.test(style.overflowX+' '+style.overflowY)
            &&(element.scrollHeight>element.clientHeight+1||element.scrollWidth>element.clientWidth+1)){
            const box=rect(element.getBoundingClientRect());
            if(box.width&&box.height)gaps.push({rect:box,reason:'A nested scrolling region has clipped content outside its current scroll position.'});
          }
        }
      }
      const words=compact(query).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[];
      if(records.size>LIMIT){
        const roots=[...records.values()].filter(item=>item.fact.kind==='group');
        const ranked=[...records.values()].filter(item=>item.fact.kind!=='group').sort((a,b)=>
          words.filter(word=>b.fact.label.toLowerCase().includes(word)).length-words.filter(word=>a.fact.label.toLowerCase().includes(word)).length
          ||Number(b.fact.kind==='heading')-Number(a.fact.kind==='heading')||Number(b.fact.in_viewport)-Number(a.fact.in_viewport));
        // The limit summarizes leaves, never silently removes original structural containers.
        for(const omitted of ranked.slice(Math.max(0,LIMIT-roots.length))){
          // A recheck can retain its selected nodes when scrolling changes leaf rankings.
          if(selected?.has(omitted.fact.element_id))continue;
          gaps.push({rect:omitted.fact.rects[0],reason:'Detailed content was summarized; inspect its retained parent region for individual targets.'});
          records.delete(omitted.fact.element_id);
        }
      }
      for(const record of records.values()){
        const {element,fact}=record;
        for(let group=element.parentElement;group;group=group.parentElement){
          const groupId=domIndex.elementId(group);
          if(records.get(groupId)?.fact.kind==='group'){fact.group_id=groupId;break;}
        }
        // Meaning uses rendered headings even when the outgoing map summarizes those headings away.
        let headingId;
        if(fact.kind==='text')for(let parent=element.parentElement,depth=0;parent&&depth<4;parent=parent.parentElement,depth++){
          const headings=[...parent.querySelectorAll(headingSelector)].filter(node=>renderedHeadings.has(node));
          if(headings.length>1)break;
          if(headings[0]&&!headings[0].contains(element)&&(headings[0].compareDocumentPosition(element)&4)){
            headingId=renderedHeadings.get(headings[0]).element_id;
            if(records.has(headingId))fact.heading_id=headingId;
            break;
          }
        }
        const heading=fact.kind==='group'&&[...element.querySelectorAll(headingSelector)]
          .map(node=>renderedHeadings.get(node)).find(Boolean);
        const anchor=heading?[heading.element_id,heading.label]:null;
        record.identity=identity(element,fact,false,anchor);
        record.meaning=identity(element,{...fact,heading_id:headingId},true,anchor);
      }
      const values=[...records.values()].map(({fact})=>fact);
      const visibleViewport=viewport();
      const signature=JSON.stringify([visibleViewport,values,redactions,gaps]);
      return {records,signature,viewport:visibleViewport,elements:values,redactions,masks,coverage:{complete:gaps.length===0,gaps}};
    }

    /** Retain the target's meaning and context without storing live input values. */
    function identity(element,fact,withoutLayout=false,anchor=null) {
      const ancestors=[];for(let node=element.parentElement;node;node=node.parentElement)ancestors.push(domIndex.elementId(node));
      const {rects,visibility,in_viewport,...meaning}=fact;
      return JSON.stringify([withoutLayout?meaning:fact,ancestors,element.href??null,element.getAttribute('type'),element.matches(':disabled'),
        element.getAttribute('aria-disabled'),['control','group'].includes(fact.kind)?null:element.textContent,anchor]);
    }

    /** Start one independent observation and retain its original node identities locally. */
    function observeVisible(query='',options={}) {
      const observation=domIndex.startObservation();
      const fullPage=options.fullPage===true,scanned=scan(query,fullPage),view_id=domIndex.screenId();
      // The full signature is compared locally; this compact value only correlates diagnostics.
      let hash=2166136261;for(const character of scanned.signature)hash=Math.imul(hash^character.charCodeAt(0),16777619);
      const result={...observation,view_id,captured_at_ms:Date.now(),fingerprint:(hash>>>0).toString(16),
        viewport:scanned.viewport,...(fullPage?{document_bounds:documentBounds()}:{}),elements:scanned.elements,redactions:scanned.redactions,coverage:scanned.coverage};
      active={...scanned,result,query,fullPage,viewportRevision,transientMasks:[],
        described:windowItems(fullPage?scanned:scan(query,true))};bindings.clear();return result;
    }

    /** Input: a full-page scan, whose names and rectangles are not cut off at the window's bottom edge.
     *  Work: keep the items that are visible or partly visible in the window.
     *  Output: a Map from element ID to the item's kind, role, name and enclosing rectangle. */
    function windowItems(scanned) {
      return new Map(scanned.elements.filter(fact=>fact.in_viewport&&['visible','partial'].includes(fact.visibility))
        .map(fact=>[fact.element_id,{kind:fact.kind,role:fact.role,name:fact.label,box:envelope(fact.rects)}]));
    }

    /** Inputs: the view ID of the described observation, and the description lines (each with a part and items
     *  that carry element IDs).
     *  Work: check the view, page version, window width, pixel ratio and zoom (the window height is ignored, because
     *  Chrome's debugger bar changes it when it closes). Then check each item on the live page: it is still in the
     *  window, visible or partly visible, with the same kind, role and name as when the page was captured (names
     *  come from a full-page scan). An item of 'message_controls' also needs the message still true and the message
     *  still one of its group ancestors. Each true item gets its position: the centre of its visible part, in
     *  thirds of the current window.
     *  Output: null if the view changed or the lines are missing or malformed; otherwise a list of
     *  {element_id, vertical: top|middle|bottom, horizontal: left|center|right} for the items that are still true. */
    function checkView(viewId,lines) {
      if(!active||active.result.view_id!==viewId||domIndex.observe().page_version!==active.result.page_version)return null;
      const now=viewport();
      if(['width','device_pixel_ratio','visual_scale'].some(key=>now[key]!==active.result.viewport[key]))return null;
      if(!Array.isArray(lines)||!lines.length||lines.some(line=>typeof line?.part!=='string'||!Array.isArray(line.items)
        ||!line.items.length||line.items.some(item=>typeof item?.element_id!=='string')))return null;
      // Passing the named IDs keeps them in the scan even when a very large page is summarized.
      const named=new Set(lines.flatMap(line=>line.items.map(item=>item.element_id)));
      const scanned=scan(active.query,true,named),current=windowItems(scanned);
      const groups=new Map(scanned.elements.map(fact=>[fact.element_id,fact.group_id]));
      const same=id=>{const was=active.described.get(id),is=current.get(id);
        return Boolean(was&&is&&was.kind===is.kind&&was.role===is.role&&was.name===is.name);};
      const inside=(id,group)=>{
        let parent=groups.get(id);const visited=new Set();
        while(parent&&parent!==group&&!visited.has(parent)){visited.add(parent);parent=groups.get(parent);}
        return parent===group;
      };
      const messageId=lines.find(line=>line.part==='message')?.items[0].element_id;
      const messageTrue=Boolean(messageId)&&same(messageId);
      const frame={x:0,y:0,width:now.width,height:now.height};
      const third=fraction=>fraction<1/3?0:fraction<2/3?1:2;
      const found=new Map();
      for(const line of lines)for(const {element_id} of line.items){
        if(!same(element_id)||found.has(element_id))continue;
        if(line.part==='message_controls'&&!(messageTrue&&inside(element_id,messageId)))continue;
        const part=overlap(current.get(element_id).box,frame);
        if(!part.width||!part.height)continue;
        found.set(element_id,{element_id,vertical:['top','middle','bottom'][third((part.y+part.height/2)/now.height)],
          horizontal:['left','center','right'][third((part.x+part.width/2)/now.width)]});
      }
      return [...found.values()];
    }

    /** Check pixel coordinates and cover protected surfaces across capture without requiring a static page. */
    function captureSafety(viewId) {
      if(!active||active.result.view_id!==viewId||domIndex.observe().page_version!==active.result.page_version)return null;
      const current=boundaries([...document.querySelectorAll('*')],active.fullPage);
      const combined=new Map();
      for(const mask of [...active.transientMasks,...current.masks]){
        const previous=combined.get(mask.element);combined.set(mask.element,previous?envelope([previous,mask.box]):mask.box);
      }
      const remaining=combined;
      const redactions=[],unmatched=[];
      for(const previous of active.masks){
        const next=remaining.get(previous.element);
        if(next){redactions.push(envelope([previous.box,next]));remaining.delete(previous.element);}
        else unmatched.push(previous.box);
      }
      unmatched.push(...remaining.values());
      // Beta policy masks identified geometry; uncertain motion does not blank unrelated page content.
      redactions.push(...unmatched);
      return {current:active.viewportRevision===viewportRevision&&JSON.stringify(viewport())===JSON.stringify(active.viewport),redactions};
    }

    /** Inputs: the described view ID, element IDs, whether layout may have changed, and {intent}.
     *  Work: check that each original node is still the same thing and can be used for that intent. Direct
     *  interaction requires it to be visible in the window. An adaptation or a locate target may be anywhere on the
     *  page; a locate target may also be covered, but not blocked by an open dialog.
     *  Output: the binding {document_id, page_version, view_id, binding_id, targets}; throws if a target fails. */
    function bindScreenTargets(viewId,targetIds,allowLayoutChange=false,options={}) {
      const fail=(code,message)=>{throw Object.assign(new Error(message),{code});};
      if(!active||viewId!==active.result.view_id||domIndex.observe().page_version!==active.result.page_version
        ||!Array.isArray(targetIds)||!targetIds.length||new Set(targetIds).size!==targetIds.length)
        fail('TARGET_CHANGED',ITEM_CHANGED);
      const adaptation=options.intent==='adaptation',locate=options.intent==='locate';
      const anywhere=adaptation||locate;
      const compareLayout=!anywhere&&!allowLayoutChange;
      const current=scan(active.query,active.fullPage,anywhere?new Set(targetIds):null);
      if(compareLayout&&JSON.stringify(current.viewport)!==JSON.stringify(active.viewport))fail('TARGET_CHANGED','The viewport changed. Refresh the request.');
      const targets=targetIds.map(id=>{
        const before=active.records.get(id),now=current.records.get(id);
        if(!before||!before.element.isConnected||now&&before.element!==now.element)
          fail('TARGET_CHANGED',ITEM_CHANGED);
        if(!adaptation){
          const dialog=Array.from(document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]'))
            .find(el=>el.getClientRects().length&&!el.contains(before.element));
          if(dialog&&(!now||!['visible','partial'].includes(now.fact.visibility)||before.element.closest('[inert]')))
            fail('BLOCKING_DIALOG',locate?BEHIND_DIALOG:'A dialog blocks the selected target. Close it yourself, then refresh the request.');
        }
        // The spotlight scrolls to a located target and reports a covered one, so neither is refused here.
        if(!anywhere){
          if(now&&!now.fact.in_viewport)fail('HIDDEN_TARGET','The selected target is no longer visible. Refresh the request.');
          if(now&&!['visible','partial'].includes(now.fact.visibility))
            fail('TARGET_CHANGED','The selected visible target is covered. Refresh the request.');
        }
        if(!now)fail('HIDDEN_TARGET',locate?NOT_SHOWN:'The selected target is no longer rendered. Refresh the request.');
        if(compareLayout?before.identity!==now.identity:before.meaning!==now.meaning)
          fail('TARGET_CHANGED',ITEM_CHANGED);
        const selector=domIndex.screenSelector(now.element),owner_region_id=domIndex.screenOwner(now.element);
        if(!selector||!owner_region_id)throw new Error('This visible target cannot be bound to editable page code.');
        return {element_id:id,selector,owner_region_id};
      });
      const binding={document_id:active.result.document_id,page_version:active.result.page_version,view_id:viewId,
        binding_id:domIndex.screenId(),targets};
      bindings.set(binding.binding_id,{binding,options});return binding;
    }

    /** Revalidate an issued binding at the point of an effect, preserving its original ID. */
    function revalidate(bindingId,allowLayoutChange=false,requireExposure=false) {
      const stored=bindings.get(bindingId),original=stored?.binding;if(!original)throw Object.assign(new Error('The visible target binding expired.'),{code:'TARGET_CHANGED'});
      const options=requireExposure?{intent:'action'}:stored.options;
      const checked=bindScreenTargets(original.view_id,original.targets.map(target=>target.element_id),allowLayoutChange,options);
      bindings.delete(checked.binding_id);return original;
    }
    /** Bracket Chrome's own temporary screenshot resize; ordinary scroll remains a hard invalidation. */
    function beginPixelCapture(viewId) {
      if(pixelCapture||!active||active.result.view_id!==viewId||!captureSafety(viewId)?.current)return false;
      pixelCapture={viewport:viewport(),masks:[]};return true;
    }
    async function endPixelCapture(viewId) {
      if(!pixelCapture||active?.result.view_id!==viewId)return false;
      // CDP restores its temporary surface even when covered windows pause animation frames.
      for(let count=0;count<2;count++)await new Promise(resolve=>{
        let frame,timer;
        const settled=()=>{view.cancelAnimationFrame(frame);view.clearTimeout(timer);resolve();};
        frame=view.requestAnimationFrame(settled);timer=view.setTimeout(settled,50);
      });
      const state=pixelCapture;pixelCapture=null;
      active.transientMasks.push(...state.masks);
      if(JSON.stringify(state.viewport)!==JSON.stringify(viewport()))moved();
      return captureSafety(viewId)?.current===true;
    }

    /** Read safe metadata for a later detail image without replacing issued target identities. */
    function detailContext(viewId) {
      if(!active||active.result.view_id!==viewId||!captureSafety(viewId)?.current)return null;
      return {...active.result,document_bounds:documentBounds()};
    }
    /** Input: a binding that revalidate() has just returned, with nothing run since. Work: look up the original nodes it
     *  registered. Output: [{element_id, node}]. */
    function nodesOf(binding) {
      return binding.targets.map(target=>({element_id:target.element_id,node:active.records.get(target.element_id).element}));
    }

    /** Expose only registered original target nodes, checked first, to the measurement inventory and the highlight. */
    function targetNodes(bindingId) {
      return nodesOf(revalidate(bindingId,true));
    }
    return {observeVisible,checkView,captureSafety,bindScreenTargets,revalidate,detailContext,nodesOf,targetNodes,shows,beginPixelCapture,endPixelCapture};
  }
  globalThis.ozVisibleMap={buildVisibleMap,notShown:NOT_SHOWN,itemChanged:ITEM_CHANGED};
})();
