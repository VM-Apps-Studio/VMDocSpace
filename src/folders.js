import {openSheet,closeSheet,mkBtn} from "./ui.js";
import {t} from "./i18n.js";
import {esc,ic,toast,fmtSize} from "./utils.js";
import {pickFolder,listFolder,openUri} from "./native.js";
const KEY="vmfolders";
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){return[]}};
const store=a=>{try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};

// mode "open": onFile(File) when a file is chosen.  mode "save": onSaveHere({tree,docId,fileName}).
export function showFolders({mode,defaultName="",onFile,onSaveHere}){
  openSheet(t("myFolders"),b=>listView(b));

  function listView(b){
    b.innerHTML="";const saved=load();
    if(!saved.length){const p=document.createElement("p");p.className="shmsg";p.textContent=t("foldersEmpty");b.append(p)}
    saved.forEach((f,i)=>{
      const row=document.createElement("div");row.className="frow";
      const open=document.createElement("button");open.className="opt";open.innerHTML=`<span class="icb">${ic("folder")}</span><span>${esc(f.name)}</span>`;
      open.onclick=()=>browse(b,f,f.docId,f.name,[]);
      const rm=document.createElement("button");rm.className="ib";rm.setAttribute("aria-label",t("remove"));rm.innerHTML=ic("x");
      rm.onclick=()=>{saved.splice(i,1);store(saved);listView(b)};
      row.append(open,rm);b.append(row);
    });
    b.append(mkBtn(t("addFolder"),"btn tonal",async()=>{
      try{const r=await pickFolder();saved.push({uri:r.uri,docId:r.docId,name:r.name});store(saved);listView(b)}catch(e){/* cancelled */}
    }));
  }

  async function browse(b,f,docId,name,stack){
    b.innerHTML="";
    const head=document.createElement("div");head.className="fhead";
    head.append(mkBtn("‹ "+t("up"),"link",()=>{if(stack.length){const p=stack.pop();browse(b,f,p.docId,p.name,stack)}else listView(b)}));
    const nm=document.createElement("b");nm.textContent=name;head.append(nm);b.append(head);
    let r;try{r=await listFolder(f.uri,docId)}catch(e){toast(t("openErr"));return}
    const list=(r.items||[]).slice().sort((x,y)=>(y.dir-x.dir)||x.name.localeCompare(y.name));
    const box=document.createElement("div");box.className="fbox";
    for(const it of list){
      const o=document.createElement("button");o.className="opt";
      o.innerHTML=`<span class="icb">${ic(it.dir?"folder":"file")}</span><span>${esc(it.name)}</span>${it.dir?"":`<small>${fmtSize(it.size||0)}</small>`}`;
      if(it.dir)o.onclick=()=>{stack.push({docId,name});browse(b,f,it.docId,it.name,stack)};
      else if(mode==="open")o.onclick=async()=>{closeSheet();try{const file=await openUri(it.uri);if(file)onFile(file)}catch(e){toast(t("openErr"))}};
      else o.disabled=true;
      box.append(o);
    }
    b.append(box);
    if(mode==="save"){
      const inp=document.createElement("input");inp.className="finput";inp.value=defaultName;inp.setAttribute("aria-label",t("fileName"));
      b.append(inp,mkBtn(t("saveHere"),"btn filled",()=>{const fileName=inp.value.trim()||defaultName;closeSheet();onSaveHere({tree:f.uri,docId,fileName})}));
      requestAnimationFrame(()=>{inp.focus();const d=inp.value.lastIndexOf(".");inp.setSelectionRange(0,d>0?d:inp.value.length)});
    }
  }
}
