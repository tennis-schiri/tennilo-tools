const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const cockpit="https://tende-apps.liga.nu/turnier/cockpit/12345";
const plain=x=>JSON.parse(JSON.stringify(x));
function fixture({aria=false,changes=true}={}){
  let open=true,clicks=0,ambiguous=false;
  const e={tagName:"BUTTON",innerText:"",
    getAttribute(name){if(name==="aria-expanded"&&aria)return String(open);if(name==="title"&&changes)return open?"Matchleiste einklappen":"Matchleiste ausklappen";return null;},
    querySelectorAll:()=>[],getBoundingClientRect:()=>({width:30,height:30}),matches:()=>false,click(){clicks++;open=!open;}};
  const document={addEventListener(){},querySelectorAll:()=>ambiguous?[e,e]:[e]};
  const c=vm.createContext({document,location:new URL(cockpit),window:{innerWidth:1000},getComputedStyle:()=>({visibility:"visible"}),browser:{runtime:{onMessage:{addListener(){}}}},e});
  vm.runInContext(fs.readFileSync("content.js","utf8"),c);
  const run=code=>vm.runInContext(code,c);
  run('const locator={selector:"#panel",signature:sig(e),expanded:e.getAttribute("aria-expanded")}');
  return {run,setOpen:value=>open=value,clicks:()=>clicks,setAmbiguous:()=>ambiguous=true};
}
test("training learns collapsed signature and already closed panel is not reopened",()=>{
  const f=fixture();f.setOpen(false);f.run("learnClosedPanel(locator)");
  assert.deepEqual(plain(f.run("panelState(locator)")),{state:"closed",verified:true});
  assert.equal(f.run("clickPanel(locator)").closed,true);assert.equal(f.clicks(),0);
  f.setOpen(true);assert.deepEqual(plain(f.run("panelState(locator)")),{state:"open",verified:true});
  assert.equal(f.run("clickPanel(locator)").clicked,true);assert.equal(f.clicks(),1);
  assert.equal(f.run("panelState(locator)").state,"closed");
});
test("legacy explicit aria-expanded still verifies closure",()=>{
  const f=fixture({aria:true,changes:false});assert.equal(f.run("clickPanel(locator)").clicked,true);
  assert.deepEqual(plain(f.run("panelState(locator)")),{state:"closed",verified:true});
  assert.equal(f.run("clickPanel(locator)").closed,true);assert.equal(f.clicks(),1);
});
test("legacy identical control without aria is not verified for repeated clicks",()=>{
  const f=fixture({aria:false,changes:false});
  assert.equal(f.run("clickPanel(locator)").clicked,true);
  assert.deepEqual(plain(f.run("panelState(locator)")),{state:"open",verified:false});
});
test("ambiguous selector is never clicked",()=>{
  const f=fixture();f.setAmbiguous();
  assert.equal(f.run("panelState(locator)").state,"unknown");
  assert.equal(f.run("clickPanel(locator)").clicked,false);assert.equal(f.clicks(),0);
});
async function refreshFixture({panel=true,reopened=true,verified=true,lateControl=false,missingControl=false,messageFailure=false,leaveCockpit=false,dayFailure=false}={}){
  const calls=[],ev=()=>({addListener(){}});let inspections=0,clicks=0,left=false;
  const browser={runtime:{onUpdateAvailable:ev(),onMessage:ev()},webNavigation:{onErrorOccurred:ev()},commands:{onCommand:ev()},
    tabs:{onRemoved:ev(),get:async()=>({url:left?"https://tende-apps.liga.nu/login":cockpit,status:"complete"}),reload:async()=>calls.push("reload"),
      sendMessage:async(id,msg)=>{
        calls.push(msg.type+(msg.allowZoom===false?":noZoom":""));
        if(msg.type==="captureScroll")return {page:{x:0,y:0},boxes:[]};
        if(msg.type==="clickLearned"){
          clicks++;if(leaveCockpit)left=true;
          if(messageFailure)throw Error("Content script temporarily unavailable");
          if(missingControl||(lateControl&&clicks===1))return {clicked:false};
        }
        if(msg.type==="inspectPanel"){inspections++;return missingControl||messageFailure?{state:"unknown",verified:false}:{state:reopened&&[3,4].includes(inspections)?"open":"closed",verified};}
        return {ok:true,clicked:true};
      }}};
  const c=vm.createContext({browser,URL,Intl,setTimeout:fn=>{fn();return 0;},clearTimeout(){},calls,panel,dayFailure});
  vm.runInContext(fs.readFileSync("background.js","utf8"),c);
  await vm.runInContext(`
    schedule=()=>calls.push("schedule");
    ready=async()=>({p:{kind:"cockpit"},r:{ready:true}});
    restoreTarget=async(id,s)=>{s.day=todayTarget();if(dayFailure)throw Error("Date control unavailable");return "confirmed";};
    const s=state(1);
    Object.assign(s,{active:true,tournament:"12345",learn:panel?{panel:{id:"12345",locator:{}}}:{}});
    refresh(1)
  `,c);
  return {calls,status:vm.runInContext("state(1).status",c),active:vm.runInContext("state(1).active",c)};
}
test("late reopened panel is closed once and alignment repeated without zoom",async()=>{
  const f=await refreshFixture();
  assert.deepEqual(f.calls,["captureScroll","reload","clickLearned","restoreScroll","inspectPanel","inspectPanel","inspectPanel","inspectPanel","clickLearned","restoreScroll:noZoom","inspectPanel","inspectPanel","schedule"]);
  assert.match(f.status,/Matchleiste geschlossen/);
});
test("unknown legacy state does not cause a second toggle",async()=>{
  const f=await refreshFixture({verified:false});
  assert.equal(f.calls.filter(x=>x==="clickLearned").length,1);
  assert.match(f.status,/Matchleiste nicht bestätigt/);
});
test("missing per-tournament profile is explicitly identified",async()=>{
  const f=await refreshFixture({panel:false});
  assert.ok(!f.calls.includes("clickLearned"));
  assert.match(f.status,/Matchleiste nicht angelernt/);
});

