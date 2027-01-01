// Cloak choice persistence shared between town-services (equipment slot) and rika-new/cloak.js,
// kept outside src/v03/rika-new/ so turning ?rika=old keeps all rika-new code unloaded.
export const CLOAKS=Object.freeze(['none','purple','fur']),CLOAK_KEY='moonforest:rika-cloak:v1';
const everybody=new Set();
let chosen=null;
const store=()=>{try{return (globalThis.window??globalThis).localStorage??null;}catch{return null;}};

/** The one that is chosen: ?cloak=none|purple|fur, else what was kept, else the black one with fur. */
export function cloakChoice(){
 if(chosen===null){
  let said=null;
  try{said=new URLSearchParams((globalThis.window??globalThis).location?.search??'').get('cloak');}catch{/* no address here */}
  if(!CLOAKS.includes(said))try{said=store()?.getItem(CLOAK_KEY)??null;}catch{/* no memory here */}
  chosen=CLOAKS.includes(said)?said:'fur';
 }
 return chosen;
}

/** Everybody who is drawn changes at once. */
export function chooseCloak(id){
 if(!CLOAKS.includes(id))return false;
 chosen=id;
 try{store()?.setItem(CLOAK_KEY,id);}catch{/* only for this game then */}
 for(const one of everybody)one.wear(id);
 return true;
}

/** Tests only: read again. */
export const forgetCloak=()=>{chosen=null;};

/** Internal: registered by rika-new/cloak.js for live cloak instances. */
export function registerCloakWearer(wearer){
 everybody.add(wearer);
 return ()=>everybody.delete(wearer);
}
