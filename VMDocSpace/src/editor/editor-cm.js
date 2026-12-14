import {EditorState,Compartment} from "@codemirror/state";
import {EditorView,keymap,lineNumbers,highlightActiveLine,drawSelection} from "@codemirror/view";
import {history,historyKeymap,defaultKeymap,undo,redo} from "@codemirror/commands";
import {markdown} from "@codemirror/lang-markdown";
import {syntaxHighlighting,HighlightStyle} from "@codemirror/language";
import {tags as g} from "@lezer/highlight";

const hl=HighlightStyle.define([
  {tag:g.heading1,color:"var(--f)",fontWeight:"700"},
  {tag:[g.heading2,g.heading3,g.heading4,g.heading5,g.heading6],color:"var(--f)",fontWeight:"600"},
  {tag:g.strong,fontWeight:"700"},{tag:g.emphasis,fontStyle:"italic"},
  {tag:g.link,color:"var(--acc)"},{tag:g.url,color:"var(--acc)"},
  {tag:g.monospace,color:"var(--s)"},{tag:g.quote,color:"var(--mute)"},
  {tag:g.processingInstruction,color:"var(--n)"},{tag:g.contentSeparator,color:"var(--mute)"}
]);
const theme=EditorView.theme({
  "&":{height:"100%",backgroundColor:"var(--bg)",color:"var(--ink)",fontSize:"var(--efs)"},
  "&.cm-focused":{outline:"none"},
  ".cm-scroller":{fontFamily:"var(--mo)",lineHeight:"1.65",overflow:"auto"},
  ".cm-content":{padding:"12px 0 40vh",caretColor:"var(--acc)"},
  ".cm-line":{padding:"0 14px"},
  ".cm-gutters":{backgroundColor:"var(--bg)",color:"var(--mute)",border:"none"},
  ".cm-activeLine":{backgroundColor:"var(--cb)"},
  ".cm-activeLineGutter":{backgroundColor:"var(--cb)"},
  ".cm-cursor":{borderLeftColor:"var(--acc)"},
  ".cm-selectionBackground":{backgroundColor:"var(--accc)"},
  "&.cm-focused .cm-selectionBackground":{backgroundColor:"var(--accc)"}
});

export async function createCm(parent,{text,onChange,wrap,ln}){
  const wrapC=new Compartment(),lnC=new Compartment();
  const view=new EditorView({
    parent,
    state:EditorState.create({doc:text,extensions:[
      history(),keymap.of([...defaultKeymap,...historyKeymap]),drawSelection(),highlightActiveLine(),
      markdown(),syntaxHighlighting(hl),
      wrapC.of(wrap?EditorView.lineWrapping:[]),lnC.of(ln?lineNumbers():[]),
      EditorView.updateListener.of(u=>{if(u.docChanged)onChange()}),
      theme
    ]})
  });
  return {
    kind:"cm",
    getText:()=>view.state.doc.toString(),
    setText(s){view.dispatch({changes:{from:0,to:view.state.doc.length,insert:s}})},
    sel(){const m=view.state.selection.main;return{from:m.from,to:m.to}},
    replace(from,to,ins,a,b){
      const p=a===undefined?from+ins.length:a;
      view.dispatch({changes:{from,to,insert:ins},selection:{anchor:p,head:b===undefined?p:b},scrollIntoView:true});
    },
    select(from,to,focus){view.dispatch({selection:{anchor:from,head:to},effects:EditorView.scrollIntoView(from,{y:"center"})});if(focus)view.focus()},
    undo:()=>undo(view),redo:()=>redo(view),focus:()=>view.focus(),destroy:()=>view.destroy(),
    setWrap(b){view.dispatch({effects:wrapC.reconfigure(b?EditorView.lineWrapping:[])})},
    setLn(b){view.dispatch({effects:lnC.reconfigure(b?lineNumbers():[])})}
  };
}
