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
  return /^(?:status\s*:\s*)?(?:(?:match|spiel)\s+)?(?:läuft|laufend|im spiel|in arbeit|in progress|playing|wird gespielt|gestartet)(?:\s*[:–-].*)?$/i.test(String(raw||"").trim());
}
function runningPositions(axis){
  const limit=axis.labels[axis.labels.length-1].y+axis.root.clientHeight;
  const candidates=[];
  for(const e of document.querySelectorAll("body *")){
    if(!visible(e)||e.closest("button,input,select,textarea,nav,header")||verticalRoot(e)!==axis.root)continue;
    if(!runningLabel(e.getAttribute("aria-label"))&&!runningLabel(e.getAttribute("title"))&&
      (e.children.length||!runningLabel(e.textContent)))continue;
    // Ignore legends outside the schedule and unrelated sidebars.
    const y=relativeY(e,axis.root);
    if(y>=axis.labels[0].y-24&&y<=limit&&e.getBoundingClientRect().left>=axis.x-12)candidates.push(y);
  }
  return candidates;
}
function timeTarget(labels,now,running=[]){
  let current=labels[0];
  for(const label of labels){if(label.minute<=now)current=label;else break;}
  // Prefer the start of the row containing an explicitly running match,
  // even when it began before the current time slot.
  const older=running.filter(y=>y<current.y);
  if(!older.length)return current.y;
  const earliest=Math.min(...older);
  let row=labels[0];
  for(const label of labels){if(label.y<=earliest)row=label;else break;}
  return row.y;
}
function scrollToCurrentTime(){
  const axis=findTimeAxis();
  if(!axis)return false;
  const target=timeTarget(axis.labels,berlinMinute(),runningPositions(axis));
  // Leave some space above the time label for fixed headers.
  axis.root.scrollTo({left:axis.root.scrollLeft,top:Math.max(0,target-80),behavior:"instant"});
  // A nested grid may itself be below the top of the document.
  if(axis.root!==scrollRoot()){
    const r=axis.root.getBoundingClientRect();
    if(r.top<0||r.top>=window.innerHeight)scrollRoot().scrollTo({left:scrollRoot().scrollLeft,top:Math.max(0,scrollRoot().scrollTop+r.top-16),behavior:"instant"});
  }
  return true;
}
function restoreScroll(msg){
  if(!cockpitMatches(msg.tournament))return {ok:false};
  if(msg.mode==="top"){scrollToTop();return {ok:true};}
  if(msg.mode==="time"&&msg.dayResult!=="unavailable"&&scrollToCurrentTime())return {ok:true};
  const restored=restorePosition(msg.snapshot);
  return {ok:restored,fallback:msg.mode==="time"};
}

document.addEventListener("click",e=>{
  if(!armed||!e.isTrusted)return;
  const target=e.target instanceof Element?e.target.closest("button,a,[role=button],input[type=button]"):null;
  if(!target||!visible(target))return;
  const mode=armed;armed=null;
  const locator={selector:selector(target),signature:sig(target),expanded:target.getAttribute("aria-expanded")};
  void browser.runtime.sendMessage({type:"learned",mode,locator,overview:mode==="overview"?identifyOverview():null});
},true);
browser.runtime.onMessage.addListener(msg=>{
  if(msg.type==="captureScroll")return Promise.resolve(cockpitMatches(msg.tournament)?captureScroll():null);
  if(msg.type==="restoreScroll")return Promise.resolve(restoreScroll(msg));
  if(msg.type==="identifyOverview")return Promise.resolve(identifyOverview());
  if(msg.type==="inspect")return Promise.resolve({ready:document.readyState!=="loading",day:currentDay()});
  if(msg.type==="restoreDay")return Promise.resolve(restoreDay(msg.target));
  if(msg.type==="arm"){armed=msg.mode;setTimeout(()=>{if(armed===msg.mode)armed=null;},30000);return Promise.resolve({ok:true});}
  if(msg.type==="clickLearned"){
    const l=msg.locator;const candidates=[...document.querySelectorAll(l.selector)];
    if(candidates.length!==1)return Promise.resolve({clicked:false});
    const e=candidates[0];
    if(msg.panel&&l.expanded==="true"&&e.getAttribute("aria-expanded")==="false")return Promise.resolve({closed:true});
    if(!visible(e)||sig(e)!==l.signature||e.matches(":disabled,[aria-disabled=true]"))return Promise.resolve({clicked:false});
    e.click();return Promise.resolve({clicked:true});
  }
});