test("late control lookup retries without toggling an unknown control",async()=>{
  const f=await refreshFixture({lateControl:true,reopened:false});
  assert.equal(f.calls.filter(x=>x==="clickLearned").length,2);
  assert.match(f.status,/Matchleiste geschlossen/);
});
test("relocated control is recovered only by unique learned identity",()=>{
  const f=fixture();
  f.run('document.querySelectorAll=s=>s==="#panel"?[]:[e]');
  assert.equal(f.run("clickPanel(locator)").clicked,true);
  assert.equal(f.clicks(),1);
  f.setOpen(true);
  f.run('document.querySelectorAll=s=>s==="#panel"?[]:[e,e]');
  assert.equal(f.run("clickPanel(locator)").clicked,false);
  assert.equal(f.clicks(),1);
});
test("actual linked panel width overrides a misleading static toggle icon",()=>{
  const f=fixture({aria:false,changes:false});
  f.run(`locator.controls="actual-panel";locator.openWidth=300;locator.closedWidth=0;
    let width=300;document.getElementById=()=>({getBoundingClientRect:()=>({width,height:200,left:400})});
  `);
  assert.equal(f.run("panelState(locator).state"),"open");
  f.run("width=0");
  assert.deepEqual(plain(f.run("panelState(locator)")),{state:"closed",verified:true});
});

test("a missing match-panel control does not stop future refreshes",async()=>{
  const f=await refreshFixture({missingControl:true});
  assert.equal(f.active,true);assert.ok(f.calls.includes("schedule"));
  assert.equal(f.calls.filter(x=>x==="clickLearned").length,4);
  assert.match(f.status,/AutoRefresh läuft weiter/);
});
test("temporary panel message failure on the same cockpit continues safely",async()=>{
  const f=await refreshFixture({messageFailure:true});
  assert.equal(f.active,true);assert.ok(f.calls.includes("schedule"));
  assert.match(f.status,/AutoRefresh läuft weiter/);
});
test("panel failure must not mask leaving the verified cockpit",async()=>{
  const f=await refreshFixture({missingControl:true,leaveCockpit:true});
  assert.equal(f.active,false);assert.ok(!f.calls.includes("schedule"));
  assert.match(f.status,/Angehalten.*Anzeige-Tab/);
});
test("temporary date-control failure on the same cockpit preserves refresh",async()=>{
  const f=await refreshFixture({dayFailure:true});
  assert.equal(f.active,true);assert.ok(f.calls.includes("schedule"));
  assert.match(f.status,/Datum nicht erkennbar/);
});
