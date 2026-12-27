/* Build provenance: TT-MW-20261215-01 / 6f0b37a9 */
"use strict";
const states = new Map();
let pendingUpdate=null;
function applyPendingUpdate(){
  if(pendingUpdate&&![...states.values()].some(s=>s.active||s.busy))browser.runtime.reload();
}
browser.runtime.onUpdateAvailable.addListener(details=>{
  pendingUpdate=details.version||"neu";
  applyPendingUpdate();
});
// Local profiles store only learned control locators and refresh preferences.
const INTERVALS = [15,30,60,120,300,900,1800];
const RETRY_SECONDS = [10,20,40,60,120];
const networkErrors = new Map();
// Firefox reports network failures separately from login redirects.
browser.webNavigation.onErrorOccurred.addListener(details=>{
  if(details.frameId!==0)return;
  const s=states.get(details.tabId);
  if(!s?.active||!s.busy)return;
  const p=classify(details.url);
  if(p?.id===s.tournament&&/^(?:NS_ERROR_(?:NET_TIMEOUT|CONNECTION_REFUSED|NET_RESET|NET_INTERRUPT|UNKNOWN_HOST|OFFLINE|PROXY_CONNECTION_REFUSED|NET_PARTIAL_TRANSFER|NET_INADEQUATE_SECURITY))$/.test(details.error)){
    networkErrors.set(details.tabId,{token:s.token,url:details.url,error:details.error});
  }
});
function transient(message){const e=new Error(message);e.transient=true;return e;}
function retryDelay(attempt){return RETRY_SECONDS[attempt-1]??null;}
function networkPage(raw){return typeof raw==="string"&&/^about:neterror(?:[?#]|$)/.test(raw);}
function hasNetworkFailure(id,s){return networkErrors.get(id)?.token===s.token;}
function offline(){return typeof navigator!=="undefined"&&navigator.onLine===false;}
function retryAllowed(tab,s,id){
  const p=classify(tab.url);
  return p?.id===s.tournament||((networkPage(tab.url)||tab.url===s.failedUrl)&&s.recovering&&!!s.failedUrl);
}
function enqueueRetry(id,s,reason){
  const delay=retryDelay((s.retries||0)+1);
  if(delay===null){stop(s,"Angehalten: Verbindung nach 5 Wiederholungen nicht wiederhergestellt");return;}
  s.retries=(s.retries||0)+1;s.recovering=true;s.busy=false;
  s.status="Verbindung unterbrochen · Versuch "+s.retries+"/5 in "+delay+" s";
  s.retryAt=Date.now()+delay*1000;s.error=reason;
  clearTimeout(s.timer);s.timer=setTimeout(()=>refresh(id),delay*1000);
}

const INTERVAL_KEY = "tools.refresh.interval.v1";
const SCROLL_KEY = "tools.refresh.scroll.v1";
const SCROLL_MODES = ["position","time","top"];
function scrollMode(value){return SCROLL_MODES.includes(value)?value:"time";}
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
function isSessionOverview(raw){
  try{
    const u=new URL(raw);
    return u.origin===ORIGIN&&/^\/cgi-bin\/WebObjects\/nuTurnierTENDE\.woa\/wo\/[\d.]+\/?$/.test(u.pathname);
  }catch{return false;}
}
async function resolvePage(tab){
  const known=classify(tab.url);
  if(known)return known;
  if(!isSessionOverview(tab.url)||tab.status!=="complete")return null;
  try{
    const r=await send(tab.id,{type:"identifyOverview"});
    if(r?.kind!=="overview"||!/^\d{5,}$/.test(r.id)||r.url!==tab.url)return null;
    const current=await browser.tabs.get(tab.id);
    return current.url===tab.url?{kind:"overview",id:r.id}:null;
  }catch{return null;}
}
function state(id){
  if(!states.has(id)) states.set(id,{active:false,seconds:30,scrollMode:"time",status:"Bereit",last:null,learn:{},timer:null,busy:false,token:0});
  return states.get(id);
}
async function loadProfile(s,p){
  if(!p||s.active)return;
  const key=profileKey(p.id);
  const stored=await browser.storage.local.get([key,INTERVAL_KEY,SCROLL_KEY]);
  if(s.active)return;
  s.seconds=INTERVALS.includes(stored[INTERVAL_KEY])?stored[INTERVAL_KEY]:30;
  s.scrollMode=scrollMode(stored[SCROLL_KEY]);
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
  clearTimeout(s.timer);s.active=false;s.busy=false;s.token++;s.status=msg;s.recovering=false;s.retries=0;s.retryAt=null;s.failedUrl=null;s.error=null;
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
    const p=await resolvePage(tab);
    if(hasNetworkFailure(id,s)||offline())throw transient("Netzwerkverbindung unterbrochen");
    if(tab.status==="complete"&&!p&&!isSessionOverview(tab.url))throw Error("Turnierseite verlassen oder Anmeldung abgelaufen");
    if(p&&p.id!==s.tournament)throw Error("Anderes Turnier geöffnet");
    if(tab.status==="complete" && p && p.id===s.tournament && accept(p)){
      try{const r=await send(id,{type:"inspect"});if(r.ready)return {tab,p,r};}catch{}
    }
    await sleep(500);
  }
  const tab=await browser.tabs.get(id);
  if(classify(tab.url)?.id===s.tournament||hasNetworkFailure(id,s)||offline())throw transient("Zeitüberschreitung beim Laden");
  throw Error("Cockpit nicht erreichbar oder Anmeldung abgelaufen");
}
function todayTarget(now=new Date()){
  // German tournament calendar, independent of the laptop's configured timezone.
  const parts=new Intl.DateTimeFormat("de-DE",{timeZone:"Europe/Berlin",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get=k=>Number(parts.find(x=>x.type===k).value);
  const d=get("day"),mo=get("month"),y=get("year");
  return {date:{d,mo,y,label:[String(d).padStart(2,"0"),String(mo).padStart(2,"0"),y].join(".")}};
}
function sameTarget(a,b){
  const x=a?.date,y=b?.date;
  return !!x&&!!y&&x.d===y.d&&x.mo===y.mo&&(!x.y||!y.y||x.y===y.y);
}
function guard(s,token){if(!s.active||s.token!==token)throw Error("Abgebrochen");}
// Presentation controls are optional. Keep the refresh running after their
// failure, but only when the intended cockpit is still actually present.
async function confirmCockpit(id,s,token){
  guard(s,token);
  const tab=await browser.tabs.get(id);
  guard(s,token);
  if(hasNetworkFailure(id,s)||offline())throw transient("Netzwerkverbindung unterbrochen");
  const page=classify(tab.url);
  if(!page||page.kind!=="cockpit"||page.id!==s.tournament)throw Error("Anzeige-Tab wurde verlassen oder Anmeldung abgelaufen");
  if(tab.status!=="complete")await ready(id,s,token,p=>p.kind==="cockpit");
  guard(s,token);
}
async function restoreTarget(id,s,token,next){
  s.day=todayTarget();
  guard(s,token);
  if(sameTarget(s.day,next.r.day))return "confirmed";
  // A single-day cockpit may not have a date navigation control at all.
  for(let n=0;n<4&&!next.r.day;n++){
    await sleep(300);guard(s,token);
    next=await ready(id,s,token,p=>p.kind==="cockpit");
  }
  if(sameTarget(s.day,next.r.day))return "confirmed";
  guard(s,token);
  const result=await send(id,{type:"restoreDay",target:s.day});
  if(!result.ok)return next.r.day?"unavailable":"unknown";
  for(let n=0;n<12;n++){
    await sleep(350);guard(s,token);
    const check=await ready(id,s,token,p=>p.kind==="cockpit");
    if(sameTarget(s.day,check.r.day))return "confirmed";
  }
  return "unavailable";
}
async function refresh(id){
  const s=state(id);
  if(!s.active||s.busy)return;
  clearTimeout(s.timer);
  s.busy=true;const token=++s.token;s.retryAt=null;networkErrors.delete(id);
  try{
    const before=await browser.tabs.get(id);
    const p=classify(before.url);
    if(s.recovering){
      if(!retryAllowed(before,s,id))throw Error("Anzeige-Tab wurde verlassen oder Anmeldung abgelaufen");
    }else if(!p||p.kind!=="cockpit"||p.id!==s.tournament)throw Error("Anzeige-Tab wurde verlassen");
    guard(s,token);
    s.status=s.recovering?"Verbindung wird wiederhergestellt …":"Aktualisiere …";
    s.failedUrl=before.url;
    // Keep the last good coordinates across network retries; never replace them
    // with an error page or the half-restored cockpit.
    if(!s.recovering){
      s.scrollSnapshot=null;
      try{s.scrollSnapshot=await send(id,{type:"captureScroll",tournament:s.tournament});}catch{}
      guard(s,token);
    }
    if(offline())throw transient("Browser ist offline");
    if(s.recovering&&(!p||p.kind!=="cockpit")){
      await browser.tabs.update(id,{url:s.cockpitUrl});
    }else{
      await browser.tabs.reload(id);
    }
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
    let dayResult="unknown";
    try{dayResult=await restoreTarget(id,s,token,next);}
    catch(e){
      if(e.transient||hasNetworkFailure(id,s)||offline())throw e;
      await confirmCockpit(id,s,token);
      // A late or unavailable date control is a display warning, not a reason
      // to abandon an otherwise healthy, verified tournament page.
    }
    guard(s,token);
    const panel=s.learn.panel?.id===s.tournament?s.learn.panel.locator:null;
    let panelResult=null,panelLookupFailed=false;
    if(panel){
      // During late DOM replacement the trained control can briefly disappear.
      // Retry the lookup, not the toggle, until one action/closed state succeeds.
      let result=null;
      try{
        for(const wait of [0,350,700,1000]){
          if(wait)await sleep(wait);guard(s,token);
          try{result=await send(id,{type:"clickLearned",locator:panel,panel:true,tournament:s.tournament});}
          catch(e){
            if(e.transient||hasNetworkFailure(id,s)||offline())throw e;
            await confirmCockpit(id,s,token);
            result=null;
          }
          if(result?.clicked||result?.closed)break;
        }
      }catch(e){
        if(e.transient||hasNetworkFailure(id,s)||offline())throw e;
        await confirmCockpit(id,s,token);
      }
      if(!result?.clicked&&!result?.closed){
        // No guessed click and no automatic stop. The next refresh can retry
        // the panel; tournament navigation/security checks remain mandatory.
        await confirmCockpit(id,s,token);
        panelLookupFailed=true;
      }
    }
    if(s.token!==token||!s.active)return;
    // Scroll only after date selection and panel layout have settled. Scrolling
    // is best-effort and must not stop or retry an otherwise successful reload.
    await sleep(350);guard(s,token);
    let scrollResult=null;
    try{
      const current=await browser.tabs.get(id);
      if(classify(current.url)?.kind==="cockpit"&&classify(current.url)?.id===s.tournament){
        guard(s,token);
        scrollResult=await send(id,{type:"restoreScroll",tournament:s.tournament,
          mode:scrollMode(s.scrollMode),snapshot:s.scrollSnapshot,dayResult});
      }
    }catch{}
    guard(s,token);
    // Watch the settled layout for several seconds. A single early "closed"
    // reading can miss asynchronous reopening. Never retry an unknown toggle.
    if(panel){
      try{
        const inspect=()=>send(id,{type:"inspectPanel",locator:panel,tournament:s.tournament});
        let openSamples=0,closedSamples=0,retries=0;
        for(const wait of [350,500,700,900,1100,1100]){
          await sleep(wait);guard(s,token);
          panelResult=await inspect();guard(s,token);
          openSamples=panelResult?.state==="open"&&panelResult.verified?openSamples+1:0;
          closedSamples=panelResult?.state==="closed"&&panelResult.verified?closedSamples+1:0;
          if(openSamples>=2&&retries<2){
            const retry=await send(id,{type:"clickLearned",locator:panel,panel:true,tournament:s.tournament});
            guard(s,token);
            retries++;openSamples=0;closedSamples=0;
            if(retry.clicked||retry.closed){
              await sleep(500);guard(s,token);
              scrollResult=await send(id,{type:"restoreScroll",tournament:s.tournament,
                mode:scrollMode(s.scrollMode),snapshot:s.scrollSnapshot,dayResult,allowZoom:false});
              // Require confirmation on later samples, not the old open state.
              panelResult=null;
            }
          }
        }
        // If a correction occurred near the end, give it time to settle.
        if(retries&&closedSamples<2){
          for(let n=0;n<2;n++){
            await sleep(500);guard(s,token);
            panelResult=await inspect();guard(s,token);
            closedSamples=panelResult?.state==="closed"&&panelResult.verified?closedSamples+1:0;
          }
        }
        if(panelResult)panelResult={...panelResult,stable:closedSamples>=2};
      }catch{panelResult=null;}
    }
    await confirmCockpit(id,s,token);
    s.scrollSnapshot=null;
    // Do not falsely label a future or past tournament date as today.
    s.last=new Date().toISOString();s.dayResult=dayResult;
    s.status="Automatik aktiv · "+(dayResult==="confirmed"?"Cockpit geladen · Heute "+s.day.date.label:dayResult==="unavailable"?"Cockpit geladen · Heute nicht verfügbar (Testansicht)":"Cockpit geladen · Datum nicht erkennbar");
    if(!panel)s.status+=" · Matchleiste nicht angelernt";
    else if(panelResult?.state==="closed"&&panelResult.verified&&panelResult.stable)s.status+=" · Matchleiste geschlossen";
    else if(panelResult?.state==="open"&&panelResult.verified)s.status+=" · Matchleiste weiterhin offen – nächster Versuch beim Reload";
    else if(panelLookupFailed)s.status+=" · Matchleiste nicht eindeutig erkannt – AutoRefresh läuft weiter";
    else s.status+=" · Matchleiste nicht bestätigt – ggf. neu anlernen";
    if(scrollMode(s.scrollMode)==="time"&&scrollResult?.fallback)s.status+=scrollResult.ok?" · Uhrzeit nicht erkannt, Position als Ersatz":" · Uhrzeit und vorherige Position nicht verfügbar";
    if(scrollMode(s.scrollMode)==="time"){
      if(scrollResult?.running){
        s.status+=" · "+scrollResult.running+" laufende Matches erkannt";
        if(!scrollResult.complete)s.status+=" · vollständige Sichtbarkeit nicht bestätigt";
        else if(scrollResult.zoomed)s.status+=" · automatisch eingepasst";
      }else if(dayResult!=="unavailable")s.status+=" · Keine laufenden Matches erkannt";
      if(scrollResult?.endLimited)s.status+=" · Spielplanende erreicht";
    }
    s.busy=false;s.retries=0;s.recovering=false;s.retryAt=null;s.failedUrl=null;s.error=null;networkErrors.delete(id);schedule(id,s);
  }catch(e){
    if(s.token!==token||!s.active)return;
    const failed=networkErrors.get(id);
    // Retry only confirmed network errors, offline state, or same-tournament loading timeouts.
    if(e.transient||hasNetworkFailure(id,s)||offline()){
      if(failed?.token===token)s.failedUrl=failed.url;
      enqueueRetry(id,s,e.message);
    }else stop(s,"Angehalten: "+e.message);
  }
}
browser.tabs.onRemoved.addListener(id=>{const s=states.get(id);if(s)stop(s,"Tab geschlossen");states.delete(id);networkErrors.delete(id);applyPendingUpdate();});
browser.runtime.onMessage.addListener(async(msg,sender)=>{
  if(msg.type==="learned"){
    const id=sender.tab?.id;if(id==null)return;
    const senderUrl=sender.url||sender.tab.url;
    if(sender.frameId!==0)return;
    const p=classify(senderUrl)||(msg.mode==="overview"&&isSessionOverview(senderUrl)&&msg.overview?.kind==="overview"&&msg.overview.url===senderUrl&&/^\d{5,}$/.test(msg.overview.id)?{kind:"overview",id:msg.overview.id}:null);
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
  const s=state(id);const tab=await browser.tabs.get(id);const p=await resolvePage(tab);
  if(["status","start","learn","interval","scrollMode","forget"].includes(msg.type)){
    await saveQueue;
    await loadProfile(s,p);
  }
  if(msg.type==="status")return {active:s.active,seconds:s.seconds,scrollMode:scrollMode(s.scrollMode),status:s.status,last:s.last,learn:p?Object.keys(s.learn).filter(k=>s.learn[k]?.id===p.id):[],page:p?.kind||null,day:todayTarget().date.label,dayResult:s.active?s.dayResult||null:null,recovering:!!s.recovering,retries:s.retries||0,retryAt:s.retryAt||null,error:s.error||null,pendingUpdate};
  if(msg.type==="interval"){
    if(!p||s.active||!INTERVALS.includes(msg.seconds))throw Error("Intervall kann hier nicht geändert werden");
    await browser.storage.local.set({[INTERVAL_KEY]:msg.seconds});
    s.seconds=msg.seconds;return {ok:true};
  }
  if(msg.type==="scrollMode"){
    if(!p||s.active||!SCROLL_MODES.includes(msg.mode))throw Error("Scrollmodus kann hier nicht geändert werden");
    await browser.storage.local.set({[SCROLL_KEY]:msg.mode});
    s.scrollMode=msg.mode;return {ok:true};
  }
  if(msg.type==="forget"){
    if(!p||s.active)throw Error("Zuerst Automatik stoppen und Turnier öffnen");
    const job=saveQueue.then(()=>browser.storage.local.remove(profileKey(p.id)));
    saveQueue=job.catch(()=>{});await job;
    s.learn={};s.status="Anlerndaten für dieses Turnier gelöscht";return {ok:true};
  }
  if(msg.type==="stop"){stop(s,"Manuell angehalten");applyPendingUpdate();return {ok:true};}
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
    stop(s,"Bereit");s.active=true;s.seconds=msg.seconds;s.tournament=p.id;s.cockpitUrl=tab.url;s.day=todayTarget();s.dayResult=sameTarget(s.day,r.day)?"confirmed":r.day?"unavailable":"unknown";
    s.scrollSnapshot=null;s.last=null;s.status="Automatik aktiv · Heute "+s.day.date.label;schedule(id,s);return {ok:true};
  }
  if(msg.type==="refresh"){if(!s.active)throw Error("Automatik zuerst starten");void refresh(id);return {ok:true};}
});
browser.commands?.onCommand.addListener(async(command)=>{
  if(command!=="refresh-now")return;
  const [tab]=await browser.tabs.query({active:true,currentWindow:true});
  if(tab&&state(tab.id).active)void refresh(tab.id);
});
