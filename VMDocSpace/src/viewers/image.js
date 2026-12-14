import {st} from "../state.js";
import {extOf} from "../utils.js";
let z=1,img=null;
export function renderImage(doc){
  doc.className="md wide";const ext=extOf(st.cur.name);
  const mt={svg:"image/svg+xml",jpg:"image/jpeg",jpeg:"image/jpeg"}[ext]||"image/"+ext,u=new Uint8Array(st.cur.buf);let s="";
  for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
  z=1;const w=document.createElement("div");w.className="imgw";img=document.createElement("img");img.alt=st.cur.name;img.style.width="100%";img.src="data:"+mt+";base64,"+btoa(s);w.append(img);doc.append(w);
}
export function zoomImage(d){if(!img)return;z=Math.max(.25,Math.min(6,z*(d>0?1.25:.8)));img.style.width=z*100+"%"}
export const getImageZoom=()=>z;
export function setImageZoom(v){if(!img)return;z=Math.max(.25,Math.min(6,v));img.style.width=z*100+"%"}
