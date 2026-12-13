import {t} from "./i18n.js";
export const IC={set:"M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6",back:"M15 5l-7 7 7 7",star:"M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",search:"M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5",list:"M4 6h16M4 12h16M4 18h10",book:"M3 5h8v14H3zM13 5h8v14h-8z",x:"M6 6l12 12M18 6L6 18",up:"M6 15l6-6 6 6",down:"M6 9l6 6 6-6",copy:"M9 9h11v11H9zM5 15V4h11",trash:"M5 7h14M10 4h4M7 7l1 13h8l1-13"};
export const ic=(n,f)=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="${f?"currentColor":"none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

export const $=id=>document.getElementById(id);
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export const extOf=n=>(n.split(".").pop()||"").toLowerCase();
export const fmtSize=b=>b<1024?b+" B":b<1048576?(b/1024).toFixed(1)+" KB":(b/1048576).toFixed(1)+" MB";
export const fmtDate=ms=>{const d=new Date(ms);const p=n=>String(n).padStart(2,"0");return p(d.getDate())+"/"+p(d.getMonth()+1)+"/"+d.getFullYear()};
let tt;
export const toast=m=>{const e=$("toast");e.textContent=m;e.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>e.classList.remove("on"),3200)};
export async function copyText(s){
  try{await navigator.clipboard.writeText(s);return true}catch(e){
    try{const ta=document.createElement("textarea");ta.value=s;ta.style.cssText="position:fixed;opacity:0";document.body.append(ta);ta.select();const ok=document.execCommand("copy");ta.remove();return ok}catch(e2){return false}
  }
}
export function copyBtn(raw,label){
  const b=document.createElement("button");b.className="cp";b.type="button";b.setAttribute("aria-label",t("copyL"));
  b.innerHTML=ic("copy")+"<span>"+esc(label)+"</span>";
  b.onclick=async()=>{if(await copyText(raw)){b.lastChild.textContent=t("copied");setTimeout(()=>b.lastChild.textContent=label,2000)}else toast(t("copyFail"))};
  return b}
export const tbtn=l=>{const b=document.createElement("button");b.type="button";b.className="sec tg";b.textContent=l;return b};
