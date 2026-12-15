// Simple text editing for Word, Excel and PowerPoint files.
// Only the text that was changed is rewritten inside the file; everything else stays byte for byte.
import JSZip from "jszip";
import * as XLSX from "xlsx";
import {t} from "../i18n.js";
import {ic} from "../utils.js";

const W="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const A="http://schemas.openxmlformats.org/drawingml/2006/main";
const XMLNS="http://www.w3.org/XML/1998/namespace";
const parse=s=>new DOMParser().parseFromString(s,"application/xml");
const ser=d=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+new XMLSerializer().serializeToString(d).replace(/^<\?xml[^>]*\?>\s*/,"");
const kids=(n,names)=>[...n.childNodes].filter(c=>names.includes(c.localName));
const el=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const grow=ta=>{ta.style.height="auto";ta.style.height=ta.scrollHeight+"px"};

/* ---------- Word ---------- */
const WTXT=["t","tab","br","cr"];
export function docxParaText(p){
  let s="";for(const n of p.getElementsByTagNameNS("*","*")){if(n.localName==="t")s+=n.textContent;else if(n.localName==="tab")s+="\t";else if(n.localName==="br"||n.localName==="cr")s+="\n"}
  return s;
}
export function setDocxParaText(xml,p,text){
  const holders=[...p.getElementsByTagNameNS(W,"r")].filter(r=>kids(r,WTXT).length);
  let run=holders[0];
  if(!run){run=xml.createElementNS(W,"w:r");p.appendChild(run)}
  kids(run,WTXT).forEach(c=>run.removeChild(c));
  holders.slice(1).forEach(r=>{kids(r,WTXT).forEach(c=>r.removeChild(c));if([...r.childNodes].every(c=>c.localName==="rPr"))r.parentNode.removeChild(r)});
  text.split("\n").forEach((line,i)=>{
    if(i)run.appendChild(xml.createElementNS(W,"w:br"));
    const tt=xml.createElementNS(W,"w:t");tt.setAttributeNS(XMLNS,"xml:space","preserve");tt.textContent=line;run.appendChild(tt);
  });
}
const complex=p=>["drawing","pict","object","txbxContent"].some(n=>p.getElementsByTagNameNS(W,n).length)||(()=>{for(let a=p.parentNode;a;a=a.parentNode)if(a.localName==="txbxContent")return true;return false})();

const wval=(n)=>n&&n.getAttributeNS(W,"val");
function runCss(r){
  const pr=kids(r,["rPr"])[0],css=[];
  const on=n=>{const e=pr&&kids(pr,[n])[0];if(!e)return false;const v=wval(e);return !(v==="0"||v==="false"||v==="none")};
  if(on("b"))css.push("font-weight:700");if(on("i"))css.push("font-style:italic");
  const deco=[on("u")&&"underline",on("strike")&&"line-through"].filter(Boolean).join(" ");if(deco)css.push("text-decoration:"+deco);
  const cv=pr&&wval(kids(pr,["color"])[0]);
  if(cv&&/^[0-9a-fA-F]{6}$/.test(cv)&&!["000000","ffffff"].includes(cv.toLowerCase()))css.push("color:#"+cv);
  return css.join(";");
}
const runText=r=>kids(r,WTXT).map(c=>c.localName==="t"?c.textContent:c.localName==="tab"?"\t":"\n").join("");

