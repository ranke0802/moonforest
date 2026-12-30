// Which Rika is shown: the one she has been (steel, purple cape), or the new one (white shirt, leather skirt, bracers, brown bob).
// ?rika=new | ?rika=old, else the developer setting, else the old one. This file is all that the game loads of it while it is off: everything else comes by import() where it is wanted.
export const RIKA_LOOK_KEY='moonforest:rika-look:v1';
const view=()=>globalThis.window??globalThis;
export function readRikaLook({search=null,storage=null}={}){
 try{const asked=new URLSearchParams(search??view().location?.search??'').get('rika');if(asked==='new'||asked==='old')return asked;}catch{/* no address here */}
 try{return (storage??view().localStorage)?.getItem(RIKA_LOOK_KEY)==='new'?'new':'old';}catch{return 'old';}
}
// Read once a page: the choice counts from the next start of the game on.
let look=null;
export const wantsNewRika=()=>(look??=readRikaLook())==='new';
export function chooseRikaLook(next,{storage=null}={}){try{(storage??view().localStorage)?.setItem(RIKA_LOOK_KEY,next==='new'?'new':'old');return true;}catch{return false;}}
/** Tests only: read again. */
export const forgetRikaLook=()=>{look=null;};
