export const S={lang:"en",theme:"sys",fs:18};
export const st={cur:null,hits:[],hi:0,heads:[],pdf:null};
export function loadSettings(){try{Object.assign(S,JSON.parse(localStorage.getItem("vmds")||"{}"))}catch(e){}}
export function saveSettings(){try{localStorage.setItem("vmds",JSON.stringify(S))}catch(e){}}
