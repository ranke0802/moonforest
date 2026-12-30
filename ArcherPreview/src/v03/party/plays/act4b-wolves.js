// The wolf that did not listen (the last line of c2-road; stage.js watch; until 2026-12-30 a painting over the dark, then for some hours three of them: chapter 1, which begins with what comes next, has one). She stands at the
// edge of the trees, a hand held out after him: he comes from behind her, past her and over the grass to the wagon, and springs at it; it stops, the horse goes up. Then her face. Nobody is bitten here.
// The beast is the plains' own (authored-monster-runtime.js guest), made as those are, never in the fight, given back with the picture.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';

// Metres in her own frame, on the way from her to the horse: [ahead, to her left] where he comes from; how far before the horse he lands, and on which side of it.
// From her right: the lens is over her right shoulder and has the open meadow there, so he is seen from half a second on, all the way. (From her left he was hidden by her hood for two of his three seconds, and there stands the hand cart: he ran
// through it; the photographer, 2026-12-30.) Outside of the trunk she stands at, a metre and more from it; as he comes past the lens he fills a twentieth of the picture.
export const WOLF=Object.freeze({kind:'gray-wolf.r1',from:Object.freeze([-2,-3.4]),lands:Object.freeze([2.35,1.3])});
// speed: metres a second, his far run in the fields (regular-wolf-spec.js); his legs go with it. Seconds: when the horse goes up, how long that takes, when the lens is on her face.
export const RUSH=Object.freeze({clip:'Wolf_Run_R5',loop:Object.freeze([1/30,17/30]),speed:6,rears:1.5,rearing:2.1,face:3.9});
// He springs with the last part of a clip of his: from which second of it to which, how fast, and how far on he is in it (in the measure of the model, every tenth of a second).
export const SPRING=Object.freeze({clip:'Run_Dodge_Lunge_R5',from:1.5,to:2.7,rate:1.5,on:Object.freeze([0,.20,.46,.69,.89,1.10,1.30,1.51,1.62])});
export function sprung(t){const {on,from}=SPRING,k=Math.max(0,(t-from)*10),i=Math.min(on.length-1,Math.floor(k)),j=Math.min(on.length-1,i+1);return on[i]+(on[j]-on[i])*(k-i);}
export default function make(stage){
 const turn=new Quaternion(),back=new Vector3();
 let beast=null,since=-1,closed=false,reared=0,turned=false;
 async function fetch(){
  const world=stage.api.world,guest=world?.authoredMonsters?.guest;if(!guest)return;const adapter=guest(WOLF.kind,{mapId:world.mapId,isCurrent:()=>!closed},()=>{});if(!adapter)return;
  try{await adapter.prepareVisible({isCurrent:()=>!closed});}catch(error){await adapter.dispose();if(error?.name!=='AbortError')throw error;return;}
  if(closed){await adapter.dispose();return;}
  const {actor,asset,animator,carrier,config}=adapter.encounter,scale=config.scale;for(const group of asset.animationGroups)group.stop();actor.setEnabled(false);
  // (pace: metres a second of his running clip at its own speed, measured on his paws)
  beast={adapter,actor,animator,carrier,scale,pace:(config.canineProfile?.runSourceSpeed??2.18)*scale,placed:false,x:0,z:0,dx:0,dz:1,far:0,at:0,run:0,spring:-1};
 }
 // From where he comes to where he lands: before the horse's middle as it stands before the wagon (story.js carriage: 3.55 m ahead of the wagon's own place).
 function sets(){
  const e=stage.people.get('e'),{at,yaw}=stage.set;if(!e)return;const hx=at.x+Math.sin(yaw)*3.9,hz=at.z+Math.cos(yaw)*3.9,l=Math.hypot(hx-e.x,hz-e.z)||1,ax=(hx-e.x)/l,az=(hz-e.z)/l,[f,s]=WOLF.from,[gap,side]=WOLF.lands;
  const x0=e.x+ax*f+az*s,z0=e.z+az*f-ax*s,x1=hx-ax*gap+az*side,z1=hz-az*gap-ax*side,d=Math.hypot(x1-x0,z1-z0)||1;Object.assign(beast,{placed:true,x:x0,z:z0,dx:(x1-x0)/d,dz:(z1-z0)/d,far:d,at:0,run:0,spring:-1});
 }
 // One frame of him: his clip at its second, and what that clip carries him by itself taken back (WolfEncounter.alignPose): where he is, is said here.
 function pose(clip,time,dt){
  const {animator,carrier,actor}=beast;animator.transition(clip,{clipTime:time,actionId:'told-'+clip,blendDuration:.1});animator.update(dt);const root=animator.root,q=root?.rotationQuaternion;if(!q||!carrier)return;
  Quaternion.RotationYawPitchRollToRef(-Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z)),0,0,turn);(carrier.rotationQuaternion??=Quaternion.Identity()).copyFrom(turn);
  back.set(-root.position.x,0,-root.position.z);back.rotateByQuaternionToRef(turn,back);carrier.position.copyFrom(back);actor.computeWorldMatrix(true);carrier.computeWorldMatrix(true);animator.ensurePoseCurrent?.();
 }
 function runs(dt){
  const {actor,scale}=beast,off=beast.far-sprung(SPRING.to)*scale,[first,long]=RUSH.loop;
  if(beast.spring<0){beast.at=Math.min(off,beast.at+RUSH.speed*dt);beast.run=(beast.run+dt*RUSH.speed/beast.pace)%long;if(beast.at>=off)beast.spring=SPRING.from;}
  else{beast.spring=Math.min(SPRING.to,beast.spring+dt*SPRING.rate);beast.at=off+sprung(beast.spring)*scale;}
  const x=beast.x+beast.dx*beast.at,z=beast.z+beast.dz*beast.at;actor.position.set(x,stage.height(x,z),z);actor.rotationQuaternion=null;actor.rotation.set(0,Math.atan2(beast.dx,beast.dz),0);
  if(beast.spring<0)pose(RUSH.clip,first+beast.run,dt);else pose(SPRING.clip,beast.spring,dt);if(!actor.isEnabled(false))actor.setEnabled(true);
 }
 return {
  // The picture does not wait for him: he is wanted at its end.
  prepare(){void fetch().catch(error=>console.warn('[MoonForest 0.4] the wolf',error));return Promise.resolve();},
  open(){since=-1;},
  act(what){if(what!=='wolves')return;since=0;reared=0;turned=false;if(beast)sets();stage.horse?.('Horse_Nervous');},
  update(dt){
   if(since<0)return;since+=dt;if(beast){if(!beast.placed)sets();if(beast.placed)runs(dt);}
   if(reared<1&&since>=RUSH.rears){reared=1;stage.horse?.('Horse_Rear');}
   if(reared<2&&since>=RUSH.rears+RUSH.rearing){reared=2;stage.horse?.('Horse_Nervous');}
   if(!turned&&since>=RUSH.face){turned=true;stage.cue({cam:'eface',e:{face:'worried'}});}
  },
  close(){closed=true;const one=beast;beast=null;if(one)void one.adapter.dispose();},
  inspect:()=>({wolf:!!beast,since,left:beast?+(beast.far-beast.at).toFixed(2):null}),
 };
}
