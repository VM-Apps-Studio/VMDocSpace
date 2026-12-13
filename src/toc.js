import {st} from "./state.js";
import {$,esc} from "./utils.js";
import {t} from "./i18n.js";
export function buildToc(){
  const nav=$("tocL");nav.innerHTML="";
  if(!st.heads.length){nav.innerHTML=`<p class="empty">${esc(t("noToc"))}</p>`;return}
  const base=Math.min(...st.heads.map(h=>+h.tagName[1]));
  st.heads.forEach(h=>{const b=document.createElement("button");b.textContent=h.textContent;b.style.paddingLeft=(10+(+h.tagName[1]-base)*14)+"px";b.onclick=()=>{h.scrollIntoView();$("toc").hidden=true};nav.append(b)});
}
export function spy(){
  if(!st.heads.length||$("toc").hidden)return;
  let k=0;st.heads.forEach((h,i)=>{if(h.getBoundingClientRect().top<=100)k=i});
  [...$("tocL").children].forEach((b,i)=>b.classList.toggle("on",i===k));
}