async function docxUI(box,z,onChange){
  const path="word/document.xml",xml=parse(await z.file(path).async("string"));
  box.append(el("div","oenote",t("oeNoteW")));
  const doc=el("div","wdoc");box.append(doc);
  const items=[];let cur=null;
  const body=xml.getElementsByTagNameNS(W,"body")[0];
  function block(p){
    const b=el("div","wb"),ppr=kids(p,["pPr"])[0],sv=ppr?wval(kids(ppr,["pStyle"])[0])||"":"";
    const hm=/^heading\s*(\d)/i.exec(sv);
    if(/^title$/i.test(sv))b.classList.add("wt");else if(hm)b.classList.add("wh"+hm[1]);
    const jc=ppr&&wval(kids(ppr,["jc"])[0]);if(jc==="center"||jc==="right")b.style.textAlign=jc;
    if(ppr&&kids(ppr,["numPr"]).length)b.classList.add("wli");
    for(const r of p.getElementsByTagNameNS(W,"r")){
      const tx=runText(r);if(!tx)continue;
      const sp=el("span");sp.textContent=tx;const css=runCss(r);if(css)sp.style.cssText=css;b.append(sp);
    }
    return b;
  }
  function addItem(p,b,isNew){
    const it={p,orig:isNew?null:docxParaText(p),el:b,deleted:false,isNew:!!isNew};b._it=it;items.push(it);
    b.contentEditable="plaintext-only";if(b.contentEditable!=="plaintext-only")b.contentEditable="true";
    b.addEventListener("input",onChange);return it;
  }
  function walk(parent,out){
    for(const n of [...parent.childNodes]){
      if(n.nodeType!==1)continue;
      if(n.localName==="p"){
        const b=block(n);
        if(complex(n)){b.classList.add("wx");b.contentEditable="false"}else addItem(n,b);
        out.append(b);
      }else if(n.localName==="tbl"){
        const tb=el("table","wtbl");
        for(const tr of kids(n,["tr"])){
          const row=el("tr");
          for(const tc of kids(tr,["tc"])){
            const td=el("td"),gs=kids(kids(tc,["tcPr"])[0]||tc,["gridSpan"])[0];
            if(gs&&+wval(gs)>1)td.colSpan=+wval(gs);
            walk(tc,td);row.append(td);
          }
          tb.append(row);
        }
        const w=el("div","tw");w.append(tb);out.append(w);
      }else if(n.localName==="sdt"){const c=kids(n,["sdtContent"])[0];if(c)walk(c,out)}
    }
  }
  if(body)walk(body,doc);
  doc.addEventListener("focusin",e=>{const b=e.target.closest&&e.target.closest(".wb");if(b&&b._it)cur=b._it});
  function addBelow(){
    const ref=cur&&!cur.deleted?cur:items.filter(i=>!i.deleted).pop();if(!ref)return;
    const np=xml.createElementNS(W,"w:p"),ppr=kids(ref.p,["pPr"])[0];
    if(ppr){const c=ppr.cloneNode(true);kids(c,["sectPr"]).forEach(x=>c.removeChild(x));np.appendChild(c)}
    ref.p.parentNode.insertBefore(np,ref.p.nextSibling);
    const b=el("div","wb");b.className=ref.el.className;b.style.textAlign=ref.el.style.textAlign;
    ref.el.after(b);const it=addItem(np,b,true);cur=it;b.focus();onChange();
  }
  function delCur(){if(!cur)return;cur.deleted=true;cur.el.style.display="none";cur=null;onChange()}
  return {
    tools:[{icon:"plus",text:t("oeAddS"),label:t("oeAdd"),fn0:addBelow},{icon:"trash",text:t("oeDelS"),label:t("oeDel"),fn0:delCur}],
    apply(){
      for(const it of items){
        const tx=it.el.textContent;
        if(it.deleted){
          const par=it.p.parentNode,onlyInCell=par&&par.localName==="tc"&&kids(par,["p"]).length===1,sect=kids(it.p,["pPr"]).some(x=>x.getElementsByTagNameNS(W,"sectPr").length);
          if(it.isNew||(!onlyInCell&&!sect))it.p.parentNode.removeChild(it.p);else setDocxParaText(xml,it.p,"");
        }else if(it.isNew){if(tx!=="")setDocxParaText(xml,it.p,tx);else it.p.parentNode.removeChild(it.p)}
        else if(tx!==it.orig)setDocxParaText(xml,it.p,tx);
      }
      z.file(path,ser(xml));
    }
  };
}

