// Story cast drawn by a model of its own (2026-12-02, user: the coachman from Meshy, rigged with its own
// clips; not one of the shared resident sheets). It hands cast-models.js the same record the NPC runtime
// does (record.sampler samples clips, record.encounter.actor is the root, record.encounter.asset has the
// bones), so the cast's behaviour, gaze, story poses, distance tiers and fallback block apply unchanged.
//
// Lifetime: one per actor. add() loads the model, remove() releases everything it made (model, root,
// shadow casters); the story removes the actor with the map's cast. Nothing is kept per scene.
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {applyMonsterToon} from '../monster-toon.js';
import {applyNpcLook} from '../npc-look.js';
import {createClothTrail} from './cloth-trail.js';
import {createLids,createLiving} from './living-face.js';
import {createFaceSheet} from './face-sheet.js';
import {createCastLife} from './cast-life.js';
import {createFaceLine} from './face-line.js';
import {shapeFace} from './face-care.js';
import {attachCharacterOutlinesAsync,isRuntimeOutline} from '../character-outlines.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {prepareNpcInteriorInk} from '../character-interior-ink.js';
import {createBossPreparation} from '../boss-preparation.js';
import {createCinematicPoseSampler} from '../cinematic-pose-sampler.js';
import {initializeVillageMeshopt} from '../village-meshopt.js';
import {initializeVillageKtx2} from '../village-ktx2.js';
import {mapLoadAbortError} from '../map-load-lifetime.js';
import {loadOwnedModel} from './owned-model.js';
import {FALLEN_ELENA,newFallen} from './fallen-elena.js';
import {careForClipsInTurn,noteCared} from './joint-care.js';
import {noteStood,standWellInTurn} from './posture.js';
import {closeStanceInTurn,noteClosed} from './elena-stance.js';
import {careForStrideInTurn} from './stride-care.js';
import {clipKey,keptClips,layClips,noteClips,writeClips} from './kept-clips.js';

