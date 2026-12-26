// Signs of life on everybody whose face is seen near (user 2026-12-25, over the coachman on his bench: "마부 표정이 전혀 안움직이고 눈이 이상함. 클로즈업 하는 캐릭터는
// 생활반응 필요할 듯"): they blink, breathe, look aside and look at whom they talk to (living-face.js), speak with their mouths and have four expressions. All of it is drawn by
// scripts/cast-rig/castfaces/: one small sheet a person, one draw. Seven faces are painted well: nothing is drawn on them but what moves. Six (the grandmother, Jena, the guards,
// the two pupils, Vivian) were faint, blurred or broken near by: while the camera is near, their whole face lies on the sheet anew (face-sheet.js 'base'), and
// Milona's own paint does, for an even light over the big facets of her cheeks.
// Lifetime: with the body it was made for; dispose() before the body goes. Nothing is kept per scene.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {createFaceSheet} from './face-sheet.js';
import {refineHead,shapeFace} from './face-care.js';
import {createLiving} from './living-face.js';
import {isRuntimeOutline} from '../character-outlines.js';

// By the cast's own word for them (cast-models.js, cast-direct.js). The addresses are written out: the build follows them.
export const CAST_FACES=Object.freeze({
 driver:Object.freeze({url:new URL('./models/cast-faces/driver.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/driver.js')}),
 'chief-son':Object.freeze({url:new URL('./models/cast-faces/chief-son.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/chief-son.js')}),
 vivian:Object.freeze({url:new URL('./models/cast-faces/vivian.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/vivian.js')}),
 'trainee-boy':Object.freeze({url:new URL('./models/cast-faces/trainee-boy.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/trainee-boy.js')}),
 'trainee-girl':Object.freeze({url:new URL('./models/cast-faces/trainee-girl.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/trainee-girl.js')}),
 guard:Object.freeze({url:new URL('./models/cast-faces/guard.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/guard.js')}),
 'fallen-elena':Object.freeze({url:new URL('./models/cast-faces/fallen-elena.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/fallen-elena.js')}),
 smith:Object.freeze({url:new URL('./models/cast-faces/smith.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/smith.js')}),
 innkeeper:Object.freeze({url:new URL('./models/cast-faces/innkeeper.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/innkeeper.js')}),
 elder:Object.freeze({url:new URL('./models/cast-faces/elder.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/elder.js')}),
 herbalist:Object.freeze({url:new URL('./models/cast-faces/herbalist.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/herbalist.js')}),
 youth:Object.freeze({url:new URL('./models/cast-faces/youth.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/youth.js')}),
 chief:Object.freeze({url:new URL('./models/cast-faces/chief.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/chief.js')}),
 'sword-instructor':Object.freeze({url:new URL('./models/cast-faces/sword-instructor.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/sword-instructor.js')}),
 valtan:Object.freeze({url:new URL('./models/cast-faces/valtan.ktx2',import.meta.url).href,data:()=>import('./data/cast-faces/valtan.js')}),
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
// Milliseconds.
export const SHEET_WAIT=2500;
async function enliven({scene,key,asset,root,alive=()=>true,faces=CAST_FACES}){
 const spec=faces[key];if(!spec||!asset||!root)return null;
 const nodes=asset.transformNodes??[];if(!nodes.some(node=>/(^|:)Head$/.test(node.name)))return null;
 const drawn=(asset.meshes??[]).filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh)),skin=drawn.find(mesh=>/-(face|head)\b/.test(mesh.material?.name??''))??drawn[0];
 let data=null;try{data=(await spec.data()).default;}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 if(!alive()||scene.isDisposed)return null;
 if(skin)firmJaw(skin,data?.jaw);
 let lids=null;if(data&&skin)try{lids=createFaceSheet({scene,nodes,skin,id:key,url:spec.url,data});}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 // A head as round as it is near, and the chin of a man, his sheet with it (face-care.js): before anything else is made of this net.
 try{await refineHead(drawn,[lids?.mesh]);if(alive()&&!scene.isDisposed)shapeFace(key,drawn,[lids?.mesh]);}catch(error){console.warn('[MoonForest 0.4] chin',key,error);}
 // Nobody waits longer for the picture of a face: on a phone it came long after its body, and the body stood there without a move until then (user 2026-12-26).
 if(lids)await Promise.race([lids.ready().catch(error=>console.warn('[MoonForest 0.4] cast face',key,error)),new Promise(resolve=>setTimeout(resolve,SHEET_WAIT))]);
 if(!alive()||scene.isDisposed){lids?.dispose();return null;}
 return createLiving({scene,nodes,root,lids,id:key,manner:MANNERS[key]??null});
}
