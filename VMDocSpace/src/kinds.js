import {st} from "./state.js";
import {extOf} from "./utils.js";
export const CODE={html:"xml",htm:"xml",xml:"xml",css:"css",js:"javascript",ts:"typescript",py:"python",c:"c",h:"c",cpp:"cpp",java:"java",sql:"sql",sh:"bash",php:"php",yaml:"yaml",yml:"yaml",log:""};
export function kindOf(n){
  const e=extOf(n);
  if(["md","markdown","mdown"].includes(e))return"md";
  if(e==="txt")return"txt";
  if(e==="pdf")return"pdf";
  if(e==="docx")return"docx";
  if(e==="xlsx"||e==="xls")return"xlsx";
  if(e==="pptx")return"pptx";
  if(e==="json")return"json";
  if(e==="csv"||e==="tsv")return"csv";
  if(["jpg","jpeg","png","webp","gif","svg","bmp"].includes(e))return"image";
  if(Object.prototype.hasOwnProperty.call(CODE,e))return"code";
  return"";
}
export const BINARY=["pdf","image","docx","xlsx","pptx"];
export const kind=()=>st.cur?kindOf(st.cur.name):"";
