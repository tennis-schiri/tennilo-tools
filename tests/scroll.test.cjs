const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const cockpit="https://tende-apps.liga.nu/turnier/cockpit/12345";
const content=fs.readFileSync("content.js","utf8");
const plain=x=>JSON.parse(JSON.stringify(x));
function fixture({labels=[["09:00",100],["10:00",300],["11:00",500],["12:00",700]],running=[],cards=[],coloredCards=[],nested=true,canvas=false}={}){
  const boxes=[];
  const root=element("HTML",0,0,null,{scrollHeight:2000,clientHeight:600});
  const body=element("BODY",0,0,root);
  const grid=element("DIV",0,25,body,{id:"grid",scrollHeight:1600,clientHeight:500,overflowY:"auto",scrollWidth:900,clientWidth:600,overflowX:"auto"});
  if(nested)boxes.push(grid);
  const parent=canvas?element("DIV",0,25,grid,{style:{zoom:""}}):nested?grid:body;
  if(canvas)boxes.push(parent);
  for(const [text,y] of labels)boxes.push(element("SPAN",12,y,parent,{textContent:text}));
  for(const y of running)boxes.push(element("SPAN",150,y,parent,{textContent:"läuft"}));
  for(const [top,height,left,status] of cards){
    const card=element("DIV",left,top,parent,{height,width:130,attrs:{"data-match-id":String(top)+"-"+left,"data-status":status}});
    boxes.push(card,element("SPAN",left+10,top+height-20,card,{textContent:status==="IN_PROGRESS"?"läuft":""}));
  }
  for(const [top,height,left,heading,color] of coloredCards){
    const card=element("DIV",left,top,parent,{height,width:130,textContent:heading+"\nTest A\nTest B\n11:13 75'"});
    const header=element("DIV",left,top,card,{height:24,width:130,textContent:heading,bg:color});
    boxes.push(card,header,element("SPAN",left+10,top+height-20,card,{textContent:"11:13 75'"}));
  }
  function element(tag,left,top,parent,extra={}){
    const e={tagName:tag,parentElement:parent,children:[],textContent:"",id:"",
      scrollHeight:20,clientHeight:20,scrollWidth:100,clientWidth:100,scrollTop:0,scrollLeft:0,clientTop:0,attrs:{},width:100,height:20,
      baseTop:top,baseLeft:left,
      getBoundingClientRect(){let shift=0,x=0,y=top,l=left,size=1;for(let p=this.parentElement;p;p=p.parentElement){shift+=p.scrollTop;x+=p.scrollLeft;if(p.style?.zoom){const scale=Number(p.style.zoom);y=p.baseTop+(y-p.baseTop)*scale;l=p.baseLeft+(l-p.baseLeft)*scale;size*=scale;}}return {top:y-shift,left:l-x,width:this.width*size,height:this.height*size};},
      getAttribute(name){return this.attrs[name]||null;},contains(e){for(let p=e;p;p=p.parentElement)if(p===this)return true;return false;},closest(){return null;},scrollTo({left,top}){this.scrollLeft=left;this.scrollTop=top;},...extra};
    parent?.children.push(e);return e;
  }
  let listener;
  const document={body,documentElement:root,scrollingElement:root,addEventListener(){},
    querySelectorAll:s=>s==="#grid"?[grid]:boxes,querySelector:s=>s==="#grid"?grid:null};
  // UTC 09:30 is 10:30 in Berlin, December.
  class Clock extends Date{constructor(...a){super(...(a.length?a:["2026-12-27T09:30:00Z"]));}}
  const c=vm.createContext({document,location:new URL(cockpit),window:{innerHeight:600,innerWidth:1000},Date:Clock,Intl,
    CSS:{escape:s=>s},getComputedStyle:e=>({visibility:"visible",backgroundColor:e.bg||"rgba(0, 0, 0, 0)",overflowY:e.overflowY||"visible",overflowX:e.overflowX||"visible"}),
    browser:{runtime:{onMessage:{addListener:fn=>listener=fn}}}});
  vm.runInContext(content,c);
  return {root,grid,parent,send:msg=>listener({tournament:"12345",...msg}),run:code=>vm.runInContext(code,c)};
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
  assert.equal(f.grid.scrollTop,67);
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
  assert.deepEqual(calls,["captureScroll","reload","day","clickLearned","restoreScroll",...Array(6).fill("inspectPanel"),"schedule"]);
});
test("date control at document top is still recognized after native scroll restoration",()=>{
  const c=vm.createContext({document:{scrollingElement:{scrollTop:400}},visible:()=>true});
  vm.runInContext(fs.readFileSync("day.js","utf8"),c);
  assert.equal(vm.runInContext("topControl({getBoundingClientRect:()=>({top:-350})})",c),true);
  assert.equal(vm.runInContext("topControl({getBoundingClientRect:()=>({top:350})})",c),false);
});

