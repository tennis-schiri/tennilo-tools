/* Build provenance: TT-MW-20261215-01 / 6f0b37a9 */
"use strict";
const states = new Map();
const ORIGIN = "https://tende-apps.liga.nu";
const sleep = ms => new Promise(r=>setTimeout(r,ms));
function classify(raw) {
  try {
    const u=new URL(raw);
    if(u.origin!==ORIGIN) return null;
    const c=u.pathname.match(/^\/turnier\/cockpit\/(\d+)\/?$/);
    if(c) return {kind:"cockpit",id:c[1]};
    if(/\/nuTurnier(?:\/|$)/.test(u.pathname) && /^\d+$/.test(u.searchParams.get("tournament")||""))
      return {kind:"overview",id:u.searchParams.get("tournament")};
    return null;
  }catch{return null;}
}
function state(id){
  if(!states.has(id)) states.set(id,{active:false,seconds:30,status:"Bereit",last:null,learn:{},timer:null,busy:false,token:0});
  return states.get(id);
}
function stop(s,msg){
  clearTimeout(s.timer);s.active=false;s.busy=false;s.token++;s.status=msg;
}
function schedule(id,s){
  clearTimeout(s.timer);
  if(s.active) s.timer=setTimeout(()=>refresh(id),s.seconds*1000);
}
async function send(id,msg){
  return browser.tabs.sendMessage(id,msg);
}
async function ready(id,s,token,accept){
  for(let n=0;n<40;n++){
    if(!s.active||s.token!==token) throw Error("Abgebrochen");
    const tab=await browser.tabs.get(id);
    const p=classify(tab.url);
    if(tab.status==="complete" && p && p.id===s.tournament && accept(p)){
      try{const r=await send(id,{type:"inspect"});if(r.ready)return {tab,p,r};}catch{}
    }
    await sleep(500);
  }
  throw Error("Cockpit nicht erreichbar oder Anmeldung abgelaufen");
}
async function refresh(id){
  const s=state(id);
  if(!s.active||s.busy)return;
  clearTimeout(s.timer);
  s.busy=true;const token=++s.token;
  try{
    const before=await browser.tabs.get(id);
    const p=classify(before.url);
    if(!p||p.kind!=="cockpit"||p.id!==s.tournament)throw Error("Anzeige-Tab wurde verlassen");
    s.status="Aktualisiere …";
    await browser.tabs.reload(id);
    await sleep(1200);
    let next=await ready(id,s,token,()=>true);
    if(next.p.kind==="overview"){
      s.status="Öffne Cockpit …";
      if(s.learn.overview&&s.learn.overview.id===s.tournament){
        const result=await send(id,{type:"clickLearned",locator:s.learn.overview.locator});
        if(!result.clicked)throw Error("Cockpit-Schalter nicht eindeutig gefunden; neu anlernen");
      }else{
        await browser.tabs.update(id,{url:s.cockpitUrl});
      }
      await sleep(1000);
      next=await ready(id,s,token,p=>p.kind==="cockpit");
    }
    if(s.day && next.r.day!==s.day)throw Error("Turniertag hat sich geändert oder ist nicht erkennbar");
    if(s.learn.panel&&s.learn.panel.id===s.tournament){
      const result=await send(id,{type:"clickLearned",locator:s.learn.panel.locator,panel:true});
      if(!result.clicked&&!result.closed)throw Error("Matchleiste nicht eindeutig erkannt; neu anlernen");
    }
    if(s.token!==token||!s.active)return;
    s.last=new Date().toISOString();s.status="Cockpit erneut geladen";s.busy=false;schedule(id,s);
  }catch(e){if(s.token===token)stop(s,"Angehalten: "+e.message);}
}
browser.tabs.onRemoved.addListener(id=>{const s=states.get(id);if(s)stop(s,"Tab geschlossen");states.delete(id);});
browser.runtime.onMessage.addListener(async(msg,sender)=>{
  if(msg.type==="learned"){
    const id=sender.tab?.id;if(id==null)return;
    const p=classify(sender.url||sender.tab.url);
    const expected=msg.mode==="overview"?"overview":"cockpit";
    if(!p||p.kind!==expected||!msg.locator)return;
    const s=state(id);s.learn[msg.mode]={id:p.id,locator:msg.locator};
    s.status=msg.mode==="panel"?"Matchleiste angelernt":"Cockpit-Schalter angelernt";
    return {ok:true};
  }
  const id=msg.tabId;if(!Number.isInteger(id))return;
  const s=state(id);const tab=await browser.tabs.get(id);const p=classify(tab.url);
  if(msg.type==="status")return {active:s.active,seconds:s.seconds,status:s.status,last:s.last,learn:Object.keys(s.learn),page:p?.kind||null};
  if(msg.type==="stop"){stop(s,"Manuell angehalten");return {ok:true};}
  if(msg.type==="learn"){
    if(s.active)throw Error("Zuerst Automatik stoppen");
    if(!p||p.kind!==(msg.mode==="overview"?"overview":"cockpit"))throw Error("Bitte passende Turnierseite öffnen");
    await send(id,{type:"arm",mode:msg.mode});
    s.status="Jetzt gewünschten Schalter einmal anklicken";
    return {ok:true};
  }
  if(msg.type==="start"){
    if(!p||p.kind!=="cockpit")throw Error("Zuerst das Turniercockpit öffnen");
    if(![15,30,60,120].includes(msg.seconds))throw Error("Ungültiges Intervall");
    const r=await send(id,{type:"inspect"});
    if(!r.ready)throw Error("Cockpit noch nicht bereit");
    stop(s,"Bereit");s.active=true;s.seconds=msg.seconds;s.tournament=p.id;s.cockpitUrl=tab.url;s.day=r.day;
    s.last=null;s.status="Automatik aktiv";schedule(id,s);return {ok:true};
  }
  if(msg.type==="refresh"){if(!s.active)throw Error("Automatik zuerst starten");void refresh(id);return {ok:true};}
});
browser.commands?.onCommand.addListener(async(command)=>{
  if(command!=="refresh-now")return;
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(tab&&state(tab.id).active)void refresh(tab.id);
});
