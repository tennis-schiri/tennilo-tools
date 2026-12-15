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
document.addEventListener("click",e=>{
  if(!armed||!e.isTrusted)return;
  const target=e.target instanceof Element?e.target.closest("button,a,[role=button],input[type=button]"):null;
  if(!target||!visible(target))return;
  const mode=armed;armed=null;
  const locator={selector:selector(target),signature:sig(target),expanded:target.getAttribute("aria-expanded")};
  void browser.runtime.sendMessage({type:"learned",mode,locator,overview:mode==="overview"?identifyOverview():null});
},true);
browser.runtime.onMessage.addListener(msg=>{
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
