// Which Rika is shown: the new one (white shirt, leather skirt, bracers, brown bob), or the one she was until 2026-12-30 (steel, purple cape).
// ?rika=new | ?rika=old, else the row in the settings, else the new one (the author's word, 2026-12-30). This file is all that the game loads of it while it is off: everything else comes by import() where it is wanted.
export const RIKA_LOOK_KEY='moonforest:rika-look:v1';
const view=()=>globalThis.window??globalThis;
export function readRikaLook({search=null,storage=null}={}){
 try{const asked=new URLSearchParams(search??view().location?.search??'').get('rika');if(asked==='new'||asked==='old')return asked;}catch{/* no address here */}
 try{return (storage??view().localStorage)?.getItem(RIKA_LOOK_KEY)==='old'?'old':'new';}catch{return 'new';}
}
// Read once a page: the choice counts from the next start of the game on.
let look=null;
export const wantsNewRika=()=>(look??=readRikaLook())==='new';
export function chooseRikaLook(next,{storage=null}={}){try{(storage??view().localStorage)?.setItem(RIKA_LOOK_KEY,next==='old'?'old':'new');return true;}catch{return false;}}
/** Tests only: read again. */
export const forgetRikaLook=()=>{look=null;};
