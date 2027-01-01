import {marked} from "marked";
import DOMPurify from "dompurify";
import hljs from "highlight.js/lib/common";
import {S,st} from "../state.js";
import {copyBtn} from "../utils.js";
import {t} from "../i18n.js";
export function renderMarkdown(doc){
  let src=st.cur.text.replace(/^\uFEFF/,""),fm="";
  const m=/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(src);if(m){fm=m[1];src=src.slice(m[0].length)}
  doc.innerHTML=DOMPurify.sanitize(marked.parse(src,{mangle:false,headerIds:false}));
  let n=0;
  doc.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach(h=>{h.id="h"+(n++);st.heads.push(h)});
  doc.querySelectorAll("a[href]").forEach(a=>{a.target="_blank";a.rel="noopener noreferrer"});
  doc.querySelectorAll("img").forEach(i=>{const bad=()=>{const s=document.createElement("span");s.className="imgph";s.textContent=t("img")+(i.alt?": "+i.alt:"");i.replaceWith(s)};if(!/^(https?:|data:)/i.test(i.getAttribute("src")||""))bad();else i.onerror=bad});
  doc.querySelectorAll("table").forEach(tb=>{const w=document.createElement("div");w.className="tw";tb.replaceWith(w);w.append(tb)});
  doc.querySelectorAll("pre").forEach(pre=>{
    const code=pre.querySelector("code"),raw=(code||pre).textContent.replace(/\n$/,"");
    const lm=code&&/language-([\w+#.-]+)/.exec(code.className),lang=lm?lm[1]:"";
    if(code&&lang&&hljs.getLanguage(lang)){try{code.innerHTML=hljs.highlight(raw,{language:lang,ignoreIllegals:true}).value}catch(e){}}
    const w=document.createElement("div");w.className="cb"+(S.wrap?" wrap":"");
    const hd=document.createElement("div");hd.className="cbh";
    const lb=document.createElement("span");lb.textContent=lang||"text";
    hd.append(lb,copyBtn(raw,t("copyS")));pre.replaceWith(w);
    const body=document.createElement("div");body.className="cbb";
    if(S.ln&&!S.wrap){const g=document.createElement("pre");g.className="gut";g.setAttribute("aria-hidden","true");const lines=raw?raw.split("\n").length:1;g.textContent=Array.from({length:lines},(_,i)=>i+1).join("\n");body.append(g)}
    body.append(pre);w.append(hd,body);
  });
  if(fm){const d=document.createElement("details");d.className="fm";d.innerHTML="<summary></summary><pre></pre>";d.firstChild.textContent=t("front");d.lastChild.textContent=fm;doc.prepend(d)}
}
