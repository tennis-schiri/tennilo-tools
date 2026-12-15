/* TT-MW-20261215-01 / 94e2c156 */
"use strict";
let armed=null;
function visible(e){const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden";}
function sig(e){
  return JSON.stringify([e.tagName,e.getAttribute("role"),e.getAttribute("title"),e.getAttribute("aria-label"),e.getAttribute("aria-expanded"),(e.innerText||"").trim().slice(0,100),[...e.querySelectorAll("svg path,svg use")].map(x=>[x.getAttribute("d"),x.getAttribute("href"),x.getAttribute("xlink:href")])]);
}
function selector(e){
  if(e.id && document.querySelectorAll("#"+CSS.escape(e.id)).length===1)return "#"+CSS.escape(e.id);
  const a=[];while(e&&e!==document.body){let i=1,n=e;while((n=n.previousElementSibling))if(n.tagName===e.tagName)i++;a.unshift(e.tagName.toLowerCase()+":nth-of-type("+i+")");e=e.parentElement;}
  return "body>"+a.join(">");
}
function day(){
  const nodes=[...document.querySelectorAll("button,select,[role=button],a")];
  const found=nodes.filter(e=>visible(e)&&e.getBoundingClientRect().top<140).map(e=>(e.innerText||e.value||"").trim()).filter(t=>/^(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?\s+\d{1,2}\.\s*\d{1,2}\.?$/.test(t));
  return [...new Set(found)].length===1?found[0]:null;
}
document.addEventListener("click",e=>{
  if(!armed||!e.isTrusted)return;
  const target=e.target instanceof Element?e.target.closest("button,a,[role=button],input[type=button]"):null;
  if(!target||!visible(target))return;
  const mode=armed;armed=null;
  const locator={selector:selector(target),signature:sig(target),expanded:target.getAttribute("aria-expanded")};
  void browser.runtime.sendMessage({type:"learned",mode,locator});
},true);
browser.runtime.onMessage.addListener(msg=>{
  if(msg.type==="inspect")return Promise.resolve({ready:document.readyState!=="loading",day:day()});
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
