import {createSimple} from "./editor-simple.js";
// Opens the main editor (CodeMirror). If it cannot load, or "simple editor" is on, a plain text box is used.
export async function createEditor(parent,opts){
  if(!opts.simple){
    try{const m=await import("./editor-cm.js");return await m.createCm(parent,opts)}
    catch(e){console.warn("CodeMirror unavailable, using the simple editor",e)}
  }
  return createSimple(parent,opts);
}
