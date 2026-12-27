const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const cockpit="https://tende-apps.liga.nu/turnier/cockpit/12345";
const content=fs.readFileSync("content.js","utf8");
const plain=x=>JSON.parse(JSON.stringify(x));
function fixture({labels=[["09:00",100],["10:00",300],["11:00",500],["12:00",700]],running=[],nested=true}={}){
  const boxes=[];
  const root=element("HTML",0,0,null,{scrollHeight:2000,clientHeight:600});
  const body=element("BODY",0,0,root);
  const grid=element("DIV",0,25,body,{id:"grid",scrollHeight:1600,clientHeight:500,overflowY:"auto",scrollWidth:900,clientWidth:600,overflowX:"auto"});
  if(nested)boxes.push(grid);
  const parent=nested?grid:body;
  for(const [text,y] of labels)boxes.push(element("SPAN",12,y,parent,{textContent:text}));
  for(const y of running)boxes.push(element("SPAN",150,y,parent,{textContent:"läuft"}));
  function element(tag,left,top,parent,extra={}){
    const e={tagName:tag,parentElement:parent,children:[],textContent:"",id:"",
      scrollHeight:20,clientHeight:20,scrollWidth:100,clientWidth:100,scrollTop:0,scrollLeft:0,clientTop:0,
      getBoundingClientRect(){const shift=this.parentElement?(this.parentElement.scrollTop+(this.parentElement===grid?0:root.scrollTop)):0;return {top:top-shift,left,width:100,height:20};},
      getAttribute(){return null;},closest(){return null;},scrollTo({left,top}){this.scrollLeft=left;this.scrollTop=top;},...extra};
    parent?.children.push(e);return e;
  }
  let listener;
  const document={body,documentElement:root,scrollingElement:root,addEventListener(){},
    querySelectorAll:s=>s==="#grid"?[grid]:boxes,querySelector:s=>s==="#grid"?grid:null};
  // UTC 09:30 is 10:30 in Berlin, December.
  class Clock extends Date{constructor(...a){super(...(a.length?a:["2026-12-27T09:30:00Z"]));}}
  const c=vm.createContext({document,location:new URL(cockpit),window:{innerHeight:600},Date:Clock,Intl,
    CSS:{escape:s=>s},getComputedStyle:e=>({visibility:"visible",overflowY:e.overflowY||"visible",overflowX:e.overflowX||"visible"}),
    browser:{runtime:{onMessage:{addListener:fn=>listener=fn}}}});
  vm.runInContext(content,c);
  return {root,grid,send:msg=>listener({tournament:"12345",...msg}),run:code=>vm.runInContext(code,c)};
}
test("strict clock labels and Berlin winter/summer time",()=>{
  const f=fixture();
  assert.equal(f.run('minuteLabel("10:30 Uhr")'),630);
  assert.equal(f.run('minuteLabel("24:00")'),null);
  assert.equal(f.run('minuteLabel("Match 10:30")'),null);
  assert.equal(f.run("berlinMinute()"),630);
  assert.equal(f.run('berlinMinute(new Date("2027-07-01T08:30:00Z"))'),630);
});
test("position captures and restores both document and nested grid",async()=>{
  const f=fixture();f.root.scrollTop=91;f.grid.scrollTop=345;f.grid.scrollLeft=21;
  const snapshot=await f.send({type:"captureScroll"});
  f.root.scrollTop=0;f.grid.scrollTop=0;f.grid.scrollLeft=0;
  assert.equal((await f.send({type:"restoreScroll",mode:"position",snapshot})).ok,true);
  assert.equal(f.root.scrollTop,91);assert.equal(f.grid.scrollTop,345);assert.equal(f.grid.scrollLeft,21);
});
test("top mode resets both document and grid",async()=>{
  const f=fixture();f.root.scrollTop=91;f.grid.scrollTop=345;f.grid.scrollLeft=21;
  await f.send({type:"restoreScroll",mode:"top"});
  assert.equal(f.root.scrollTop,0);assert.equal(f.grid.scrollTop,0);assert.equal(f.grid.scrollLeft,0);
});
test("clock mode selects preceding time row in nested grid",async()=>{
  const f=fixture();
  assert.equal((await f.send({type:"restoreScroll",mode:"time",dayResult:"confirmed"})).ok,true);
  assert.equal(f.grid.scrollTop,195);
});
test("clock mode prioritizes older explicitly running match",async()=>{
  const f=fixture({running:[160]});
  await f.send({type:"restoreScroll",mode:"time",dayResult:"confirmed"});
  assert.equal(f.grid.scrollTop,0);
});
test("time selection before first or after last slot",()=>{
  const f=fixture();
  assert.equal(f.run('timeTarget([{minute:540,y:100},{minute:660,y:300}],300)'),100);
  assert.equal(f.run('timeTarget([{minute:540,y:100},{minute:660,y:300}],900)'),300);
});
test("unknown or non-monotonic time axis falls back to saved position",async()=>{
  for(const labels of [[["09:00",100]],[["10:00",100],["09:00",300]]]){
    const f=fixture({labels});f.grid.scrollTop=400;
    const snapshot=await f.send({type:"captureScroll"});f.grid.scrollTop=0;
    assert.deepEqual(plain(await f.send({type:"restoreScroll",mode:"time",snapshot})),{ok:true,fallback:true});
    assert.equal(f.grid.scrollTop,400);
  }
});
test("test date unavailable falls back rather than scrolling to today's time",async()=>{
  const f=fixture();f.grid.scrollTop=220;
  const snapshot=await f.send({type:"captureScroll"});f.grid.scrollTop=0;
  await f.send({type:"restoreScroll",mode:"time",dayResult:"unavailable",snapshot});
  assert.equal(f.grid.scrollTop,220);
});
test("messages are scoped to the intended tournament",async()=>{
  const f=fixture();f.grid.scrollTop=234;
  assert.equal(await f.send({type:"captureScroll",tournament:"99999"}),null);
  assert.equal((await f.send({type:"restoreScroll",mode:"top",tournament:"99999"})).ok,false);
  assert.equal(f.grid.scrollTop,234);
});
function backgroundFixture(stored={}){
  let listener;
  const ev=()=>({addListener(){}});
  const browser={runtime:{onUpdateAvailable:ev(),onMessage:{addListener:fn=>listener=fn}},webNavigation:{onErrorOccurred:ev()},
    tabs:{onRemoved:ev(),get:async()=>({url:cockpit,status:"complete"})},commands:{onCommand:ev()},
    storage:{local:{get:async()=>({...stored}),set:async data=>Object.assign(stored,data)}}};
  const c=vm.createContext({browser,URL,Intl,setTimeout,clearTimeout});
  vm.runInContext(fs.readFileSync("background.js","utf8"),c);
  return {send:(type,extra={})=>listener({type,tabId:1,...extra},{}),run:code=>vm.runInContext(code,c)};
}
test("scroll selection defaults to time and persists across background restarts",async()=>{
  const storage={};let f=backgroundFixture(storage);
  assert.equal((await f.send("status")).scrollMode,"time");
  await f.send("scrollMode",{mode:"position"});
  f=backgroundFixture(storage);
  assert.equal((await f.send("status")).scrollMode,"position");
  await f.send("scrollMode",{mode:"top"});
  assert.equal((await backgroundFixture(storage).send("status")).scrollMode,"top");
  await assert.rejects(f.send("scrollMode",{mode:"invalid"}));
});
test("unknown saved mode is safely migrated to current time",async()=>{
  const f=backgroundFixture({"tools.refresh.scroll.v1":"invalid"});
  assert.equal((await f.send("status")).scrollMode,"time");
});
test("refresh captures before reload and restores after day and panel",async()=>{
  const calls=[];
  const ev=()=>({addListener(){}});
  const browser={runtime:{onUpdateAvailable:ev(),onMessage:ev()},webNavigation:{onErrorOccurred:ev()},commands:{onCommand:ev()},
    tabs:{onRemoved:ev(),get:async()=>({url:cockpit,status:"complete"}),
      reload:async()=>calls.push("reload"),sendMessage:async(id,msg)=>{
        calls.push(msg.type);
        if(msg.type==="captureScroll")return {page:{x:0,y:300},boxes:[]};
        if(msg.type==="restoreScroll"){assert.equal(msg.mode,"position");assert.equal(msg.snapshot.page.y,300);}
        return {ok:true,ready:true,clicked:true};
      }}};
  const c=vm.createContext({browser,URL,Intl,setTimeout:fn=>{fn();return 0;},clearTimeout(){},calls});
  vm.runInContext(fs.readFileSync("background.js","utf8"),c);
  await vm.runInContext(`
    schedule=()=>calls.push("schedule");
    ready=async()=>({p:{kind:"cockpit"},r:{ready:true}});
    restoreTarget=async(id,s)=>{s.day=todayTarget();calls.push("day");return "confirmed";};
    const s=state(1);
    Object.assign(s,{active:true,tournament:"12345",scrollMode:"position",learn:{panel:{id:"12345",locator:{}}}});
    refresh(1)
  `,c);
  assert.deepEqual(calls,["captureScroll","reload","day","clickLearned","restoreScroll","schedule"]);
});
test("date control at document top is still recognized after native scroll restoration",()=>{
  const c=vm.createContext({document:{scrollingElement:{scrollTop:400}},visible:()=>true});
  vm.runInContext(fs.readFileSync("day.js","utf8"),c);
  assert.equal(vm.runInContext("topControl({getBoundingClientRect:()=>({top:-350})})",c),true);
  assert.equal(vm.runInContext("topControl({getBoundingClientRect:()=>({top:350})})",c),false);
});
