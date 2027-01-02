// The new Rika on any instance of the old one: the player, a double in a scene, the Rika whom Elena meets in chapter 2. The old skeleton goes on doing all the game's work; its skin is not drawn, and
// this body follows its finished pose (puppet.js), with her own way of standing and moving over it (page/: the modules of the comparison page, copied by sync.sh, never changed here).
//
//  const rika=await createNewRika({world,container,actor,carrier,sword,scabbard,run,idle,cape});
//  world: {scene, lighting, shadows}      container: the old model {skeletons, meshes, animationGroups}      actor: the node she stands on      carrier: the node her model hangs from (the
//  player's saddle offset), left out: the actor      sword: her blade's node or null      scabbard: () => {scabbardAnchor, beltHarnessMesh, swordFit} or null      run: () => the clip her legs run by, or null
//  idle: a clip in whose first moment her right hand is closed round the hilt (for the fingers)      camera: only for the one who is played: her pictures as sharp as the old one's (player-detail.js)
//  cape: she has one over her shoulders, whichever is chosen (cloak.js); false: she never has one
//  While she is worn container.rikaNew is this object: whoever has the old model finds her there (hero-blink.js: lids and mouth).
//  take(dt, state): after everything has been said about the old pose, right before the picture. leave(): right after it. Without time (dt 0) and with nothing new, take(0) shows what was shown last.
//   state: {plain, adapt(rig,dt,body), footing:{bears,own,terrain}|null (footing.js), skirt:{hold,lap}, hands, grip, holds:[left,right], look:{x,y,z}|null, looks (she may look about), ground, now, carry, before(dt), on:[left,right]} (frame.js fills it for the player)
//   plain: the old pose as it is, fingers, collar bones, arm limits and cloth over it, and nothing of her own (scenes, saddle, sitting, lying)
// Lifetime: whoever made it calls dispose(); it goes with everything it made. Nothing is kept for the scene.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {addRika,HEIGHT} from './page/src/cast.js';
import {createRelease} from './page/src/release.js';
import {OWN} from '../skirt-legs.js';
import {createPoseMemory} from '../party/party-rig.js';
import {lightenCast} from '../cast-lighter.js';
import {WARRIOR_HEIGHT} from '../../player-dimensions.js';
import {applyPlayerDetail} from '../../player-detail.js';
import {outlineMaterial} from '../../character-outlines.js';
import {createPuppet} from './puppet.js';
import {quickMatrices} from './quick.js';
import {openRikaFiles} from './files.js';
import {heroFace,wearFace} from './face.js';
import {createFooting} from './footing.js';
import {createCloak} from './cloak.js';
import {WET_CAPE} from '../look/wet-cape.js';
import {createSheathStraps} from './page/src/sheath-straps.js';
import {createSlimSheath} from './sheath.js';
import {createArmOver} from './arm-over.js';
import {attachRikaStockings} from './stockings.js';
import {attachRikaShirtClean} from './bust-shape.js';
import {createCollars} from './collars.js';
import {nativeRikaCounts,nativeRikaOn} from '../native-rika-fast.js';
import {skelCleanOn,skelCleanStats} from '../skel-clean-fast.js';

export const RIKA_HEIGHT=HEIGHT.rika;
// seconds in which a pose of her own goes over into one that a scene gives, and back
const FADE=.2;
// One is made after the other: her skirt is told to the cloth by a word that holds for whoever is being made (skirt-legs.js OWN).
let line=Promise.resolve();
const alone=work=>{const next=line.then(work,work);line=next.then(()=>{},()=>{});return next;};// (the queue keeps nobody: it outlives every map)
const NONE=Object.freeze([]),isInk=mesh=>mesh.metadata?.moonforestOutline===true;

