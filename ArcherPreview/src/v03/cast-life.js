// Signs of life on everybody whose face is seen near (user 2026-12-25, over the coachman on his bench: "마부 표정이 전혀 안움직이고 눈이 이상함. 클로즈업 하는 캐릭터는
// 생활반응 필요할 듯"): they blink, breathe, look aside and look at whom they talk to (living-face.js), speak with their mouths and have four expressions. All of it is drawn by
// scripts/cast-rig/castfaces/: one small sheet a person, one draw. A face at rest is its model's own paint (user 2026-12-26: "원래 정면, 원래 45도가 훨씬 나은데 왜 기괴하게 바꾸는거야?"):
// nothing lies on it but what moves. Only Vivian's sheet has a whole face ('base', face-sheet.js), her own, taken from the model she was made with: the picture of the one in the game is too small.
// Lifetime: with the body it was made for; dispose() before the body goes. Nothing is kept per scene.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {createFaceSheet} from './face-sheet.js';
import {PLAIN_HEADS,bareInk,firmUnder,ownTask,refineHead,shapeFaceInTurn} from './face-care.js';
import {createLiving} from './living-face.js';
import {createFaceLine} from './face-line.js';
import {readEyes} from './eye-line.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {preparationCovered} from '../boss-preparation.js';
import {evenLook} from '../npc-look.js';

