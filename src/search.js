import {st} from "./state.js";
import {$} from "./utils.js";
import {kind} from "./kinds.js";
import {pdfHit} from "./viewers/pdf.js";
export function clearMarks(){const ms=$("doc").querySelectorAll("mark.hit");if(!ms.length)return;ms.forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));$("doc").normalize()}
export function search(q){
  clearMarks();st.hits=[];st.hi=0;
  if(q){
    const w=document.createTreeWalker($("doc"),NodeFilter.SHOW_TEXT),ns=[];while(w.nextNode())ns.push(w.currentNode);
    const lq=q.toLowerCase();
    for(const n of ns){
      const s=n.nodeValue,ls=s.toLowerCase();let i=ls.indexOf(lq);if(i<0||st.hits.length>=2000)continue;
      const fr=document.createDocumentFragment();let last=0;
      while(i>=0){fr.append(s.slice(last,i));const m=document.createElement("mark");m.className="hit";m.textContent=s.slice(i,i+q.length);fr.append(m);st.hits.push(m);last=i+q.length;i=ls.indexOf(lq,last)}
      fr.append(s.slice(last));n.replaceWith(fr);
    }
  }
  focusHit();
}
export function focusHit(){
  st.hits.forEach(h=>h.classList.remove("cur"));
  $("cnt").textContent=st.hits.length?(st.hi+1)+"/"+st.hits.length:"0";
  if(st.hits.length){st.hits[st.hi].classList.add("cur");st.hits[st.hi].scrollIntoView({block:"center"})}
}
export function closeSearch(quiet){if(!$("sbar").hidden||!quiet){clearMarks()}st.hits=[];$("q").value="";$("cnt").textContent="0";$("sbar").hidden=true}
export function step(d){if(!st.hits.length)return;st.hi=(st.hi+d+st.hits.length)%st.hits.length;kind()==="pdf"?pdfHit():focusHit()}
