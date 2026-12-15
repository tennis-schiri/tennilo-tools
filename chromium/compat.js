/* TT-MW-20261215-01 / Chromium compatibility */
"use strict";
// Promise-based bridge. The listener returns true synchronously even in older Chromium.
function ttReply(value){return Promise.resolve(value).then(v=>{
  if(v&&typeof v==="object"&&Object.hasOwn(v,"__ttError"))throw Error(v.__ttError);
  return v;
});}
globalThis.ttBrowser={
  runtime:{
    getManifest:()=>chrome.runtime.getManifest(),
    reload:()=>chrome.runtime.reload(),
    onUpdateAvailable:chrome.runtime.onUpdateAvailable,
    sendMessage:(...args)=>ttReply(chrome.runtime.sendMessage(...args)),
    onMessage:{addListener:fn=>chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
      Promise.resolve().then(()=>fn(msg,sender)).then(
        value=>respond(value??null),
        error=>respond({__ttError:String(error?.message||error)})
      );
      return true;
    })}
  },
  tabs:{
    get:(...args)=>chrome.tabs.get(...args),
    query:(...args)=>chrome.tabs.query(...args),
    update:(...args)=>chrome.tabs.update(...args),
    reload:(...args)=>chrome.tabs.reload(...args),
    sendMessage:(...args)=>ttReply(chrome.tabs.sendMessage(...args)),
    onRemoved:chrome.tabs?.onRemoved
  },
  storage:chrome.storage,
  webNavigation:chrome.webNavigation,
  commands:chrome.commands
};
