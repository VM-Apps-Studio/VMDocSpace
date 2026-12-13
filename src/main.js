import "./styles/main.css";
import {S,st,loadSettings,saveSettings} from "./state.js";
import {t} from "./i18n.js";
import {$,esc,extOf,fmtSize,fmtDate,toast,ic} from "./utils.js";
import {dbAll,dbGet,dbPut,dbDel} from "./storage.js";
import {kindOf,kind,BINARY} from "./kinds.js";
import {buildToc,spy} from "./toc.js";
import {search,closeSearch,step} from "./search.js";
import {SAMPLE} from "./sample.js";
import {renderMarkdown} from "./viewers/markdown.js";
import {renderOther} from "./viewers/index.js";
import {zoomPdf,pgSpy,jump,pdfSearch,closePdf} from "./viewers/pdf.js";
import {zoomImage} from "./viewers/image.js";

let pt;
loadSettings();

/* settings and language */
function applyUI(){
  const r=document.documentElement;r.lang=S.lang;
  if(S.theme==="sys")r.removeAttribute("data-theme");else r.setAttribute("data-theme",S.theme);
  r.style.setProperty("--fs",S.fs+"px");
  document.querySelectorAll("[data-i]").forEach(e=>e.textContent=t(e.dataset.i));
  document.querySelectorAll("[data-ia]").forEach(e=>e.setAttribute("aria-label",t(e.dataset.ia)));
  document.querySelectorAll("[data-iph]").forEach(e=>e.placeholder=t(e.dataset.iph));
  document.querySelectorAll("[data-ic]").forEach(e=>{if(e.id!=="favBtn")e.innerHTML=ic(e.dataset.ic)});
  $("lang").value=S.lang;$("theme").value=S.theme;$("fsr").value=S.fs;
  favIcon();
}
const favIcon=()=>{$("favBtn").innerHTML=ic("star",st.cur&&st.cur.fav);$("favBtn").setAttribute("aria-pressed",!!(st.cur&&st.cur.fav))};

/* home: recents and favorites */
async function renderHome(){
  let a=[];try{a=await dbAll()}catch(e){}
  a.sort((x,y)=>y.opened-x.opened);
  fill($("favL"),a.filter(r=>r.fav),"noFavs");fill($("recL"),a.slice(0,30),"noRecents");
}
function fill(ul,a,empty){
  ul.innerHTML="";
  if(!a.length){ul.innerHTML=`<li class="empty">${esc(t(empty))}</li>`;return}
  for(const r of a){
    const li=document.createElement("li");li.className="row";
    li.innerHTML=`<button class="rb"><span class="ty">${esc(extOf(r.name).toUpperCase().slice(0,4))}</span><span class="rn">${esc(r.name)}</span><span class="rm">${fmtSize(r.size)}, ${fmtDate(r.opened)}</span></button><button class="ib st" aria-pressed="${!!r.fav}" aria-label="${esc(t("star"))}">${ic("star",r.fav)}</button><button class="ib rm2" aria-label="${esc(t("remove"))}">${ic("trash")}</button>`;
    li.querySelector(".rb").onclick=()=>{r.opened=Date.now();dbPut(r).catch(()=>{});show(r)};
    li.querySelector(".st").onclick=async()=>{r.fav=!r.fav;try{await dbPut(r)}catch(e){}renderHome()};
    li.querySelector(".rm2").onclick=async()=>{try{await dbDel(r.id)}catch(e){}renderHome()};
    ul.append(li);
  }
}

/* opening files */
async function openFiles(fl){
  let last=null;
  for(const f of fl){
    const k=kindOf(f.name);if(!k){toast(`${f.name} ${t("soon")}`);continue}
    if(f.size>52428800){toast(`${f.name} ${t("big2")}`);continue}
    let text="",buf=null;
    try{if(BINARY.includes(k))buf=await f.arrayBuffer();else{if(f.size>5242880){toast(`${f.name} ${t("big")}`);continue}text=await f.text()}}catch(e){toast(`${t("readErr")} ${f.name}`);continue}
    const id=f.name+"|"+f.size;let old=null;try{old=await dbGet(id)}catch(e){}
    last={id,name:f.name,size:f.size,text,buf,opened:Date.now(),fav:old?!!old.fav:false,pos:old?old.pos||0:0};
    try{await dbPut(last)}catch(e){toast(t("storeErr"))}
  }
  if(last)show(last);
}