export async function createNewRika({world,scene=world.scene,container,actor,carrier=null,sword=null,shield=null,scabbard=()=>null,run=()=>null,idle=null,camera=null,cape=true,signal=null}){
 await openRikaFiles({signal});const gone=()=>signal?.aborted||scene.isDisposed;if(gone())return null;
 // Before her programs are built (cast-direct.js add): lit up where she is hit, the player's sharpness, and that an arm which has come out of the cape is drawn before it (arm-over.js).
 const over=createArmOver();let stockings=null,shirtClean=null;const dress=meshes=>{const skins=meshes.filter(m=>m.skeleton&&!isInk(m)&&m.getTotalVertices?.()>0);for(const m of skins)m.metadata={...m.metadata,moonforestPlayerFlash:true};if(camera)applyPlayerDetail({meshes:skins},camera,{v03Sharpen:true});over.wear(skins);stockings?.dispose?.();stockings=attachRikaStockings(skins);shirtClean?.dispose?.();shirtClean=attachRikaShirtClean(skins);};
 const place={scene,shadows:world.shadows,lighting:{registerMeshes(meshes){world.lighting?.registerMeshes?.(meshes);dress(meshes);}}};
 const rika=await alone(async()=>{try{return gone()?null:await addRika(place);}finally{OWN.skirt=OWN.noRoom=null;}});if(!rika)return null;
 // The skirt that lies on her thighs in a roll (page/skirt-wrap.js): no arm, a line as her sheath has it, and lit up with her.
 const wrap=rika.fit?.wrap??null;const nonLegMeshes=[rika.fit?.lining?.mesh,rika.fit?.lining?.panel,wrap?.mesh];over.none(nonLegMeshes);stockings?.none(nonLegMeshes);shirtClean?.none(nonLegMeshes);if(wrap?.ink)wrap.ink.material=outlineMaterial(scene,/^moonforest-character-outline(?:-(.+)-exterior)?$/.exec(wrap.ink.material?.name?.replace(/\|.*$/,'')??'')?.[1]??false);
 rika.collars=createCollars(rika.rig);const {record,root,rig}=rika,asset=record.encounter.asset,grow=RIKA_HEIGHT/WARRIOR_HEIGHT;let puppet,sheath=null;
 try{const [living]=await Promise.all([wearFace({scene,record,root,along:[rika.line?.mesh]}),createSlimSheath({scene,lighting:world.lighting,shadows:world.shadows,camera,signal}).then(made=>{sheath=made;},error=>console.warn('[new Rika] her sheath',error))]);over.lines(asset.meshes);over.hold(sword);await over.ready();rika.battle=living?.battle??null;/* what a fight does to her face: page/src/cast.js alive() */
  if(rika.battle?.mouth){const mouthRest=()=>!(rika.battle?.mouth?.jaw>1e-4);for(const m of asset.meshes)if(isInk(m)&&/-head\b/.test(m.parent?.material?.name??''))(m.metadata??={}).mouthRest=mouthRest;}
  if(gone())throw new Error('new Rika: the map has gone');puppet=createPuppet({scene,container,actor,carrier,grow});}catch(error){throwAway();if(gone())return null;throw error;}
 quickMatrices([root,...asset.rootNodes??[],...asset.transformNodes]);rig.body=asset.transformNodes.body=puppet.body;const release=createRelease({nodes:puppet.nodes,sword:sword??{rotationQuaternion:new Quaternion(),position:new Vector3(),markAsDirty(){},computeWorldMatrix(){}}});
 const lining=rika.fit?.lining??null,veil=rika.bust?.veil??null,lighter=lightenCast(world,record,RIKA_HEIGHT,{key:'rika-new'}),extra=[lining?.mesh,lining?.panel,wrap?.mesh,wrap?.ink,rika.line?.mesh,record.living?.lids?.mesh,...veil?.meshes??[]].filter(Boolean),meshes=[...asset.meshes.filter(m=>m.getTotalVertices?.()>0),...extra.filter(m=>!asset.meshes.includes(m))],skins=asset.meshes.filter(m=>m.skeleton&&!isInk(m)&&m.getTotalVertices?.()>0);
 // ---- the old skin is not drawn, the old skeleton is not brought to the graphics card for it
 const old=container.meshes.filter(m=>m.skeleton&&m.getTotalVertices?.()>0),was=new Map(),hiddenSkels=new Set();let worn=true,shown=null,laid=false;
 function hideOld(){
  for(let i=0;i<old.length;i++){const m=old[i];if(m.isVisible&&!m.isDisposed()){was.set(m,true);m.isVisible=false;(m.metadata??={}).wornUnder=true;/* its feet leave no prints and no rings on the water: hers do (look/trace-steps.js, water-wade.js) */}}
  if(skelCleanOn()&&container.skeletons?.length&&!scene.isDisposed){
   const kept=scene._detachedSkeletons??(scene._detachedSkeletons=new Set());
   for(const sk of container.skeletons){
    if(hiddenSkels.has(sk)||sk.isDisposed?.())continue;
    const idx=scene.skeletons.indexOf(sk);
    if(idx>=0){scene.skeletons.splice(idx,1);hiddenSkels.add(sk);kept.add(sk);skelCleanStats.detachedHeroSkels++;}
   }
  }
 }
 function showOld(){
  for(const m of was.keys())if(!m.isDisposed()){m.isVisible=true;delete m.metadata.wornUnder;}was.clear();
  if(hiddenSkels.size&&!scene.isDisposed){
   const kept=scene._detachedSkeletons;
   for(const sk of hiddenSkels){kept?.delete(sk);if(!sk.isDisposed?.()&&!scene.skeletons.includes(sk))scene.skeletons.push(sk);skelCleanStats.detachedHeroSkels=Math.max(0,skelCleanStats.detachedHeroSkels-1);}
   hiddenSkels.clear();
  }
 }
 // her shield is a board and what holds it to the arm (shield-seat.js), each a node of its own on that hand
 const shields=shield?[shield,...container.meshes.filter(m=>m!==shield&&/^Shield_/.test(m.name)&&!m.metadata?.moonforestOutline&&/mixamorig:/.test(m.parent?.name??''))]:[];
 // ---- the game lights up the old skin (a blow, no breath left): this one shows it
 const lit=old[0]??null;let lights=false;
 function flash(){const on=!!lit?.renderOverlay;if(!on&&!lights)return;lights=on;for(let i=0;i<skins.length;i++){const m=skins[i];m.renderOverlay=on;if(on){m.overlayColor=lit.overlayColor;m.overlayAlpha=lit.overlayAlpha;}}if(wrap){const m=wrap.mesh;m.renderOverlay=on;if(on){m.overlayColor=lit.overlayColor;m.overlayAlpha=lit.overlayAlpha;}}}
 // ---- her sheath hangs from the slanting belt by two straps of its own, and what she wears over her shoulders lies over all of it: the last things of a frame (cast.js grasp)
 const straps=rika.straps=createSheathStraps({scene,rika,anchor:()=>puppet.body.anchor,harness:()=>puppet.body.harness,fit:()=>scabbard?.()?.swordFit??null,cloth:()=>rika.fit}),cloak=rika.cape=cape?createCloak({scene,world,rika,shadows:world.shadows,sheath:()=>puppet.body.anchor,sword:()=>puppet.body.sword,ground:()=>puppet.body.ground,rain:WET_CAPE}):null;
 // Whose sword, sheath, belt and cape are, for rain and water (look/wet-figures.js): while she is worn they hang on the copy or stand in the world, not on her own joints.
 const hers=rika.joint('Spine2'),marked=new Map(),carried=[null,null,null];
 function mark(top){for(const mesh of [top,...top?.getChildMeshes?.(false)??NONE])if(mesh?.getTotalVertices&&!marked.has(mesh)){marked.set(mesh,mesh.metadata?.hangsOn);mesh.metadata={...mesh.metadata,hangsOn:hers};}}
 function marks(){const {sword:a,anchor:b,harness:c}=puppet.body;if(a===carried[0]&&b===carried[1]&&c===carried[2])return;carried[0]=a;carried[1]=b;carried[2]=c;mark(a);mark(b);mark(c);for(const s of shields)mark(s);}
 function unmark(){for(const [mesh,was] of marked)if(!mesh.isDisposed()&&mesh.metadata?.hangsOn===hers){const {hangsOn,...rest}=mesh.metadata;void hangsOn;mesh.metadata=was?{...rest,hangsOn:was}:rest;}marked.clear();}
 // everything that is drawn of her; made anew only when something of it is put on or taken off
 let drawn=meshes,had=0;function all(){const list=cloak?.meshes??NONE,belt=straps?.mesh??null,slim=sheath?.meshes??NONE,mark0=list.length*4+(belt?2:0)+((list[0]?.uniqueId??0)+(slim[0]?.uniqueId??0)*4096)*64;if(mark0!==had){had=mark0;drawn=[...meshes,...list,...belt?[belt,...belt.getChildMeshes(true)]:NONE,...slim];for(const m of list)mark(m);mark(belt);for(const m of slim)mark(m);}return drawn;}
 // ---- a pose that comes from somebody else grows out of the last one (seen: she was in the picture before this one; posed: her joints have a pose, hidden or not)
 const memory=createPoseMemory(rig),lap={hold:0,lap:0};let plain=null,fade=0,seen=false,posed=false,look=null,first=true,disposed=false,state=null,nativeFrame=false;
 const own=rika.motions.list;
 // what a scene wants, last of all her movements
 const footing=createFooting({rig,root,meshes:skins,puppet,old}),steps={ground:0,bears:0,holds:null,own:false,terrain:null};
 own.push({name:'adapt',update(dt){state?.adapt?.(rig,dt,api);if(fade>0){const k=fade/FADE;memory.blend(k*k*(3-2*k));fade=Math.max(0,fade-dt);}}});
 // her soles where nothing of her own looks after them: once her collar bones lie as her arms want them, before elbows and wrists have their last word
 {const {girdle}=rika,lies=girdle?.update;if(lies)girdle.update=(dt,now)=>{lies.call(girdle,dt,now);const f=!plain&&state?.footing;if(!f)return;steps.ground=puppet.body.ground;steps.bears=f.bears;steps.holds=state.on??null;steps.own=!!f.own;steps.terrain=f.terrain??null;footing.update(dt,steps);};}
 // At ease her arms hang by themselves (page/src/hang.js) only where she stands of her own and does nothing: a scene, the saddle, a seat put them where they belong, and a cut that is still a clip of the fighter's
 // (the page has only cuts from guard to guard) swings the free one.
 {const {hang}=rika,lies=hang?.update;if(lies)hang.update=(dt,on)=>{const N=rika.now;lies.call(hang,dt,plain||!N||N.state!=='idle'||N.attackT!=null?NOBODY:on);};}
 // A hand that passes through her skirt is led round it (page/src/hand-clear.js), after the arm limits. Where a scene has laid her hands they lie on the cloth because they are meant to: led off it the elbow bent sideways.
 {const {clear}=rika,keeps=clear?.update;if(keeps)clear.update=(dt,free,still)=>keeps.call(clear,dt,plain?NOBODY:free,still);}
 const living=record.living,watch=living?.watch,set=living?.set;if(watch)living.watch=(at,...more)=>watch.call(living,look??at,...more);
 // at ease she looks about, eyes first, as the old one does (hero-life.js); while somebody talks with her she looks at him
 let looks=false;if(set)living.set=how=>{if(how&&looks)how.look=true;set.call(living,how);};
 // After each picture some of her joints go back to where the next pose expects them (page/: collar bones, hips). A picture drawn once more while no time goes by has to show them where they were: they are kept here,
 // and change places with those that went back, for that picture.
 const bones=rig.joints.map(j=>j.node),drawnAs=new Float64Array(bones.length*10);let twice=false;
 function keep(){for(let i=0,o=0;i<bones.length;i++,o+=10){const {position:p,rotationQuaternion:q,scaling:s}=bones[i];drawnAs[o]=p.x;drawnAs[o+1]=p.y;drawnAs[o+2]=p.z;drawnAs[o+3]=q.x;drawnAs[o+4]=q.y;drawnAs[o+5]=q.z;drawnAs[o+6]=q.w;drawnAs[o+7]=s.x;drawnAs[o+8]=s.y;drawnAs[o+9]=s.z;}}
 function change(){for(let i=0,o=0;i<bones.length;i++,o+=10){const n=bones[i],{position:p,rotationQuaternion:q,scaling:s}=n,x=p.x,y=p.y,z=p.z,a=q.x,b=q.y,c=q.z,d=q.w,e=s.x,f=s.y,g=s.z,D=drawnAs;
  if(x===D[o]&&y===D[o+1]&&z===D[o+2]&&a===D[o+3]&&b===D[o+4]&&c===D[o+5]&&d===D[o+6]&&e===D[o+7]&&f===D[o+8]&&g===D[o+9])continue;
  p.copyFromFloats(D[o],D[o+1],D[o+2]);q.copyFromFloats(D[o+3],D[o+4],D[o+5],D[o+6]);s.copyFromFloats(D[o+7],D[o+8],D[o+9]);n.markAsDirty();D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=a;D[o+4]=b;D[o+5]=c;D[o+6]=d;D[o+7]=e;D[o+8]=f;D[o+9]=g;}}
 const PLAIN=Object.freeze({plain:true}),nothing={state:'',moving:false,sprinting:false,speed:0,back:false,strolls:false,airborne:false,jump:null,plunge:false,landed:9,rollT:null,rollWay:{x:0,z:1},guard:null,wasGuard:null,guardT:9,strikeT:null,ring:false,tap:false,attackT:null,drawing:null,drawT:0,inSheath:true,hilt:null,mouth:null,holds:[false,false],yaw:0,result:null,plain:true,scene:true,struck:null,caught:null,fight:false},NOBODY=[false,false];
 function throwAway(){for(const m of asset.meshes)try{world.shadows?.removeShadowCaster?.(m,false);}catch{/* it was none */}stockings?.dispose?.();stockings=null;shirtClean?.dispose?.();shirtClean=null;rika.cape?.dispose?.();rika.straps?.dispose();sheath?.dispose();rika.bust?.veil?.dispose();rika.line?.dispose();record.living?.dispose();record.cloth?.dispose();rika.fit?.wrap?.dispose();rika.fit?.lining?.dispose?.();asset.dispose();root.dispose();}
 const bare=n=>{const s=scabbard?.()??null;puppet.carry({sword,anchor:s?.scabbardAnchor??null,harness:s?.beltHarnessMesh??null,shields});sheath?.hang(puppet.body.anchor);marks();return n;};
 const api={
  rika,record,root,rig,puppet,get meshes(){return all();},release,footing,cloak,straps,sheath,over,height:RIKA_HEIGHT,scale:rika.scale,ready:Promise.resolve(true),old,rejoinInk:()=>lighter?.rejoinInk?.(),
  joint:name=>rika.joint(name),get worn(){return worn;},get shown(){return root.isEnabled();},get plain(){return !!plain;},
  // in the picture or not (she is hidden, somebody else is played); the old skin stays hidden as long as this body is worn
  show(on){if(on===shown)return;shown=on;root.setEnabled(on);cloak?.show(on);if(!on)seen=false;},
  // this body, or the old one again
  wear(on){if(on===worn)return;if(!on)api.leave();worn=on;if(on){hideOld();container.rikaNew=api;}else{sheath?.letGo();over.letGo();unmark();carried.fill(null);if(container.rikaNew===api)delete container.rikaNew;showOld();api.show(false);}},
  hideOld,
  /** Her lids and her mouth, as hero-blink.js has them for the old one. */
  face:()=>heroFace(()=>worn&&!disposed?record.living:null),
  // The pose of the old skeleton onto the copy, and what she carries with it. frame.js does its part between begin() and finish().
  begin(ground=null,settle=true,nativePose=false){
   hideOld();flash();bare();puppet.body.run=run?.()??null;
   if(nativePose&&nativeRikaOn()){nativeFrame=true;puppet.copyHipsOnly(ground);nativeRikaCounts.puppetCopySkips++;}
   else{nativeFrame=false;puppet.copy(ground);}
   puppet.wear();sheath?.size();rika.hangSheath();/* where it lay on her in the picture before, for all that asks for it from here on */
   if(settle){if(nativeFrame)puppet.settleHipsOnly();else puppet.settle();}
  },
  finish(dt,next=PLAIN){
   state=next;const quiet=!!next.plain;if(plain!==null&&quiet!==plain&&seen){memory.store();fade=FADE;if(quiet){for(const m of own)if(m.name!=='adapt')m.rest?.();}}
   plain=quiet;for(const m of own)if(m.name!=='adapt')m.off=quiet;look=next.look??null;looks=!quiet&&next.looks===true;const holds=next.holds??NOBODY;
   if(rika.fit){const s=quiet?next.skirt:null,k=dt>0?1-Math.exp(-dt*12):s?1:0;if(quiet||lap.hold>0||lap.lap>0){for(const n of ['hold','lap']){lap[n]+=((s?.[n]??0)-lap[n])*k;if(lap[n]<.002)lap[n]=0;}rika.fit.hold=lap.hold;rika.fit.lap=lap.lap;}rika.fit.wraps=!quiet;}
   if(quiet){nothing.holds=holds;nothing.yaw=next.now?.yaw??0;nothing.inSheath=next.now?.inSheath??true;nothing.hilt=next.now?.hilt??null;nothing.mouth=next.now?.mouth??null;nothing.scene=next.now?.scene??true;nothing.struck=next.now?.struck??null;nothing.caught=next.now?.caught??null;nothing.fight=next.now?.fight??false;}rika.now=quiet?nothing:next.now;
   const useNative=nativeFrame&&!quiet&&!next.adapt&&next.nativePose===true;
   if(!useNative)nativeFrame=false;
   rika.take(dt,puppet.asset,puppet.body.saddle,{hands:next.hands??true,grip:!!next.grip,holds,carry:quiet?null:next.carry??null,nativePose:useNative,deferHelpers:!!sword});
   // while the skirt is a net of its own the copies for a distance, which have it in one with her, stand back
   if(wrap&&wrap.on!==laid){laid=wrap.on;lighter.near(laid);}
   if(sword)rika.grasp(dt,sword,next.on??holds);else{straps?.update(dt);cloak?.update(dt);}over.from(cloak?.worn==='fur'?cloak.cape?.made:null);over.sheathed(sheath?puppet.body.anchor:null);seen=posed=true;state=null;
  },
  take(dt,next=null){
   if(disposed||!worn)return false;if(puppet.worn)api.leave();if(!actor.isEnabled()){api.show(false);return false;}api.show(true);
   if(!(dt>0)&&!next&&posed){puppet.wear(true);change();twice=true;cloak?.again();return true;}
   api.begin(next?.ground??null);next?.before?.(dt);api.finish(dt,next??PLAIN);return true;
  },
  leave(){if(disposed||!puppet.worn)return;puppet.remember();if(twice){change();twice=false;}else{keep();rika.leave();}release.restore();const skipFrom=nativeFrame;nativeFrame=false;puppet.give(skipFrom);},
  // put somewhere else: cloth, breath and all that glides begin at rest there
  rest(){nativeFrame=false;rika.rest();release.rest();footing.rest();const s=puppet.body.saddle;s.position.setAll(0);s.rotationQuaternion.copyFromFloats(0,0,0,1);lap.hold=lap.lap=0;fade=0;seen=posed=false;},
  dispose(){if(disposed)return;api.leave();disposed=true;if(container.rikaNew===api)delete container.rikaNew;unmark();showOld();lighter.dispose();throwAway();puppet.dispose();meshes.length=0;look=state=null;},
 };
 // How her fingers lie round a hilt, and how the two skeletons stand to each other: read off her standing clip, on the copy alone.
 try{bare();puppet.copy();if(idle)puppet.sample(idle);puppet.settle();rika.closeLike(puppet.asset);rika.now=null;rika.take(0,puppet.asset,puppet.body.saddle,{holds:[false,true]});straps?.update(0);all();rika.rest();api.show(false);}
 catch(error){api.dispose();throw error;}
 hideOld();container.rikaNew=api;return api;
}
