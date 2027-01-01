// Bridge to the Android plugin (android-native/FileIntentPlugin.java).
// On the web (browser / GitHub Pages) these functions do nothing or are not used.
import {Capacitor,registerPlugin} from "@capacitor/core";
const FileIntent=registerPlugin("FileIntent");
export const isNative=()=>Capacitor.isNativePlatform();
const CHUNK=3*1048576;
let busy=false;

async function readFile(m){
  const out=new Uint8Array(m.size);let off=0;
  while(off<m.size){
    const r=await FileIntent.readChunk({id:m.id,offset:off,length:Math.min(CHUNK,m.size-off)});
    if(!r.read)break;
    const bin=atob(r.data);for(let i=0;i<bin.length;i++)out[off+i]=bin.charCodeAt(i);off+=r.read;
  }
  await FileIntent.release({id:m.id}).catch(()=>{});
  const f=new File([out],m.name,{type:m.mime||""});if(m.uri)f.vmUri=m.uri;return f;
}
async function metasToFiles(ms){const fs=[];for(const m of ms){try{fs.push(await readFile(m))}catch(e){}}return fs}

export async function pullNative(onFiles){
  if(!isNative()||busy)return;busy=true;
  try{const {files}=await FileIntent.getPending();if(files&&files.length){const fs=await metasToFiles(files);if(fs.length)onFiles(fs)}}catch(e){}
  busy=false;
}
export function initNative(onFiles){
  if(!isNative())return;
  FileIntent.addListener("filesPending",()=>pullNative(onFiles));
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pullNative(onFiles)});
  pullNative(onFiles);
}
export function setImmersive(on){if(isNative())FileIntent.setImmersive({on}).catch(()=>{})}
export async function pickFiles(){const r=await FileIntent.pickFiles();return metasToFiles(r.files||[])}
export async function openUri(uri){const m=await FileIntent.openUri({uri});return (await metasToFiles([m]))[0]}
export const createFile=(name,mime)=>FileIntent.createFile({name,mime});
export const writeText=(uri,text)=>FileIntent.writeText({uri,text});
export const pickFolder=()=>FileIntent.pickFolder();
export const listFolder=(uri,docId)=>FileIntent.listFolder({uri,docId});
export const createInFolder=(uri,docId,name,mime)=>FileIntent.createInFolder({uri,docId,name,mime});
export const printPdf=title=>FileIntent.printPdf({title});
export const writeBase64=(uri,data)=>FileIntent.writeBase64({uri,data});
export const checkForUpdates=()=>FileIntent.checkForUpdates();
export const installUpdate=(downloadUrl,fileName)=>FileIntent.installUpdate({downloadUrl,fileName});
export const addUpdateProgressListener=cb=>FileIntent.addListener("updateProgress",cb);
