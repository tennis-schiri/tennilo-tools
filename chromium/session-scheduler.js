/* TT-MW-20261215-01 / Chromium MV3 session scheduler */
const TT_PREFIX="tools.active.tab.v1.";
const TT_ALARM="tools.refresh.tab.";
const ttWrites=new Map();
const ttKey=id=>TT_PREFIX+id;
const ttAlarm=id=>TT_ALARM+id;
// Snapshots stay in session memory, not local storage or a server.
function ttPersist(id,s,alarm){
  const copy=JSON.parse(JSON.stringify({...s,timer:null}));
  const previous=ttWrites.get(id)||Promise.resolve();
  const task=previous.catch(()=>{}).then(async()=>{
    await chrome.storage.session.set({[ttKey(id)]:copy});
    if(alarm===false)await chrome.alarms.clear(ttAlarm(id));
    if(alarm===true){
      // A repeating watchdog also wakes a replacement worker if it died during a reload.
      const when=Math.max(Date.now()+30000,copy.due||0);
      await chrome.alarms.create(ttAlarm(id),{when,periodInMinutes:0.5});
    }
  });
  ttWrites.set(id,task);
  return task.finally(()=>{if(ttWrites.get(id)===task)ttWrites.delete(id);});
}
async function ttRemove(id){
  const previous=ttWrites.get(id)||Promise.resolve();
  const task=previous.catch(()=>{}).then(async()=>{
    await chrome.alarms.clear(ttAlarm(id));
    await chrome.storage.session.remove(ttKey(id));
  });
  ttWrites.set(id,task);
  try{await task;}finally{if(ttWrites.get(id)===task)ttWrites.delete(id);}
}
async function ttBoot(){
  const stored=await chrome.storage.session.get(null);
  const known=new Set();
  for(const [key,s] of Object.entries(stored)){
    if(!key.startsWith(TT_PREFIX))continue;
    const id=Number(key.slice(TT_PREFIX.length));
    if(!Number.isInteger(id)||s?.id!==id){await chrome.storage.session.remove(key);continue;}
    let tab;
    try{tab=await ttBrowser.tabs.get(id);}catch{await ttRemove(id);continue;}
    states.set(id,s);
    known.add(ttAlarm(id));
    if(!s.active){await chrome.alarms.clear(ttAlarm(id));continue;}
    // An interruption mid-navigation is deliberately not resumed automatically.
    const page=classify(tab.url);
    if(s.busy||!INTERVALS.includes(s.seconds)||!Number.isFinite(s.due)||
      (!s.recovering&&!(page?.kind==="cockpit"&&page.id===s.tournament))||
      (s.recovering&&!retryAllowed(tab,s,id))){
      await stop(s,s.busy?"Angehalten: Hintergrundprozess während Aktualisierung beendet. Bitte neu starten.":"Angehalten: Anzeige-Tab nicht mehr eindeutig erkannt.");
      continue;
    }
    if(!await chrome.alarms.get(ttAlarm(id)))await ttPersist(id,s,true);
  }
  for(const alarm of await chrome.alarms.getAll()){
    if(alarm.name.startsWith(TT_ALARM)&&!known.has(alarm.name))await chrome.alarms.clear(alarm.name);
  }
}
chrome.alarms.onAlarm.addListener(alarm=>{
  if(!alarm.name.startsWith(TT_ALARM))return;
  void ttReady.then(async()=>{
    const id=Number(alarm.name.slice(TT_ALARM.length)),s=states.get(id);
    if(!s?.active){await chrome.alarms.clear(alarm.name);return;}
    if(!s.busy&&Number.isFinite(s.due)&&Date.now()>=s.due-250)await refresh(id);
  }).catch(error=>console.error("TENNILO alarm",error));
});
