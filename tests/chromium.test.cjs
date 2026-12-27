/* TT-MW-20261215-01 */
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {build,VERSION}=require("../scripts/build_chromium.cjs");
const read=p=>fs.readFileSync(p,"utf8");
const out=build({manifest:read("manifest.json"),background:read("background.js"),content:read("content.js"),day:read("day.js"),popupJs:read("popup.js"),popupHtml:read("popup.html"),compat:read("chromium/compat.js"),scheduler:read("chromium/session-scheduler.js")});
const cockpit="https://tende-apps.liga.nu/turnier/cockpit/954878";
function setup(session={},alarms={},tabUrl=cockpit){
  const ev=()=>({addListener(fn){this.fn=fn;}});
  const copy=x=>JSON.parse(JSON.stringify(x));
  const alarmEvent=ev();
  const chrome={storage:{session:{
    get:async()=>copy(session),set:async data=>Object.assign(session,copy(data)),remove:async key=>delete session[key]
  }},alarms:{onAlarm:alarmEvent,
    create:async(name,info)=>{alarms[name]={name,...info};},
    clear:async name=>delete alarms[name],
    get:async name=>alarms[name],getAll:async()=>Object.values(alarms)
  }};
  const browser={runtime:{onUpdateAvailable:ev(),onMessage:ev(),reload(){}},tabs:{onRemoved:ev(),get:async id=>({id,url:tabUrl,status:"complete"}),sendMessage:async()=>({ready:true,day:null})},webNavigation:{onErrorOccurred:ev()},commands:{onCommand:ev()}};
  const context=vm.createContext({chrome,ttBrowser:browser,URL,Intl,setTimeout,clearTimeout,console});
  vm.runInContext(out["background.js"],context);
  const run=code=>vm.runInContext(code,context);
  return {run,session,alarms,alarmEvent,browser};
}
async function start(s,seconds=30){
  await s.run("ttReady");
  await s.run('(()=>{const s=state(7);s.active=true;s.seconds='+seconds+';s.scrollMode="position";s.tournament="954878";s.cockpitUrl="'+cockpit+'";return schedule(7,s);})()');
}
test("manifest MV3, narrow host and no Firefox update URL",()=>{
  const m=JSON.parse(out["manifest.json"]);
  assert.equal(m.version,VERSION);assert.equal(m.manifest_version,3);
  assert.deepEqual(m.host_permissions,["https://tende-apps.liga.nu/*"]);
  assert.deepEqual(m.permissions,["tabs","storage","webNavigation","alarms"]);
  assert.equal(m.background.service_worker,"worker.js");
  assert.deepEqual(Object.keys(m.icons),["16","32","48","128"]);
  assert.equal(m.action.default_icon["32"],m.icons["32"]);
  assert.equal(m.version,JSON.parse(read("manifest.json")).version);
  assert.ok(!m.browser_specific_settings&&!m.update_url&&!m.browser_action);
  assert.equal(m.content_scripts[0].js[0],"compat.js");
  assert.ok(!out["popup.html"].includes('value="15"'));
  for(const [name,data] of Object.entries(out))if(name.endsWith(".js"))new vm.Script(data);
});
test("start persists session and repeating alarm",async()=>{
  const s=setup();await start(s);
  assert.equal(s.session["tools.active.tab.v1.7"].active,true);
  assert.ok(s.session["tools.active.tab.v1.7"].due>Date.now());
  assert.equal(s.alarms["tools.refresh.tab.7"].periodInMinutes,0.5);
});
test("sleeping worker restores same active tab",async()=>{
  const s=setup();await start(s);
  const restart=setup(s.session,s.alarms);await restart.run("ttReady");
  assert.equal(restart.run("state(7).active"),true);
  assert.equal(restart.run("state(7).tournament"),"954878");
  assert.equal(restart.run("state(7).scrollMode"),"position");
});
test("missing alarm repaired",async()=>{
  const s=setup();await start(s);
  const restart=setup(s.session,{});await restart.run("ttReady");
  assert.ok(restart.alarms["tools.refresh.tab.7"]);
});
test("worker interrupted mid-reload stops rather than repeats action",async()=>{
  const s=setup();await start(s);
  s.session["tools.active.tab.v1.7"].busy=true;
  const restart=setup(s.session,s.alarms);await restart.run("ttReady");
  assert.equal(restart.run("state(7).active"),false);
  assert.ok(!restart.alarms["tools.refresh.tab.7"]);
});
test("different tournament never resumes",async()=>{
  const s=setup();await start(s);
  const restart=setup(s.session,s.alarms,cockpit.replace("954878","954879"));await restart.run("ttReady");
  assert.equal(restart.run("state(7).active"),false);
});
test("manual stop clears alarm and active state",async()=>{
  const s=setup();await start(s);
  await s.run('stop(state(7),"Manuell angehalten")');
  assert.equal(s.session["tools.active.tab.v1.7"].active,false);
  assert.equal(s.session["tools.active.tab.v1.7"].cockpitUrl,null);
  assert.ok(!s.alarms["tools.refresh.tab.7"]);
});
test("browser restart with empty session clears old alarm",async()=>{
  const s=setup();await start(s);
  const restart=setup({},s.alarms);await restart.run("ttReady");
  assert.equal(restart.run("state(7).active"),false);
  assert.ok(!restart.alarms["tools.refresh.tab.7"]);
});
test("network retry respects Chromium minimum and is persisted",async()=>{
  const s=setup();await start(s);
  await s.run('enqueueRetry(7,state(7),"offline")');
  assert.equal(s.run("retryDelay(1)"),30);
  assert.equal(s.session["tools.active.tab.v1.7"].recovering,true);
  assert.equal(s.session["tools.active.tab.v1.7"].due,s.session["tools.active.tab.v1.7"].retryAt);
});
test("bridge responds asynchronously and propagates errors",async()=>{
  let listener;
  const context=vm.createContext({chrome:{runtime:{onMessage:{addListener:f=>listener=f}},storage:{}}});
  vm.runInContext(out["compat.js"],context);
  vm.runInContext('ttBrowser.runtime.onMessage.addListener(async msg=>{if(msg.fail)throw Error("expected");return 42;})',context);
  const response=await new Promise(resolve=>assert.equal(listener({}, {}, resolve),true));
  assert.equal(response,42);
  const error=await new Promise(resolve=>listener({fail:true},{},resolve));
  assert.equal(error.__ttError,"expected");
});

test("long Chromium intervals are selectable, scheduled and restored",async()=>{
  for(const [seconds,minutes] of [[300,5],[900,15],[1800,30]]){
    assert.ok(out["popup.html"].includes('value="'+seconds+'">'+minutes+' Minuten'));
    const s=setup();const before=Date.now();await start(s,seconds);
    const saved=s.session["tools.active.tab.v1.7"];
    assert.equal(saved.seconds,seconds);
    assert.ok(saved.due>=before+seconds*1000&&saved.due<=Date.now()+seconds*1000);
    assert.equal(s.alarms["tools.refresh.tab.7"].when,saved.due);
    const restart=setup(s.session,s.alarms);await restart.run("ttReady");
    assert.equal(restart.run("state(7).seconds"),seconds);
    assert.equal(restart.run("state(7).active"),true);
  }
});
