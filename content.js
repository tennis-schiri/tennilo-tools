/* TT-MW-20261215-01 / 94e2c156 */
"use strict";
let armed=null;
function identifyOverview(){
  // Recognise the actual nuTurnier overview, not other session pages.
  if(location.origin!=="https://tende-apps.liga.nu"||
    !/^\/cgi-bin\/WebObjects\/nuTurnierTENDE\.woa\/wo\/[\d.]+\/?$/.test(location.pathname))return null;
  const text=(document.body?.innerText||"").replace(/\s+/g," ");
  if(!/\bnuTurnier\b/i.test(text.slice(0,1000))||
     !/(?:^|[^\p{L}\p{N}_])Übersicht(?![\p{L}\p{N}_])/u.test(text.slice(0,1000))||
     !text.includes("Allgemeine Daten")||!text.includes("Ansprechpartner")||!text.includes("Konkurrenzen"))return null;
  const ids=new Set();
  for(const a of document.querySelectorAll("a")){
    if(!visible(a))continue;
    const m=(a.innerText||"").trim().match(/^(\d{5,})\s*[-–—]\s*\S/);
    if(m)ids.add(m[1]);
  }
  if(ids.size!==1)return null;
  return {kind:"overview",id:[...ids][0],url:location.href};
}
function visible(e){const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";}
function sig(e){
  return JSON.stringify([e.tagName,e.getAttribute("role"),e.getAttribute("title"),e.getAttribute("aria-label"),e.getAttribute("aria-expanded"),(e.innerText||"").trim().slice(0,100),[...e.querySelectorAll("svg path,svg use")].map(x=>[x.getAttribute("d"),x.getAttribute("href"),x.getAttribute("xlink:href")])]);
}
function selector(e){
  if(e.id && document.querySelectorAll("#"+CSS.escape(e.id)).length===1)return "#"+CSS.escape(e.id);
  const a=[];while(e&&e!==document.body){let i=1,n=e;while((n=n.previousElementSibling))if(n.tagName===e.tagName)i++;a.unshift(e.tagName.toLowerCase()+":nth-of-type("+i+")");e=e.parentElement;}
  return "body>"+a.join(">");
}
// Display-only scrolling. Coordinates are used locally by the extension.
function cockpitMatches(tournament){
  return location.origin==="https://tende-apps.liga.nu"&&
    location.pathname.match(/^\/turnier\/cockpit\/(\d+)\/?$/)?.[1]===String(tournament);
}
function scrollRoot(){return document.scrollingElement||document.documentElement;}
function isScrollBox(e){
  if(e===scrollRoot()||e===document.body||!visible(e))return false;
  const style=getComputedStyle(e);
  return (e.scrollHeight>e.clientHeight+1&&/^(auto|scroll|overlay)$/.test(style.overflowY))||
    (e.scrollWidth>e.clientWidth+1&&/^(auto|scroll|overlay)$/.test(style.overflowX));
}
function scrollBoxes(){return [...document.querySelectorAll("body *")].filter(isScrollBox);}
function coordinates(e){return {x:e.scrollLeft,y:e.scrollTop};}
function captureScroll(){
  return {page:coordinates(scrollRoot()),boxes:scrollBoxes().map(e=>({
    selector:selector(e),tag:e.tagName,...coordinates(e)
  }))};
}
function scrollToCoordinates(e,point){
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
  e.scrollTo({left:point.x,top:point.y,behavior:"instant"});
}
function restorePosition(snapshot){
  if(!snapshot?.page)return false;
  scrollToCoordinates(scrollRoot(),snapshot.page);
  for(const p of snapshot.boxes||[]){
    try{
      const e=document.querySelector(p.selector);
      if(e?.tagName===p.tag&&isScrollBox(e))scrollToCoordinates(e,p);
    }catch{}
  }
  return true;
}
function scrollToTop(){
  scrollToCoordinates(scrollRoot(),{x:0,y:0});
  for(const e of scrollBoxes())scrollToCoordinates(e,{x:0,y:0});
}
function minuteLabel(raw){
  const m=String(raw||"").trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?:\s*Uhr)?$/i);
  return m?Number(m[1])*60+Number(m[2]):null;
}
function berlinMinute(now=new Date()){
  const parts=new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  return Number(parts.find(p=>p.type==="hour").value)*60+Number(parts.find(p=>p.type==="minute").value);
}
function verticalRoot(e){
  for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){
    if(isScrollBox(p)&&p.scrollHeight>p.clientHeight+1)return p;
  }
  return scrollRoot();
}
function relativeY(e,root){
  return e.getBoundingClientRect().top+(root===scrollRoot()?0:-root.getBoundingClientRect().top-root.clientTop)+root.scrollTop;
}
// A time axis must have multiple distinct, vertically ordered clock labels
// in the same column and scroll container. Isolated clocks and match text
// are deliberately ignored. No reliance on a guessed nuTurnier class name.
function findTimeAxis(){
  const groups=[];
  for(const e of document.querySelectorAll("body *")){
    if(e.children.length||e.closest("button,input,select,textarea,nav,header,[role=button]")||!visible(e))continue;
    const minute=minuteLabel(e.textContent);
    if(minute===null)continue;
    const r=e.getBoundingClientRect(),root=verticalRoot(e),y=relativeY(e,root);
    let g=groups.find(g=>g.root===root&&Math.abs(g.x-r.left)<12);
    if(!g){g={root,x:r.left,labels:[]};groups.push(g);}
    g.labels.push({minute,y});
  }
  const axes=[];
  for(const g of groups){
    const labels=g.labels.sort((a,b)=>a.y-b.y).filter((l,i,a)=>i===0||Math.abs(l.y-a[i-1].y)>3);
    if(labels.length<2||labels.some((l,i)=>i>0&&l.minute<=labels[i-1].minute))continue;
    if(labels[labels.length-1].y-labels[0].y<24)continue;
    axes.push({...g,labels});
  }
  axes.sort((a,b)=>b.labels.length-a.labels.length);
  const a=axes[0],b=axes[1];
  // Multiple equally convincing, independent scrolling regions are ambiguous.
  if(a&&b&&b.root!==a.root&&b.labels.length===a.labels.length)return null;
  return a||null;
}
function runningLabel(raw){
  return /^(?:status\s*:\s*)?(?:(?:match|spiel)\s+)?(?:läuft|laufend|im spiel|in arbeit|in progress|playing|wird gespielt|gestartet|running|started)(?:\s*[:–-].*)?$/i.test(String(raw||"").trim());
}
function tokenName(value){
  return String(value||"").replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase().replace(/_/g,"-");
}
function matchCard(e){
  if(e.getAttribute("data-match-id")||e.getAttribute("data-event-id")||e.getAttribute("data-game-id"))return true;
  if(["TR","ARTICLE"].includes(e.tagName)||["row","listitem","article"].includes(e.getAttribute("role")))return true;
  return tokenName(e.getAttribute("class")).split(/\s+/).some(t=>
    /^(?:(?:[\w-]+-)?(?:match|spiel|appointment|event)(?:-(?:card|item|tile|box|entry|block|row))?|fc-event|mat-card|mat-mdc-card)$/.test(t)&&
    !/(?:status|time|list|grid|header|legend|panel|button|label|icon|score|player|wrapper|container)/.test(t));
}
function explicitRunning(e){
  if(runningLabel(e.getAttribute("aria-label"))||runningLabel(e.getAttribute("title"))||
    (!e.children.length&&runningLabel(e.textContent)))return true;
  for(const name of ["data-status","data-state","data-match-status","data-match-state","data-event-status"]){
    if(runningLabel(tokenName(e.getAttribute(name)).replace(/-/g," ")))return true;
  }
  // Match-specific status classes are useful even when status is color-only.
  // Never infer that a game is underway merely from a color or "active".
  return tokenName(e.getAttribute("class")).split(/\s+/).some(t=>
    /^(?:(?:[\w-]+-)?(?:match|spiel|event|status|state)-)?(?:running|playing|in-progress|started)$/.test(t));
}
function containingMatch(e,root){
  for(let p=e;p&&p!==root&&p!==document.body;p=p.parentElement){
    if(visible(p)&&matchCard(p))return p;
  }
  return null;
}
// The actual cockpit renders a dark-green heading on a running match,
/* and black/blue headings on finished/scheduled matches. Only interpret
   the color when the element is the title inside a complete match card. */
