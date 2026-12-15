import mammoth from "mammoth/mammoth.browser.min.js";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import DOMPurify from "dompurify";
import {st} from "../state.js";
import {tbtn} from "../utils.js";
import {t} from "../i18n.js";
import {buildToc} from "../toc.js";
import {lazyRows} from "../lazy.js";
// View-only Word, Excel and PowerPoint rendering (best effort, layout differs from the original apps).
export async function renderOffice(doc,k){
  const me=st.cur,say=m=>{doc.innerHTML="";const p=document.createElement("p");p.className="empty";p.textContent=m;doc.append(p)};
  doc.className=k==="docx"?"md":"md wide";say(t("load"));
  try{
    if(k==="docx"){
      const r=await mammoth.convertToHtml({arrayBuffer:me.buf.slice(0)});if(st.cur!==me)return;
      doc.innerHTML=DOMPurify.sanitize(r.value);if(!doc.textContent.trim()&&!doc.querySelector("img"))return say(t("openErr"));
      doc.querySelectorAll("table").forEach(tb=>{const w=document.createElement("div");w.className="tw";tb.replaceWith(w);w.append(tb)});
      doc.querySelectorAll("a[href]").forEach(a=>{a.target="_blank";a.rel="noopener noreferrer"});
      let first=true;
      doc.querySelectorAll("p").forEach(p=>{const tx=p.textContent.trim(),c=p.firstElementChild;if(tx&&tx.length<=110&&p.children.length===1&&/^(STRONG|B)$/.test(c.tagName)&&c.textContent.trim()===tx&&!p.closest("table,li")){p.dataset.h=first?"1":"2";first=false}});
      let n=0;st.heads=[];doc.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach(h=>{h.id="h"+(n++);st.heads.push(h)});buildToc();return}
    if(k==="xlsx"){
      const wb=XLSX.read(me.buf.slice(0),{type:"array"});if(st.cur!==me)return;
      doc.innerHTML="";const bar=document.createElement("div"),box=document.createElement("div");bar.className="vt";bar.style.flexWrap="wrap";doc.append(bar,box);
      let lz=null;const names=wb.SheetNames,bts=names.map(n=>{const b=tbtn(n);b.style.margin="0";b.onclick=()=>pick(n);bar.append(b);return b});
      const pick=n=>{bts.forEach((b,i)=>b.className=(names[i]===n?"pri":"sec")+" tg");box.innerHTML="";
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:false,defval:""}),cols=Math.min(100,Math.max(0,...rows.slice(0,500).map(r=>r.length)));
        if(!rows.length||!cols){const p=document.createElement("p");p.className="empty";p.textContent=t("emptySheet");box.append(p);return}
        const w=document.createElement("div"),tb=document.createElement("table"),hd=document.createElement("thead"),hr=document.createElement("tr"),bd=document.createElement("tbody");w.className="tw big";
        for(let c=0;c<cols;c++){const h=document.createElement("th");h.textContent=XLSX.utils.encode_col(c);hr.append(h)}
        hd.append(hr);tb.append(hd,bd);w.append(tb);box.append(w);if(lz)lz.destroy();
        lz=lazyRows(bd,w,rows.length,n=>{const r=rows[n],tr=document.createElement("tr");for(let c=0;c<cols;c++){const td=document.createElement("td");td.textContent=r[c]==null?"":r[c];tr.append(td)}return tr})};
      pick(names[0]);return}
    if(k==="pptx"){
      const z=await JSZip.loadAsync(me.buf.slice(0));if(st.cur!==me)return;
      const sl=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.replace(/\D/g,""))-parseInt(b.replace(/\D/g,"")));
      if(!sl.length)return say(t("openErr"));
      const P=new DOMParser(),px=async f=>P.parseFromString(await z.file(f).async("string"),"application/xml");
      const ptxt=el=>[...el.getElementsByTagNameNS("*","p")].map(p=>[...p.getElementsByTagNameNS("*","t")].map(s=>s.textContent).join("")).filter(s=>s.trim());
      const rels=async n=>{const f=n.replace("slides/","slides/_rels/")+".rels",m={};if(z.file(f))(await px(f)).querySelectorAll("Relationship").forEach(r=>{let g=r.getAttribute("Target");if(g.startsWith("../"))g="ppt/"+g.slice(3);m[r.getAttribute("Id")]=g});return m};
      const walk=async(el,card,rl)=>{for(const c of el.children){const ln=c.localName;
        if(ln==="grpSp")await walk(c,card,rl);
        else if(ln==="sp"){const ps=ptxt(c);if(ps.length){const d=document.createElement("div");d.className="st";ps.forEach(s=>{const p=document.createElement("p");p.textContent=s;d.append(p)});card.append(d)}}
        else if(ln==="graphicFrame"){const tb=c.getElementsByTagNameNS("*","tbl")[0];if(tb){const w=document.createElement("div"),te=document.createElement("table");w.className="tw";[...tb.getElementsByTagNameNS("*","tr")].forEach(r=>{const tr=document.createElement("tr");[...r.getElementsByTagNameNS("*","tc")].forEach(cc=>{const td=document.createElement("td");td.textContent=ptxt(cc).join(" ");tr.append(td)});te.append(tr)});w.append(te);card.append(w)}}
        else if(ln==="pic"){const b=c.getElementsByTagNameNS("*","blip")[0],id=b&&b.getAttribute("r:embed"),g=id&&rl[id];if(g&&z.file(g)&&/\.(png|jpe?g|gif|webp|bmp)$/i.test(g)){const e=g.split(".").pop().toLowerCase(),im=document.createElement("img");im.alt="";im.src="data:image/"+(e==="jpg"?"jpeg":e)+";base64,"+await z.file(g).async("base64");card.append(im)}}}};
      doc.innerHTML="";const nv=document.createElement("div"),body=document.createElement("div"),nt=document.createElement("details"),sel=document.createElement("select"),pv=tbtn("‹ "+t("sprev")),nx=tbtn(t("snext")+" ›");
      nv.className="nv";nt.className="fm";sel.setAttribute("aria-label",t("slide"));sl.forEach((_,i)=>sel.add(new Option(t("slide")+" "+(i+1)+" / "+sl.length,i)));nv.append(pv,sel,nx);doc.append(nv,body,nt);
      const go=async i=>{i=Math.max(0,Math.min(sl.length-1,i));sel.value=i;body.innerHTML="";nt.hidden=true;nt.open=false;const card=document.createElement("div");card.className="sl";
        try{const rl=await rels(sl[i]);await walk((await px(sl[i])).getElementsByTagNameNS("*","spTree")[0],card,rl);if(st.cur!==me)return;body.append(card);
          const nf=Object.values(rl).find(g=>/notesSlides\//.test(g));
          if(nf&&z.file(nf)){const ns=ptxt(await px(nf)).filter(s=>!/^\d+$/.test(s.trim()));if(ns.length){nt.innerHTML="<summary></summary><div></div>";nt.firstChild.textContent=t("notes");nt.lastChild.textContent=ns.join("\n");nt.hidden=false}}
        }catch(e){body.append(card)}};
      pv.onclick=()=>go(+sel.value-1);nx.onclick=()=>go(+sel.value+1);sel.onchange=()=>go(+sel.value);go(0);return}
  }catch(e){if(st.cur===me)say(t("openErr"))}
}
