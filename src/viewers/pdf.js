import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.js?url";
import {st} from "../state.js";
import {$} from "../utils.js";
import {t} from "../i18n.js";
pdfjsLib.GlobalWorkerOptions.workerSrc=workerUrl;
let scale=1,W=600,H=800,obs=null;
export function closePdf(){if(obs)obs.disconnect();obs=null;st.pdf=null}
export async function renderPdf(doc){
  doc.className="md wide pdfv";
  const me=st.cur,say=m=>{doc.innerHTML="";const p=document.createElement("p");p.className="empty";p.textContent=m;doc.append(p)};say(t("load"));
  let pdf,pg1;
  try{pdf=await pdfjsLib.getDocument({data:new Uint8Array(me.buf.slice(0))}).promise;pg1=await pdf.getPage(1)}
  catch(e){if(st.cur===me)say(e&&e.name==="PasswordException"?t("pdfPw"):t("pdfErr"));return}
  if(st.cur!==me)return;
  const vp=pg1.getViewport({scale:1});W=vp.width;H=vp.height;scale=Math.min(2,(Math.min(innerWidth,1100)-20)/W);
  doc.innerHTML="";for(let i=1;i<=pdf.numPages;i++){const d=document.createElement("div");d.className="pg";d.dataset.n=i;doc.append(d)}
  st.pdf=pdf;$("pgn").max=pdf.numPages;$("pgn").value=1;layout();
}
function layout(){
  if(!st.pdf)return;if(obs)obs.disconnect();
  obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)drawPage(e.target)}),{rootMargin:"700px 0px"});
  $("doc").querySelectorAll(".pg").forEach(d=>{d.innerHTML="";d.dataset.done="";d.style.width=W*scale+"px";d.style.height=H*scale+"px";obs.observe(d)});
  $("pgt").textContent="/ "+st.pdf.numPages;
}
async function drawPage(d){
  if(d.dataset.done)return;d.dataset.done="1";const pdf=st.pdf,sc=scale,dpr=Math.min(2,devicePixelRatio||1);
  try{
    const pg=await pdf.getPage(+d.dataset.n),vp=pg.getViewport({scale:sc*dpr}),c=document.createElement("canvas");
    c.width=vp.width;c.height=vp.height;c.style.width=vp.width/dpr+"px";c.style.height=vp.height/dpr+"px";
    await pg.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
    if(pdf!==st.pdf||sc!==scale)return;d.style.width=c.style.width;d.style.height=c.style.height;d.append(c);
  }catch(e){d.dataset.done=""}
}
export function zoomPdf(f,noScroll){if(!st.pdf)return;const y=scrollY,o=scale;scale=Math.max(.4,Math.min(4,scale*f));layout();if(!noScroll)scrollTo(0,y*scale/o)}
export function pgSpy(){for(const p of $("doc").querySelectorAll(".pg")){if(p.getBoundingClientRect().bottom>150){$("pgn").value=p.dataset.n;break}}}
export const jump=n=>{const p=$("doc").querySelectorAll(".pg")[n-1];if(p)p.scrollIntoView()};
export async function pdfSearch(q){
  st.hits=[];st.hi=0;const pdf=st.pdf;if(!pdf)return;$("cnt").textContent="…";
  if(q){
    if(!pdf.txt){pdf.txt=[];for(let i=1;i<=pdf.numPages;i++){const c=await(await pdf.getPage(i)).getTextContent();pdf.txt.push(c.items.map(x=>x.str).join(" ").toLowerCase())}}
    const lq=q.toLowerCase();pdf.txt.forEach((s,i)=>{if(s.includes(lq))st.hits.push(i+1)});
  }
  pdfHit();
}
export function pdfHit(){$("cnt").textContent=st.hits.length?(st.hi+1)+"/"+st.hits.length:"0";if(st.hits.length)jump(st.hits[st.hi])}