// The residents' painted look (cast-catalog.js, blacksmith npc.look).
const RESIDENT_LOOK=Object.freeze({toon:true,pbr:false,outline:true,outlinePixels:.4,interior:true,interiorStrength:.25,brightness:1.2});
// The guards, Baltan's two pupils and Vivian are seen as their models were painted (user 2026-12-26: "원래 정면, 원래 45도가 훨씬 나은데 왜 기괴하게 바꾸는거야?"): one tone all over, no line inside a face
// (npc-look.js even), and as bright as the paint.
const EVEN_LOOK=Object.freeze({...RESIDENT_LOOK,even:true,brightness:.9});
// Vivian's locks hang one before the other all round her face: her ink is her outer edge alone (plain).
const VIVIAN_LOOK=Object.freeze({...RESIDENT_LOOK,plain:true,brightness:.88});
// Elena and Joachim of chapter 2 wear their own paintings (2026-12-22): the colours and ink lines are in the paint already.
export const PAINTED_LOOK=Object.freeze({toon:true,pbr:false,outline:true,outlinePixels:.6,interior:false,interiorStrength:0,brightness:.875,painted:true,ink:Object.freeze([.27,.165,.155])});
// Joachim's locks (user 2026-12-28: "요아힘도 외곽선이나 내부선이 제대로 반영 안된거 같은데. 밀로나급 퀄리티로 업글 가능한가", "현재 모델에서"): the same head, its hair painted again with the lines between the locks, their shade and
// their shine (scripts/cast-rig/joachim-hair/), and Milona's ink on it: a line wherever two millimetres lie between a lock and what is behind it. His clothes keep the painted gap.
const JOACHIM_LOOK=Object.freeze({...PAINTED_LOOK,headGap:.002});
// The Fallen Saint's hair is white and her skin pale: at the others' brightness both burn out in the game's light and her face is lost (user 2026-12-25). Her
// own is lower, so that hair, face and eyes stay apart; the dark of her robe is made up for in her texture.
// Her line is the apprentice's: the same hull, width and brown (user 2026-12-28, twice: "테두리가 엘레나랑 너무 차이남", "2장 플레이어블 엘레나랑 타락한 성녀 엘레나 외곽선,
// 테두리가 왜캐 다름 … 최대한 맞춰줘"). From 12-26 to then it was held at .6 css pixels and a darker brown.
export const FALLEN_LOOK=Object.freeze({...PAINTED_LOOK,brightness:.61});
// Milona, the innkeeper, with a head of her own (user 2026-12-28: "각 안나오면 원화 기준으로 새로 머리만 만들어", "엘레나와 리카 정도 퀄리티로 외곽선"): the paint as it is, as the women of the village have it
// (resident-face-models.js r3), and the ink of the painted heads: a line wherever two millimetres lie between a lock, the jaw or the nose and what is behind them. Her net is fine enough for it.
const INNKEEPER_LOOK=Object.freeze({...RESIDENT_LOOK,plain:true,brightness:.88,inkGap:.002});
// The chief and Baltan with heads of their own (the same words of the user): their clothes are painted darker than hers and keep the brightness they had.
export const MEN_LOOK=Object.freeze({...RESIDENT_LOOK,plain:true,inkGap:.002});
// Clips are renamed to the cast's words when the model is built (Idle_Stand, Casual_Walk, Stand_and_Chat,
// Talk_with_Hands_Open; Sit_Ride is the coachman's seated pose on the wagon bench); Halian's and young
// Elena's other clips keep their own names. Docs/0.3/ASSETS.md lists the sources.
// New heads for Elena and Joachim (2026-12-24, user: "얼굴만 tripo로 새로 제작", "엘레나 완전 이쁘다. 내가 생각하던 엘레나야!!"): the generated heads as they came, on the same body, bones
// and clips (scripts/cast-rig/head2/); line: the edge of Joachim's jaw, drawn when he is seen from the side (face-line.js). ON since 2026-12-24 (user: "내가 생각하던 엘레나야!!", the rest left to us): ?heads=old
// (or globalThis.moonforestNewHeads=false before they are loaded) shows the heads before them. Whichever is off is not loaded.
export const newHeads=()=>globalThis.moonforestNewHeads??!/[?&]heads=old\b/.test(globalThis.location?.search??'');
// Her upper arms (user 2026-12-25: "엘레나의 팔(상완)이 비정상적으로 얇음. 복장 고려하여 자연스럽게 개선"): sleeves as wide as an arm under the cape, and a cape that lies over them
// (cape-drape.js; scripts/cast-rig/elena-arm/). The same head, hands, skirt, bones and clips. ?elenaarm=old (or globalThis.moonforestElenaArms=false before she is loaded) shows her as she was.
export const newArms=()=>globalThis.moonforestElenaArms??!/[?&]elenaarm=old\b/.test(globalThis.location?.search??'');
const bodyOf=head2=>(newArms()?head2?.sleeves:null)??head2?.url;
// The villagers with new heads on the bodies they had (scripts/cast-rig/resident-heads/): ON since 2026-12-28; ?residents=old (or globalThis.moonforestResidentHeads=false before they are loaded)
// gives the shared resident sheets of before (cast-models.js CAST_MODELS). Whichever is off is not loaded.
export const newResidents=()=>globalThis.moonforestResidentHeads??!/[?&]residents=old\b/.test(globalThis.location?.search??'');
const HEAD2=Object.freeze({
 elena:Object.freeze({url:new URL('./models/apprentice-elena-head2.glb',import.meta.url),sleeves:new URL('./models/apprentice-elena-sleeves.glb',import.meta.url),faces:Object.freeze({id:'elena',url:new URL('./models/apprentice-elena-faces.ktx2',import.meta.url).href,data:()=>import('./data/faces-elena.json',{with:{type:'json'}})})}),
 joachim:Object.freeze({url:new URL('./models/joachim-head2.glb',import.meta.url),faces:Object.freeze({id:'joachim',url:new URL('./models/joachim-faces.ktx2',import.meta.url).href,data:()=>import('./data/faces-joachim.json',{with:{type:'json'}})}),line:()=>import('./data/face-line-joachim.json',{with:{type:'json'}})}),
});
const HALIAN_BEFORE=Object.freeze({id:'moonforest-halian',life:'chief-son',url:new URL('./models/halian.glb',import.meta.url),height:1.8,look:RESIDENT_LOOK});
export const DIRECT_CAST=Object.freeze({
 driver:Object.freeze({id:'moonforest-coachman',life:'driver',url:new URL('./models/coachman.glb',import.meta.url),height:1.73,look:RESIDENT_LOOK}),
 // id: the resident's, so that everything known of her body (joint-care.js, posture.js, militia) goes on for her; height: that model's.
 innkeeper:Object.freeze({id:'moonforest-tripo-farmer',life:'innkeeper',resident:true,url:new URL('./models/innkeeper-head.glb',import.meta.url),height:1.85,look:INNKEEPER_LOOK}),
 // Jena (user 2026-12-28): the head new down to her violet bow, the plait over her shoulder her body's own, in the colour of the new hair (scripts/cast-rig/resident-heads/).
 herbalist:Object.freeze({id:'moonforest-tripo-herbalist',life:'herbalist',resident:true,url:new URL('./models/herbalist-head.glb',import.meta.url),height:1.85,look:INNKEEPER_LOOK}),
 // The grandmother (the same day): the wrinkles and the red of her cheeks are the drawing's.
 elder:Object.freeze({id:'moonforest-tripo-elder-woman',life:'elder',resident:true,url:new URL('./models/elder-head.glb',import.meta.url),height:1.85,look:INNKEEPER_LOOK}),
 chief:Object.freeze({id:'moonforest-tripo-merchant',life:'chief',resident:true,url:new URL('./models/chief-head.glb',import.meta.url),height:1.85,look:MEN_LOOK}),
 // Halian (2026-12-02, Tripo + Meshy rig, 18 clips): the chief's son, before the cave (flashbacks).
 // Since 2026-12-28 with a head of his own (user: "원화 기준으로 새로 머리만 만들어"), wherever he stands, the wounds of chapter 2 too; before: with ?residents=old, as he was. His file has only the clips that
 // somebody asks for by name.
 'chief-son':Object.freeze({id:'moonforest-halian',life:'chief-son',resident:true,url:new URL('./models/halian-head.glb',import.meta.url),height:1.8,look:MEN_LOOK,before:HALIAN_BEFORE}),
 // Vivian (the figure of chapter 1's end, cast-catalog.js): she goes before Elena to the cave in chapter 2 (E31, 2026-12-24).
 vivian:Object.freeze({id:'moonforest-vivian',life:'vivian',url:new URL('./models/vivian.glb',import.meta.url),height:1.65,look:VIVIAN_LOOK,clips:Object.freeze({Idle_4:'Idle_Stand',Walking:'Casual_Walk'})}),
 // The two guards of the village (user 2026-12-24, Tripo and our own rig, 7 clips): one picture for both (shared-paint.js).
 // Baltan's two pupils (user 2026-12-24, Tripo and our own rig, 7 clips; data/trainees.js).
 'trainee-boy':Object.freeze({id:'moonforest-trainee-boy',life:'trainee-boy',url:new URL('./models/village-trainee-boy.glb',import.meta.url),height:1.32,look:EVEN_LOOK}),
 'trainee-girl':Object.freeze({id:'moonforest-trainee-girl',life:'trainee-girl',url:new URL('./models/village-trainee-girl.glb',import.meta.url),height:1.30,look:EVEN_LOOK}),
 guard:Object.freeze({id:'moonforest-village-guard',life:'guard',url:new URL('./models/village-guard.glb',import.meta.url),height:1.78,look:EVEN_LOOK,shared:true}),
 // Elena as an apprentice saint (2026-12-02, 15 clips): flashbacks and chapter 2 (user: she is the player there).
 // height: the model's own; size: Elena stands 160 cm (user 2026-12-22).
 'apprentice-elena':Object.freeze({id:'moonforest-apprentice-elena',url:new URL('./models/apprentice-elena.glb',import.meta.url),lids:Object.freeze({id:'elena',url:new URL('./models/apprentice-elena-lids.webp',import.meta.url).href}),height:1.65,size:1.60/1.65,look:PAINTED_LOOK,head2:HEAD2.elena}),
 // Joachim (0.4, 2026-12-22, Tripo + Meshy rig, 13 clips kept): chapter 2, played and as a companion (party/).
 // The Fallen Saint, as the cave's boss has her (fallen-elena.js; robe: her new self, else public/assets/elena.json: the same file as 0.3's), for the acts Elena is played
 // after her fall. clips: her own names for the cast's words.
 'fallen-elena':Object.freeze({id:'moonforest-fallen-elena',life:'fallen-elena',file:'elena.json',robe:Object.freeze({id:'moonforest-fallen-elena',url:FALLEN_ELENA.url,faces:FALLEN_ELENA.faces,height:FALLEN_ELENA.height,size:1.60/FALLEN_ELENA.height,look:FALLEN_LOOK}),height:1.6,look:RESIDENT_LOOK,clips:Object.freeze({Elena_Idle:'Idle_Stand',Walking:'Casual_Walk'}),
  stands:Object.freeze({mage_soell_cast:'mage_soell_cast_4',falling_down:'Knock_Down',Prone_Reach_Help:'Knock_Down',Pull_Radish:'mage_soell_cast_5'})}),
 // clips: his file's Idle_Stand is a long stretch with both hands over his head; he stands as he listens.
 joachim:Object.freeze({id:'moonforest-joachim',url:new URL('./models/joachim.glb',import.meta.url),lids:Object.freeze({id:'joachim',url:new URL('./models/joachim-lids.webp',import.meta.url).href}),height:1.7,look:JOACHIM_LOOK,head2:HEAD2.joachim,clips:Object.freeze({Listening_Gesture:'Idle_Stand',Idle_Stand:'Stretch'})}),
});
// Who somebody is today: the Fallen Saint in her robe, or as she was (fallen-elena.js).
export const castSpec=id=>{const spec=DIRECT_CAST[id];if(spec?.resident&&!newResidents())return spec.before;return spec?.robe&&newFallen()?spec.robe:spec;};
// One-shot hand-off of prefetched cast GLB buffers: taken once by loadOwnedModel (owned-model.js) so a pair started behind the logo is never downloaded twice; unclaimed entries expire so nothing is retained.
const PREFETCH_TTL_MS=30000;
const prefetchedCast=new Map();
export function takeCastBuffer(url){
 const key=typeof url==='string'?url:url?.href;if(!key)return null;
 const entry=prefetchedCast.get(key);if(!entry)return null;
 prefetchedCast.delete(key);if(entry.timer)clearTimeout(entry.timer);
 return entry.promise;
}
// The files of these people into the browser's own store, behind everything else that is loading: GLB bytes are handed directly to loadOwnedModel once so the browser does not issue a duplicate transfer.
export function fetchCast(ids,{get=globalThis.fetch}={}){
 for(const id of ids){
  const spec=castSpec(id),head2=newHeads()?spec?.head2:null;
  const bodyUrl=bodyOf(head2)??spec?.url,faceUrl=head2?.faces?.url??spec?.faces?.url;
  if(bodyUrl){
   const key=typeof bodyUrl==='string'?bodyUrl:bodyUrl.href;
   if(key&&!prefetchedCast.has(key)){
    try{
     const entry={promise:null,timer:null};
     entry.promise=Promise.resolve(get(bodyUrl,{priority:'low'})).then(response=>response?.ok?response.arrayBuffer():null).catch(()=>null).then(buf=>{if(!buf&&prefetchedCast.get(key)===entry){prefetchedCast.delete(key);if(entry.timer)clearTimeout(entry.timer);}return buf;});
     entry.timer=setTimeout(()=>{if(prefetchedCast.get(key)===entry)prefetchedCast.delete(key);},PREFETCH_TTL_MS);
     entry.timer.unref?.();
     prefetchedCast.set(key,entry);
    }catch{/* they come when they are needed */}
   }
  }
  if(faceUrl)try{void Promise.resolve(get(faceUrl,{priority:'low'})).then(response=>response?.arrayBuffer?.()).catch(()=>{});}catch{/* they come when they are needed */}
 }
}
const IDLE='Idle_Stand';
const initialize=()=>Promise.all([initializeVillageMeshopt(),initializeVillageKtx2()]);