test("entire running cards take priority over time and status-marker position",async()=>{
  const f=fixture({cards:[[110,180,120,"IN_PROGRESS"],[330,120,280,"IN_PROGRESS"],[500,90,120,"FINISHED"]]});
  const result=await f.send({type:"restoreScroll",mode:"time",dayResult:"confirmed"});
  assert.equal(result.running,2);assert.equal(result.complete,true);
  assert.equal(f.grid.scrollTop,77);
  assert.ok(450-25-f.grid.scrollTop<=f.grid.clientHeight);
});
test("a running match later than scheduled current time is still at the top",async()=>{
  const f=fixture({cards:[[630,120,120,"IN_PROGRESS"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.complete,true);assert.equal(f.grid.scrollTop,597);
});
test("running cards found even without a readable time axis",async()=>{
  const f=fixture({labels:[],cards:[[430,140,120,"IN_PROGRESS"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,1);assert.equal(result.complete,true);assert.equal(f.grid.scrollTop,397);
});
test("unidentified entire card is never reported as fully visible",async()=>{
  const f=fixture({running:[160]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,1);assert.equal(result.complete,false);
});
test("too-large span is explicitly unconfirmed if fitting is unavailable",async()=>{
  const f=fixture({cards:[[110,150,120,"IN_PROGRESS"],[800,120,280,"IN_PROGRESS"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,2);assert.equal(result.complete,false);assert.equal(f.grid.scrollTop,77);
});

test("local schedule zoom fits the entire active span and resets with top mode",async()=>{
  const f=fixture({canvas:true,cards:[[110,150,120,"IN_PROGRESS"],[640,120,280,"IN_PROGRESS"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,2);assert.equal(result.complete,true);assert.equal(result.zoomed,true);
  assert.ok(Number(f.parent.style.zoom)>=.6&&Number(f.parent.style.zoom)<1);
  await f.send({type:"restoreScroll",mode:"top"});
  assert.equal(f.parent.style.zoom,"");assert.equal(f.grid.scrollTop,0);
});
test("status class supports explicit running state but not generic active or color",()=>{
  const f=fixture();
  assert.equal(f.run('explicitRunning({children:[],textContent:"",getAttribute:n=>n==="class"?"match-card matchStatusRunning":null})'),true);
  assert.equal(f.run('explicitRunning({children:[],textContent:"",getAttribute:n=>n==="class"?"match-card active green":null})'),false);
});

test("long Firefox intervals are selectable and persist locally",async()=>{
  const storage={};
  for(const [seconds,minutes] of [[300,5],[900,15],[1800,30]]){
    assert.ok(fs.readFileSync("popup.html","utf8").includes('value="'+seconds+'">'+minutes+' Minuten'));
    const f=backgroundFixture(storage);
    await f.send("interval",{seconds});
    assert.equal((await backgroundFixture(storage).send("status")).seconds,seconds);
  }
});
test("Firefox schedules long intervals in milliseconds",()=>{
  const delays=[],ev=()=>({addListener(){}});
  const browser={runtime:{onUpdateAvailable:ev(),onMessage:ev()},webNavigation:{onErrorOccurred:ev()},tabs:{onRemoved:ev()},commands:{onCommand:ev()}};
  const c=vm.createContext({browser,URL,Intl,setTimeout:(fn,delay)=>{delays.push(delay);return 1;},clearTimeout(){}});
  vm.runInContext(fs.readFileSync("background.js","utf8"),c);
  for(const seconds of [300,900,1800])vm.runInContext('schedule(1,{active:true,seconds:'+seconds+'})',c);
  assert.deepEqual(delays,[300000,900000,1800000]);
});

test("photo-observed green match header identifies whole running card, not black/blue/orange cards",async()=>{
  const f=fixture({labels:[],coloredCards:[
    [75,150,120,"D14 1. Match","rgb(0, 0, 0)"],
    [280,150,120,"D14 2. Match","rgb(32, 99, 40)"],
    [280,150,280,"H14 1. Match","rgb(22, 105, 45)"],
    [790,150,120,"MIX/D 1. Match","rgb(0, 122, 184)"],
    [350,150,440,"H00 1. Match","rgb(173, 86, 20)"]
  ]});
  const result=await f.send({type:"restoreScroll",mode:"time",dayResult:"confirmed"});
  assert.equal(result.running,2);assert.equal(result.complete,true);
  assert.equal(f.grid.scrollTop,247);
  assert.ok(75+150-25-f.grid.scrollTop<0,"completed row moves above viewport");
});
test("match colors are only matched in a complete titled card",()=>{
  const f=fixture();
  assert.equal(f.run('matchHeading("MIX/D 1. Match")'),true);
  assert.equal(f.run('matchHeading("Platz 2")'),false);
  assert.equal(f.run('greenHeader("rgba(0, 128, 0, 0)")'),false);
  assert.equal(f.run('greenHeader("rgb(0, 120, 180)")'),false);
  assert.equal(f.run('greenHeader("rgb(35, 100, 45)")'),true);
  assert.equal(f.run('greenHeader("rgb(176, 88, 30)")'),false);
});
test("green card detection does not require the clock axis",async()=>{
  const f=fixture({labels:[],coloredCards:[[320,160,120,"H14 1. Match","rgb(20, 100, 40)"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,1);assert.equal(result.complete,true);
});

test("end cap shows the last blue/orange row without needlessly scrolling past it",async()=>{
  const f=fixture({labels:[],coloredCards:[
    [75,150,120,"D14 1. Match","rgb(0, 0, 0)"],
    [280,150,120,"D14 2. Match","rgb(32, 99, 40)"],
    [480,150,120,"MIX/D 1. Match","rgb(0, 122, 184)"],
    [480,150,280,"H00 1. Match","rgb(173, 86, 20)"]
  ]});
  const result=await f.send({type:"restoreScroll",mode:"time",dayResult:"confirmed"});
  assert.equal(result.running,1);assert.equal(result.complete,true);assert.equal(result.endLimited,true);
  assert.equal(f.grid.scrollTop,113);
  assert.ok(630-25-f.grid.scrollTop<=f.grid.clientHeight);
  assert.ok(280-25-f.grid.scrollTop>=0);
});
test("final green row remains capped after last upcoming match begins",async()=>{
  const f=fixture({labels:[],coloredCards:[[480,150,120,"MIX/D 1. Match","rgb(20, 100, 40)"]]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.running,1);assert.equal(result.complete,true);assert.equal(result.endLimited,true);
  assert.equal(f.grid.scrollTop,113);
});
test("end cap never scrolls an earlier running card out of sight",async()=>{
  const f=fixture({labels:[],coloredCards:[
    [110,150,120,"D14 1. Match","rgb(20, 100, 40)"],
    [870,150,120,"H14 2. Match","rgb(0, 122, 184)"]
  ]});
  const result=await f.send({type:"restoreScroll",mode:"time"});
  assert.equal(result.complete,true);assert.equal(result.endLimited,false);assert.equal(f.grid.scrollTop,77);
});
test("blue and orange heading classification distinguishes upcoming statuses",()=>{
  const f=fixture();
  assert.equal(f.run('matchHeaderColor("rgb(0, 122, 184)")'),"scheduled");
  assert.equal(f.run('matchHeaderColor("rgb(173, 86, 20)")'),"ready");
  assert.equal(f.run('matchHeaderColor("rgb(0, 0, 0)")'),null);
});
