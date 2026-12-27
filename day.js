/* TT-MW-20261215-01 / a761ef42 */
"use strict";
// Only date-only labels and unambiguous date navigation controls qualify.
function parseDay(raw){
  let s=String(raw||"").trim().replace(/\s+/g," ");
  s=s.replace(/^(?:Mo(?:ntag)?|Di(?:enstag)?|Mi(?:ttwoch)?|Do(?:nnerstag)?|Fr(?:eitag)?|Sa(?:mstag)?|So(?:nntag)?)\.?,?\s+/i,"");
  let m=s.match(/^(\d{1,2})\.\s*(\d{1,2})\.?(?:\s*(\d{4}))?$/);
  let d,mo,y;
  if(m){d=+m[1];mo=+m[2];y=m[3]?+m[3]:null;}
  else if((m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/))){y=+m[1];mo=+m[2];d=+m[3];}
  else return null;
  if(mo<1||mo>12||d<1||d>[31,y&&y%4!==0?28:29,31,30,31,30,31,31,30,31,30,31][mo-1])return null;
  return {d,mo,y,label:String(raw).trim()};
}
function sameDay(a,b){
  return !!a&&!!b&&a.d===b.d&&a.mo===b.mo&&(!a.y||!b.y||a.y===b.y);
}
function topControl(e){
  const r=e.getBoundingClientRect();
  // A browser may restore the window scroll before the refresh inspects the day.
  const pageTop=r.top+(document.scrollingElement?.scrollTop||0);
  return visible(e)&&((r.top>=0&&r.top<180)||(pageTop>=0&&pageTop<180));
}
function dateLabel(e){return parseDay(e.innerText||e.textContent||"")||parseDay(e.getAttribute("aria-label"))||parseDay(e.getAttribute("title"));}
function optionDate(e){return parseDay(e.textContent)||parseDay(e.value);}
function isSelected(e){return e.getAttribute("aria-selected")==="true"||e.getAttribute("aria-pressed")==="true"||e.getAttribute("aria-current")==="date"||e.getAttribute("aria-current")==="true";}
function dateControls(){
  const controls=[];
  for(const e of document.querySelectorAll("select")){
    if(!topControl(e)||e.multiple||e.disabled||e.closest("form"))continue;
    const items=[...e.options].filter(o=>!o.disabled&&o.value!=="").map(o=>({node:o,date:optionDate(o)}));
    if(items.length<1||items.some(x=>!x.date))continue;
    const selected=items.find(x=>x.node.selected);
    if(selected)controls.push({kind:"select",node:e,items,date:selected.date});
  }
  for(const group of document.querySelectorAll('[role="tablist"],[role="group"],nav')){
    if(!topControl(group))continue;
    const items=[...group.querySelectorAll('[role="tab"],button,a,[role="button"]')].filter(topControl).map(node=>({node,date:dateLabel(node)}));
    if(items.length<2||items.some(x=>!x.date))continue;
    const selected=items.filter(x=>isSelected(x.node));
    if(selected.length===1)controls.push({kind:"tabs",node:group,items,date:selected[0].date});
  }
  return controls;
}
function currentDay(){
  const controls=dateControls();
  if(controls.length===1)return {kind:controls[0].kind,date:controls[0].date};
  if(controls.length>1)return null;
  // Preserve the established single date display detection for 0.1.1.
  const dates=[...document.querySelectorAll("button,select,[role=button],a")].filter(topControl).map(dateLabel).filter(Boolean);
  if(dates.length&&dates.every(d=>sameDay(d,dates[0])))return {kind:"display",date:dates[0]};
  return null;
}
function restoreDay(target){
  if(!target||!target.date)return {ok:false,reason:"Kein Zieltag erkannt"};
  const current=currentDay();
  if(current&&sameDay(current.date,target.date))return {ok:true,unchanged:true};
  const controls=dateControls();
  // Never guess a navigation button or write to a match form.
  if(controls.length!==1||(target.kind&&controls[0].kind!==target.kind))return {ok:false,reason:"Tagesnavigation nicht eindeutig erkannt"};
  const c=controls[0];
  const matches=c.items.filter(x=>sameDay(x.date,target.date));
  if(matches.length!==1)return {ok:false,reason:"Gewünschter Turniertag nicht eindeutig verfügbar"};
  const node=matches[0].node;
  if(node.disabled||node.getAttribute("aria-disabled")==="true")return {ok:false,reason:"Turniertag nicht verfügbar"};
  if(c.kind==="select"){
    c.node.selectedIndex=node.index;
    c.node.dispatchEvent(new Event("input",{bubbles:true}));
    c.node.dispatchEvent(new Event("change",{bubbles:true}));
  }else{
    if(!topControl(node))return {ok:false,reason:"Tagesreiter nicht sichtbar"};
    node.click();
  }
  return {ok:true,changed:true};
}
