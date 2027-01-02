// The new Rika in the scenes, the saddle and with the animals: scenes.js on the one who is played (frame.js), and the word by which whoever poses the old skeleton finds her:
// getPlayer().metadata.rikaNew (told, stands, pace, touch, face, meets). It is there only while she is worn; without it nobody does anything that he did not do before.
// Also for whoever asks for "her meshes" (first person, the smith's bench) and for the character window.
//  attachScenes({world,actor,container,played}): once, after playNewRika(). Lifetime: that of `played`, which lets it go.
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {createStill} from '../party/party-rig.js';
import {HERO_NET,createHeroNet,heroNetOff} from '../hero-net.js';
import {fastOn} from '../../fast-switch.js';
import {createScenes} from './scenes.js';
import {FOLDS} from './pose.js';
import {mountWardrobe} from './wardrobe.js';

// How high her face is for the camera of a talk (story.js RIKA_FACE, talk-shots.js TALK.drop): her eyes are at 1.52 m, and it reckons with a top 17 cm over them.
export const FACE=1.69;
export function attachScenes({world,actor,container,played}){
 const {rika}=played,own=rika.rika,by=new Map();for(const node of [...container.transformNodes,...container.meshes])if(/^mixamorig:/.test(node.name))by.set(node.name.slice(10),node);
 const skins=rika.meshes.filter(mesh=>mesh.skeleton&&mesh.metadata?.moonforestOutline!==true&&!mesh.metadata?.skirtLining&&!mesh.metadata?.foldShade);for(const mesh of skins)mesh.metadata={...mesh.metadata,rikaNewBody:true,armFolds:FOLDS};
 const scenes=createScenes({rig:rika.rig,root:rika.root,scene:world.scene,game:name=>by.get(name)??null,meshes:skins,fit:()=>own.fit,fingers:()=>own.grip2,
  riding:()=>world.riding??null,pets:()=>world.chapterResidents?.pets??null,puppet:()=>rika.puppet,record:rika.record});
 const word=Object.freeze({told:scenes.told,stands:scenes.stands,pace:scenes.pace,touch:scenes.touch,face:FACE,height:rika.height,joint:rika.joint,meets:played.meets,skins,scenes});let moved=true,net=null;
 played.scene((dt,state)=>{moved=true;if(net&&plays())net.plays(dt);if(laid){laid='';rika.cloak?.needRest?.();}scenes.ask(dt,state);});played.scenes=scenes;if(rika.cloak)rika.cloak.beside=scenes.ride.keep;actor.metadata={...actor.metadata,rikaNew:word};
 // In first person her two arms are drawn once more before the lens, laid on the sword as she holds it: when both are where they stay (cast.js grasp is the last of a frame).
 const {grasp}=own;own.grasp=(...how)=>{grasp.apply(own,how);if(!(played.calm>1.5)||played.state.plain)known=false;else if(!known){known=true;stood();}if(world.firstPerson?.active)world.firstPerson.arms?.();};
 /** What is drawn of her: her own skins, the old one's sword and shield (not the old skin). */
 Object.defineProperty(played,'drawn',{get:()=>[...container.meshes.filter(mesh=>!mesh.skeleton),...rika.meshes]});
 // ---- the character window: on her feet, at ease, also when she sits on her horse; she is as before when it is drawn.
 const seat=createStill(rika.rig),at=new Vector3(),turned=new Quaternion(),root=rika.root;
 // No frame of the scene begins for this picture: every matrix and every joint of a skin is taken as it was last asked for (the sword was drawn where the game has it, a hand's breadth beside her hand and her sheath, 2026-12-30).
 const above=[],afresh=list=>{const bones=new Set();for(const m of list){if(!m.isEnabled?.())continue;above.length=0;for(let n=m;n;n=n.parent)above.push(n);while(above.length)above.pop().computeWorldMatrix(true);if(m.skeleton)bones.add(m.skeleton);}for(const b of bones)b.prepare(true);};
 function upright(draw,meshes){
  const p=actor.position;seat.store();at.copyFrom(root.position);turned.copyFrom(root.rotationQuaternion);
  try{return scenes.loose(()=>{for(let n=moved?14:1;n>0;n--)own.stand(1/60,p.x,p.y,p.z,actor.rotation.y);moved=false;afresh(meshes);return draw();});}
  finally{seat.set();root.position.copyFrom(at);root.rotationQuaternion.copyFrom(turned);root.computeWorldMatrix(true);}
 }
 // At ease: as she stood when she last did so for a while, sword in its sheath, hand on the hilt. (Who opened the window while she put her sword away saw her stand still in that very moment, head bent, hair before
 // her face.) Kept is where her joints are, and where sheath and sword hang on her; her cape hangs down anew. Nothing of the game's is touched: sword and sheath are put back to the bit.
 const ease=createStill(rika.rig),hangs=['anchor','sword'].map(name=>({name,of:new Matrix(),p:new Vector3(),q:new Quaternion(),s:new Vector3(),n:null})),M=new Matrix(),N=new Matrix();let known=false,kept=false,laid='';
 function stood(){ease.store();root.computeWorldMatrix(true).invertToRef(N);for(const o of hangs){const n=rika.puppet.body[o.name];o.n=null;if(!n?.rotationQuaternion)return;n.computeWorldMatrix(true).multiplyToRef(N,o.of);}kept=true;}
 function atEase(draw,meshes){
  rika.take(0);const {cloak}=rika;
  if(!kept||played.calm>.6||hangs.some(o=>!rika.puppet.body[o.name]?.rotationQuaternion)){
   if(cloak&&cloak.ready&&(laid!==cloak.worn||cloak.dirty)){
    afresh(rika.meshes);cloak.rest();
    if(cloak.worn==='fur')for(let i=0;i<12;i++)cloak.update(1/60);
    laid=cloak.worn;
   }
   rika.over.from(cloak?.worn==='fur'?cloak.cape?.made:null);rika.over.sheathed(rika.sheath?rika.puppet.body.anchor:null);
   afresh(meshes);try{return draw();}finally{if(cloak?.worn&&cloak.worn!=='none')laid=cloak.worn;rika.leave();}
  }
  seat.store();at.copyFrom(root.position);turned.copyFrom(root.rotationQuaternion);for(const o of hangs){const n=o.n=rika.puppet.body[o.name];o.p.copyFrom(n.position);o.q.copyFrom(n.rotationQuaternion);o.s.copyFrom(n.scaling);}
  try{
   ease.set();root.position.copyFrom(actor.position);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,actor.rotation.y,root.rotationQuaternion);root.computeWorldMatrix(true);for(const {node} of rika.rig.joints)node.computeWorldMatrix(true);
   for(const {n,of} of hangs){above.length=0;for(let u=n.parent;u;u=u.parent)above.push(u);while(above.length)above.pop().computeWorldMatrix(true);of.multiplyToRef(root.getWorldMatrix(),M);if(n.parent)M.multiplyToRef(n.parent.getWorldMatrix().invertToRef(N),M);M.decompose(n.scaling,n.rotationQuaternion,n.position);n.markAsDirty();n.computeWorldMatrix(true);}
   rika.straps?.update(0);if(cloak&&(laid!==cloak.worn||cloak.dirty)&&cloak.ready){cloak.rest();if(cloak.worn==='fur')for(let i=0;i<24;i++)cloak.update(1/60);laid=cloak.worn;}
   rika.over.from(cloak?.worn==='fur'?cloak.cape?.made:null);rika.over.sheathed(rika.sheath?rika.puppet.body.anchor:null);afresh(meshes);return draw();
  }finally{for(const {n,p,q,s} of hangs){n.position.copyFrom(p);n.rotationQuaternion.copyFrom(q);n.scaling.copyFrom(s);n.markAsDirty();}seat.set();root.position.copyFrom(at);root.rotationQuaternion.copyFrom(turned);root.markAsDirty();root.computeWorldMatrix(true);if(cloak?.worn&&cloak.worn!=='none')laid=cloak.worn;rika.leave();}
 }
 // (a window opened in the middle of a roll: her skirt is a net of its own then, laid on her thighs as they were in the roll, page/skirt-wrap.js. Standing she has her own.)
 function inHerSkirt(draw){const fit=own.fit,wrap=fit?.wrap,was=wrap?.off()??0;if(!was)return draw();const {mesh}=fit.lining,seen=mesh.isVisible;mesh.isVisible=true;try{return draw();}finally{wrap.again(was);mesh.isVisible=seen;}}
 played.figure=riding=>{
  if(!rika.shown)return null;const sheath=world.warriorScabbard?.scabbardAnchor?.getChildMeshes?.(false)??[],belt=world.warriorScabbard?.beltHarnessMesh;
  // In the saddle too she is seen as she last stood, sword and sheath on her. Who has not yet seen her stand (a game that begins on horseback) sees her without them: they are still in the saddle.
  const sits=!!riding&&!kept,seated=new Set(sits?[...sheath,...rika.sheath?.meshes??[],...rika.straps?.mesh?[rika.straps.mesh,...rika.straps.mesh.getChildMeshes(true)]:[]]:[]),meshes=sits?rika.meshes.filter(m=>!seated.has(m)):[...new Set([...played.drawn,...sheath,...belt?[belt]:[]])];
  return {height:rika.height,level:true,seen:()=>rika.cloak?.again(),meshes,stand:draw=>inHerSkirt(()=>sits?upright(draw,meshes):atEase(draw,meshes))};
 };
 // While she is small in the picture fewer of her triangles are drawn (hero-net.js; ?heronet=0: always all of them): the same corners under a shorter list, her face and her hands whole; whoever comes near sees all
 // of her. Her cape has nets of its own (page/src/fur-cape/fine.js), the sword stays whole (a blade that ends at the sheath's mouth needs its corners).
 function small(after=0){
  const body=rika.record.encounter.asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices?.()>0&&m.metadata?.moonforestOutline!==true),bone=body[0]?.skeleton.bones.find(b=>/(^|[: .])Head$/.test(b.name));if(!bone)return null;
  const eyes=()=>{let low=Infinity,high=-Infinity;for(const m of body){const p=m.getVerticesData('position');for(let i=1;i<p.length;i+=3){if(p[i]<low)low=p[i];if(p[i]>high)high=p[i];}}
   const metre=(high-low)/rika.height,eye=rika.record.living?.eyePoint,at=eye?Vector3.TransformCoordinates(Vector3.FromArray(eye),Matrix.Invert(bone.getAbsoluteInverseBindMatrix())):new Vector3(0,low+(FACE-.17)*metre,.08*metre);/* (no sheet of her face: about where they are) */return [at.x/metre,(at.y-low)/metre,at.z/metre];};
  const fineTier=fastOn('heronet1mm'),gearInk=fineTier&&fastOn('gearlod');
  const net_=createHeroNet({scene:world.scene,root:rika.root,meshes:rika.record.encounter.asset.meshes,height:rika.height,key:'rika-new',closed:()=>world.heroNear?.()??false,eyes,care:HERO_NET.shell,steady:m=>!!m.skeleton/* (her head: page/src/battle-face.js moves her chin) */,after,errors:fineTier?[...HERO_NET.errors,.001]:HERO_NET.errors,inkErrors:gearInk?[...HERO_NET.errors.map(e=>e*HERO_NET.shell.ink),.001]:null,pause:fineTier?.05:HERO_NET.pause});
  void net_.settled.then(()=>{if(!world.scene?.isDisposed&&fastOn('heronetoneink'))rika.rejoinInk?.();});
  return net_;
 }
 // (seconds of play: no told scene, no talk, no window that stops the game)
 const plays=()=>{const v=world.v03;return !!v?.playing&&!v.blocksGame&&!v.story?.sceneActive&&!v.story?.dialogueOpen;};
 played.small=small;net=played.net=heroNetOff()?null:small(HERO_NET.after);
 // What she wears over her shoulders, in the character window: what was chosen can be seen when its cloth and paint are there.
 const hung=async()=>{for(let n=0;n<100&&rika.cloak&&!rika.cloak.ready&&rika.worn;n++)await new Promise(done=>setTimeout(done,50));};
 played.wardrobe=(host,changed)=>mountWardrobe({host,changed,hung});
 const {dispose}=played;played.dispose=()=>{if(actor.metadata?.rikaNew===word){const {rikaNew,...rest}=actor.metadata;void rikaNew;actor.metadata=rest;}net?.dispose(true);scenes.dispose();dispose();};
 return scenes;
}
