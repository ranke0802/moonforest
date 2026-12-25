// Signs of life on everybody whose face is seen near (user 2026-12-25, over the coachman on his bench: "마부 표정이 전혀 안움직이고 눈이 이상함. 클로즈업 하는 캐릭터는
// 생활반응 필요할 듯"): they blink, breathe, look aside and look at whom they talk to (living-face.js), and whose mouth is a drawing speaks with it. The lids and mouths are
// made from each face's own picture (scripts/cast-rig/castfaces/): one small sheet a person, one draw while an eye is not open or a mouth moves, none otherwise.
// Lifetime: with the body it was made for; dispose() before the body goes. Nothing is kept per scene.
import {createFaceSheet} from './face-sheet.js';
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
});
// key: one of the above; asset: its model ({meshes, transformNodes}); root: the node it stands on; alive(): false once the body has been let go meanwhile.
// Its programs are built before it resolves. A sheet that does not come leaves the face as painted, with breath and looks; whatever else goes wrong here, the body
// stands there without this: it is never the reason that a model is turned down.
export async function createCastLife(options){
 try{return await enliven(options);}catch(error){console.warn('[MoonForest 0.4] cast life',options.key,error);return null;}
}
async function enliven({scene,key,asset,root,alive=()=>true,faces=CAST_FACES}){
 const spec=faces[key];if(!spec||!asset||!root)return null;
 const nodes=asset.transformNodes??[];if(!nodes.some(node=>/(^|:)Head$/.test(node.name)))return null;
 const drawn=(asset.meshes??[]).filter(mesh=>mesh.getTotalVertices?.()&&!isRuntimeOutline(mesh)),skin=drawn.find(mesh=>/-(face|head)\b/.test(mesh.material?.name??''))??drawn[0];
 let data=null;try{data=(await spec.data()).default;}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 if(!alive()||scene.isDisposed)return null;
 let lids=null;if(data&&skin)try{lids=createFaceSheet({scene,nodes,skin,id:key,url:spec.url,data});}catch(error){console.warn('[MoonForest 0.4] cast face',key,error);}
 await lids?.ready().catch(()=>{});
 if(!alive()||scene.isDisposed){lids?.dispose();return null;}
 return createLiving({scene,nodes,root,lids,id:key});
}
