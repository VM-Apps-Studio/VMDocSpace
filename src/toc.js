import {st} from "./state.js";
import {$,esc,ic} from "./utils.js";
import {t} from "./i18n.js";
// Contents drawer: a collapsible tree. Items are {level,text,go,el?}.
let items=[],closed=new Set(),rows=[];
export function setOutline(list){items=list;closed=new Set();draw()}
export function buildToc(){
  const hs=[...$("doc").querySelectorAll("h1,h2,h3,h4,h5,h6,[data-h]")];
  setOutline(hs.map(h=>({level:+(h.dataset.h||h.tagName[1]),text:h.textContent,el:h,go:()=>h.scrollIntoView()})));
}
const hasKids=i=>i+1<items.length&&items[i+1].level>items[i].level;
function draw(){
  const nav=$("tocL");nav.innerHTML="";rows=[];
  $("tocAll").textContent=t(closed.size?"expandAll":"collapseAll");$("tocAll").hidden=!items.some((_,i)=>hasKids(i));
  if(!items.length){nav.innerHTML=`<p class="empty">${esc(t("noToc"))}</p>`;return}
  const anyKids=items.some((_,i)=>hasKids(i));
  const base=Math.min(...items.map(x=>x.level));let skip=null;
  items.forEach((it,i)=>{
    if(skip!==null){if(it.level>skip)return;skip=null}
    const row=document.createElement("div");row.className="tr";if(it.level===base)row.dataset.top="1";row.style.paddingLeft=((anyKids?2:6)+(it.level-base)*14)+"px";
    const kids=hasKids(i);
    if(anyKids){
      const tg=document.createElement("button");tg.className="tg2";
      if(kids){tg.innerHTML=ic(closed.has(i)?"chev":"down");tg.setAttribute("aria-label",t(closed.has(i)?"expandAll":"collapseAll"));tg.onclick=()=>{closed.has(i)?closed.delete(i):closed.add(i);draw()}}
      else{tg.disabled=true;tg.style.visibility="hidden"}
      row.append(tg);
    }
    const b=document.createElement("button");b.className="tl";b.textContent=it.text;b.onclick=()=>{$("toc").hidden=true;it.go()};
    row.append(b);nav.append(row);rows.push({i,b});
    if(kids&&closed.has(i))skip=it.level;
  });
}
export function toggleAll(){
  if(closed.size)closed=new Set();else items.forEach((_,i)=>{if(hasKids(i))closed.add(i)});
  draw();
}
export function spy(){
  if(!items.length||$("toc").hidden||!items[0].el)return;
  let k=0;items.forEach((it,i)=>{if(it.el.getBoundingClientRect().top<=100)k=i});
  rows.forEach(r=>r.b.classList.toggle("on",r.i===k));
}