function matchHeading(raw){
  return /^[\p{L}\d][\p{L}\d/ ._-]{0,40}\s+\d+\.\s*Match$/iu.test(String(raw||"").trim().replace(/\s+/g," "));
}
function matchHeaderColor(color){
  const m=String(color||"").match(/^rgba?\(\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
  if(!m)return null;
  const r=+m[1],g=+m[2],b=+m[3],a=m[4]===undefined?1:+m[4];
  if(a<.5)return null;
  if(g>=35&&g-r>=15&&g-b>=12)return "running";
  if(b>=55&&b-r>=25&&b-g>=5)return "scheduled";
  if(r>=95&&r-g>=15&&g-b>=15)return "ready";
  return null;
}
function greenHeader(color){return matchHeaderColor(color)==="running";}
function renderedText(e){return String(e.innerText||e.textContent||"").trim();}
function cardFromHeading(header,root){
  const hr=header.getBoundingClientRect();
  for(let p=header.parentElement;p&&p!==root&&p!==document.body;p=p.parentElement){
    if(!visible(p))continue;
    const r=p.getBoundingClientRect(),text=renderedText(p);
    // Don't mistake an entire court column or the full schedule for one card.
    const headings=text.match(/\d+\.\s*Match\b/giu)||[];
    if(headings.length>1)break;
    const clock=/(?:[01]?\d|2[0-3]):[0-5]\d/.test(text);
    const duration=/\d{1,3}\s*(?:['’′]|min(?:ute[n]?)?\b)/i.test(text);
    const fullSize=r.height>=hr.height+30&&r.width>=hr.width-4&&r.width<=Math.max(hr.width*1.35,hr.width+24)&&
      r.top<=hr.top+2&&hr.top-r.top<=24;
    if(headings.length===1&&clock&&duration&&fullSize)return p;
  }
  return null;
}
function coloredMatchCards(elements){
  const found=[],uncertain=[];
  for(const e of elements){
    if(!visible(e)||e.closest("nav,aside,input,select,textarea,[role=navigation]")||
      !matchHeading(renderedText(e)))continue;
    const status=matchHeaderColor(getComputedStyle(e).backgroundColor);
    if(!status)continue;
    const root=verticalRoot(e),card=cardFromHeading(e,root);
    if(!card){
      // A recognized header without a measurable card cannot establish the
      // end of the schedule. Don't cap that scroll region prematurely.
      uncertain.push({node:e,root});
      continue;
    }
    if(!found.some(x=>x.node===card))found.push({node:card,root,complete:true,status});
  }
  const uncertainRoots=new Set(uncertain.filter(x=>!found.some(c=>c.root===x.root&&c.node.contains?.(x.node))).map(x=>x.root));
  return {cards:found,uncertainRoots};
}
function runningMatches(axis,elements,colored){
  const found=colored.cards.filter(x=>x.status==="running");
  for(const e of elements){
    if(!visible(e)||e.closest("nav,header,aside,input,select,textarea,[role=navigation]")||!explicitRunning(e))continue;
    const root=verticalRoot(e);
    if(axis&&root!==axis.root)continue;
    const card=containingMatch(e,root);
    // Without an identified time axis, require an actual match container.
    if(!card&&!axis)continue;
    const node=card||e;
    if(axis&&!card&&(relativeY(node,root)<axis.labels[0].y-24||node.getBoundingClientRect().left<axis.x-12))continue;
    // The geometry-verified whole card takes priority over nested status
    // markers and generic ancestors. Count the same match only once.
    if(!found.some(x=>x.node===node||x.node.contains?.(node)||node.contains?.(x.node)))found.push({node,root,complete:!!card});
  }
  return found;
}
function timeTarget(labels,now,running=[]){
  let current=labels[0];
  for(const label of labels){if(label.minute<=now)current=label;else break;}
  const older=running.filter(y=>y<current.y);
  if(!older.length)return current.y;
  const earliest=Math.min(...older);
  let row=labels[0];
  for(const label of labels){if(label.y<=earliest)row=label;else break;}
  return row.y;
}
function rootScale(root){
  if(root===scrollRoot()||!root.offsetHeight)return 1;
  return root.getBoundingClientRect().height/root.offsetHeight||1;
}
function rectBounds(node,root){
  const r=node.getBoundingClientRect(),scale=rootScale(root);
  const isPage=root===scrollRoot(),rr=isPage?{top:0,left:0}:root.getBoundingClientRect();
  const top=(r.top-rr.top)/scale+root.scrollTop-(root.clientTop||0)*(isPage?0:1);
  const left=(r.left-rr.left)/scale+root.scrollLeft-(root.clientLeft||0)*(isPage?0:1);
  return {top,bottom:top+r.height/scale,left,right:left+r.width/scale};
}
function activeBounds(items,axis){
  const rects=items.map(({node,root,complete})=>{
    const r=rectBounds(node,root);
    if(!complete&&axis){
      // Unknown markup: keep the complete containing time interval visible,
      // not just the little status label, and report unverified card bounds.
      const prev=axis.labels.filter(l=>l.y<=r.top).at(-1);
      const next=axis.labels.find(l=>l.y>r.top);
      if(prev)r.top=prev.y;
      if(next)r.bottom=Math.max(r.bottom,next.y);
    }
    return r;
  });
  return {top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom)),
    left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right))};
}
function raiseGrid(root){
  if(root===scrollRoot())return;
  const r=root.getBoundingClientRect(),height=window.innerHeight;
  // Bring a partly clipped grid into view before measuring its scrollport.
  if(r.top<0||r.top+Math.min(r.height,height-80)>height){
    const page=scrollRoot();
    page.scrollTo({left:page.scrollLeft,top:Math.max(0,page.scrollTop+r.top-80),behavior:"instant"});
  }
}
function scrollport(root){
  const page=root===scrollRoot(),scale=rootScale(root);
  const rr=page?{top:0,left:0}:root.getBoundingClientRect();
  // Prefer the browser's real viewport; also account for an inner scroller
  // being partly outside it. Reserve room for sticky schedule/header rows.
  const height=Math.min(root.clientHeight,((window.innerHeight||root.clientHeight)-Math.max(0,rr.top))/scale);
  const width=Math.min(root.clientWidth,((window.innerWidth||root.clientWidth)-Math.max(0,rr.left))/scale);
  let inset=page?8:Math.max(8,-rr.top/scale+8);
  for(const el of document.querySelectorAll("body *")){
    if(!visible(el))continue;
    const style=getComputedStyle(el);
    if(!["sticky","fixed"].includes(style.position))continue;
    const r=el.getBoundingClientRect();
    if(r.top<=Math.max(0,rr.top)+8&&r.top+r.height>Math.max(0,rr.top)&&r.width>=width*scale/2){
      inset=Math.max(inset,(r.top+r.height-rr.top)/scale+8);
    }
  }
  return {height:Math.max(1,height),width:Math.max(1,width),inset};
}
function fitsBounds(b,v){
  return b.bottom-b.top<=v.height-v.inset-4&&b.right-b.left<=v.width-4;
}
function endScrollLimit(root,v,colored,active=null){
  if(colored.uncertainRoots.has(root))return null;
  const cards=colored.cards.filter(item=>item.root===root);
  if(!cards.length)return null;
  // Until a blue/orange match starts, it is included in the end of the
  // schedule. A final green match stays included even after the color change.
  const bottom=Math.max(...cards.map(item=>rectBounds(item.node,root).bottom),active?.bottom??0);
  return Math.max(0,bottom-v.height+8);
}
function limitedTarget(target,limit){
  return limit===null?target:Math.min(target,limit);
}
function scrollActive(root,b,v,endLimit=null){
  // Earliest running card belongs near the top, even if its status marker
  // or scheduled time is several rows below/above the current clock time.
  let x=root.scrollLeft;
  if(b.left<x||b.right>x+v.width)x=Math.max(0,b.left-4);
  root.scrollTo({left:x,top:limitedTarget(Math.max(0,b.top-v.inset),endLimit),behavior:"instant"});
  const y=root.scrollTop;
  return b.top>=y+Math.min(v.inset,b.top)-2&&b.bottom<=y+v.height+2&&
    b.left>=root.scrollLeft-2&&b.right<=root.scrollLeft+v.width+2;
}
let displayZoom=null;
function resetDisplayZoom(){
  if(displayZoom){displayZoom.node.style.zoom=displayZoom.previous;displayZoom=null;}
}
function zoomContainer(root,items){
  // Prefer the whole inner schedule canvas, so the scale and the cards
  // shrink together without changing the outer scrollport or browser zoom.
  if(root!==scrollRoot()){
    let p=items[0].node;
    while(p.parentElement&&p.parentElement!==root)p=p.parentElement;
    if(p!==root&&p.style&&items.every(x=>p===x.node||p.contains(x.node))&&!items.some(x=>x.node===p))return p;
  }
  // Never zoom the whole page: responsive layout may reopen the match panel.
  return null;
}
function alignRunning(root,items,axis,allowZoom=true,colored){
  raiseGrid(root);
  let viewport=scrollport(root),bounds=activeBounds(items,axis);
  let zoomed=false;
  if(allowZoom&&!fitsBounds(bounds,viewport)&&items.every(x=>x.complete)){
    const node=zoomContainer(root,items);
    if(node){
      const previous=node.style.zoom;
      const base=Number.parseFloat(getComputedStyle(node).zoom)||1;
      const ratio=Math.min(1,(viewport.height-viewport.inset-8)/Math.max(1,bounds.bottom-bounds.top),
        (viewport.width-8)/Math.max(1,bounds.right-bounds.left));
      // Leave text reasonably readable; never accumulate zoom across reloads.
      const factor=Math.max(.6,Math.min(.95,ratio*.95));
      node.style.zoom=String(base*factor);
      const afterViewport=scrollport(root),afterBounds=activeBounds(items,axis);
      if(fitsBounds(afterBounds,afterViewport)){
        displayZoom={node,previous};viewport=afterViewport;bounds=afterBounds;zoomed=true;
      }else{
        node.style.zoom=previous;
        viewport=scrollport(root);bounds=activeBounds(items,axis);
      }
    }
  }
  const limit=endScrollLimit(root,viewport,colored,bounds);
  const endLimited=limit!==null&&Math.max(0,bounds.top-viewport.inset)>limit;
  const allVisible=scrollActive(root,bounds,viewport,limit);
  return {ok:true,running:items.length,complete:items.every(x=>x.complete)&&allVisible,zoomed,endLimited};
}
function scrollToCurrentTime(allowZoom=true){
  const axis=findTimeAxis();
  const elements=[...document.querySelectorAll("body *")],colored=coloredMatchCards(elements);
  const running=runningMatches(axis,elements,colored);
  if(running.length){
    // Normally all courts share one schedule scroller. If several independent
    // scrollers are detected, align each; do not claim a verified common view.
    const groups=new Map();
    for(const item of running){
      if(!groups.has(item.root))groups.set(item.root,[]);
      groups.get(item.root).push(item);
    }
    const results=[];
    for(const [root,items] of groups)results.push(alignRunning(root,items,axis,allowZoom&&groups.size===1,colored));
    return {ok:true,running:running.length,complete:groups.size===1&&results.every(r=>r.complete),
      zoomed:results.some(r=>r.zoomed),endLimited:results.some(r=>r.endLimited)};
  }
  if(!axis)return null;
  const target=Math.max(0,timeTarget(axis.labels,berlinMinute())-80);
  raiseGrid(axis.root);
  const limit=endScrollLimit(axis.root,scrollport(axis.root),colored);
  axis.root.scrollTo({left:axis.root.scrollLeft,top:limitedTarget(target,limit),behavior:"instant"});
  return {ok:true,running:0,endLimited:limit!==null&&target>limit};
}
function restoreScroll(msg){
  if(!cockpitMatches(msg.tournament))return {ok:false};
  resetDisplayZoom();
  if(msg.mode==="top"){scrollToTop();return {ok:true};}
  if(msg.mode==="time"&&msg.dayResult!=="unavailable"){
    const result=scrollToCurrentTime(msg.allowZoom!==false);
    if(result)return result;
  }
  const restored=restorePosition(msg.snapshot);
  return {ok:restored,fallback:msg.mode==="time"};
}

