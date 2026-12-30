// (copied from the comparison page by sync.sh: do not change here)
// The new Rika's own expressions on this page (drawn out of her own face: scripts/cast-rig/rika-new/battle.py, bsheet.py): the sheet, a body that blinks, and what a fight does to her face (battle-face.js).
import {createFaceSheet} from '../../../../v03/face-sheet.js';
import {createLiving} from '../../../../v03/living-face.js';
import {createBattleFace} from './battle-face.js';
import {dataUrl,has,text} from '../../files.js';

const ink=mesh=>mesh.metadata?.moonforestOutline===true,OFF=Object.freeze({off:true}),seen={guard:false,tap:0,tapTime:0,tapId:0,strike:null,thrust:false,struck:null,caught:null,roll:false,leap:false,landed:9,hard:false,fight:false};
// Packed as the page has it (tools/face-pack.mjs): places in hundredths of a millimetre, one row of numbers after another.
export function unpackFace(raw){
 if(!raw.packed)return raw;const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),short=(s,k)=>Array.from(new Int16Array(bytes(s).buffer),v=>v*k),small=(s,k)=>Array.from(new Int8Array(bytes(s).buffer),v=>v*k),{unit:u}=raw,sheets={};
 for(const [name,s] of Object.entries(raw.sheets))sheets[name]={p:short(s.p,u),n:small(s.n,1/100),u:short(s.u,1/16384),i:Array.from(new Uint16Array(bytes(s.i).buffer)),...(s.d?{d:short(s.d,u),c:short(s.c,u)}:{})};
 return {...raw,sheets,jaw:raw.jaw?{p:short(raw.jaw.p,u),d:short(raw.jaw.d,u)}:null};
}
export async function wearFace({scene,record,root,along=[]}){
 if(!has('rika-faces.webp')||!has('rika-faces.json'))return null;
 const asset=record.encounter.asset,nodes=asset.transformNodes,skin=asset.meshes.find(m=>m.skeleton&&m.getTotalVertices?.()>0&&!ink(m)&&/-head\b/.test(m.material?.name??'')),data=unpackFace(JSON.parse(text('rika-faces.json')));if(!skin)return null;
 const sheet=createFaceSheet({scene,nodes,skin,id:'rika-new',url:dataUrl('rika-faces.webp'),data,cut:true});if(!sheet)return null;await sheet.ready().catch(error=>console.warn('her face',error));
 record.living?.dispose();const living=record.living=createLiving({scene,nodes,root,lids:sheet,id:'rika-new',eyes:{eye:data.eye,ahead:data.ahead}});living.lead();
 return Object.assign(createBattleFace({living,sheet,skin,data,along}),{sheet,data});
}
// What goes on, out of the page's own words for it (play.js `told`); null: she stands for the comparison.
export function fightOf(N){
 if(!N||N.scene)return OFF;const s=seen;s.struck=N.struck??null;s.caught=N.caught??null;s.fight=!!N.fight;s.guard=!!(N.ring&&N.guard);s.tap=N.cut??0;s.tapTime=N.cutTime??0;s.strike=N.strikeT??null;
 // a cut from guard to guard is a cut like the others: its own passage of the blade laid on theirs
 if(N.swing){const L=N.swing,{duration:long=.4,activeWindow:[a=.4,b=.7]=[],powerTier=1}=L.transition,p=L.phase;s.tap=powerTier>=3?4:3;s.tapTime=p<a?p/a*.28:p<b?.28+(p-a)/(b-a)*.15:.43+(p-b)*long;s.strike=null;}
 s.thrust=!!N.thrust;s.roll=N.rollT!=null&&N.rollT<.8;s.leap=N.jump?.phase==='crouch'||!!N.airborne&&(N.jump?.vy??0)>0;s.landed=N.landed??9;s.hard=(N.jump?.landingSpeed??0)>5.2;return s;
}
