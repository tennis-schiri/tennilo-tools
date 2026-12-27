/* TT-MW-20261215-01 / 12d479bf */
"use strict";
const $=id=>document.getElementById(id);
let tabId;let first=true;
$("version").textContent=browser.runtime.getManifest().version+" · Interner Test";
async function call(type,extra={}){return browser.runtime.sendMessage({type,tabId,...extra});}
async function render(){
  const s=await call("status");
  $("status").textContent=s.status;
  $("pageHint").textContent=s.page==="overview"?"Turnierübersicht erkannt. Cockpit-Schalter anlernen oder zuerst das Cockpit öffnen.":s.page==="cockpit"?"Turniercockpit erkannt.":"Bitte nuTurnier-Übersicht oder Cockpit öffnen." ;
  $("update").textContent=s.pendingUpdate?"Update "+s.pendingUpdate+" bereit – wird nach Stopp der Automatik oder Firefox-Neustart installiert.":"";
  $("retry").textContent=s.recovering?(s.retryAt?"Nächster Versuch: "+new Date(s.retryAt).toLocaleTimeString("de-DE"):"Wiederverbindung läuft")+(s.error?" · "+s.error:""):"";
  $("day").textContent="Ziel: heute, "+s.day+(s.dayResult==="confirmed"?" · bestätigt":s.dayResult==="unavailable"?" · nicht verfügbar, Testansicht":s.dayResult==="unknown"?" · Datum nicht erkennbar":"");
  $("last").textContent=s.last?"Letztes Laden: "+new Date(s.last).toLocaleTimeString("de-DE"):"Noch keine automatische Aktualisierung";
  if(first){$("interval").value=String(s.seconds);$("scrollMode").value=s.scrollMode;first=false;}
  $("start").disabled=s.active||s.page!=="cockpit";$("stop").disabled=!s.active;$("refresh").disabled=!s.active;
  $("overview").disabled=s.active||s.page!=="overview";$("panel").disabled=s.active||s.page!=="cockpit";
  $("interval").disabled=s.active||!s.page;
  $("scrollMode").disabled=s.active||!s.page;
  $("forget").disabled=s.active||!s.page||!s.learn.length;
  $("learn").textContent="Lokal gespeichert: "+(s.learn.map(x=>x==="overview"?"Cockpit-Schalter":"Matchleiste").join(", ")||"noch nichts");
}
async function action(type,extra){try{await call(type,extra);await render();if(type==="learn")window.close();}catch(e){$("status").textContent=e.message;}}
(async()=>{try{const [tab]=await browser.tabs.query({active:true,currentWindow:true});tabId=tab.id;await render();
$("start").onclick=()=>action("start",{seconds:Number($("interval").value)});$("stop").onclick=()=>action("stop");$("refresh").onclick=()=>action("refresh");
$("overview").onclick=()=>action("learn",{mode:"overview"});$("panel").onclick=()=>action("learn",{mode:"panel"});
$("interval").onchange=()=>action("interval",{seconds:Number($("interval").value)});
$("scrollMode").onchange=()=>action("scrollMode",{mode:$("scrollMode").value});
$("forget").onclick=()=>{if(confirm("Anlerndaten für dieses Turnier wirklich löschen?"))void action("forget");};
setInterval(()=>{void render().catch(()=>{});},1000);
}catch(e){$("status").textContent=e.message;}})();
