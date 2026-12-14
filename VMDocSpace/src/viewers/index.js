import {kind} from "../kinds.js";
import {renderTxt,renderCode,renderCsv,renderJson} from "./code.js";
import {renderImage} from "./image.js";
import {renderPdf} from "./pdf.js";
import {renderOffice} from "./office.js";
export function renderOther(doc){
  const k=kind();
  if(k==="txt")renderTxt(doc);
  else if(k==="code")renderCode(doc);
  else if(k==="csv")renderCsv(doc);
  else if(k==="json")renderJson(doc);
  else if(k==="image")renderImage(doc);
  else if(k==="pdf")renderPdf(doc);
  else renderOffice(doc,k);
}
