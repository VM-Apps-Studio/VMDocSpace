import "./styles/main.css";
import "./fonts.js";
import {S,DEFAULTS,st,loadSettings,saveSettings} from "./state.js";
import {t} from "./i18n.js";
import {$,esc,extOf,fmtSize,fmtDate,toast,ic} from "./utils.js";
import {dbAll,dbGet,dbPut,dbDel,dbClear} from "./storage.js";
import {kindOf,kind,BINARY} from "./kinds.js";
import {CAPS,TEXT_KINDS} from "./caps.js";
import {setOutline,buildToc,toggleAll,spy} from "./toc.js";
import {search,closeSearch,step} from "./search.js";
import {SAMPLE} from "./sample.js";
import {renderMarkdown} from "./viewers/markdown.js";
import {renderOther} from "./viewers/index.js";
import {zoomPdf,pgSpy,jump,pdfSearch,closePdf} from "./viewers/pdf.js";
import {zoomImage,closeImage} from "./viewers/image.js";
import {initNative,setImmersive,isNative,pickFiles,openUri,printPdf,createInFolder,writeText,checkForUpdates,installUpdate,addUpdateProgressListener} from "./native.js";
import {openSheet,closeSheet,ask,ask3,mkBtn} from "./ui.js";
import {renderBar} from "./toolbar.js";
import {createEditor} from "./editor/editor.js";
import * as C from "./editor/commands.js";
import {saveText,saveBinary,mimeFor} from "./save.js";
import {createOfficeEditor} from "./editor/office-edit.js";
import {showFolders} from "./folders.js";
import {initPinch,resetTz} from "./pinch.js";

