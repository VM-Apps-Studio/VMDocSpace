import hljs from "highlight.js/lib/common";
import {S,st} from "../state.js";
import {esc,extOf,copyBtn,tbtn,toast} from "../utils.js";
import {t} from "../i18n.js";
import {CODE} from "../kinds.js";
export function codeBlock(doc,raw,lang,label,gutter=true){
  const w=document.createElement("div");w.className="cb";const hd=document.createElement("div");hd.className="cbh";
  const lb=document.createElement("span");lb.textContent=label;const pre=document.createElement("pre"),code=document.createElement("code");
  if(lang&&raw.length<300000&&hljs.getLanguage(lang)){try{code.innerHTML=hljs.highlight(raw,{language:lang,ignoreIllegals:true}).value}catch(e){code.textContent=raw}}else code.textContent=raw;
  pre.append(code);hd.append(lb,copyBtn(raw,t("copyAll")));
  if(S.wrap)w.classList.add("wrap");
  const body=document.createElement("div");body.className="cbb";
  if(gutter&&S.ln&&!S.wrap){const g=document.createElement("pre");g.className="gut";g.setAttribute("aria-hidden","true");g.textContent=Array.from({length:raw.replace(/\n$/,"").split("\n").length},(_,i)=>i+1).join("\n");body.append(g)}
  body.append(pre);w.append(hd,body);doc.append(w);return w}
export function renderTxt(doc){doc.innerHTML='<pre class="plain"></pre>';doc.firstChild.textContent=st.cur.text}
export function renderCode(doc){
  const ext=extOf(st.cur.name);doc.className="md wide";const w=codeBlock(doc,st.cur.text,CODE[ext],ext);
  if(ext==="html"||ext==="htm"){const bt=tbtn(t("prevw"));let fr=null;bt.onclick=()=>{if(fr){fr.remove();fr=null;w.hidden=false;bt.textContent=t("prevw")}else{fr=document.createElement("iframe");fr.setAttribute("sandbox","");fr.className="pv";fr.srcdoc=st.cur.text;w.hidden=true;doc.append(fr);bt.textContent=t("srcv")}};doc.prepend(bt)}
}
function parseCsv(s,d){const r=[];let row=[],f="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===d){row.push(f);f=""}else if(c==="\n"){row.push(f.replace(/\r$/,""));r.push(row);row=[];f=""}else f+=c}if(f!==""||row.length){row.push(f.replace(/\r$/,""));r.push(row)}return r}
export function renderCsv(doc){
  doc.className="md wide";const ext=extOf(st.cur.name),rows=parseCsv(st.cur.text,ext==="tsv"?"\t":",");if(!rows.length)return;
  const head=rows[0],body=rows.slice(1),w=document.createElement("div"),tb=document.createElement("table"),th=document.createElement("thead"),bd=document.createElement("tbody"),hr=document.createElement("tr");let sc=-1,asc=true;w.className="tw big";
  const fillB=()=>{bd.innerHTML="";body.slice(0,2000).forEach(r=>{const tr=document.createElement("tr");head.forEach((_,i)=>{const td=document.createElement("td");td.textContent=r[i]||"";tr.append(td)});bd.append(tr)})};
  head.forEach((h,i)=>{const c=document.createElement("th");c.textContent=h;c.onclick=()=>{asc=sc===i?!asc:true;sc=i;body.sort((a,b)=>{const x=a[i]||"",y=b[i]||"",nx=parseFloat(x),ny=parseFloat(y),r=(!isNaN(nx)&&!isNaN(ny))?nx-ny:x.localeCompare(y);return asc?r:-r});fillB()};hr.append(c)});
  th.append(hr);fillB();tb.append(th,bd);w.append(tb);doc.append(w);
  if(body.length>2000){const p=document.createElement("p");p.className="empty";p.textContent=t("rows");doc.append(p)}
}
function jtree(v,key,dep){
  const w=document.createElement("div");w.className="jn";const lb=key!==undefined?`<span class="jk">${esc(key)}</span>: `:"";
  if(v&&typeof v==="object"){const arr=Array.isArray(v),ks=Object.keys(v),d=document.createElement("details"),s=document.createElement("summary");d.open=dep<2;
    s.innerHTML=lb+`<span class="jm">${arr?"[":"{"}${ks.length}${arr?"]":"}"}</span>`;d.append(s);ks.slice(0,500).forEach(k=>d.append(jtree(v[k],arr?"["+k+"]":k,dep+1)));
    if(ks.length>500){const m=document.createElement("div");m.className="jm";m.textContent="…";d.append(m)}w.append(d)}
  else w.innerHTML=lb+`<span class="${v===null||typeof v==="boolean"?"jl":typeof v==="number"?"jnum":"js"}">${esc(JSON.stringify(v))}</span>`;
  return w}
export function renderJson(doc){
  doc.className="md wide";let data;
  try{data=JSON.parse(st.cur.text)}catch(e){toast(t("badJson"));codeBlock(doc,st.cur.text,"json","json");return}
  const bt=tbtn("");let tree=true;
  const draw=()=>{doc.querySelectorAll(".cb,.jn").forEach(e=>e.remove());if(tree)doc.append(jtree(data,undefined,0));else codeBlock(doc,st.cur.text,"json","json");bt.textContent=tree?t("raw"):t("tree")};
  bt.onclick=()=>{tree=!tree;draw()};doc.append(bt);draw();
}
