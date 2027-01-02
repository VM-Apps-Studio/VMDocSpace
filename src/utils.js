import {t} from "./i18n.js";
export const IC={set:"M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6",back:"M15 5l-7 7 7 7",star:"M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",search:"M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-5-5",list:"M4 6h16M4 12h16M4 18h10",book:"M3 5h8v14H3zM13 5h8v14h-8z",x:"M6 6l12 12M18 6L6 18",up:"M6 15l6-6 6 6",down:"M6 9l6 6 6-6",copy:"M9 9h11v11H9zM5 15V4h11",trash:"M5 7h14M10 4h4M7 7l1 13h8l1-13",pin:"M12 17v5M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16h14v-.8a2 2 0 0 0-1.1-1.7l-1.8-.9A2 2 0 0 1 15 10.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"};
export const ic=(n,f)=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="${f?"currentColor":"none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;

Object.assign(IC,{sun:"M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",moon:"M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z",phone:"M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",home:"M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",check:"M5 12l5 5 9-10",chev:"M9 6l6 6-6 6",file:"M7 3h7l5 5v13H7zM14 3v5h5",edit:"M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16zM13.5 6.5l4 4",save:"M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",undo:"M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3",redo:"M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3",more:"M12 7a1.6 1.6 0 110-3.2A1.6 1.6 0 0112 7zM12 13.6a1.6 1.6 0 110-3.2 1.6 1.6 0 010 3.2zM12 20.2a1.6 1.6 0 110-3.2 1.6 1.6 0 010 3.2z",download:"M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14",folder:"M3 6a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z",info:"M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v6M12 7.5v.5",ul:"M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01",ol:"M10 6h10M10 12h10M10 18h10M4 5l1-1v4M3.5 13.5h2l-2 3h2M3.5 19h2v2h-2",task:"M4 4h6v6H4zM5.5 7l1.5 1.5L9 6M13 7h7M13 17h7M4 14h6v6H4z",link:"M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",code:"M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14",quote:"M6 8h4v4c0 2-1 3.5-3 4M14 8h4v4c0 2-1 3.5-3 4",table:"M4 5h16v14H4zM4 10h16M4 15h16M10 5v14",rule:"M4 12h16",indent:"M4 6h16M10 12h10M4 18h16M4 9l3 3-3 3",outdent:"M4 6h16M10 12h10M4 18h16M7 9l-3 3 3 3",plus:"M12 5v14M5 12h14",openFile:"M3 7a2 2 0 012-2h4l2 2h7a2 2 0 012 2v1H6a2 2 0 00-1.9 1.4L2.5 17V7zM3 18l1.6-5.3A1.5 1.5 0 016 11.6h14.5l-1.6 5.5a2 2 0 01-1.9 1.4H4a1 1 0 01-1-.5z"});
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
