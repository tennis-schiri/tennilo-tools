/* TT-MW-20261215-01 / build from Firefox source without changing it */
"use strict";
const fs=require("node:fs");
const path=require("node:path");
const VERSION=JSON.parse(fs.readFileSync(path.resolve(__dirname,"..","manifest.json"),"utf8")).version;
function replaceOnce(source,old,replacement,label){
  if(source.split(old).length!==2)throw Error("Chromium adapter: expected exactly one "+label);
  return source.replace(old,()=>replacement);
}
function bridge(source){return source.replace(/\bbrowser\./g,"ttBrowser.");}
function transformBackground(source,scheduler){
  let s=bridge(source);
  const edit=(old,replacement,label=old.slice(0,55))=>{s=replaceOnce(s,old,replacement,label);};
  edit('const states = new Map();','const states = new Map();\n'+scheduler);
  edit('const INTERVALS = [15,30,60,120,300,900,1800];','const INTERVALS = [30,60,120,300,900,1800];');
  edit('const RETRY_SECONDS = [10,20,40,60,120];','const RETRY_SECONDS = [30,30,40,60,120];');
  edit('ttBrowser.runtime.onUpdateAvailable.addListener(details=>{\n  pendingUpdate=details.version||"neu";\n  applyPendingUpdate();\n});','ttBrowser.runtime.onUpdateAvailable.addListener(details=>{\n  void ttReady.then(()=>{pendingUpdate=details.version||"neu";applyPendingUpdate();}).catch(console.error);\n});');
  edit('/^(?:NS_ERROR_(?:NET_TIMEOUT|CONNECTION_REFUSED|NET_RESET|NET_INTERRUPT|UNKNOWN_HOST|OFFLINE|PROXY_CONNECTION_REFUSED|NET_PARTIAL_TRANSFER|NET_INADEQUATE_SECURITY))$/','/^net::ERR_(?:TIMED_OUT|CONNECTION_TIMED_OUT|CONNECTION_REFUSED|CONNECTION_RESET|CONNECTION_CLOSED|CONNECTION_ABORTED|NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|NETWORK_CHANGED|ADDRESS_UNREACHABLE|PROXY_CONNECTION_FAILED|EMPTY_RESPONSE)$/');
  edit('/^about:neterror(?:[?#]|$)/','/^(?:chrome-error:\\/\\/chromewebdata\\/?|about:neterror(?:[?#]|$))/');
  edit('function enqueueRetry(id,s,reason){','async function enqueueRetry(id,s,reason){');
  edit('if(delay===null){stop(s,"Angehalten: Verbindung nach 5 Wiederholungen nicht wiederhergestellt");return;}','if(delay===null){await stop(s,"Angehalten: Verbindung nach 5 Wiederholungen nicht wiederhergestellt");return;}');
  edit('clearTimeout(s.timer);s.timer=setTimeout(()=>refresh(id),delay*1000);','s.due=s.retryAt;await ttPersist(id,s,true);');
  edit('states.set(id,{active:false,seconds:30,','states.set(id,{id,active:false,due:null,seconds:30,');
  edit('function stop(s,msg){\n  clearTimeout(s.timer);s.active=false;s.busy=false;s.token++;s.status=msg;s.recovering=false;s.retries=0;s.retryAt=null;s.failedUrl=null;s.error=null;\n}\nfunction schedule(id,s){\n  clearTimeout(s.timer);\n  if(s.active) s.timer=setTimeout(()=>refresh(id),s.seconds*1000);\n}', 'async function stop(s,msg){\n  s.active=false;s.busy=false;s.token++;s.status=msg;s.recovering=false;s.retries=0;s.retryAt=null;s.failedUrl=null;s.error=null;s.due=null;s.cockpitUrl=null;s.tournament=null;\n  await ttPersist(s.id,s,false);\n}\nasync function schedule(id,s){\n  if(!s.active)return;\n  s.due=Date.now()+s.seconds*1000;\n  await ttPersist(id,s,true);\n}');
  edit('clearTimeout(s.timer);\n  s.busy=true;const token=++s.token;s.retryAt=null;networkErrors.delete(id);\n  try{','s.busy=true;const token=++s.token;s.retryAt=null;s.due=null;networkErrors.delete(id);\n  try{\n    await ttPersist(id,s);\n    guard(s,token);');
  edit('networkErrors.delete(id);schedule(id,s);','networkErrors.delete(id);await schedule(id,s);');
  edit('enqueueRetry(id,s,e.message);\n    }else stop(s,"Angehalten: "+e.message);','await enqueueRetry(id,s,e.message);\n    }else await stop(s,"Angehalten: "+e.message);');
  edit('ttBrowser.tabs.onRemoved.addListener(id=>{const s=states.get(id);if(s)stop(s,"Tab geschlossen");states.delete(id);networkErrors.delete(id);applyPendingUpdate();});','ttBrowser.tabs.onRemoved.addListener(id=>{void ttReady.then(async()=>{const s=states.get(id);if(s)await stop(s,"Tab geschlossen");states.delete(id);networkErrors.delete(id);await ttRemove(id);applyPendingUpdate();}).catch(console.error);});');
  edit('ttBrowser.runtime.onMessage.addListener(async(msg,sender)=>{','ttBrowser.runtime.onMessage.addListener(async(msg,sender)=>{\n  await ttReady;');
  edit('if(msg.type==="stop"){stop(s,"Manuell angehalten");applyPendingUpdate();return {ok:true};}','if(msg.type==="stop"){await stop(s,"Manuell angehalten");applyPendingUpdate();return {ok:true};}');
  edit('stop(s,"Bereit");s.active=true;','if(s.active||s.busy)throw Error("Automatik läuft bereits");\n    await stop(s,"Bereit");\n    // Re-check the tab after the asynchronous state transition.\n    if((await ttBrowser.tabs.get(id)).url!==tab.url)throw Error("Anzeige-Tab wurde verlassen");\n    s.active=true;');
  edit('s.status="Automatik aktiv · Heute "+s.day.date.label;schedule(id,s);','s.status="Automatik aktiv · Heute "+s.day.date.label;await schedule(id,s);');
  edit('if(command!=="refresh-now")return;','await ttReady;\n  if(command!=="refresh-now")return;');
  return s+'\nconst ttReady=ttBoot();\n';
}
function build(input){
  const m=JSON.parse(input.manifest);
  delete m.browser_specific_settings;
  m.manifest_version=3;
  if(m.version!==VERSION)throw Error("Manifest version mismatch");
  m.minimum_chrome_version="120";
  m.description="Interner Chromium-Test: automatische Aktualisierung des Turniercockpits";
  m.host_permissions=m.permissions.filter(x=>x.startsWith("https://"));
  m.permissions=m.permissions.filter(x=>!x.startsWith("https://")).concat("alarms");
  m.background={service_worker:"worker.js"};
  m.action=m.browser_action;delete m.browser_action;
  for(const group of m.content_scripts)group.js.unshift("compat.js");
  let popup=replaceOnce(input.popupHtml,'<option value="15">15 Sekunden</option>',"","15-second option");
  popup=replaceOnce(popup,'<script src="popup.js"></script>','<p><small>Chromium: Browser-Alarme ab 30 s; Zeiten können sich durch Energiesparfunktionen verzögern.</small></p><script src="compat.js"></script><script src="popup.js"></script>',"popup bridge");
  const popupJs=replaceOnce(bridge(input.popupJs),'" · Interner Test"','" · Chromium-Test"',"Chromium version label");
  return {
    "manifest.json":JSON.stringify(m,null,2)+"\n",
    "compat.js":input.compat,
    "worker.js":'/* TT-MW-20261215-01 */\nimportScripts("compat.js","background.js");\n',
    "background.js":transformBackground(input.background,input.scheduler),
    "content.js":bridge(input.content),
    "day.js":bridge(input.day),
    "popup.js":popupJs,
    "popup.html":popup
  };
}
module.exports={build,transformBackground,VERSION};
if(require.main===module){
  const root=path.resolve(__dirname,"..");
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  const files=build({
    manifest:read("manifest.json"),background:read("background.js"),content:read("content.js"),
    day:read("day.js"),popupJs:read("popup.js"),popupHtml:read("popup.html"),
    compat:read("chromium/compat.js"),scheduler:read("chromium/session-scheduler.js")
  });
  const dir=path.join(root,"dist","chromium-"+VERSION);
  fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(dir,name),data);
  const manifest=JSON.parse(files["manifest.json"]);
  for(const name of new Set([...Object.values(manifest.icons),...Object.values(manifest.action.default_icon)])){
    const dest=path.join(dir,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,name),dest);
  }
  console.log(dir);
}
