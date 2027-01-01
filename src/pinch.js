import {S} from "./state.js";
import {$} from "./utils.js";
import {kind} from "./kinds.js";
import {zoomPdf} from "./viewers/pdf.js";
import {getImageZoom,setImageZoom} from "./viewers/image.js";
// Two-finger pinch zoom anchored tightly at the midpoint between the user's fingers for every file type.
const root=document.documentElement;
let tz=1;
export function resetTz(){tz=1;root.style.setProperty("--tz","1")}
const pct=v=>Math.max(70,Math.min(200,v));
const BLOCK="p,li,h1,h2,h3,h4,h5,h6,pre,td,th,blockquote,.pg,.wb,.sl,.st,img";
export function initPinch({isEdit,commit}){
  const el=$("reader");let d0=0,k="",base=1,ratio=1,a=null,fx=0,fy=0,cx=0,cy=0,ox=0,oy=0,hs=null;
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const keyOf=()=>isEdit()?"ets":({md:"rfs",txt:"rfs",docx:"rfs",code:"cfs",json:"cfs"})[kind()]||kind();
  const keep=()=>{
    if(!a||!a.isConnected)return;
    const r=a.getBoundingClientRect(),dy=r.top+fy*r.height-cy,dx=r.left+fx*r.width-cx;
    if(Math.abs(dy)>.5)window.scrollBy(0,dy);
    if(Math.abs(dx)>.5){if(hs)hs.scrollLeft+=dx;else window.scrollBy(dx,0)}
  };
  el.addEventListener("touchstart",e=>{
    if(e.touches.length!==2)return;
    const t=e.touches;d0=dist(t);ratio=1;k=keyOf();
    cx=(t[0].clientX+t[1].clientX)/2;cy=(t[0].clientY+t[1].clientY)/2;
    base=k==="ets"||k==="rfs"||k==="cfs"?S[k]:k==="image"?getImageZoom():k==="pdf"?1:tz;
    a=null;hs=null;
    const d=$("doc"),dr=d.getBoundingClientRect();
    ox=d.scrollLeft+(cx-dr.left);oy=cy-dr.top;
    const hit=document.elementFromPoint(cx,cy);
    if(hit&&k!=="ets"&&($("doc").contains(hit)||$("editor").contains(hit))){
      a=hit.closest(BLOCK)||hit;
      const r=a.getBoundingClientRect();fx=(cx-r.left)/Math.max(1,r.width);fy=(cy-r.top)/Math.max(1,r.height);
      for(let n=a.parentElement;n&&n!==document.body;n=n.parentElement){
        const o=getComputedStyle(n).overflowX;if((o==="auto"||o==="scroll")&&n.scrollWidth>n.clientWidth+1){hs=n;break}
      }
    }
  },{passive:true});
  el.addEventListener("touchmove",e=>{
    if(e.touches.length!==2||!d0)return;
    if(e.cancelable)e.preventDefault();
    ratio=Math.max(.4,Math.min(4,dist(e.touches)/d0));
    if(k==="ets")root.style.setProperty("--efs",(16*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="rfs")root.style.setProperty("--fs",(18*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="cfs")root.style.setProperty("--cfs",(14*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="image")setImageZoom(base*ratio);
    else if(k==="pdf"){const d=$("doc");d.style.transformOrigin=ox+"px "+oy+"px";d.style.transform="scale("+ratio+")"}
    else root.style.setProperty("--tz",String(Math.max(.5,Math.min(3,base*ratio))));
    if(k!=="pdf")keep();
  },{passive:false});
  const end=()=>{
    if(!d0)return;d0=0;
    if(k==="ets"||k==="rfs"||k==="cfs"){commit(k,Math.round(pct(base*ratio)/5)*5);keep()}
    else if(k==="pdf"){const d=$("doc");d.style.transform="";d.style.transformOrigin="";zoomPdf(ratio,false,cx,cy)}
    else if(k!=="image"){tz=Math.max(.5,Math.min(3,base*ratio));keep()}
  };
  el.addEventListener("touchend",e=>{if(e.touches.length<2)end()},{passive:true});
  el.addEventListener("touchcancel",end,{passive:true});
}