const VERSION="0.9.23";
/* ---------- v0.9.16: Virtual Groups, SAF Path Decoder, Rich File Info & Undo Toast ---------- */
const loadGroups=()=>{try{const a=JSON.parse(localStorage.getItem("vmgroups")||"[]");return Array.isArray(a)?a:[]}catch(e){return[]}};
const saveGroups=a=>{try{localStorage.setItem("vmgroups",JSON.stringify(a))}catch(e){}};
const nextGroupName=gs=>{let n=1;const used=new Set(gs.map(g=>g.name.toLowerCase()));while(used.has("group "+n))n++;return "Group "+n};
const pruneEmptyGroups=all=>{const used=new Set(all.map(x=>x.groupId).filter(Boolean));const gs=loadGroups(),kept=gs.filter(g=>used.has(g.id));if(kept.length!==gs.length)saveGroups(kept)};
function decodeSafPath(uri){
  if(!uri)return"";
  try{
    let s=decodeURIComponent(uri);
    if(s.startsWith("file://"))return s.replace(/^file:\/\//,"");
    if(s.includes("com.android.externalstorage.documents")){
      const idx=s.lastIndexOf("/document/");
      if(idx>=0){const part=s.slice(idx+10);const [vol,rel]=part.split(":");return (vol==="primary"?"Internal storage":vol)+(rel?" / "+rel.replace(/\//g," / "):"")}
    }
    if(s.includes("com.android.providers.downloads.documents"))return "Downloads / "+s.split("/").pop();
    if(s.includes("com.google.android.apps.docs.storage"))return "Google Drive";
    return s;
  }catch(e){return uri}
}
const FRIENDLY_TYPES={md:"Markdown Document",txt:"Plain Text",pdf:"PDF Document",docx:"Word Document (.docx)",xlsx:"Excel Workbook (.xlsx)",pptx:"PowerPoint (.pptx)",csv:"CSV Spreadsheet",json:"JSON Data",code:"Source Code",image:"Image"};
function renderRichInfo(r,isOpen){
  const k=kindOf(r.name);
  openSheet(t("fileInfo"),b=>{
    b.className="info";
    const rows=[
      [t("nameL"),r.name],
      [t("typeL"),FRIENDLY_TYPES[k]||extOf(r.name).toUpperCase()],
      [t("sizeL"),`${fmtSize(r.size||0)} (${(r.size||0).toLocaleString()} ${t("bytesL")})`],
      [t("openedL"),new Date(r.opened||Date.now()).toLocaleString()],
      [t("favL"),t(r.fav?"yesL":"noL")],
    ];
    if(typeof r.text==="string"&&r.text.length){
      rows.push([t("words"),String((r.text.trim().match(/\S+/g)||[]).length)]);
      rows.push([t("chars"),String(r.text.length)]);
      rows.push([t("linesL"),String(r.text.split(/\r?\n/).length)]);
      const mins=Math.max(1,Math.round((r.text.trim().match(/\S+/g)||[]).length/200));
      rows.push([t("minRead"),`~${mins}`]);
    }
    if(isOpen&&k==="pdf"&&st.pdf)rows.push([t("pagesL"),String(st.pdf.numPages)]);
    if(isOpen&&k==="image"){const im=$("doc").querySelector("img");if(im&&im.naturalWidth)rows.push([t("dimL"),`${im.naturalWidth} × ${im.naturalHeight}`])}
    const decoded=decodeSafPath(r.uri);
    rows.push([t("locL"),decoded||(r.id&&r.id.startsWith("new-")?t("notSaved"):t("inApp"))]);
    rows.forEach(([a,v])=>{const p=document.createElement("p");p.innerHTML=`<b>${esc(a)}</b>: ${esc(v)}`;b.append(p)});
    if(decoded){
      const cb=mkBtn(t("copyPath"),"btn tonal",async()=>{try{await navigator.clipboard.writeText(decoded);toast(t("copied"))}catch(e){toast(t("copyFail"))}});
      b.append(cb);
    }
  });
}
let undoTimer=0;
function toastUndo(msg,onUndo){
  const el=$("toast");el.innerHTML="";
  const sp=document.createElement("span");sp.textContent=msg+" ";
  const ub=document.createElement("button");ub.type="button";ub.className="t-undo";ub.textContent=t("undo");
  ub.onclick=()=>{el.classList.remove("on");clearTimeout(undoTimer);onUndo()};
  el.append(sp,ub);el.classList.add("on");
  clearTimeout(undoTimer);undoTimer=setTimeout(()=>el.classList.remove("on"),5000);
}
function askPrompt(title,ph,defVal,okLabel){
  return new Promise(res=>{
    let done=false;const fin=v=>{if(!done){done=true;closeSheet();res(v)}};
    openSheet(title,b=>{
      const inp=document.createElement("input");inp.className="finput";inp.placeholder=ph;inp.value=defVal||"";
      const row=document.createElement("div");row.className="shbtns";
      row.append(mkBtn(t("cancel"),"btn tonal",()=>fin(null)),mkBtn(okLabel,"btn filled",()=>fin(inp.value.trim())));
      b.append(inp,row);
      setTimeout(()=>{inp.focus();inp.select()},60);
    },()=>fin(null));
  });
}
function askDeleteConfirm(title,msg){
  return new Promise(res=>{
    let done=false;const fin=v=>{if(!done){done=true;closeSheet();res(v)}};
    openSheet(title,b=>{
      const p=document.createElement("p");p.className="shmsg";p.textContent=msg;
      const inp=document.createElement("input");inp.className="finput";inp.placeholder=t("eraseTypePh");inp.autocomplete="off";
      const okBtn=mkBtn(t("eraseBtn"),"btn danger",()=>fin(true));okBtn.disabled=true;
      inp.oninput=()=>{okBtn.disabled=inp.value.trim().toUpperCase()!=="DELETE"};
      const row=document.createElement("div");row.className="shbtns";
      row.append(mkBtn(t("cancel"),"btn tonal",()=>fin(false)),okBtn);
      b.append(p,inp,row);
      setTimeout(()=>inp.focus(),60);
    },()=>fin(false));
  });
}

const FONTS={modern:'"Inter","Noto Sans Devanagari",system-ui,sans-serif',book:'"Literata","Noto Serif Devanagari",Georgia,serif',classic:'Georgia,"Mukta","Noto Serif Devanagari",serif'};
const THEMES=[["sys","phone"],["light","sun"],["dark","moon"],["amoled","moon"]];
const LICENSES=[["Capacitor","MIT"],["pdf.js","Apache-2.0"],["mammoth","BSD-2-Clause"],["SheetJS (xlsx 0.18.5)","Apache-2.0"],["JSZip","MIT or GPL-3.0"],["marked","MIT"],["highlight.js","BSD-3-Clause"],["DOMPurify","Apache-2.0 or MPL-2.0"],["CodeMirror 6","MIT"],["Inter, Noto Sans/Serif Devanagari, Literata, Mukta, JetBrains Mono","SIL Open Font License 1.1"]];
const FB=[
  {k:"fB",txt:"B",fn:e=>C.wrap(e,"**","**","bold")},
  {k:"fI",txt:"I",fn:e=>C.wrap(e,"*","*","italic"),cls:"it"},
  {k:"fH",txt:"H",fn:C.heading},
  {k:"fS",txt:"S",fn:e=>C.wrap(e,"~~","~~","text"),cls:"sk"},
  {k:"fUl",icon:"ul",fn:e=>C.list(e,"bullet")},{k:"fOl",icon:"ol",fn:e=>C.list(e,"number")},{k:"fTask",icon:"task",fn:e=>C.list(e,"task")},
  {k:"fLink",icon:"link",fn:C.link},{k:"fCode",icon:"code",fn:C.code},{k:"fQuote",icon:"quote",fn:e=>C.list(e,"quote")},
  {k:"fTable",icon:"table",fn:C.table},{k:"fRule",icon:"rule",fn:C.rule},
  {k:"fIn",icon:"indent",fn:e=>C.indent(e,1)},{k:"fOut",icon:"outdent",fn:e=>C.indent(e,-1)},
  {k:"undo",icon:"undo",fn:e=>e.undo()},{k:"redo",icon:"redo",fn:e=>e.redo()}
];
let pt,dt,tab="home",mode="read",ed=null,oed=null,eh={q:"",pos:[],i:0},hFilt="all",hSort="recent",hQ="",selMode=false,selIds=new Set(),lastRecIds=[];
loadSettings();

/* ---------- helpers ---------- */
const isTextKind=k=>TEXT_KINDS.includes(k);
const isDirty=()=>!!st.cur&&(!!st.cur.officeDirty||(st.cur.saved!==undefined&&st.cur.text!==st.cur.saved));
const toDb=r=>{const o={...r};delete o.officeDirty;if(isNative()&&r.uri&&BINARY.includes(kindOf(r.name)))o.buf=null;if(r.saved!==undefined){o.text=r.saved;if(r.text!==r.saved)o.draft=r.text;else delete o.draft;delete o.saved}return o};
function persist(){
  const r=st.cur;if(!r)return;
  if(r.id.startsWith("new-")&&!r.uri&&!r.text)return;
  dbPut(toDb(r)).catch(()=>{});
}
function updDirty(){const d=isDirty();$("dirty").hidden=!d;const b=$("bSave");if(b)b.classList.toggle("on",d)}
function updProgress(){
  const bar=$("rprogBar");if(!bar)return;
  const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
  const pct=max>0?Math.min(100,Math.max(0,(scrollY/max)*100)):0;
  bar.style.width=pct.toFixed(1)+"%";
}
function updReadingTime(r){
  const el=$("rtime");if(!el)return;
  const k=kindOf(r.name);
  if(isTextKind(k)&&r.text){
    const words=(r.text.trim().match(/\S+/g)||[]).length;
    const mins=Math.max(1,Math.round(words/200));
    el.textContent=`${mins} ${t("minRead")}`;el.hidden=words<30;
  }else{
    el.hidden=true;
  }
}

/* ---------- settings ---------- */
function buildFbar(){
  const f=$("fbar");f.innerHTML="";
  for(const it of (oed&&oed.tools)||FB){
    const b=document.createElement("button");b.type="button";b.setAttribute("aria-label",it.label||t(it.k));
    b.className=(it.cls||"")+(it.fn0?" tool":"");
    if(it.icon)b.innerHTML=ic(it.icon)+(it.text?`<span class="fl">${esc(it.text)}</span>`:"");else b.textContent=it.txt;
    b.onclick=()=>{if(it.fn0)it.fn0();else if(ed){it.fn(ed);ed.focus()}};f.append(b);
  }
}
$("fbar").addEventListener("pointerdown",e=>e.preventDefault());
$("fbar").addEventListener("mousedown",e=>e.preventDefault());

function syncThemeMeta(){
  const m=document.querySelector('meta[name="theme-color"]');if(!m)return;
  const dark=S.theme==="dark"||S.theme==="amoled"||(S.theme==="sys"&&matchMedia("(prefers-color-scheme:dark)").matches);
  m.content=S.theme==="amoled"?"#000000":dark?"#0E1217":"#F6F8FC";
}
function applyUI(){
  const r=document.documentElement;r.lang=S.lang;
  if(S.theme==="sys")r.removeAttribute("data-theme");else r.setAttribute("data-theme",S.theme);
  syncThemeMeta();
  r.style.setProperty("--fs",(18*S.rfs/100).toFixed(1)+"px");r.style.setProperty("--cfs",(14*S.cfs/100).toFixed(1)+"px");
  r.style.setProperty("--efs",(16*S.ets/100).toFixed(1)+"px");r.style.setProperty("--rd",FONTS[S.font]||FONTS.modern);
  document.querySelectorAll("[data-i]").forEach(e=>e.textContent=t(e.dataset.i));
  document.querySelectorAll("[data-ia]").forEach(e=>e.setAttribute("aria-label",t(e.dataset.ia)));
  document.querySelectorAll("[data-iph]").forEach(e=>e.placeholder=t(e.dataset.iph));
  document.querySelectorAll("[data-ic]").forEach(e=>{e.innerHTML=ic(e.dataset.ic)});
  $("themeL").innerHTML=THEMES.map(([v])=>`<button class="tcard${S.theme===v?" on":""}" data-v="${v}" aria-pressed="${S.theme===v}"><span class="swatch" data-t="${v}"></span><span>${esc(t(v))}</span></button>`).join("");
  $("fontChips").innerHTML=["classic","book","modern"].map(v=>`<button class="${S.font===v?"on":""}" data-v="${v}" style="font-family:${FONTS[v]}">${esc(t({classic:"fClassic",book:"fBook",modern:"fModern"}[v]))}</button>`).join("");
  $("langV").textContent=S.lang==="hi"?"हिन्दी":"English";
  $("rfs").value=S.rfs;$("rfsV").textContent=S.rfs+"%";$("cfs").value=S.cfs;$("cfsV").textContent=S.cfs+"%";$("ets").value=S.ets;$("etsV").textContent=S.ets+"%";
  $("tgLn").checked=S.ln;$("tgWrap").checked=S.wrap;$("tgFull").checked=S.full;$("tgOpenEdit").checked=S.openEdit;$("tgFmt").checked=S.fmtBar;$("tgSimple").checked=S.simple;
  $("verV").textContent="v"+VERSION;$("navFold").hidden=!isNative();
  renderHomeControls();
  buildFbar();$("fbar").hidden=!(mode==="edit"&&(oed&&oed.tools?true:S.fmtBar));
  if(st.cur)renderTopBar();
}
const setS=(k,v)=>{S[k]=v;saveSettings();applyUI()};
async function refreshStorage(){
  let n=0,sz=0;try{const a=await dbAll();n=a.length;sz=a.reduce((x,r)=>x+(r.size||0),0)}catch(e){}
  $("storV").textContent=`${n} ${t("files")}, ${fmtSize(sz)}`;
}

/* ---------- tabs ---------- */
function showTab(n){
  tab=n;
  if(n!=="home"){closeHomeSearch(true);if(selMode){selMode=false;selIds.clear()}}
  [["home","home","navHome"],["fav","favTab","navFav"],["set","setTab","navSet"]].forEach(([k,id,nb])=>{$(id).hidden=k!==n;$(nb).classList.toggle("on",k===n)});
  window.scrollTo(0,0);
  if(n==="set")refreshStorage();else renderHome();
}

/* ---------- home: recents, favorites, search, filter & sort ---------- */
const FILTS=[["all","fAll"],["md","fMd"],["pdf","fPdf"],["office","fOffice"],["code","fCode"],["image","fImg"]];
const SORTS=["recent","az","za","size","type"];
const matchFilt=r=>{
  if(hFilt==="all")return true;
  const k=kindOf(r.name);
  if(hFilt==="md")return k==="md"||k==="txt";
  if(hFilt==="pdf")return k==="pdf";
  if(hFilt==="office")return k==="docx"||k==="xlsx"||k==="pptx";
  if(hFilt==="code")return k==="code"||k==="json"||k==="csv";
  if(hFilt==="image")return k==="image";
  return true;
};
function exitSelect(){selMode=false;selIds.clear();updateSelUI();renderHome()}
function enterSelect(preId){selMode=true;selIds.clear();if(preId)selIds.add(preId);closeFab();closeHomeSearch(true);updateSelUI();renderHome()}
function updateSelUI(){
  const hbMain=$("hbMain"),hbSel=$("hbSel"),fab=$("fabBtn");
  if(!hbMain||!hbSel)return;
  hbMain.hidden=selMode;hbSel.hidden=!selMode;
  if(fab)fab.hidden=selMode;
  if(!selMode)return;
  $("selCnt").textContent=String(selIds.size);
  const allOn=lastRecIds.length>0&&lastRecIds.every(id=>selIds.has(id));
  $("selAllBtn").classList.toggle("on",allOn);
  $("selAllBtn").setAttribute("aria-pressed",String(allOn));
  const has=selIds.size>0;
  $("selPinBtn").disabled=!has;$("selGrpBtn").disabled=!has;$("selDelBtn").disabled=!has;
}
function renderHomeControls(){
  const fc=$("hFilter");
  if(fc){
    fc.innerHTML=FILTS.map(([v,k])=>`<button type="button" class="fchip${hFilt===v?" on":""}" data-f="${v}" role="tab" aria-selected="${hFilt===v}">${esc(t(k))}</button>`).join("");
  }
  const sl=$("sortLbl");
  if(sl){const mp={recent:"",az:"A–Z",za:"Z–A",size:t("sortSize"),type:t("typeL")};sl.textContent=mp[hSort]||"";sl.hidden=!sl.textContent}
}
function openRowMenu(r){
  openSheet(r.name,b=>{
    b.className="menu";
    const add=(icon,label,fn,fill)=>{const o=document.createElement("button");o.className="opt";o.innerHTML=`<span class="icb">${ic(icon,fill)}</span><span>${esc(label)}</span>`;o.onclick=()=>{closeSheet();fn()};b.append(o)};
    add("star",t(r.fav?"unfav":"star"),async()=>{r.fav=!r.fav;try{await dbPut(toDb(r))}catch(e){}renderHome()},r.fav);
    add("pin",t(r.pin?"unpin":"pin"),async()=>{r.pin=!r.pin;try{await dbPut(toDb(r))}catch(e){}renderHome()});
    add("check",t("selFiles"),()=>enterSelect(r.id));
    add("info",t("fileInfo"),()=>renderRichInfo(r,false));
    add("trash",t("remove"),async()=>{
      const backup={...r};
      const grpBackup=r.groupId?loadGroups().find(g=>g.id===r.groupId):null;
      try{await dbDel(r.id);pruneEmptyGroups(await dbAll())}catch(e){}
      renderHome();
      toastUndo(t("removedToast"),async()=>{try{if(grpBackup){const gs=loadGroups();if(!gs.some(g=>g.id===grpBackup.id)){gs.push(grpBackup);saveGroups(gs)}}await dbPut(backup)}catch(e){}renderHome()});
    });
  });
}
const cmpRec=(x,y)=>{
  if(hSort==="recent"&&(x.manualOrder!=null||y.manualOrder!=null)){
    return (x.manualOrder??999999)-(y.manualOrder??999999)||((y.opened||0)-(x.opened||0));
  }
  if(hSort==="az")return x.name.localeCompare(y.name);
  if(hSort==="za")return y.name.localeCompare(x.name);
  if(hSort==="size")return (y.size||0)-(x.size||0);
  if(hSort==="type")return extOf(x.name).localeCompare(extOf(y.name))||x.name.localeCompare(y.name);
  return (y.opened||0)-(x.opened||0);
};
function mkRowEl(r,inGroup){
  const isSel=selMode&&selIds.has(r.id);
  const extTxt=esc(extOf(r.name).toUpperCase().slice(0,4));
  const checkSvg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
  const li=document.createElement("li");li.className="row"+(inGroup?" in-grp":"")+(selMode?" sel-on":"")+(isSel?" selected":"");li.dataset.id=r.id;if(r.groupId)li.dataset.gid=r.groupId;
  const pinTag=r.pin?`<span class="fpin" aria-hidden="true">📌</span>`:"";
  const starTag=r.fav?`<span class="fstar" aria-hidden="true">${ic("star",true)}</span>`:"";
  li.innerHTML=`<button class="rb"><span class="ty" aria-hidden="true">${isSel?checkSvg:extTxt}</span><span class="rn">${esc(r.name)}</span><span class="rm">${fmtSize(r.size)}, ${fmtDate(r.opened)}</span></button>${pinTag}${starTag}<button class="ib mv" aria-label="${esc(t("more"))}">${ic("more")}</button>`;
  const toggleSel=()=>{
    if(selIds.has(r.id))selIds.delete(r.id);else selIds.add(r.id);
    const on=selIds.has(r.id);
    updateSelUI();
    li.classList.toggle("selected",on);
    const ty=li.querySelector(".ty");if(ty)ty.innerHTML=on?checkSvg:extTxt;
  };
  li.querySelector(".rb").onclick=()=>{
    if(selMode){toggleSel();return}
    if(li.dataset.dragged)return;r.opened=Date.now();openRecord(r);
  };
  const mv=li.querySelector(".mv");if(mv)mv.onclick=()=>openRowMenu(r);
  if(!selMode)attachDrag(li,"file",r);
  return li;
}
function attachDrag(el,kind,item){
  let timer=0,dragging=false,moved=false,sy=0,sx=0,target=null,mode="";
  const clearHints=()=>document.querySelectorAll(".drag-over,.drag-merge,.drag-before,.drag-after").forEach(x=>x.classList.remove("drag-over","drag-merge","drag-before","drag-after"));
  el.addEventListener("pointerdown",e=>{
    if(e.target.closest(".mv,.gmv"))return;
    sy=e.clientY;sx=e.clientX;dragging=false;moved=false;delete el.dataset.dragged;
    timer=setTimeout(()=>{
      dragging=true;el.dataset.dragged="1";el.classList.add("dragging");
      try{navigator.vibrate&&navigator.vibrate(25)}catch(err){}
    },340);
  });
  el.addEventListener("pointermove",e=>{
    const dist=Math.hypot(e.clientX-sx,e.clientY-sy);
    if(!dragging){if(dist>10)clearTimeout(timer);return}
    if(dist>10)moved=true;
    e.preventDefault();
    clearHints();
    el.style.pointerEvents="none";
    const under=document.elementFromPoint(e.clientX,e.clientY);
    el.style.pointerEvents="";
    const cand=under&&under.closest(kind==="group"?"li.grow":"li.row,li.grow");
    if(!cand||cand===el){target=null;mode="";return}
    target=cand;
    const r=cand.getBoundingClientRect(),rel=(e.clientY-r.top)/Math.max(1,r.height);
    if(kind==="group"){
      mode=rel<0.5?"before":"after";cand.classList.add(mode==="before"?"drag-before":"drag-after");
    }else if(cand.classList.contains("grow")){
      mode="into";cand.classList.add("drag-merge");
    }else{
      if(rel>0.25&&rel<0.75&&!cand.dataset.gid){mode="merge";cand.classList.add("drag-merge")}
      else{mode=rel<=0.25?"before":"after";cand.classList.add(mode==="before"?"drag-before":"drag-after")}
    }
  });
  const finish=async()=>{
    clearTimeout(timer);
    if(!dragging)return;
    dragging=false;el.classList.remove("dragging");clearHints();
    const tgt=target,md=mode;target=null;mode="";
    // Stationary long-press on a file -> enter Selection Mode with that file checked!
    if(kind==="file"&&!moved&&!tgt){enterSelect(item.id);return}
    if(!tgt)return;
    if(kind==="group"){
      const gs=loadGroups().sort((a,b)=>(a.order??0)-(b.order??0));
      const fi=gs.findIndex(g=>g.id===item.id),ti=gs.findIndex(g=>g.id===tgt.dataset.gid);
      if(fi>=0&&ti>=0&&fi!==ti){
        const [mv]=gs.splice(fi,1);
        gs.splice(md==="after"?ti+(fi<ti?0:1):ti-(fi<ti?1:0),0,mv);
        gs.forEach((g,idx)=>g.order=idx);
        saveGroups(gs);renderHome();
      }
      return;
    }
    if(md==="into"){
      item.groupId=tgt.dataset.gid;await dbPut(toDb(item));renderHome();return;
    }
    if(md==="merge"){
      const all=await dbAll();const other=all.find(x=>x.id===tgt.dataset.id);if(!other)return;
      const gs=loadGroups();const auto=nextGroupName(gs);
      const name=await askPrompt(t("groupNameT"),t("groupNamePh"),auto,t("createGroup"));
      if(name===null)return;
      const gid="grp-"+Date.now();
      gs.push({id:gid,name:name||auto,collapsed:false,order:gs.length});
      saveGroups(gs);
      item.groupId=gid;other.groupId=gid;
      await dbPut(toDb(other));await dbPut(toDb(item));
      renderHome();return;
    }
    if(md==="before"||md==="after"){
      const all=await dbAll();
      const scope=all.filter(x=>(x.groupId||null)===(tgt.dataset.gid||null)).sort(cmpRec);
      const fi=scope.findIndex(x=>x.id===item.id);
      if(fi>=0)scope.splice(fi,1);
      else{item.groupId=tgt.dataset.gid||null}
      let ti=scope.findIndex(x=>x.id===tgt.dataset.id);
      if(ti<0)ti=scope.length;
      scope.splice(md==="after"?ti+1:ti,0,item);
      for(let idx=0;idx<scope.length;idx++){scope[idx].manualOrder=idx;await dbPut(toDb(scope[idx]))}
      renderHome();
    }
  };
  el.addEventListener("pointerup",finish);
  el.addEventListener("pointercancel",finish);
}
async function renderHome(){
  renderHomeControls();
  let a=[];try{a=await dbAll()}catch(e){}
  const favs=a.filter(r=>r.fav).sort((x,y)=>y.opened-x.opened);
  fill($("favL"),favs,"noFavs",true);
  const hasFiles=a.length>0;
  $("hFilter").hidden=!hasFiles;
  $("recHead").hidden=!hasFiles;
  $("recL").hidden=!hasFiles;
  $("homeEmpty").hidden=hasFiles;
  if(!hasFiles){
    const he=$("homeEmpty");
    he.innerHTML=`<div class="he-ic">${ic("file")}</div><h3>${esc(t("noDocsYet"))}</h3><p>${esc(t("noRecents"))}</p><button type="button" class="btn filled inline-btn" id="heOpen">${ic("openFile")}<span>${esc(t("open"))}</span></button><div class="he-links"><button type="button" class="link" id="heNew">${esc(t("newFile"))}</button><span class="he-dot">·</span><button type="button" class="link" id="heSample">${esc(t("sample"))}</button></div>`;
    he.querySelector("#heOpen").onclick=triggerOpen;
    he.querySelector("#heNew").onclick=newFile;
    he.querySelector("#heSample").onclick=openSample;
    return;
  }
  let rec=a.filter(matchFilt);
  if(hQ){const lq=hQ.toLowerCase();rec=rec.filter(r=>r.name.toLowerCase().includes(lq))}
  lastRecIds=rec.map(r=>r.id);updateSelUI();
  const ul=$("recL");ul.innerHTML="";
  if(!rec.length){ul.innerHTML=`<li class="empty">${esc(t("noMatches"))}</li>`;return}
  let gs=loadGroups().sort((x,y)=>(x.order??0)-(y.order??0));
  const usedGids=new Set();
  for(const g of gs){
    const members=rec.filter(r=>r.groupId===g.id).sort((x,y)=>(x.pin?0:1)-(y.pin?0:1)||cmpRec(x,y));
    if(!members.length)continue;
    usedGids.add(g.id);
    const gli=document.createElement("li");gli.className="grow";gli.dataset.gid=g.id;
    gli.innerHTML=`<button type="button" class="gbtn"><span class="gchev">${ic(g.collapsed?"chev":"down")}</span><span class="gname">${esc(g.name)}</span><span class="gcnt">${members.length}</span></button><button type="button" class="ib gmv" aria-label="${esc(t("more"))}">${ic("more")}</button>`;
    gli.querySelector(".gbtn").onclick=()=>{if(gli.dataset.dragged)return;g.collapsed=!g.collapsed;saveGroups(gs);renderHome()};
    gli.querySelector(".gmv").onclick=()=>openSheet(g.name,b=>{
      b.className="menu";
      const add=(icon,label,fn)=>{const o=document.createElement("button");o.className="opt";o.innerHTML=`<span class="icb">${ic(icon)}</span><span>${esc(label)}</span>`;o.onclick=()=>{closeSheet();fn()};b.append(o)};
      add("edit",t("renameGroup"),async()=>{const n=await askPrompt(t("renameGroup"),t("groupNamePh"),g.name,t("save"));if(n){g.name=n;saveGroups(gs);renderHome()}});
      add("trash",t("ungroup"),async()=>{for(const x of a)if(x.groupId===g.id){x.groupId=null;await dbPut(toDb(x))}saveGroups(gs.filter(z=>z.id!==g.id));renderHome()});
    });
    attachDrag(gli,"group",g);
    ul.append(gli);
    if(!g.collapsed)members.forEach(r=>ul.append(mkRowEl(r,true)));
  }
  const rest=rec.filter(r=>!r.groupId||!usedGids.has(r.groupId)).sort((x,y)=>(x.pin?0:1)-(y.pin?0:1)||cmpRec(x,y));
  rest.slice(0,50).forEach(r=>ul.append(mkRowEl(r,false)));
}
function fill(ul,a,empty,isFav){
  ul.innerHTML="";
  if(!a.length){
    if(isFav){
      ul.innerHTML=`<li class="empty-box"><div class="empty-ic">${ic("star")}</div><p>${esc(t(empty))}</p><button type="button" class="btn tonal" id="favHomeBtn">${esc(t("goHome"))}</button></li>`;
      const fb=ul.querySelector("#favHomeBtn");if(fb)fb.onclick=()=>showTab("home");
    }else{
      ul.innerHTML=`<li class="empty">${esc(t(empty))}</li>`;
    }
    return;
  }
  for(const r of a){
    const li=document.createElement("li");li.className="row";
    const pinTag=r.pin?`<span class="fpin" aria-hidden="true">📌</span>`:"";
    const starTag=r.fav?`<span class="fstar" aria-hidden="true">${ic("star",true)}</span>`:"";
    li.innerHTML=`<button class="rb"><span class="ty">${esc(extOf(r.name).toUpperCase().slice(0,4))}</span><span class="rn">${esc(r.name)}</span><span class="rm">${fmtSize(r.size)}, ${fmtDate(r.opened)}</span></button>${pinTag}${starTag}<button class="ib mv" aria-label="${esc(t("more"))}">${ic("more")}</button>`;
    li.querySelector(".rb").onclick=()=>{r.opened=Date.now();openRecord(r)};
    li.querySelector(".mv").onclick=()=>openRowMenu(r);
    ul.append(li);
  }
}

/* ---------- opening files ---------- */
async function openFiles(fl){
  let last=null;
  for(const f of fl){
    const k=kindOf(f.name);if(!k){toast(`${f.name} ${t("soon")}`);continue}
    if(f.size>52428800){toast(`${f.name} ${t("big2")}`);continue}
    let text="",buf=null;
    try{if(BINARY.includes(k))buf=await f.arrayBuffer();else{if(f.size>5242880){toast(`${f.name} ${t("big")}`);continue}text=await f.text()}}catch(e){toast(`${t("readErr")} ${f.name}`);continue}
    const uri=f.vmUri||null,id=uri||"web|"+f.name;let old=null;try{old=await dbGet(id)}catch(e){}
    last={id,name:f.name,size:f.size,text,buf,uri,opened:Date.now(),fav:old?!!old.fav:false,pin:old?!!old.pin:false,groupId:old?old.groupId||null:null,manualOrder:old&&old.manualOrder!=null?old.manualOrder:null,pos:old?old.pos||0:0};
    if(isTextKind(k))last.saved=text;
    if(old&&old.draft!=null&&old.draft!==text)last.draft=old.draft;
    try{const o=toDb(last);if(last.draft!=null)o.draft=last.draft;await dbPut(o)}catch(e){toast(t("storeErr"))}
  }
  if(last)openRecord(last);
}
async function openRecord(r,opts={}){
  const k=kindOf(r.name);
  if(BINARY.includes(k)&&!r.buf&&r.uri&&isNative()){
    try{
      const f=await openUri(r.uri);
      if(!f)throw new Error("missing");
      r.buf=await f.arrayBuffer();
      r.size=f.size||r.size;
    }catch(e){toast(t("reopenErr"));return}
  }
  if(isTextKind(k)){
    r.saved=r.text;
    if(r.draft!=null&&r.draft!==r.text){
      if(await ask(t("restoreT"),t("restoreM"),t("restoreYes"))){r.text=r.draft;opts={...opts,edit:true}}
    }
    delete r.draft;
  }
  r.opened=Date.now();try{await dbPut(toDb(r))}catch(e){}show(r,opts);
}
function newFile(){
  openSheet(t("chooseType"),b=>{
    b.className="menu";
    const mk=(ext,label)=>{const o=document.createElement("button");o.className="opt";o.innerHTML=`<span class="icb">${ic("file")}</span><span>${esc(label)}</span>`;o.onclick=()=>{closeSheet();show({id:"new-"+Date.now(),name:"untitled."+ext,size:0,text:"",saved:"",buf:null,uri:null,opened:Date.now(),fav:false,pos:0},{edit:true})};b.append(o)};
    mk("md",t("newMd"));
    mk("txt",t("newTxt"));
  });
}

/* ---------- reader: modes and toolbar ---------- */
function enterFocus(){document.body.classList.add("focus");document.body.classList.remove("showbar");$("exitRead").hidden=false;$("toc").hidden=true;setImmersive(true)}
function leaveFocus(){const was=document.body.classList.contains("focus");document.body.classList.remove("focus","showbar");$("exitRead").hidden=true;if(was)setImmersive(false)}
function show(rec,opts={}){
  closeHomeSearch(true);if(selMode){selMode=false;selIds.clear();updateSelUI()}closeFab();cleanupEditor();resetTz();st.cur=rec;$("app").hidden=true;$("reader").hidden=false;leaveFocus();
  $("fname").textContent=rec.name;updReadingTime(rec);updProgress();updDirty();render();renderTopBar();
  const k=kind(),c=CAPS[k]||{};
  if(c.edit&&(opts.edit||S.openEdit))startEdit();else if(S.full&&(k==="md"||k==="txt"))enterFocus();
  if(location.hash!=="#reader")location.hash="reader";
  window.scrollTo(0,0);
  $("resume").hidden=!(rec.pos>300)||mode==="edit";
}
function render(){
  const doc=$("doc");doc.innerHTML="";doc.className="md";closePdf();closeImage();st.heads=[];st.hits=[];closeSearchAll(true);
  if(kind()==="md")renderMarkdown(doc);else renderOther(doc);
  buildToc();
}
function renderTopBar(){
  const k=kind(),c=CAPS[k]||{},editing=mode==="edit",zoom=k==="pdf"||k==="image",oe=editing&&!!c.office;
  renderBar([
    {id:"bClose",icon:"back",label:t("back"),fn:requestClose},
    {id:"bMode",icon:editing?"book":"edit",label:t(editing?"readM":"edit"),fn:toggleMode,hidden:!c.edit},
    {spacer:true},
    {id:"bSearch",icon:"search",label:t("search"),fn:toggleSearch,hidden:!c.search||oe},
    {id:"bZout",text:"−",label:t("zout"),fn:()=>setFs(-10),hidden:!zoom},
    {id:"bZin",text:"+",label:t("zin"),fn:()=>setFs(10),hidden:!zoom},
    {id:"bToc",icon:"list",label:t("toc"),fn:openToc,hidden:!c.outline||oe},
    {id:"bPdf",icon:"download",label:t("exportPdf"),fn:exportPdf,hidden:editing||!c.pdf},
    {id:"bSave",icon:"save",label:t("save"),fn:saveDoc,hidden:!editing,on:isDirty()},
    {id:"bUndo",icon:"undo",label:t("undo"),fn:()=>ed?ed.undo():document.execCommand("undo"),hidden:!editing},
    {id:"bRedo",icon:"redo",label:t("redo"),fn:()=>ed?ed.redo():document.execCommand("redo"),hidden:!editing},
    {id:"bMore",icon:"more",fill:true,label:t("more"),fn:openMenu}
  ]);
}
async function mountOffice(r){
  oed=await createOfficeEditor($("editor"),r,kind(),()=>{r.officeDirty=true;updDirty()});
  buildFbar();$("fbar").hidden=!(oed.tools&&oed.tools.length);
}
async function toggleMode(){
  if(mode!=="edit")return startEdit();
  if(oed&&isDirty()){
    const c=await ask3(t("unsavedT"),t("unsavedM"),[t("save"),t("discard"),t("keepEdit")]);
    if(c==="c")return;
    if(c==="a"){await saveDoc();if(isDirty())return}else st.cur.officeDirty=false;
  }
  stopEdit();
}
async function startEdit(){
  const r=st.cur;if(!r||!(CAPS[kind()]||{}).edit||mode==="edit")return;
  closeSearchAll(true);$("toc").hidden=true;leaveFocus();mode="edit";document.body.classList.add("editing");
  const host=$("editor");host.innerHTML="";host.hidden=false;
  if((CAPS[kind()]||{}).office){
    $("fbar").hidden=true;
    try{await mountOffice(r)}catch(e){cleanupEditor();toast(t("openErr"));return}
    renderTopBar();return;
  }
  $("fbar").hidden=!S.fmtBar;
  ed=await createEditor(host,{text:r.text,wrap:S.wrap,ln:S.ln,simple:S.simple,onChange:onEdChange});
  renderTopBar();ed.focus();
}
function stopEdit(){
  if(!ed&&!oed)return;syncText();cleanupEditor();closeSearchAll(true);render();renderTopBar();
}
function cleanupEditor(){
  clearTimeout(dt);if(ed){ed.destroy();ed=null}if(oed){oed.destroy();oed=null;buildFbar()}
  $("editor").innerHTML="";$("editor").hidden=true;document.body.classList.remove("editing");$("fbar").hidden=true;mode="read";eh={q:"",pos:[],i:0};
}
function onEdChange(){$("dirty").hidden=false;const b=$("bSave");if(b)b.classList.add("on");clearTimeout(dt);dt=setTimeout(syncText,500)}
function syncText(){clearTimeout(dt);if(ed&&st.cur){st.cur.text=ed.getText();updDirty();persist()}}

/* ---------- save, copy, export ---------- */
async function saveOffice(){
  const r=st.cur;if(!oed)return;
  let bytes;try{bytes=await oed.getBytes()}catch(e){toast(t("saveCancel"));return}
  const had=!!r.uri,res=await saveBinary(r,bytes);
  if(!res.ok){toast(t("saveCancel"));return}
  if(res.mode==="copy"){r.uri=res.uri;r.name=res.name||r.name;$("fname").textContent=r.name;if(had)toast(t("saveFail"))}
  r.buf=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);r.size=bytes.length;r.officeDirty=false;persist();updDirty();
  if(!(res.mode==="copy"&&had))toast(t(res.mode==="download"?"copySaved":"saved"));
  try{oed.destroy();oed=null;await mountOffice(r)}catch(e){/* keep going */}
}
async function saveDoc(){
  const r=st.cur;if(!r)return;
  if(oed)return saveOffice();
  syncText();
  if(!isDirty()&&r.uri){toast(t("saved"));return}
  const had=!!r.uri,res=await saveText(r);
  if(!res.ok){toast(t("saveCancel"));return}
  if(res.mode==="copy"){r.uri=res.uri;r.name=res.name||r.name;$("fname").textContent=r.name;if(had)toast(t("saveFail"))}
  r.saved=r.text;r.size=new Blob([r.text]).size;persist();updDirty();
  if(!(res.mode==="copy"&&had))toast(t(res.mode==="download"?"copySaved":"saved"));
}
async function saveCopy(){
  const r=st.cur;if(!r)return;
  if(BINARY.includes(kind())){
    const bytes=oed?await oed.getBytes():new Uint8Array(r.buf);
    const res=await saveBinary(r,bytes,{asCopy:true});toast(t(res.ok?"copySaved":"saveCancel"));return;
  }
  if(mode==="edit")syncText();
  const res=await saveText(r,{asCopy:true});toast(t(res.ok?"copySaved":"saveCancel"));
}
function saveToFolder(){
  const r=st.cur;if(!r)return;if(mode==="edit")syncText();
  showFolders({mode:"save",defaultName:r.name,onSaveHere:async({tree,docId,fileName})=>{
    try{const f=await createInFolder(tree,docId,fileName,mimeFor(fileName));await writeText(f.uri,r.text);toast(t("copySaved"))}catch(e){toast(t("saveCancel"))}
  }});
}
function discardChanges(){
  const r=st.cur;if(!r)return;
  ask(t("discard"),t("discardQ"),t("discard")).then(ok=>{if(!ok)return;if(oed){r.officeDirty=false;oed.destroy();oed=null;mountOffice(r);updDirty();return}r.text=r.saved;if(ed)ed.setText(r.text);updDirty();persist()});
}
async function exportPdf(){
  if(isNative()){try{await printPdf(st.cur.name)}catch(e){toast(t("printFail"))}}else window.print();
}
async function requestClose(){
  if(mode==="edit")syncText();
  if(isDirty()){
    const c=await ask3(t("unsavedT"),t("unsavedM"),[t("save"),t("discard"),t("keepEdit")]);
    if(c==="c")return;
    if(c==="a"){await saveDoc();if(isDirty())return}
    else{st.cur.officeDirty=false;if(st.cur.saved!==undefined)st.cur.text=st.cur.saved;if(st.cur.id.startsWith("new-")&&!st.cur.uri)dbDel(st.cur.id).catch(()=>{});else persist()}
  }
  if(location.hash==="#reader")history.back();else toHome();
}
function toHome(){
  cleanupEditor();st.cur=null;closePdf();closeImage();$("pgbar").hidden=true;leaveFocus();$("toc").hidden=true;
  closeSearchAll(true);$("reader").hidden=true;$("app").hidden=false;showTab(tab);
}

/* ---------- menu, info, contents, search ---------- */
function toggleFav(){const r=st.cur;if(!r)return;r.fav=!r.fav;persist()}
function openMenu(){
  const r=st.cur;if(!r)return;const k=kind(),c=CAPS[k]||{},editing=mode==="edit";
  openSheet(r.name,b=>{
    b.className="menu";
    const add=(icon,label,fn,fill)=>{const o=document.createElement("button");o.className="opt";o.innerHTML=`<span class="icb">${ic(icon,fill)}</span><span>${esc(label)}</span>`;o.onclick=()=>{closeSheet();fn()};b.append(o)};
    add("star",t("star"),toggleFav,r.fav);
    if(k!=="pdf"&&k!=="image"){
      const key=editing?"ets":(k==="code"||k==="json")?"cfs":"rfs",row=document.createElement("div");row.className="step";
      const lab=document.createElement("span");lab.textContent=t(editing?"ets":"textSize");
      const val=document.createElement("b");val.textContent=S[key]+"%";
      const bump=d=>{setS(key,Math.max(70,Math.min(200,S[key]+d)));val.textContent=S[key]+"%"};
      row.append(lab,mkBtn("−","",()=>bump(-10)),val,mkBtn("+","",()=>bump(10)));b.append(row);
    }
    if(!editing&&(k==="md"||k==="txt"))add("book",t("read"),enterFocus);
    if(c.save||!isNative())add("download",t("saveCopy"),saveCopy);
    if(isNative()&&c.save)add("folder",t("saveFolder"),saveToFolder);
    if(editing&&isDirty())add("undo",t("discard"),discardChanges);
    add("info",t("fileInfo"),showInfo);
  });
}
function showInfo(){const r=st.cur;if(r)renderRichInfo(r,true)}
function openToc(){
  if($("toc").hidden){
    if(mode==="edit"&&ed){syncText();setOutline(C.outlineFromText(st.cur.text).map(o=>({level:o.level,text:o.text,go:()=>ed.select(o.pos,o.pos,true)})))}
    else{
      buildToc();
      if(!$("tocL").querySelector(".tl")&&st.cur&&st.cur.text){
        const o=C.outlineFromText(st.cur.text),len=Math.max(1,st.cur.text.length);
        if(o.length)setOutline(o.map(x=>({level:x.level,text:x.text,go:()=>window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*x.pos/len)})));
      }
    }
    $("toc").hidden=false;spy();
  }else $("toc").hidden=true;
}
function toggleSearch(){const s=$("sbar");if(s.hidden){s.hidden=false;$("topbar").hidden=true;$("q").focus()}else closeSearchAll()}
function closeSearchAll(quiet=false){$("topbar").hidden=false;closeSearch(quiet);$("qClear").hidden=true;eh={q:"",pos:[],i:0}}
function editFind(q){
  eh={q,pos:[],i:0};
  if(q&&ed){const a=ed.getText().toLowerCase(),lq=q.toLowerCase();let i=a.indexOf(lq);while(i>=0&&eh.pos.length<5000){eh.pos.push(i);i=a.indexOf(lq,i+lq.length)}}
  editShow(false);
}
function editShow(focus){
  $("cnt").textContent=eh.pos.length?(eh.i+1)+"/"+eh.pos.length:"0";
  if(eh.pos.length&&ed)ed.select(eh.pos[eh.i],eh.pos[eh.i]+eh.q.length,focus);
}
const editStep=d=>{if(!eh.pos.length)return;eh.i=(eh.i+d+eh.pos.length)%eh.pos.length;editShow(true)};
const doStep=d=>mode==="edit"?editStep(d):step(d);
const setFs=d=>{
  const k=kind();
  if(k==="pdf"){zoomPdf(d>0?1.2:1/1.2);return}
  if(k==="image"){zoomImage(d);return}
  setS(mode==="edit"?"ets":(k==="code"||k==="json")?"cfs":"rfs",Math.max(70,Math.min(200,S[mode==="edit"?"ets":(k==="code"||k==="json")?"cfs":"rfs"]+d)));
};

/* ---------- events: home and tabs ---------- */
const triggerOpen=()=>{closeFab();if(isNative())pickFiles().then(fs=>{if(fs.length)openFiles(fs)}).catch(()=>{});else $("file").click()};
const openSample=async()=>{
  const r={id:"sample-demo.md|demo",name:"sample-demo.md",size:SAMPLE.length,text:SAMPLE,saved:SAMPLE,uri:null,opened:Date.now(),fav:false,pos:0};
  try{const o=await dbGet(r.id);if(o){r.fav=!!o.fav;r.pos=o.pos||0}await dbPut(toDb(r))}catch(e){}
  show(r);
};
const setFab=open=>{
  $("fabMenu").hidden=!open;$("fabScrim").hidden=!open;
  $("fabBtn").classList.toggle("open",open);$("fabBtn").setAttribute("aria-expanded",String(open));
};
const closeFab=()=>setFab(false);
$("fabBtn").onclick=()=>{const willOpen=$("fabMenu").hidden;if(willOpen&&!$("hSearchWrap").hidden)closeHomeSearch();setFab(willOpen)};
$("fabScrim").onclick=closeFab;
$("fabOpen").onclick=triggerOpen;
$("fabNew").onclick=()=>{closeFab();newFile()};
$("file").onchange=e=>{const l=[...e.target.files];e.target.value="";openFiles(l)};
const closeHomeSearch=(skipRender=false)=>{
  $("hbMain").hidden=selMode;$("hSearchWrap").hidden=true;$("homeSearchBtn").setAttribute("aria-expanded","false");
  if(hQ){$("hfq").value="";$("hfqClear").hidden=true;hQ="";if(!skipRender)renderHome()}
};
$("homeSearchBtn").onclick=()=>{
  closeFab();
  $("hbMain").hidden=true;$("hSearchWrap").hidden=false;$("homeSearchBtn").setAttribute("aria-expanded","true");
  $("hfq").focus();
};
$("homeSearchBack").onclick=()=>closeHomeSearch();
const openSortSheet=()=>openSheet(t("sortBy"),b=>{
  b.className="menu";
  [["recent","sortRecent"],["az","sortAz"],["za","sortZa"],["size","sortSize"],["type","sortType"]].forEach(([v,k])=>{
    const o=document.createElement("button");o.className="opt"+(hSort===v?" on":"");
    o.innerHTML=`<span>${esc(t(k))}</span>${hSort===v?`<span class="chk">${ic("check")}</span>`:""}`;
    o.onclick=()=>{closeSheet();hSort=v;renderHome()};
    b.append(o);
  });
});
$("sortBtn").onclick=()=>{closeFab();openSortSheet()};
$("selCancelBtn").onclick=exitSelect;
$("selAllBtn").onclick=()=>{
  const allOn=lastRecIds.length>0&&lastRecIds.every(id=>selIds.has(id));
  if(allOn)selIds.clear();else lastRecIds.forEach(id=>selIds.add(id));
  renderHome();
};
$("selPinBtn").onclick=async()=>{
  if(!selIds.size)return;
  const all=await dbAll();const picked=all.filter(r=>selIds.has(r.id));
  const targetPin=!picked.every(r=>r.pin);
  for(const r of picked){r.pin=targetPin;await dbPut(toDb(r))}
  exitSelect();
};
$("selGrpBtn").onclick=async()=>{
  if(!selIds.size)return;
  const gs=loadGroups(),auto=nextGroupName(gs);
  const name=await askPrompt(t("groupNameT"),t("groupNamePh"),auto,t("createGroup"));
  if(name===null)return;
  const gid="grp-"+Date.now();gs.push({id:gid,name:name||auto,collapsed:false,order:gs.length});saveGroups(gs);
  const all=await dbAll();for(const r of all)if(selIds.has(r.id)){r.groupId=gid;await dbPut(toDb(r))}
  exitSelect();
};
$("selDelBtn").onclick=async()=>{
  if(!selIds.size)return;
  const n=selIds.size;
  if(!await ask(t("remove"),`${n} ${t("files")} — ${t("appOnlyNote")}`,t("confirm")))return;
  for(const id of selIds){try{await dbDel(id)}catch(e){}}
  try{pruneEmptyGroups(await dbAll())}catch(e){}
  toast(t("done"));exitSelect();
};
$("homeMoreBtn").onclick=()=>{closeFab();openSheet(t("more"),b=>{
  b.className="menu";
  const add=(icon,label,fn)=>{const o=document.createElement("button");o.className="opt";o.innerHTML=`<span class="icb">${ic(icon)}</span><span>${esc(label)}</span>`;o.onclick=()=>{closeSheet();fn()};b.append(o)};
  add("book",t("sample"),openSample);
  add("trash",t("clear"),async()=>{
    const all=await dbAll();const victims=all.filter(r=>!r.fav&&!r.pin);
    if(!victims.length){toast(t("done"));return}
    if(!await ask(t("clear"),`${victims.length} ${t("files")} — ${t("appOnlyNote")}`,t("confirm")))return;
    try{for(const r of victims)await dbDel(r.id);pruneEmptyGroups(await dbAll())}catch(e){}
    renderHome();
  });
});}
$("hFilter").onclick=e=>{const b=e.target.closest(".fchip");if(!b)return;hFilt=b.dataset.f;renderHome()};
let hqt;$("hfq").oninput=e=>{$("hfqClear").hidden=!e.target.value;hQ=e.target.value.trim();clearTimeout(hqt);hqt=setTimeout(renderHome,120)};
$("hfqClear").onclick=()=>{$("hfq").value="";$("hfqClear").hidden=true;hQ="";renderHome();$("hfq").focus()};
$("navHome").onclick=()=>{closeFab();showTab("home")};
$("navFold").onclick=()=>{closeFab();showFolders({mode:"open",onFile:f=>openFiles([f])})};
$("navFav").onclick=()=>{closeFab();showTab("fav")};
$("navSet").onclick=()=>{closeFab();showTab("set")};
addEventListener("dragover",e=>e.preventDefault());
addEventListener("drop",e=>{e.preventDefault();if(e.dataTransfer&&e.dataTransfer.files.length)openFiles([...e.dataTransfer.files])});

/* ---------- events: settings ---------- */
$("themeL").onclick=e=>{const b=e.target.closest(".tcard");if(b)setS("theme",b.dataset.v)};
$("fontChips").onclick=e=>{const b=e.target.closest("button");if(b)setS("font",b.dataset.v)};
$("langBtn").onclick=()=>openSheet(t("lang"),b=>{
  const l=document.createElement("div");l.className="opts";
  [["en","English"],["hi","हिन्दी"]].forEach(([v,n])=>{const o=document.createElement("button");o.className="opt"+(S.lang===v?" on":"");o.innerHTML=`<span>${n}</span>${S.lang===v?`<span class="chk">${ic("check")}</span>`:""}`;o.onclick=()=>{closeSheet();setS("lang",v);renderHome();if(st.cur&&mode==="read"){const y=scrollY;render();scrollTo(0,y)}};l.append(o)});
  b.append(l);
});
$("rfs").oninput=e=>setS("rfs",+e.target.value);$("cfs").oninput=e=>setS("cfs",+e.target.value);$("ets").oninput=e=>setS("ets",+e.target.value);
$("tgLn").onchange=e=>setS("ln",e.target.checked);$("tgWrap").onchange=e=>setS("wrap",e.target.checked);$("tgFull").onchange=e=>setS("full",e.target.checked);
$("tgOpenEdit").onchange=e=>setS("openEdit",e.target.checked);$("tgFmt").onchange=e=>setS("fmtBar",e.target.checked);$("tgSimple").onchange=e=>setS("simple",e.target.checked);
$("clearSaved").onclick=async()=>{
  const all=await dbAll();
  if(!await ask(t("clearSaved"),`${all.length} ${t("files")} — ${t("appOnlyNote")}`,t("confirm")))return;
  try{await dbClear();localStorage.removeItem("vmgroups")}catch(e){}renderHome();refreshStorage();toast(t("done"));
};
$("eraseAll").onclick=async()=>{
  if(!await askDeleteConfirm(t("eraseT"),t("eraseTypeMsg")))return;
  try{await dbClear()}catch(e){}
  try{localStorage.removeItem("vmds");localStorage.removeItem("vmfolders");localStorage.removeItem("vmgroups")}catch(e){}
  Object.assign(S,DEFAULTS);applyUI();renderHome();refreshStorage();toast(t("done"));
};
let updUI=null;
function cleanUpdNote(raw){
  const s=String(raw||"").replace(/\r/g,"").split("\n").map(x=>x.trim()).filter(x=>x&&!/^(Update VMDocSpace:|Changes:|M\s|A\s|D\s|\d+\s+modified|chore\(|Merge )/i.test(x)).join(" ").trim();
  if(!s||s.length<6||/\.(js|css|html|java|mjs|yml|json|xml)\b/i.test(s))return t("updDefaultNote");
  return s.replace(/^v?\d+\.\d+(?:\.\d+)?\s*[:\-]\s*/i,"");
}
const fmtMb=b=>b>0?(b/1048576).toFixed(1)+" MB":"";
async function runUpdateCheck(manual){
  if(!isNative()){if(manual)toast(t("updNone"));return}
  if(manual)toast(t("updChecking"));
  try{
    const info=await checkForUpdates();
    if(info&&info.updateAvailable){
      $("sheet").classList.add("center");
      openSheet(t("updAvail"),b=>{
        const ver=document.createElement("div");ver.className="upd-ver";ver.textContent=`v${info.latestVersionName}`;
        const msg=document.createElement("p");msg.className="upd-note";msg.textContent=cleanUpdNote(info.notes);
        const prog=document.createElement("div");prog.className="upd-prog";prog.hidden=true;
        prog.innerHTML=`<div class="upd-pl"><span id="updSt">${esc(t("updDownloading"))}</span><span id="updPct">0%</span><span id="updMb" class="upd-mb"></span></div><div class="upd-track"><i id="updBar"></i></div>`;
        const row=document.createElement("div");row.className="shbtns upd-acts";
        const cancelBtn=mkBtn(t("cancel"),"btn tonal",()=>{updUI=null;closeSheet()});
        const goBtn=mkBtn(t("updBtnInstall"),"btn filled",async()=>{
          goBtn.disabled=true;prog.hidden=false;
          updUI={st:$("updSt"),pct:$("updPct"),mb:$("updMb"),bar:$("updBar"),go:goBtn};
          try{
            const r=await installUpdate(info.downloadUrl,`VMDocSpace-v${info.latestVersionName}.apk`);
            if(r&&r.status==="permission_required"){
              goBtn.disabled=false;toast(t("updPerm"));
            }else{
              if(updUI){updUI.st.textContent=t("updReady");updUI.pct.textContent="100%";updUI.bar.style.width="100%";goBtn.disabled=false;goBtn.textContent=t("updBtnNow")}
              toast(t("updStarted"));
            }
          }catch(e){
            goBtn.disabled=false;
            const em=e&&e.message?` (${e.message})`:"";
            toast(t("updErr")+em);
          }
        });
        row.append(cancelBtn,goBtn);
        b.append(ver,msg,prog,row);
      });
    }else if(manual){
      toast(`${t("updNone")} (v${(info&&info.currentVersionName)||VERSION})`);
    }
  }catch(e){if(manual){const em=e&&e.message?` (${e.message})`:"";toast(t("updErr")+em)}}
}
$("updBtn").onclick=()=>runUpdateCheck(true);
$("licBtn").onclick=()=>openSheet(t("licT"),b=>{const u=document.createElement("ul");u.className="lic";u.innerHTML=LICENSES.map(([n,l])=>`<li>${esc(n)}<small>${esc(l)}</small></li>`).join("");b.append(u)});
const closeSh=()=>{closeSheet();$("sheet").classList.remove("center")};$("shX").onclick=closeSh;$("sheet").onclick=e=>{if(e.target.id==="sheet")closeSh()};

/* ---------- events: reader ---------- */
addEventListener("hashchange",()=>{
  if(location.hash!=="#reader"&&!$("reader").hidden){if(isDirty()){location.hash="reader";requestClose()}else toHome()}
});
$("sxBtn").onclick=()=>closeSearchAll();
$("qClear").onclick=()=>{const q=$("q");q.value="";$("qClear").hidden=true;if(mode==="edit")editFind("");else if(kind()==="pdf")pdfSearch("");else search("");q.focus()};
let qt;$("q").oninput=e=>{$("qClear").hidden=!e.target.value;const q=e.target.value.trim();clearTimeout(qt);qt=setTimeout(()=>{if(mode==="edit")editFind(q);else if(kind()==="pdf")pdfSearch(q);else search(q)},180)};
$("q").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();doStep(e.shiftKey?-1:1)}};
$("nextBtn").onclick=()=>doStep(1);$("prevBtn").onclick=()=>doStep(-1);
$("tocX").onclick=()=>$("toc").hidden=true;$("tocAll").onclick=toggleAll;
$("exitRead").onclick=leaveFocus;
$("doc").addEventListener("click",e=>{if(document.body.classList.contains("focus")&&!e.target.closest("a,button,summary,input,select"))document.body.classList.toggle("showbar")});
$("resBtn").onclick=()=>{window.scrollTo(0,st.cur.pos);$("resume").hidden=true};
$("pgn").onchange=e=>{if(st.pdf)jump(Math.max(1,Math.min(st.pdf.numPages,+e.target.value||1)))};
addEventListener("click",e=>{if(!$("toc").hidden&&!e.target.closest("#toc,#bToc"))$("toc").hidden=true});
initPinch({isEdit:()=>mode==="edit",commit:(k,v)=>setS(k,v)});
window.__vmHandleBack=()=>{
  if(!$("sheet").hidden){closeSheet();return true}
  if(selMode){exitSelect();return true}
  if(!$("fabMenu").hidden){closeFab();return true}
  if(!$("toc").hidden){$("toc").hidden=true;return true}
  if(!$("sbar").hidden){closeSearchAll();return true}
  if(!$("hSearchWrap").hidden){closeHomeSearch();return true}
  if(document.body.classList.contains("focus")){leaveFocus();return true}
  if(!$("reader").hidden){requestClose();return true}
  if(tab!=="home"){showTab("home");return true}
  return false;
};
addEventListener("keydown",e=>{if(e.key==="Escape")window.__vmHandleBack()});
let sraf=0;
addEventListener("scroll",()=>{
  if(!st.cur||mode==="edit")return;
  if(!sraf){sraf=requestAnimationFrame(()=>{sraf=0;spy();updProgress();if(st.pdf)pgSpy()})}
  clearTimeout(pt);
  pt=setTimeout(()=>{if(st.cur&&mode==="read"){st.cur.pos=Math.round(scrollY);persist()}},500);
},{passive:true});

/* ---------- start ---------- */
if(location.hash==="#reader")history.replaceState(null,"",location.pathname+location.search);
new MutationObserver(()=>document.body.classList.toggle("drawer-open",!$("toc").hidden)).observe($("toc"),{attributes:true,attributeFilter:["hidden"]});
applyUI();renderHome();initNative(openFiles);
if(isNative()){addUpdateProgressListener(p=>{if(!p)return;const v=typeof p.percent==="number"?p.percent:-1;if(updUI&&v>=0){updUI.pct.textContent=v+"%";updUI.bar.style.width=v+"%";if(p.total>0)updUI.mb.textContent=`${fmtMb(p.downloaded)} / ${fmtMb(p.total)}`;if(v>=100){updUI.st.textContent=t("updReady");updUI.go.textContent=t("updBtnNow")}}}).catch(()=>{})}
if(isNative())setTimeout(()=>runUpdateCheck(false),1500);
if("serviceWorker" in navigator&&location.protocol==="https:"&&!window.Capacitor){
  addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
