// Text commands shared by both editor back-ends. `ed` offers getText(), sel(), replace(from,to,insert,selFrom,selTo).
const bounds=(t,from,to)=>{const s=t.lastIndexOf("\n",from-1)+1;let e=t.indexOf("\n",to);if(e<0)e=t.length;return[s,e]};

export function wrap(ed,b,a=b,ph=""){
  const t=ed.getText(),{from,to}=ed.sel(),sel=t.slice(from,to);
  if(from>=b.length&&t.slice(from-b.length,from)===b&&t.slice(to,to+a.length)===a){ed.replace(from-b.length,to+a.length,sel,from-b.length,to-b.length);return}
  const inner=sel||ph;ed.replace(from,to,b+inner+a,from+b.length,from+b.length+inner.length);
}
const KINDS={
  bullet:{re:/^[-*+] (?!\[[ xX]\] )/,mk:()=>"- "},
  number:{re:/^\d+\. /,mk:i=>(i+1)+". "},
  task:{re:/^[-*+] \[[ xX]\] /,mk:()=>"- [ ] "},
  quote:{re:/^> ?/,mk:()=>"> "}
};
const ANY_LIST=/^(?:[-*+] \[[ xX]\] |[-*+] |\d+\. )/;
export function list(ed,kind){
  const t=ed.getText(),{from,to}=ed.sel(),[s,e]=bounds(t,from,to),K=KINDS[kind];
  const lines=t.slice(s,e).split("\n"),body=lines.filter(l=>l.trim());
  const all=body.length>0&&body.every(l=>K.re.test(l.replace(/^\s*/,"")));
  let n=0;
  const out=lines.map(l=>{
    if(!l.trim())return l;
    const ind=l.match(/^\s*/)[0],rest=l.slice(ind.length);
    if(all)return ind+rest.replace(K.re,"");
    return ind+K.mk(n++)+(kind==="quote"?rest:rest.replace(ANY_LIST,""));
  });
  const ins=out.join("\n");ed.replace(s,e,ins,s,s+ins.length);
}
export function heading(ed){
  const t=ed.getText(),{from}=ed.sel(),[s,e]=bounds(t,from,from),line=t.slice(s,e),m=/^(#{1,6}) /.exec(line);
  let nl;
  if(!m)nl="# "+line;else if(m[1].length<4)nl="#".repeat(m[1].length+1)+" "+line.slice(m[0].length);else nl=line.slice(m[0].length);
  ed.replace(s,e,nl,s+nl.length);
}
export function link(ed){
  const t=ed.getText(),{from,to}=ed.sel(),sel=t.slice(from,to);
  if(/^https?:\/\/\S+$/.test(sel)){ed.replace(from,to,"[]("+sel+")",from+1,from+1);return}
  const label=sel||"text",u=from+label.length+3;
  ed.replace(from,to,"["+label+"](url)",u,u+3);
}
export function code(ed){
  const t=ed.getText(),{from,to}=ed.sel(),sel=t.slice(from,to);
  if(sel.includes("\n")){ed.replace(from,to,"```\n"+sel+"\n```",from+4,from+4+sel.length);return}
  wrap(ed,"`","`","code");
}
function block(ed,text){
  const t=ed.getText(),{to}=ed.sel(),[s,e]=bounds(t,to,to),empty=!t.slice(s,e).trim();
  const ins=(empty?"":"\n\n")+text+"\n",at=empty?s:e;
  ed.replace(at,empty?e:at,ins,at+ins.length);
}
export const table=ed=>block(ed,"| Column 1 | Column 2 |\n| --- | --- |\n|  |  |");
export const rule=ed=>block(ed,"---");
export function indent(ed,dir){
  const t=ed.getText(),{from,to}=ed.sel(),[s,e]=bounds(t,from,to);
  const out=t.slice(s,e).split("\n").map(l=>dir>0?"  "+l:l.replace(/^ {1,2}/,"")).join("\n");
  ed.replace(s,e,out,s,s+out.length);
}
export function outlineFromText(t){
  const out=[];let fence=false,pos=0;
  for(const l of t.split("\n")){
    if(/^\s*(```|~~~)/.test(l))fence=!fence;
    else if(!fence){const m=/^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(l);if(m)out.push({level:m[1].length,text:m[2].replace(/[*_`]/g,""),pos})}
    pos+=l.length+1;
  }
  return out;
}
