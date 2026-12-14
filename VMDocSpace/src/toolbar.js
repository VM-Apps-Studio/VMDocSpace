import {$,esc,ic} from "./utils.js";
// Builds the top bar from a list of items. Every mode and file type supplies its own list.
export function renderBar(items){
  const bar=$("topbar");bar.innerHTML="";
  for(const it of items){
    if(it.hidden)continue;
    if(it.spacer){const s=document.createElement("span");s.className="sp";bar.append(s);continue}
    const b=document.createElement("button");b.type="button";b.className="ib"+(it.on?" on":"");b.id=it.id;b.setAttribute("aria-label",it.label);
    b.innerHTML=it.icon?ic(it.icon,it.fill):esc(it.text);b.onclick=it.fn;bar.append(b);
  }
}