// own: the sheet of a new head (cast-direct.js newResidents), told by its material's name, …-head.
// By the cast's own word for them (cast-models.js, cast-direct.js). The addresses are written out: the build follows them.
export const CAST_FACES=Object.freeze({
 driver:Object.freeze({url:new URL('./models/cast-faces/driver.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/driver.js'),lines:()=>import('./data/face-line-gunta.json',{with:{type:'json'}}),painted:true,bare:Object.freeze([[-.034,1.561,.021,.015],[.036,1.562,.021,.015]])}),
 'chief-son':Object.freeze({url:new URL('./models/cast-faces/chief-son.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/chief-son.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/halian-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/halian-head.js'),bare:Object.freeze([[-.0362,1.6601,.0240,.0100],[.0384,1.6600,.0240,.0100]])})}),
 vivian:Object.freeze({url:new URL('./models/cast-faces/vivian.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/vivian.js')}),
 'trainee-boy':Object.freeze({url:new URL('./models/cast-faces/trainee-boy.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/trainee-boy.js')}),
 'trainee-girl':Object.freeze({url:new URL('./models/cast-faces/trainee-girl.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/trainee-girl.js')}),
 guard:Object.freeze({url:new URL('./models/cast-faces/guard.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/guard.js')}),
 'fallen-elena':Object.freeze({url:new URL('./models/cast-faces/fallen-elena.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/fallen-elena.js')}),
 smith:Object.freeze({url:new URL('./models/cast-faces/smith.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/smith.js')}),
 innkeeper:Object.freeze({url:new URL('./models/cast-faces/innkeeper.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/innkeeper.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/innkeeper-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/innkeeper-head.js'),bare:Object.freeze([[-.0645,1.6240,.038,.0160],[.0375,1.6240,.043,.0165]])})}),
 elder:Object.freeze({url:new URL('./models/cast-faces/elder.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/elder.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/elder-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/elder-head.js'),bare:Object.freeze([[-.0444,1.6210,.0260,.0140],[.0476,1.6215,.0260,.0140]])})}),
 herbalist:Object.freeze({url:new URL('./models/cast-faces/herbalist.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/herbalist.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/herbalist-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/herbalist-head.js'),bare:Object.freeze([[-.0503,1.6724,.0290,.0180],[.0512,1.6722,.0290,.0180]])})}),
 youth:Object.freeze({url:new URL('./models/cast-faces/youth.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/youth.js')}),
 chief:Object.freeze({url:new URL('./models/cast-faces/chief.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/chief.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/chief-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/chief-head.js'),bare:Object.freeze([[-.0374,1.6878,.026,.0125],[.0367,1.6878,.026,.0125]])})}),
 'sword-instructor':Object.freeze({url:new URL('./models/cast-faces/sword-instructor.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/sword-instructor.js')}),
 valtan:Object.freeze({url:new URL('./models/cast-faces/valtan.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/valtan.js'),
  own:Object.freeze({url:new URL('./models/cast-faces/valtan-head.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/valtan-head.js'),bare:Object.freeze([[-.0379,1.3036,.026,.0125],[.0348,1.3036,.026,.0125]])})}),
});
// The face somebody has while speaking when the scene names none (stage-director.js: a cue's `face` comes first, for them as for Elena and Joachim). Only for those whose every
// line can bear it. The grown people of the village speak of the dead and the lost in the same breath as of soup: they keep their own faces (the grandmother's and Milona's are
// kind ones), and a line that wants more is to say so; nothing is guessed from its words.
export const MANNERS=Object.freeze({'trainee-boy':'smile','trainee-girl':'smile'});
// key: one of the above; asset: its model ({meshes, transformNodes}); root: the node it stands on; alive(): false once the body has been let go meanwhile.
// Its programs are built before it resolves. A sheet that does not come leaves the face as painted, with breath and looks; whatever else goes wrong here, the body
// stands there without this: it is never the reason that a model is turned down.
export async function createCastLife(options){
 try{return await enliven(options);}catch(error){console.warn('[MoonForest 0.4] cast life',options.key,error);return null;}
}
// The chin of some nets hangs on the neck by a third, and whenever the head nods the edge of the jaw breaks into teeth (user 2026-12-25). The files stay as they are: the corners that
// castfaces/draw.py names (`jaw`: how many corners the net has, which, and how much of each the head holds) are given to the head here, once, on the net that the body and its ink share.
export function firmJaw(mesh,jaw){
 if(!jaw||!mesh?.skeleton||mesh.getTotalVertices()!==jaw.of)return false;
 const head=mesh.skeleton.bones.find(bone=>/(^|:)Head$/.test(bone.name))?.getIndex(),joints=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);if(!(head>=0)||!joints||!weights)return false;
 const next=Float32Array.from(weights);let changed=false;
 jaw.i.forEach((corner,n)=>{const at=corner*4,slot=[0,1,2,3].find(k=>joints[at+k]===head&&next[at+k]>0);if(slot===undefined)return;const had=next[at+slot],want=jaw.w[n];if(want<=had+.005||had>=1)return;const k=(1-want)/(1-had);for(let j=0;j<4;j++)next[at+j]=j===slot?want:next[at+j]*k;changed=true;});
 if(changed)mesh.setVerticesData(VertexBuffer.MatricesWeightsKind,next);return changed;
}
// Whose sheet hangs from the head alone, and the face under it with it (face-sheet.js firm): their nets are the head's nearly all over. Vivian's and the old saint's lie on their hair's joints too.
export const FIRM_FACES=new Set(['driver','chief-son','chief','sword-instructor','valtan','smith','guard','trainee-boy','trainee-girl']);
// Milliseconds.
export const SHEET_WAIT=2500;
// pause: between two pieces of it, for he may come while one plays; until 2026-12-30 it was one stop of some 20 ms on a computer. Behind a loading picture nobody waits.
const ownTime=()=>preparationCovered()?undefined:ownTask();
async function enliven({scene,key,asset,root,alive=()=>true,faces=CAST_FACES,pause=ownTime}){
 const gone=()=>!alive()||scene.isDisposed;
 let spec=faces[key],made=false;if(!spec||!asset||!root)return null;if(spec.own&&(asset.meshes??[]).some(mesh=>/-head\b/.test(mesh.material?.name??''))){spec=spec.own;made=true;}
 const nodes=asset.transformNodes??[];if(!nodes.some(node=>/(^|:)Head$/.test(node.name)))return null;
 const drawn=(asset.meshes??[]).filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh)),skin=drawn.find(mesh=>/-(face|head)\b/.test(mesh.material?.name??''))??drawn[0];
 let data=null;try{data=(await spec.data()).default;}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 if(gone())return null;
 if(skin)firmJaw(skin,data?.jaw);await pause();if(gone())return null;
 let lids=null;if(data&&skin)try{const firm=FIRM_FACES.has(key)&&!!data.joints;if(firm)firmUnder(drawn,data.sheets);lids=createFaceSheet({scene,nodes,skin,id:key,url:spec.url,data,firm,cut:key!=='fallen-elena'});}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 if(lids&&data.cells.base&&lids.mesh.metadata?.npcLook)lids.mesh.metadata={...lids.mesh.metadata,npcLook:evenLook(lids.mesh.metadata.npcLook)};
 // A head as round as it is near, and the chin of a man, his sheet with it (face-care.js): before anything else is made of this net. A head made anew (own) is round and has its chin.
 try{
  if(!made&&!PLAIN_HEADS.has(key)&&!gone())await refineHead(drawn,[lids?.mesh],pause);if(!made&&!gone())await shapeFaceInTurn(key,drawn,[lids?.mesh],{painted:!!spec.painted},pause);
  if(spec.bare&&!gone()){await pause();if(!gone())bareInk((asset.meshes??[]).filter(isRuntimeOutline),spec.bare);}
 }catch(error){console.warn('[MoonForest 0.4] chin',key,error);}
 await pause();
 // Nobody waits longer for the picture of a face: on a phone it came long after its body, and the body stood there without a move until then (user 2026-12-26).
 if(lids&&!gone())await Promise.race([lids.ready().catch(error=>console.warn('[MoonForest 0.4] cast face',key,error)),new Promise(resolve=>setTimeout(resolve,SHEET_WAIT))]);
 if(gone()){lids?.dispose();return null;}
 const living=createLiving({scene,nodes,root,lids,eyes:readEyes(data,skin),id:key,manner:MANNERS[key]??null});
 // The fine lines of his age (brow, corners of the eyes, cheeks): faint, seen near only; they lie on a face whose paint stays as it was made (face-line.js).
 if(spec.lines&&living)try{
  await pause();if(gone()){living.dispose();return null;}const lines=createFaceLine({scene,head:nodes.find(node=>/(^|:)Head$/.test(node.name)),skin,id:key,spec:(m=>m.default??m)(await spec.lines())});await lines?.ready().catch(()=>{});
  if(!alive()||scene.isDisposed){lines?.dispose();living.dispose();return null;}
  const end=living.dispose;if(lines)living.dispose=()=>{lines.dispose();end();};
 }catch(error){console.warn('[MoonForest 0.4] face lines',key,error);}
 return living;
}
