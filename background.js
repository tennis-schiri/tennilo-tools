/* Build provenance: TT-MW-20261215-01 / 6f0b37a9 */
"use strict";
const states = new Map();
// Local profiles store only learned control locators and refresh preferences.
const INTERVALS = [15,30,60,120];
const INTERVAL_KEY = "tools.refresh.interval.v1";
const profileKey = id => "tools.profile.v1."+id;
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
async function loadProfile(s,p){
  if(!p||s.active)return;
  const key=profileKey(p.id);
  const stored=await browser.storage.local.get([key,INTERVAL_KEY]);
  if(s.active)return;
  s.seconds=INTERVALS.includes(stored[INTERVAL_KEY])?stored[INTERVAL_KEY]:30;
  s.learn=stored[key]||{};
}
async function rememberLocator(p,mode,locator){
  const key=profileKey(p.id);
  const stored=await browser.storage.local.get(key);
  const learn={...(stored[key]||{}),[mode]:{id:p.id,locator}};
  await browser.storage.local.set({[key]:learn});
  return learn;
}
let saveQueue=Promise.resolve();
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
function sameTarget(a,b){
  const x=a?.date,y=b?.date;
  return !!x&&!!y&&x.d===y.d&&x.mo===y.mo&&(!x.y||!y.y||x.y===y.y);
}
function guard(s,token){if(!s.active||s.token!==token)throw Error("Abgebrochen");}
async function restoreTarget(id,s,token,next){
  if(!s.day||sameTarget(s.day,next.r.day))return;
  guard(s,token);
  s.status="Stelle Turniertag wieder her …";
  // Wait briefly for the date control to render before deciding whether to act.
  for(let n=0;n<10&&!next.r.day;n++){
    await sleep(300);
    guard(s,token);
    next=await ready(id,s,token,p=>p.kind==="cockpit");
  }
  if(sameTarget(s.day,next.r.day))return;
  guard(s,token);
  const result=await send(id,{type:"restoreDay",target:s.day});
  if(!result.ok)throw Error(result.reason+" ("+s.day.date.label+")");
  for(let n=0;n<20;n++){
    await sleep(350);guard(s,token);
    const check=await ready(id,s,token,p=>p.kind==="cockpit");
    if(sameTarget(s.day,check.r.day))return;
  }
  throw Error("Turniertag konnte nicht bestätigt werden");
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
    guard(s,token);
    s.status="Aktualisiere …";
    await browser.tabs.reload(id);
    await sleep(1200);
    let next=await ready(id,s,token,()=>true);
    guard(s,token);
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
    await restoreTarget(id,s,token,next);
    guard(s,token);
    if(s.learn.panel&&s.learn.panel.id===s.tournament){
      const result=await send(id,{type:"clickLearned",locator:s.learn.panel.locator,panel:true});
      if(!result.clicked&&!result.closed)throw Error("Matchleiste nicht eindeutig erkannt; neu anlernen");
    }
    if(s.token!==token||!s.active)return;
    s.last=new Date().toISOString();s.status=s.day?"Cockpit geladen · "+s.day.date.label:"Cockpit geladen · Turniertag nicht erkannt";s.busy=false;schedule(id,s);
  }catch(e){if(s.token===token)stop(s,"Angehalten: "+e.message);}
}
browser.tabs.onRemoved.addListener(id=>{const s=states.get(id);if(s)stop(s,"Tab geschlossen");states.delete(id);});
browser.runtime.onMessage.addListener(async(msg,sender)=>{
  if(msg.type==="learned"){
    const id=sender.tab?.id;if(id==null)return;
    const p=classify(sender.url||sender.tab.url);
    const expected=msg.mode==="overview"?"overview":"cockpit";
    if(!["overview","panel"].includes(msg.mode)||!p||p.kind!==expected||!msg.locator)return;
    const s=state(id);
    if(s.active)return;
    const job=saveQueue.then(()=>rememberLocator(p,msg.mode,msg.locator));
    saveQueue=job.catch(()=>{});
    try{
      s.learn=await job;
      s.status=msg.mode==="panel"?"Matchleiste gespeichert":"Cockpit-Schalter gespeichert";
      return {ok:true};
    }catch(e){s.status="Speichern fehlgeschlagen: "+e.message;return {ok:false};}
  }
  const id=msg.tabId;if(!Number.isInteger(id))return;
  const s=state(id);const tab=await browser.tabs.get(id);const p=classify(tab.url);
  if(["status","start","learn","interval","forget"].includes(msg.type)){
    await saveQueue;
    await loadProfile(s,p);
  }
  if(msg.type==="status")return {active:s.active,seconds:s.seconds,status:s.status,last:s.last,learn:p?Object.keys(s.learn).filter(k=>s.learn[k]?.id===p.id):[],page:p?.kind||null,day:s.active?s.day?.date?.label||null:null};
  if(msg.type==="interval"){
    if(!p||s.active||!INTERVALS.includes(msg.seconds))throw Error("Intervall kann hier nicht geändert werden");
    await browser.storage.local.set({[INTERVAL_KEY]:msg.seconds});
    s.seconds=msg.seconds;return {ok:true};
  }
  if(msg.type==="forget"){
    if(!p||s.active)throw Error("Zuerst Automatik stoppen und Turnier öffnen");
    const job=saveQueue.then(()=>browser.storage.local.remove(profileKey(p.id)));
    saveQueue=job.catch(()=>{});await job;
    s.learn={};s.status="Anlerndaten für dieses Turnier gelöscht";return {ok:true};
  }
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
    if(!INTERVALS.includes(msg.seconds))throw Error("Ungültiges Intervall");
    const r=await send(id,{type:"inspect"});
    if(!r.ready)throw Error("Cockpit noch nicht bereit");
    await browser.storage.local.set({[INTERVAL_KEY]:msg.seconds});
    const current=await browser.tabs.get(id);
    if(current.url!==tab.url)throw Error("Anzeige-Tab wurde verlassen");
    stop(s,"Bereit");s.active=true;s.seconds=msg.seconds;s.tournament=p.id;s.cockpitUrl=tab.url;s.day=r.day;
    s.last=null;s.status=r.day?"Automatik aktiv · "+r.day.date.label:"Automatik aktiv · Turniertag nicht erkannt";schedule(id,s);return {ok:true};
  }
  if(msg.type==="refresh"){if(!s.active)throw Error("Automatik zuerst starten");void refresh(id);return {ok:true};}
});
browser.commands?.onCommand.addListener(async(command)=>{
  if(command!=="refresh-now")return;
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(tab&&state(tab.id).active)void refresh(tab.id);
});
