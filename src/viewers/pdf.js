import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.js?url";
import {st} from "../state.js";
import {$} from "../utils.js";
import {t} from "../i18n.js";
pdfjsLib.GlobalWorkerOptions.workerSrc=workerUrl;
let scale=1,fitScale=1,W=600,H=800,obs=null,gen=0;
export function closePdf(){if(obs)obs.disconnect();obs=null;st.pdf=null;gen++}
export async function renderPdf(doc){
  doc.className="md wide pdfv";
  const me=st.cur,say=m=>{doc.innerHTML="";const p=document.createElement("p");p.className="empty";p.textContent=m;doc.append(p)};say(t("load"));
  let pdf,pg1;
  try{pdf=await pdfjsLib.getDocument({data:new Uint8Array(me.buf.slice(0))}).promise;pg1=await pdf.getPage(1)}
  catch(e){if(st.cur===me)say(e&&e.name==="PasswordException"?t("pdfPw"):t("pdfErr"));return}
  if(st.cur!==me)return;
  const vp=pg1.getViewport({scale:1});W=vp.width;H=vp.height;
  const avail=Math.max(240,Math.min(innerWidth,1100)-16);
  fitScale=Math.min(2,avail/W);
  scale=fitScale;
  doc.innerHTML="";
  for(let i=1;i<=pdf.numPages;i++){
    const d=document.createElement("div");d.className="pg";d.dataset.n=i;
    d.style.width=(W*scale).toFixed(1)+"px";d.style.height=(H*scale).toFixed(1)+"px";
    doc.append(d);
  }
  st.pdf=pdf;$("pgn").max=pdf.numPages;$("pgn").value=1;
  doc.scrollLeft=0;
  layout(false);
}
function layout(keepCanvas=true){
  if(!st.pdf)return;
  gen++;
  if(obs)obs.disconnect();
  obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)drawPage(e.target)}),{rootMargin:"600px 0px"});
  const nw=(W*scale).toFixed(1)+"px",nh=(H*scale).toFixed(1)+"px";
  $("doc").querySelectorAll(".pg").forEach(d=>{
    d.style.width=nw;d.style.height=nh;
    const c=d.querySelector("canvas");
    if(keepCanvas&&c){c.style.width="100%";c.style.height="100%"}
    else d.innerHTML="";
    d.dataset.done="";
    obs.observe(d);
  });
  $("pgt").textContent="/ "+st.pdf.numPages;
}
async function drawPage(d){
  if(d.dataset.done)return;d.dataset.done="1";
  const pdf=st.pdf,sc=scale,myGen=gen,dpr=Math.min(2,devicePixelRatio||1);
  try{
    const pg=await pdf.getPage(+d.dataset.n),vp=pg.getViewport({scale:sc*dpr}),c=document.createElement("canvas");
    c.width=vp.width;c.height=vp.height;c.style.width="100%";c.style.height="100%";
    await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
    if(pdf!==st.pdf||myGen!==gen)return;
    d.style.width=(vp.width/dpr).toFixed(1)+"px";
    d.style.height=(vp.height/dpr).toFixed(1)+"px";
    d.innerHTML="";d.append(c);
  }catch(e){if(myGen===gen)d.dataset.done=""}
}
export function zoomPdf(f,noScroll,sx,sy,ex,ey){
  if(!st.pdf)return;
  const doc=$("doc");
  const startX=typeof sx==="number"?sx:innerWidth/2;
  const startY=typeof sy==="number"?sy:innerHeight*0.4;
  const endX=typeof ex==="number"?ex:startX;
  const endY=typeof ey==="number"?ey:startY;

  // Find the exact page (.pg) under the user's fingers BEFORE layout change
  const pages=[...doc.querySelectorAll(".pg")];
  let anchor=null,bestDist=Infinity;
  for(const pg of pages){
    const pr=pg.getBoundingClientRect();
    if(startY>=pr.top&&startY<=pr.bottom){anchor=pg;break}
    const dist=Math.min(Math.abs(startY-pr.top),Math.abs(startY-pr.bottom));
    if(dist<bestDist){bestDist=dist;anchor=pg}
  }
  let pgFx=0.5,pgFy=0.5;
  if(anchor){
    const pr=anchor.getBoundingClientRect();
    pgFx=(startX-pr.left)/Math.max(1,pr.width);
    pgFy=(startY-pr.top)/Math.max(1,pr.height);
  }

  const oldScale=scale;
  const minS=Math.max(.35,fitScale*.6),maxS=Math.max(4,fitScale*4);
  scale=Math.max(minS,Math.min(maxS,scale*f));
  if(Math.abs(scale-oldScale)<0.005)return;

  layout(true);
  if(!noScroll&&anchor){
    // Force reflow via getBoundingClientRect, then lock exact focal point under (endX, endY)
    const nr=anchor.getBoundingClientRect();
    const dx=(nr.left+pgFx*nr.width)-endX;
    const dy=(nr.top+pgFy*nr.height)-endY;
    if(Math.abs(dy)>0.5)window.scrollBy(0,dy);
    if(doc.scrollWidth>doc.clientWidth){
      const maxX=doc.scrollWidth-doc.clientWidth;
      doc.scrollLeft=Math.max(0,Math.min(maxX,doc.scrollLeft+dx));
    }else{
      doc.scrollLeft=0;
    }
  }
}
export function pgSpy(){for(const p of $("doc").querySelectorAll(".pg")){if(p.getBoundingClientRect().bottom>150){$("pgn").value=p.dataset.n;break}}}
export const jump=n=>{const p=$("doc").querySelectorAll(".pg")[n-1];if(p)p.scrollIntoView({block:"start"})};
export async function pdfSearch(q){
  st.hits=[];st.hi=0;const pdf=st.pdf;if(!pdf)return;$("cnt").textContent="…";
  if(q){
    if(!pdf.txt){pdf.txt=[];for(let i=1;i<=pdf.numPages;i++){const c=await(await pdf.getPage(i)).getTextContent();pdf.txt.push(c.items.map(x=>x.str).join(" ").toLowerCase())}}
    const lq=q.toLowerCase();pdf.txt.forEach((s,i)=>{if(s.includes(lq))st.hits.push(i+1)});
  }
  pdfHit();
}
export function pdfHit(){$("cnt").textContent=st.hits.length?(st.hi+1)+"/"+st.hits.length:"0";if(st.hits.length)jump(st.hits[st.hi])}
