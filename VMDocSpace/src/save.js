import {isNative,createFile,writeText} from "./native.js";
const MIME={md:"text/markdown",markdown:"text/markdown",txt:"text/plain",json:"application/json",csv:"text/csv",tsv:"text/tab-separated-values",html:"text/html"};
export const mimeFor=n=>MIME[(n.split(".").pop()||"").toLowerCase()]||"text/plain";
export function download(name,data,mime){
  const b=new Blob([data],{type:mime||"application/octet-stream"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
// Saves rec.text. Returns {ok,mode,uri?,name?}. mode: "inplace" | "copy" | "download".
export async function saveText(rec,{asCopy=false}={}){
  if(!isNative()){download(rec.name,rec.buf?rec.buf:rec.text,mimeFor(rec.name));return{ok:true,mode:"download"}}
  if(rec.uri&&!asCopy){try{await writeText(rec.uri,rec.text);return{ok:true,mode:"inplace"}}catch(e){/* fall through: ask where to save */}}
  try{const f=await createFile(rec.name,mimeFor(rec.name));await writeText(f.uri,rec.text);return{ok:true,mode:"copy",uri:f.uri,name:f.name}}
  catch(e){return{ok:false}}
}
