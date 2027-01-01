import {S} from "./state.js";
import {$} from "./utils.js";
import {kind} from "./kinds.js";
import {zoomPdf} from "./viewers/pdf.js";
import {getImageZoom,setImageZoom} from "./viewers/image.js";

// Two-phase GPU-composited pinch zoom:
// 1) During touchmove: pure GPU translate3d + scale inside rAF (0 layout reflow, 0 scroll fighting -> silky 60/120fps).
// 2) On touchend: clear transform and commit final zoom once while preserving exact focal anchor.
const root=document.documentElement;
let tz=1;
export function resetTz(){tz=1;root.style.setProperty("--tz","1")}
const pct=v=>Math.max(70,Math.min(200,v));
const BLOCK="p,li,h1,h2,h3,h4,h5,h6,pre,td,th,blockquote,.pg,.wb,.sl,.st,img";

export function initPinch({isEdit,commit}){
  const el=$("reader");
  let active=false,d0=0,k="",base=1,ratio=1,raf=0;
  let sx=0,sy=0,cx=0,cy=0,ox=0,oy=0,target=null;
  let a=null,fx=0,fy=0,hs=null;

  const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const mid=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2];
  const keyOf=()=>isEdit()?"ets":({md:"rfs",txt:"rfs",docx:"rfs",code:"cfs",json:"cfs"})[kind()]||kind();

  const applyFrame=()=>{
    raf=0;
    if(!active||!target)return;
    const tx=cx-sx,ty=cy-sy;
    target.style.transform=`translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${ratio.toFixed(4)})`;
  };

  const keep=()=>{
    if(!a||!a.isConnected)return;
    const r=a.getBoundingClientRect();
    const dy=r.top+fy*r.height-cy;
    const dx=r.left+fx*r.width-cx;
    if(Math.abs(dy)>0.5)window.scrollBy(0,dy);
    if(Math.abs(dx)>0.5){if(hs)hs.scrollLeft+=dx;else window.scrollBy(dx,0)}
  };

  el.addEventListener("touchstart",e=>{
    if(e.touches.length!==2)return;
    const t=e.touches;
    d0=dist(t);
    if(d0<12)return;
    active=true;ratio=1;k=keyOf();
    [sx,sy]=mid(t);cx=sx;cy=sy;
    base=k==="ets"||k==="rfs"||k==="cfs"?S[k]:k==="image"?getImageZoom():k==="pdf"?1:tz;
    target=isEdit()?$("editor"):$("doc");
    const tr=target.getBoundingClientRect();
    ox=target.scrollLeft+(sx-tr.left);
    oy=sy-tr.top;
    target.style.willChange="transform";
    target.style.transformOrigin=`${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    target.style.backfaceVisibility="hidden";
    a=null;hs=null;
    const hit=document.elementFromPoint(sx,sy);
    if(hit&&k!=="ets"&&($("doc").contains(hit)||$("editor").contains(hit))){
      a=hit.closest(BLOCK)||hit;
      const r=a.getBoundingClientRect();
      fx=(sx-r.left)/Math.max(1,r.width);
      fy=(sy-r.top)/Math.max(1,r.height);
      for(let n=a.parentElement;n&&n!==document.body;n=n.parentElement){
        const o=getComputedStyle(n).overflowX;
        if((o==="auto"||o==="scroll")&&n.scrollWidth>n.clientWidth+1){hs=n;break}
      }
    }
  },{passive:true});

  el.addEventListener("touchmove",e=>{
    if(!active||e.touches.length!==2)return;
    if(e.cancelable)e.preventDefault();
    const t=e.touches;
    [cx,cy]=mid(t);
    const raw=dist(t)/d0;
    const minR=k==="ets"||k==="rfs"||k==="cfs"?70/base:0.4;
    const maxR=k==="ets"||k==="rfs"||k==="cfs"?200/base:4;
    ratio=Math.max(minR,Math.min(maxR,raw));
    if(!raf)raf=requestAnimationFrame(applyFrame);
  },{passive:false});

  const end=()=>{
    if(!active)return;
    active=false;
    if(raf){cancelAnimationFrame(raf);raf=0}
    const finalTarget=target,finalRatio=ratio,finalK=k,finalBase=base,fx0=sx,fy0=sy,ex0=cx,ey0=cy;
    if(finalTarget){
      finalTarget.style.transform="";
      finalTarget.style.transformOrigin="";
      finalTarget.style.willChange="";
      finalTarget.style.backfaceVisibility="";
    }
    if(Math.abs(finalRatio-1)<0.015&&Math.abs(cx-sx)<4&&Math.abs(cy-sy)<4)return;
    if(finalK==="ets"||finalK==="rfs"||finalK==="cfs"){
      commit(finalK,Math.round(pct(finalBase*finalRatio)/5)*5);
      keep();
    }else if(finalK==="pdf"){
      zoomPdf(finalRatio,false,fx0,fy0,ex0,ey0);
    }else if(finalK==="image"){
      setImageZoom(finalBase*finalRatio);
      keep();
    }else{
      tz=Math.max(0.5,Math.min(3,finalBase*finalRatio));
      root.style.setProperty("--tz",String(tz));
      keep();
    }
  };

  el.addEventListener("touchend",e=>{if(e.touches.length<2)end()},{passive:true});
  el.addEventListener("touchcancel",end,{passive:true});
}