// Learn the actual open AND closed control signatures from the user's own
// toggle. This is safe even if nuTurnier uses a custom button without ARIA.
const PANEL_CONTROLS="button,a,[role=button],input[type=button]";
function directControl(locator){
  try{
    const candidates=[...document.querySelectorAll(locator.selector)];
    return candidates.length===1?candidates[0]:null;
  }catch{return null;}
}
function learnedSignatures(locator){
  return [locator.signature,locator.closedSignature].filter(x=>typeof x==="string");
}
function samePanelControl(e,locator){
  if(learnedSignatures(locator).includes(sig(e)))return true;
  return !!locator.controls&&e.getAttribute("aria-controls")===locator.controls;
}
function uniqueControl(locator){
  const direct=directControl(locator);
  if(direct&&samePanelControl(direct,locator))return direct;
  // A new row or toolbar wrapper can shift nth-of-type paths. An exact learned
  // signature or the same explicit aria-controls target is required, uniquely.
  const matches=[...document.querySelectorAll(PANEL_CONTROLS)].filter(e=>visible(e)&&samePanelControl(e,locator));
  if(matches.length===1)return matches[0];
  if(matches.length>1)return null;
  // Compatibility for a legacy explicit ARIA toggle after it has closed.
  if(direct&&locator.expanded==="true"&&direct.getAttribute("aria-expanded")==="false")return direct;
  return null;
}
function controlledWidth(locator){
  if(!locator.controls||typeof document.getElementById!=="function")return null;
  const panel=document.getElementById(locator.controls);
  if(!panel||!visible(panel))return 0;
  const r=panel.getBoundingClientRect();
  const viewport=window.innerWidth;
  return Number.isFinite(viewport)&&Number.isFinite(r.left)?Math.max(0,Math.min(viewport,r.left+r.width)-Math.max(0,r.left)):r.width;
}
function labelPanelState(e){
  const text=[e.getAttribute("title"),e.getAttribute("aria-label"),e.innerText].filter(Boolean).join(" ").toLowerCase();
  if(!/(?:matchleiste|match[- ]?liste|match[- ]?list|match[- ]?panel)/.test(text))return null;
  const close=/(?:einklappen|ausblenden|verbergen|hide|collapse)/.test(text);
  const open=/(?:ausklappen|einblenden|anzeigen|show|expand)/.test(text);
  return close!==open?(close?"open":"closed"):null;
}
function learnClosedPanel(locator){
  const e=directControl(locator)||uniqueControl(locator);
  if(e){
    const closed=sig(e);
    // Don't learn an unrelated replacement at a shifted structural path.
    let before;try{before=JSON.parse(locator.signature);}catch{}
    if(before?.[0]===e.tagName&&before?.[1]===e.getAttribute("role")&&closed!==locator.signature){
      locator.closedSignature=closed;
      locator.closedExpanded=e.getAttribute("aria-expanded");
    }
  }
  const width=controlledWidth(locator);
  if(Number.isFinite(width)&&Number.isFinite(locator.openWidth)&&locator.openWidth-width>=40)locator.closedWidth=width;
  return locator;
}
function panelState(locator){
  const e=uniqueControl(locator);
  if(!e)return {state:"unknown",verified:false};
  const signature=sig(e),expanded=e.getAttribute("aria-expanded");
  const width=controlledWidth(locator);
  if(Number.isFinite(width)&&Number.isFinite(locator.openWidth)&&Number.isFinite(locator.closedWidth)&&locator.openWidth-locator.closedWidth>=40){
    // Establish the state from the actual controlled region, not only its icon.
    const threshold=(locator.openWidth+locator.closedWidth)/2;
    return {state:width>=threshold?"open":"closed",verified:true};
  }
  const label=labelPanelState(e);
  if(label)return {state:label,verified:true};
  const learnedClosed=typeof locator.closedSignature==="string"&&locator.closedSignature!==locator.signature;
  if(learnedClosed&&signature===locator.closedSignature)return {state:"closed",verified:true};
  if(signature===locator.signature)return {state:"open",verified:learnedClosed||locator.expanded==="true"};
  if(locator.controls&&e.getAttribute("aria-controls")===locator.controls&&locator.expanded==="true"&&["true","false"].includes(expanded))return {state:expanded==="true"?"open":"closed",verified:true};
  if(!learnedClosed&&locator.expanded==="true"&&expanded==="false")return {state:"closed",verified:true};
  return {state:"unknown",verified:false};
}
function clickPanel(locator){
  const e=uniqueControl(locator),info=panelState(locator);
  if(info.state==="closed")return {closed:true,verified:info.verified};
  if(info.state!=="open"||!e||!visible(e)||e.matches(":disabled,[aria-disabled=true]"))return {clicked:false};
  e.click();
  return {clicked:true,verified:info.verified};
}