/* reader */
function setKind(){
  const k=kind(),z=k==="pdf"||k==="image";
  $("tocBtn").hidden=k!=="md"&&k!=="docx";$("srchBtn").hidden=k==="image";$("readBtn").hidden=!(k==="md"||k==="txt");$("pgbar").hidden=k!=="pdf";
  $("smBtn").textContent=z?"−":"A−";$("bgBtn").textContent=z?"+":"A+";
  $("smBtn").setAttribute("aria-label",t(z?"zout":"smaller"));$("bgBtn").setAttribute("aria-label",t(z?"zin":"bigger"));
}
function show(rec){
  st.cur=rec;$("home").hidden=true;$("reader").hidden=false;
  $("fname").textContent=rec.name;favIcon();setKind();render();
  if(location.hash!=="#reader")location.hash="reader";
  window.scrollTo(0,0);
  $("resume").hidden=!(rec.pos>300);
}
function render(){
  const doc=$("doc");doc.className="md";closePdf();st.heads=[];st.hits=[];closeSearch(true);
  if(kind()==="md")renderMarkdown(doc);else renderOther(doc);
  buildToc();
}
function toHome(){
  st.cur=null;closePdf();$("pgbar").hidden=true;document.body.classList.remove("focus");$("exitRead").hidden=true;$("toc").hidden=true;
  closeSearch(true);$("reader").hidden=true;$("home").hidden=false;renderHome();window.scrollTo(0,0);
}
const setFs=d=>{
  const k=kind();
  if(k==="pdf"){zoomPdf(d>0?1.2:1/1.2);return}
  if(k==="image"){zoomImage(d);return}
  S.fs=Math.max(14,Math.min(28,S.fs+d));saveSettings();applyUI();
};

/* events */
$("openBtn").onclick=()=>$("file").click();
$("file").onchange=e=>{const l=[...e.target.files];e.target.value="";openFiles(l)};
$("sampleBtn").onclick=async()=>{
  const r={id:"sample-demo.md|demo",name:"sample-demo.md",size:SAMPLE.length,text:SAMPLE,opened:Date.now(),fav:false,pos:0};
  try{const o=await dbGet(r.id);if(o){r.fav=!!o.fav;r.pos=o.pos||0}await dbPut(r)}catch(e){}
  show(r);
};
addEventListener("dragover",e=>e.preventDefault());
addEventListener("drop",e=>{e.preventDefault();if(e.dataTransfer&&e.dataTransfer.files.length)openFiles([...e.dataTransfer.files])});
$("backBtn").onclick=()=>{if(location.hash==="#reader")history.back();else toHome()};
addEventListener("hashchange",()=>{if(location.hash!=="#reader"&&!$("reader").hidden)toHome()});
$("favBtn").onclick=async()=>{if(!st.cur)return;st.cur.fav=!st.cur.fav;favIcon();try{await dbPut(st.cur)}catch(e){}};
$("srchBtn").onclick=()=>{const s=$("sbar");s.hidden=!s.hidden;if(!s.hidden)$("q").focus();else closeSearch(false)};
$("sxBtn").onclick=()=>closeSearch(false);
$("q").oninput=e=>kind()==="pdf"?pdfSearch(e.target.value.trim()):search(e.target.value.trim());
$("q").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();step(e.shiftKey?-1:1)}};
$("nextBtn").onclick=()=>step(1);$("prevBtn").onclick=()=>step(-1);
$("tocBtn").onclick=()=>{$("toc").hidden=!$("toc").hidden;spy()};$("tocX").onclick=()=>$("toc").hidden=true;
$("smBtn").onclick=()=>setFs(-2);$("bgBtn").onclick=()=>setFs(2);
$("readBtn").onclick=()=>{document.body.classList.add("focus");$("exitRead").hidden=false;$("toc").hidden=true};
$("exitRead").onclick=()=>{document.body.classList.remove("focus");$("exitRead").hidden=true};
$("resBtn").onclick=()=>{window.scrollTo(0,st.cur.pos);$("resume").hidden=true};
$("pgn").onchange=e=>{if(st.pdf)jump(Math.max(1,Math.min(st.pdf.numPages,+e.target.value||1)))};
$("setBtn").onclick=()=>$("sheet").hidden=false;$("shX").onclick=()=>$("sheet").hidden=true;
$("sheet").onclick=e=>{if(e.target.id==="sheet")$("sheet").hidden=true};
$("lang").onchange=e=>{S.lang=e.target.value;saveSettings();applyUI();renderHome();if(st.cur){setKind();const y=scrollY;render();scrollTo(0,y)}};
$("theme").onchange=e=>{S.theme=e.target.value;saveSettings();applyUI()};
$("fsr").oninput=e=>{S.fs=+e.target.value;saveSettings();applyUI()};
addEventListener("keydown",e=>{if(e.key==="Escape"){$("toc").hidden=true;$("sheet").hidden=true;if(document.body.classList.contains("focus"))$("exitRead").click()}});
addEventListener("scroll",()=>{
  if(!st.cur)return;spy();if(st.pdf)pgSpy();clearTimeout(pt);
  pt=setTimeout(()=>{if(st.cur){st.cur.pos=Math.round(scrollY);dbPut(st.cur).catch(()=>{})}},500);
},{passive:true});

/* start */
if(location.hash==="#reader")history.replaceState(null,"",location.pathname+location.search);
applyUI();renderHome();
if("serviceWorker" in navigator&&location.protocol==="https:"&&!window.Capacitor){
  addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