/* ---------- Excel ---------- */
export function setXlsxCell(doc,ref,val){
  const NS=doc.documentElement.namespaceURI,{r:rr,c:cc}=XLSX.utils.decode_cell(ref);
  const sd=doc.getElementsByTagNameNS(NS,"sheetData")[0];
  let row=kids(sd,["row"]).find(n=>+n.getAttribute("r")===rr+1);
  if(!row){row=doc.createElementNS(NS,"row");row.setAttribute("r",String(rr+1));sd.insertBefore(row,kids(sd,["row"]).find(n=>+n.getAttribute("r")>rr+1)||null)}
  row.removeAttribute("spans");
  let c=kids(row,["c"]).find(n=>n.getAttribute("r")===ref);
  if(!c){c=doc.createElementNS(NS,"c");c.setAttribute("r",ref);row.insertBefore(c,kids(row,["c"]).find(n=>XLSX.utils.decode_cell(n.getAttribute("r")).c>cc)||null)}
  [...c.childNodes].forEach(n=>c.removeChild(n));c.removeAttribute("t");
  const v=val.trim();
  if(v==="")return;
  if(/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(v)){const e=doc.createElementNS(NS,"v");e.textContent=v;c.appendChild(e)}
  else{c.setAttribute("t","inlineStr");const is=doc.createElementNS(NS,"is"),tt=doc.createElementNS(NS,"t");tt.setAttributeNS(XMLNS,"xml:space","preserve");tt.textContent=val;is.appendChild(tt);c.appendChild(is)}
}
async function xlsxUI(box,z,rec,onChange){
  const wb=XLSX.read(rec.buf.slice(0),{type:"array"});
  const wbx=parse(await z.file("xl/workbook.xml").async("string")),relDoc=parse(await z.file("xl/_rels/workbook.xml.rels").async("string"));
  const rel={};[...relDoc.getElementsByTagName("Relationship")].forEach(r=>{rel[r.getAttribute("Id")]=r.getAttribute("Target")});
  const sheets=[...wbx.getElementsByTagNameNS("*","sheet")].map(s=>{
    let tg=rel[s.getAttribute("r:id")]||"";tg=tg.replace(/^\//,"");if(!tg.startsWith("xl/"))tg="xl/"+tg;return{name:s.getAttribute("name"),file:tg};
  });
  const edits=sheets.map(()=>({}));
  box.append(el("div","oenote",t("oeNoteX")));
  const bar=el("div","vt"),grid=el("div");box.append(bar,grid);
  const bts=sheets.map((s,i)=>{const b=el("button","sec tg",s.name);b.type="button";b.style.margin="0";b.onclick=()=>show(i);bar.append(b);return b});
  function show(i){
    bts.forEach((b,j)=>b.className=(j===i?"pri":"sec")+" tg");grid.innerHTML="";
    const ws=wb.Sheets[wb.SheetNames[i]];if(!ws)return;
    const rng=XLSX.utils.decode_range(ws["!ref"]||"A1:A1");
    const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:""});
    const cols=Math.min(60,Math.max(rng.e.c-rng.s.c+1,1)),nr=Math.min(rows.length+3,500);
    const w=el("div","tw big"),tb=el("table"),hd=el("thead"),hr=el("tr"),bd=el("tbody");
    for(let c=0;c<cols;c++)hr.append(el("th","",XLSX.utils.encode_col(rng.s.c+c)));
    hd.append(hr);
    for(let r=0;r<nr;r++){
      const tr=el("tr");
      for(let c=0;c<cols;c++){
        const ref=XLSX.utils.encode_cell({r:rng.s.r+r,c:rng.s.c+c}),td=el("td");
        td.contentEditable="plaintext-only";if(td.contentEditable!=="plaintext-only")td.contentEditable="true";
        td.textContent=ref in edits[i]?edits[i][ref]:((rows[r]||[])[c]??"");
        td.oninput=()=>{edits[i][ref]=td.textContent;onChange()};tr.append(td);
      }
      bd.append(tr);
    }
    tb.append(hd,bd);w.append(tb);grid.append(w);
  }
  show(0);
  return {async apply(){
    let any=false;
    for(let i=0;i<sheets.length;i++){
      const keys=Object.keys(edits[i]);if(!keys.length)continue;any=true;
      const doc=parse(await z.file(sheets[i].file).async("string"));
      keys.forEach(k=>setXlsxCell(doc,k,edits[i][k]));z.file(sheets[i].file,ser(doc));
    }
    if(!any)return;
    // formulas are now stale: recalculate when opened, and drop the old calculation chain
    let wbs=await z.file("xl/workbook.xml").async("string");
    if(/<calcPr\b/.test(wbs))wbs=wbs.replace(/<calcPr\b([^>]*?)(\/?)>/,(m,a,s)=>"<calcPr"+a.replace(/\sfullCalcOnLoad="[^"]*"/,"")+' fullCalcOnLoad="1"'+s+">");
    else wbs=wbs.replace(/(<\/definedNames>|<\/sheets>)/,'$1<calcPr fullCalcOnLoad="1"/>');
    z.file("xl/workbook.xml",wbs);
    if(z.file("xl/calcChain.xml")){
      z.remove("xl/calcChain.xml");
      const ct=await z.file("[Content_Types].xml").async("string");z.file("[Content_Types].xml",ct.replace(/<Override[^>]*calcChain[^>]*\/>/,""));
      const rs=await z.file("xl/_rels/workbook.xml.rels").async("string");z.file("xl/_rels/workbook.xml.rels",rs.replace(/<Relationship[^>]*calcChain[^>]*\/>/,""));
    }
  }};
}