// A model of the game's own (public/assets/<file>: {model}).
async function assetUrl(file){const base=new URL((import.meta.env?.BASE_URL??'./')+'assets/',globalThis.location?.href??'http://localhost/'),response=await fetch(new URL(file,base));if(!response.ok)throw new Error('cast '+file+' '+response.status);return new URL((await response.json()).model,base);}
export function createDirectCastWorld(world,spec,{load=loadOwnedModel,initializeDecoders=initialize}={}){
 const scene=world.scene;
 let record=null,asset=null,root=null,job=null,removed=false,cloth=null,living=null,line=null;const casters=[];
 function release(){
  for(const mesh of casters.splice(0))try{world.shadows?.removeShadowCaster(mesh,false);}catch{}
  line?.dispose();line=null;living?.dispose();living=null;cloth?.dispose();cloth=null;asset?.dispose();asset=null;root?.dispose();root=null;record=null;
 }
 return {
  async add(instanceId,{position=[0,0,0],rotation=[0,0,0,1],scale=spec.size??1,clipId=IDLE}={}){
   release();removed=false;
   job=createBossPreparation({label:'cast',scene,isCurrent:()=>!removed&&!scene.isDisposed});
   await initializeDecoders();job.check();
   const head2=newHeads()?spec.head2:null,address=bodyOf(head2)??spec.url??await assetUrl(spec.file),store=keptClips(),key=clipKey(spec.id,address),laid=store.on?store.read(key):null,model=await load(scene,address,{signal:job.signal});
   if(removed||scene.isDisposed){model.dispose();throw mapLoadAbortError();}
   asset=model;root=new TransformNode(instanceId,scene);root.setEnabled(false);root.position.copyFromFloats(...position);
   root.rotationQuaternion=root.rotationQuaternion??root.rotation.toQuaternion();root.rotationQuaternion.copyFromFloats(...rotation);root.scaling.setAll(scale);
   // The residents' clips wander: Stand_and_Chat stands half a metre beside where it began, and whoever came to it slid there. The shared sheets hold the hips over their own place
   // (cinematic-visual-adapter.js, rootMotion 'in-place'); so does the same body with a new head.
   let hold=null;if(spec.resident){const carrier=new TransformNode(instanceId+' carrier',scene);carrier.parent=root;hold={npcCarrier:carrier,npcCarrierOrigin:carrier.position.clone(),npcMotionRoot:model.transformNodes?.find(node=>/(^|[: .])Hips$/.test(node.name))??null,npcMotionAnchor:null};}
   for(const node of model.rootNodes)node.parent=hold?.npcCarrier??root;
   for(const group of model.animationGroups)group.stop();
   if(hold?.npcMotionRoot){for(let line=[],node=hold.npcMotionRoot;node;node=node.parent){line.unshift(node);if(!node.parent)for(const one of line)one.computeWorldMatrix(true);}hold.npcMotionAnchor=Vector3.TransformCoordinates(hold.npcMotionRoot.getAbsolutePosition(),Matrix.Invert(root.getWorldMatrix()));}
   await job.step('coachman-look',()=>{
    for(const mesh of model.meshes){
     mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
     if(spec.look.painted&&mesh.getTotalVertices())mesh.metadata={...mesh.metadata,fullInk:true};   // fine strands: the ink keeps every triangle
     if(mesh.skeleton){mesh.skeleton.useTextureToStoreBoneMatrices=true;if(mesh.isVerticesDataPresent(VertexBuffer.MatricesWeightsExtraKind))mesh.numBoneInfluencers=8;}
    }
    applyMonsterToon(model);for(const mesh of model.meshes)if(mesh.material)model.own(mesh.material);
    world.lighting?.registerMeshes?.(model.meshes);
   });
   await attachCharacterOutlinesAsync(model,'scarecrow',job);
   await job.step('coachman-npc-ink',()=>applyNpcLook(model,spec.look,{root,referenceHeight:spec.height,baseScale:scale}));
   const clipDurations={};
   for(const group of model.animationGroups){const own=spec.clips?.[group.name];if(own)group.name=own;}
   // How they stand and talk (posture.js), before anything else reads the clips.
   // All of it was written down the last time (kept-clips.js): laid in as it was, or worked out and written down.
   const written=laid?await job.wait(laid):null;let kept=false,before=null;if(written){await job.step('kept-clips',()=>{kept=layClips(model,written);});if(kept){noteStood(model,{id:spec.id});noteCared(model);if(/elena/.test(spec.id))noteClosed(model);}}
   if(!kept){if(store.on)before=noteClips(model);await standWellInTurn(model,{id:spec.id,root,tall:spec.height},()=>job.pause());job.check();}
   for(const group of model.animationGroups){const fps=group.targetedAnimations[0]?.animation.framePerSecond||60;clipDurations[group.name]=(group.to-group.from)/fps;}
   // Elbows, wrists and shoulders of its clips, once (joint-care.js).
   if(!kept){await careForClipsInTurn(model,{id:spec.id,scene},()=>job.pause());job.check();}
   // Elena casts with her feet under her (elena-stance.js).
   if(!kept&&/elena/.test(spec.id)){await closeStanceInTurn(model,()=>job.pause());job.check();}
   if(before)await job.step('write-clips',()=>{const buffer=writeClips(model,before);before=null;if(buffer)void store.write(key,buffer);});
   // How her feet stand in walk and run (stride-care.js), after what is written down: a few milliseconds, each time.
   await careForStrideInTurn(model,{id:spec.id,root},()=>job.pause());job.check();
   const encounter={actor:root,asset:model,config:{animations:{idle:IDLE},...(hold?.npcMotionAnchor?{npc:{rootMotion:'in-place'}}:{})},...hold},sampler=createCinematicPoseSampler(encounter);
   const first=clipDurations[clipId]?clipId:clipDurations[IDLE]?IDLE:null;
   if(first)sampler.sample([{clipId:first,time:0,weight:1}],0);
   // Every program is asked for before the first is waited for: one after the other they took most of a body's way onto the title (2026-12-25).
   await prepareModelShaders(model,{preparation:job,shadows:world.shadows,includeInstanceVariants:false,ahead:true});
   await prepareNpcInteriorInk(model,job);job.check();
   // Life first, then the cloth on what it did.
   if(spec.lids){const nodes=model.transformNodes??model.meshes.flatMap(m=>m.getChildTransformNodes?.()??[]),skin=model.meshes.find(m=>m.getTotalVertices()&&!isRuntimeOutline(m)),lids=head2?head2.faces&&createFaceSheet({scene,nodes,skin,...head2.faces,data:(m=>m.default??m)(await head2.faces.data())}):createLids({scene,nodes,skin,...spec.lids});living=createLiving({scene,nodes,root,lids});await lids?.ready().catch(()=>{});
    if(head2?.line){line=createFaceLine({scene,head:nodes.find(node=>/(^|:)Head$/.test(node.name)),skin,id:spec.lids.id,spec:(m=>m.default??m)(await head2.line())});await line?.ready().catch(()=>{});}
    if(head2)shapeFace(spec.lids.id,model.meshes.filter(m=>m.getTotalVertices()&&!isRuntimeOutline(m)),[lids?.mesh,line?.mesh],{painted:true});}   // his chin (face-care.js); hers is hers
   // A body with a sheet of its own and no older face under it.
   else if(spec.faces){const nodes=model.transformNodes,skin=model.meshes.find(m=>m.getTotalVertices()&&!isRuntimeOutline(m)),lids=createFaceSheet({scene,nodes,skin,...spec.faces,data:(m=>m.default??m)(await spec.faces.data())});living=createLiving({scene,nodes,root,lids});await lids?.ready().catch(()=>{});}
   // Everybody else whose face is seen near (cast-life.js).
   else if(spec.life)living=await createCastLife({scene,key:spec.life,asset:model,root,alive:()=>!removed&&asset===model});
   if(removed){release();throw mapLoadAbortError();}
   root.setEnabled(true);
   cloth=createClothTrail(scene,model.transformNodes??model.meshes.flatMap(m=>m.getChildTransformNodes?.()??[]),root);
   for(const mesh of model.meshes)if(mesh.getTotalVertices()&&!isRuntimeOutline(mesh)&&world.shadows){world.shadows.addShadowCaster(mesh,false);casters.push(mesh);}
   record={ready:true,clipId,clock:0,loop:true,entry:{assetId:spec.id,geometry:{clipDurations}},encounter,sampler,cloth,living};
   return record;
  },
  get(){return record;},
  setTransform(_id,{position,rotation,scale}={}){
   if(!root)return;
   if(position)root.position.copyFromFloats(...position);
   if(rotation)root.rotationQuaternion.copyFromFloats(...rotation);
   if(scale!=null)root.scaling.setAll(scale);
   root.computeWorldMatrix(true);
  },
  remove(){removed=true;job?.cancel?.();job=null;release();},
 };
}
