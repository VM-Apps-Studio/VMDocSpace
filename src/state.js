export const DEFAULTS={lang:"en",theme:"sys",font:"modern",rfs:100,cfs:100,ln:true,wrap:false,full:false,ets:100,openEdit:false,fmtBar:true,simple:false};
export const S={...DEFAULTS};
export const st={cur:null,hits:[],hi:0,heads:[],pdf:null};
export function loadSettings(){try{Object.assign(S,JSON.parse(localStorage.getItem("vmds")||"{}"))}catch(e){}}
export function saveSettings(){try{localStorage.setItem("vmds",JSON.stringify(S))}catch(e){}}
