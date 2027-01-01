import {$} from "./utils.js";
import {t} from "./i18n.js";
let onShClose=null;
export const mkBtn=(label,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.onclick=fn;return b};
export function openSheet(title,build,onClose){$("shT").textContent=title;const b=$("shB");b.innerHTML="";b.className="";onShClose=onClose||null;build(b);$("sheet").hidden=false}
export function closeSheet(){if($("sheet").hidden)return;$("sheet").hidden=true;$("sheet").classList.remove("center");const f=onShClose;onShClose=null;if(f)f()}
// Two-button confirm. Resolves true only when the confirm button is used.
export const ask=(title,msg,okLabel)=>new Promise(res=>{
  let done=false;
  openSheet(title,b=>{const p=document.createElement("p");p.className="shmsg";p.textContent=msg;const row=document.createElement("div");row.className="shbtns";
    row.append(mkBtn(t("cancel"),"btn tonal",closeSheet),mkBtn(okLabel,"btn filled",()=>{done=true;closeSheet();res(true)}));b.append(p,row)},()=>{if(!done)res(false)});
});
// Three choices. Resolves "a", "b" or "c" (c also when dismissed).
export const ask3=(title,msg,labels)=>new Promise(res=>{
  let done=false;const pick=v=>()=>{done=true;closeSheet();res(v)};
  openSheet(title,b=>{const p=document.createElement("p");p.className="shmsg";p.textContent=msg;b.append(p,
    mkBtn(labels[0],"btn filled",pick("a")),mkBtn(labels[1],"btn tonal",pick("b")),mkBtn(labels[2],"btn tonal",pick("c")))},()=>{if(!done)res("c")});
});
