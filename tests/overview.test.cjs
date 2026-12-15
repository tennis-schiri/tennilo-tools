/* TT-MW-20261215-01 */
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const url="https://tende-apps.liga.nu/cgi-bin/WebObjects/nuTurnierTENDE.woa/wo/11.0.31.3.18.1.19.0.0.1";
function contentContext(text,labels,raw=url){
  const document={body:{innerText:text},querySelectorAll:()=>labels.map(innerText=>({innerText,getBoundingClientRect:()=>({width:1,height:1})})),addEventListener(){}};
  return vm.createContext({document,location:new URL(raw),getComputedStyle:()=>({visibility:"visible"}),browser:{runtime:{onMessage:{addListener(){}}}}});
}
const content=fs.readFileSync("content.js","utf8");
const overview="nuTurnier Übersicht 954878 - Test Allgemeine Daten Ansprechpartner Konkurrenzen";
function identify(text,labels,raw){const c=contentContext(text,labels,raw);vm.runInContext(content,c);return JSON.parse(JSON.stringify(vm.runInContext("identifyOverview()",c)));}
test("session overview identified",()=>assert.deepEqual(identify(overview,["954878 - Test"]),{kind:"overview",id:"954878",url}));
test("Unicode word boundaries reject partial overview labels",()=>{
 assert.equal(identify(overview.replace("Übersicht","GesamtÜbersicht"),["954878 - Test"]),null);
 assert.equal(identify(overview.replace("Übersicht","Übersichtsseite"),["954878 - Test"]),null);
});
test("not a login or unrelated session page",()=>assert.equal(identify("nuTurnier Anmeldung",["954878 - Test"]),null));
test("ambiguous tournament ids rejected",()=>assert.equal(identify(overview,["954878 - Test","954879 - Other"]),null));
test("no visible tournament id rejected",()=>assert.equal(identify(overview,["Test"]),null));
test("foreign origin rejected",()=>assert.equal(identify(overview,["954878 - Test"],url.replace("tende-apps.liga.nu","example.org")),null));
function backgroundContext(reply,currentUrl=url){
 const listener=()=>({addListener(){}});
 const browser={runtime:{onUpdateAvailable:listener(),onMessage:listener()},webNavigation:{onErrorOccurred:listener()},tabs:{onRemoved:listener(),sendMessage:async()=>reply,get:async()=>({url:currentUrl})},commands:{onCommand:listener()}};
 const c=vm.createContext({browser,URL,Intl,setTimeout,clearTimeout});
 vm.runInContext(fs.readFileSync("background.js","utf8"),c);return c;
}
test("background accepts same-page verified overview",async()=>{
 const c=backgroundContext({kind:"overview",id:"954878",url});
 c.tab={id:1,url,status:"complete"};
 const p=await vm.runInContext("resolvePage(tab)",c);
 assert.equal(p?.id,"954878");assert.equal(p?.kind,"overview");
});
test("background rejects navigation race",async()=>{
 const c=backgroundContext({kind:"overview",id:"954878",url},url+"2");
 c.tab={id:1,url,status:"complete"};
 assert.equal(await vm.runInContext("resolvePage(tab)",c),null);
});
test("old URL and cockpit still work",async()=>{
 const c=backgroundContext(null);
 c.tab={id:1,url:"https://tende-apps.liga.nu/turnier/cockpit/954878",status:"complete"};
 assert.equal((await vm.runInContext("resolvePage(tab)",c)).kind,"cockpit");
 c.tab.url="https://tende-apps.liga.nu/nuTurnier?tournament=954878";
 assert.equal((await vm.runInContext("resolvePage(tab)",c)).kind,"overview");
});