document.addEventListener("click",e=>{
  if(!armed||!e.isTrusted)return;
  const target=e.target instanceof Element?e.target.closest("button,a,[role=button],input[type=button]"):null;
  if(!target||!visible(target))return;
  const mode=armed;armed=null;
  const locator={selector:selector(target),signature:sig(target),expanded:target.getAttribute("aria-expanded")};
  if(mode==="panel"){
    const url=location.href;
    const controls=target.getAttribute("aria-controls");
    if(controls&&!/\s/.test(controls)){
      locator.controls=controls;locator.openWidth=controlledWidth(locator);
    }
    // The trusted click continues normally; capture the collapsed state only
    // after the site's own asynchronous layout has finished.
    setTimeout(()=>{
      if(location.href===url)void browser.runtime.sendMessage({type:"learned",mode,locator:learnClosedPanel(locator),overview:null});
    },1000);
  }else void browser.runtime.sendMessage({type:"learned",mode,locator,overview:identifyOverview()});
},true);
browser.runtime.onMessage.addListener(msg=>{
  if(msg.type==="captureScroll")return Promise.resolve(cockpitMatches(msg.tournament)?captureScroll():null);
  if(msg.type==="restoreScroll")return Promise.resolve(restoreScroll(msg));
  if(msg.type==="identifyOverview")return Promise.resolve(identifyOverview());
  if(msg.type==="inspect")return Promise.resolve({ready:document.readyState!=="loading",day:currentDay()});
  if(msg.type==="restoreDay")return Promise.resolve(restoreDay(msg.target));
  if(msg.type==="arm"){armed=msg.mode;setTimeout(()=>{if(armed===msg.mode)armed=null;},30000);return Promise.resolve({ok:true});}
  if(msg.type==="inspectPanel")return Promise.resolve(cockpitMatches(msg.tournament)?panelState(msg.locator):{state:"unknown",verified:false});
  if(msg.type==="clickLearned"){
    const l=msg.locator;
    if(msg.panel)return Promise.resolve(cockpitMatches(msg.tournament)?clickPanel(l):{clicked:false});
    const candidates=[...document.querySelectorAll(l.selector)];
    if(candidates.length!==1)return Promise.resolve({clicked:false});
    const e=candidates[0];
    if(!visible(e)||sig(e)!==l.signature||e.matches(":disabled,[aria-disabled=true]"))return Promise.resolve({clicked:false});
    e.click();return Promise.resolve({clicked:true});
  }
});
