// Plain text-box editor: no colours, but the most dependable typing on every keyboard.
export function createSimple(parent,{text,onChange,wrap}){
  const ta=document.createElement("textarea");
  ta.className="ta";ta.value=text;ta.setAttribute("wrap",wrap?"soft":"off");ta.spellcheck=false;
  ta.setAttribute("autocapitalize","sentences");ta.setAttribute("aria-label","Editor");
  parent.append(ta);
  let hist=[{v:text,s:0,e:0}],hi=0,tm;
  const snap=()=>{const v=ta.value;if(hist[hi].v===v)return;hist.length=hi+1;hist.push({v,s:ta.selectionStart,e:ta.selectionEnd});if(hist.length>300)hist.shift();hi=hist.length-1};
  const apply=h=>{ta.value=h.v;ta.setSelectionRange(h.s,h.e);onChange()};
  ta.addEventListener("input",()=>{onChange();clearTimeout(tm);tm=setTimeout(snap,500)});
  function y(pos){
    const m=document.createElement("div"),cs=getComputedStyle(ta);
    m.style.cssText=`position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;box-sizing:border-box;width:${ta.clientWidth}px;font:${cs.font};padding:${cs.padding};line-height:${cs.lineHeight}`;
    m.textContent=ta.value.slice(0,pos);const s=document.createElement("span");s.textContent="|";m.append(s);document.body.append(m);const r=s.offsetTop;m.remove();return r;
  }
  return {
    kind:"simple",
    getText:()=>ta.value,
    setText(s){snap();ta.value=s;snap();onChange()},
    sel:()=>({from:ta.selectionStart,to:ta.selectionEnd}),
    replace(from,to,ins,a,b){
      snap();ta.setRangeText(ins,from,to,"end");
      const p=a===undefined?from+ins.length:a;ta.setSelectionRange(p,b===undefined?p:b);snap();onChange();ta.focus();
    },
    select(from,to,focus){if(focus)ta.focus();ta.setSelectionRange(from,to);ta.scrollTop=Math.max(0,y(from)-ta.clientHeight/3)},
    undo(){clearTimeout(tm);snap();if(hi>0){hi--;apply(hist[hi])}},
    redo(){if(hi<hist.length-1){hi++;apply(hist[hi])}},
    focus:()=>ta.focus(),destroy:()=>{clearTimeout(tm);ta.remove()},
    setWrap(b){ta.setAttribute("wrap",b?"soft":"off")},setLn(){}
  };
}
