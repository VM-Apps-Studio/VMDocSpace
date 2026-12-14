import {S} from "./state.js";
import {$} from "./utils.js";
import {kind} from "./kinds.js";
import {zoomPdf} from "./viewers/pdf.js";
import {getImageZoom,setImageZoom} from "./viewers/image.js";
// Two-finger pinch zoom for every kind of file.
// Text files reflow (font size changes), tables and slides scale, images and PDF pages zoom.
const root=document.documentElement;
let tz=1;
export function resetTz(){tz=1;root.style.setProperty("--tz","1")}
const pct=v=>Math.max(70,Math.min(200,v));
export function initPinch({isEdit,commit}){
  const el=$("reader");let d0=0,k="",base=1,ratio=1;
  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const keyOf=()=>isEdit()?"ets":({md:"rfs",txt:"rfs",docx:"rfs",code:"cfs",json:"cfs"})[kind()]||kind();
  el.addEventListener("touchstart",e=>{
    if(e.touches.length!==2)return;
    d0=dist(e.touches);ratio=1;k=keyOf();
    base=k==="ets"||k==="rfs"||k==="cfs"?S[k]:k==="image"?getImageZoom():k==="pdf"?1:tz;
  },{passive:true});
  el.addEventListener("touchmove",e=>{
    if(e.touches.length!==2||!d0)return;
    if(e.cancelable)e.preventDefault();
    ratio=Math.max(.4,Math.min(4,dist(e.touches)/d0));
    if(k==="ets")root.style.setProperty("--efs",(16*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="rfs")root.style.setProperty("--fs",(18*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="cfs")root.style.setProperty("--cfs",(14*pct(base*ratio)/100).toFixed(1)+"px");
    else if(k==="image")setImageZoom(base*ratio);
    else if(k==="pdf"){const d=$("doc");d.style.transformOrigin="top center";d.style.transform="scale("+ratio+")"}
    else root.style.setProperty("--tz",String(Math.max(.5,Math.min(3,base*ratio))));
  },{passive:false});
  const end=()=>{
    if(!d0)return;d0=0;
    if(k==="ets"||k==="rfs"||k==="cfs")commit(k,Math.round(pct(base*ratio)/5)*5);
    else if(k==="pdf"){const d=$("doc");d.style.transform="";zoomPdf(ratio)}
    else if(k!=="image")tz=Math.max(.5,Math.min(3,base*ratio));
  };
  el.addEventListener("touchend",e=>{if(e.touches.length<2)end()},{passive:true});
  el.addEventListener("touchcancel",end,{passive:true});
}