/* ---------- PowerPoint ---------- */
export function pptParaText(p){
  let s="";for(const n of p.childNodes){if(n.localName==="r"||n.localName==="fld")s+=kids(n,["t"]).map(x=>x.textContent).join("");else if(n.localName==="br")s+="\n"}return s;
}
export function setPptParaText(xml,p,text){
  const runs=kids(p,["r","fld"]);let run=runs[0];
  if(!run){run=xml.createElementNS(A,"a:r");p.insertBefore(run,kids(p,["endParaRPr"])[0]||null)}
  kids(run,["t"]).forEach(c=>run.removeChild(c));
  runs.slice(1).forEach(r=>r.parentNode.removeChild(r));kids(p,["br"]).forEach(b=>p.removeChild(b));
  const mk=s=>{const tt=xml.createElementNS(A,"a:t");tt.textContent=s;return tt};
  const lines=text.split("\n");run.appendChild(mk(lines[0]));let last=run;
  lines.slice(1).forEach(l=>{
    const br=xml.createElementNS(A,"a:br"),r2=xml.createElementNS(A,"a:r"),rp=kids(run,["rPr"])[0];
    last.parentNode.insertBefore(br,last.nextSibling);if(rp)r2.appendChild(rp.cloneNode(true));r2.appendChild(mk(l));br.parentNode.insertBefore(r2,br.nextSibling);last=r2;
  });
}
async function pptxUI(box,z,onChange){
  const files=Object.keys(z.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.replace(/\D/g,""))-parseInt(b.replace(/\D/g,"")));
  const docs=[],inputs=[];
  box.append(el("div","oenote",t("oeNoteP")));
  const nv=el("div","nv"),pv=el("button","sec tg","‹ "+t("sprev")),nx=el("button","sec tg",t("snext")+" ›"),sel=el("select"),body=el("div");
  pv.type=nx.type="button";files.forEach((_,i)=>sel.add(new Option(t("slide")+" "+(i+1)+" / "+files.length,i)));
  nv.append(pv,sel,nx);box.append(nv,body);
  async function show(i){
    i=Math.max(0,Math.min(files.length-1,i));sel.value=i;body.innerHTML="";
    if(!docs[i]){docs[i]=parse(await z.file(files[i]).async("string"));inputs[i]=[]}
    if(!inputs[i].length){
      for(const p of docs[i].getElementsByTagNameNS(A,"p")){const tx=pptParaText(p);if(tx.trim())inputs[i].push({p,orig:tx,val:tx})}
    }
    if(!inputs[i].length){body.append(el("p","empty",t("oeEmpty")));return}
    for(const it of inputs[i]){
      const row=el("div","ob"),ta=el("textarea");ta.value=it.val;ta.rows=1;row.append(ta);body.append(row);
      ta.oninput=()=>{it.val=ta.value;grow(ta);onChange()};requestAnimationFrame(()=>grow(ta));
    }
  }
  pv.onclick=()=>show(+sel.value-1);nx.onclick=()=>show(+sel.value+1);sel.onchange=()=>show(+sel.value);
  if(files.length)await show(0);
  return {apply(){
    docs.forEach((d,i)=>{if(!d)return;let ch=false;inputs[i].forEach(it=>{if(it.val!==it.orig){setPptParaText(d,it.p,it.val);ch=true}});if(ch)z.file(files[i],ser(d))});
  }};
}

export async function createOfficeEditor(host,rec,k,onChange){
  const z=await JSZip.loadAsync(rec.buf.slice(0));
  host.innerHTML="";const box=el("div","oe");host.append(box);
  const impl=k==="docx"?await docxUI(box,z,onChange):k==="xlsx"?await xlsxUI(box,z,rec,onChange):await pptxUI(box,z,onChange);
  return {tools:impl.tools,async getBytes(){await impl.apply();return z.generateAsync({type:"uint8array",compression:"DEFLATE"})},destroy(){host.innerHTML=""}};
}
