// The Chain of Light (빛의 사슬, 2026-11-30, user): worn in the shield slot, the shield button throws it.
// - Tap (shorter than CHAIN_RULES.holdSeconds): the foe being fought (combat-target.js), else the
//   nearest foe in a forward cone, else a tree or rock in that cone (scenery-strikes.js
//   findSceneryHook), else the chain flies out and falls.
// - Hold: a crosshair at the screen centre (chain-hud.js); the warrior turns with the camera (the
//   touch finger on the button turns it, main.js). Let go: the chain flies along the camera's centre
//   ray (chain-ray.js) to a foe, a tree, rock, building, wall, cliff face or the ground, 30 m at most.
// - A foe is bound through the one outside hold every encounter honours (BossEncounter.holdExternally:
//   rooted, AI paused, attack cancelled, no damage), wrapped in rings and pulled towards the warrior
//   as the warrior is pulled towards it. Their masses determine both distances. The line stays for the whole
//   bind until released. Bosses recover control while the tether remains visible.
// - A hooked point pulls the warrior to it, up as well: the jump carries him (warrior-jump.js carry,
//   so the air rules, gravity and landing are the jump's own). Horizontal travel goes through the
//   map's navigation. The anchor stays latched on arrival; a short press releases it.
//   A high fall lands in a roll (breakfall).
// - While attached, holding and releasing aims a replacement; an unattached airborne tap throws along the view (no cooldown; CHAIN_RULES.airChains per
//   flight). A new chain that takes hold lets the old one go; one that misses lets the warrior fall.
// - A miss flies the full 30 m, its head falls for a moment and the chain comes back with its sag.
// Drawing: one mesh of thin instances of one link geometry (two lines at most), one mesh of rings for
// the bound foe, both bounded, one emissive material; a small coil on the left hand shares the material (the
// shield is hidden while the chain is worn). The links are written before render, after the animation
// and the pose layers, from the hand's final pose. Idle: neither mesh draws.
// Lifetime: created when the chain is worn on a map (boot.js), its shader prepared then; everything
// it made (meshes, material, the before-render observer) is released on unequip, on leaving the map
// and on dispose. Nothing here allocates per frame.
import {sampleRotationKeys} from './strike-whip.js';
import {Mesh,Quaternion,ShaderMaterial,Vector3,VertexData} from '@babylonjs/core';
import {TimingTools} from '@babylonjs/core/Misc/timingTools.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CHAIN_RULES,CHAIN_PLAYER_KG,foeWeight,foeBind,resistsSustainedBind,foeHoldHeight} from './data/light-chain.js';
import {JUMP} from './warrior-jump.js';
import {cameraRay,castChainRay,livingFoe} from './chain-ray.js';
// Math.hypot boxes its arguments (about 17 bytes a call in V8); the frame paths use this instead.
const hyp=(a,b,c=0)=>Math.sqrt(a*a+b*b+c*c);
const reachOf=(foe,origin)=>{const p=foe.actor.position;return hyp(p.x-origin.x,p.z-origin.z)-(foe.radius??.5);};

// One link: a stadium-shaped ring in the local X-Z plane, long axis +Z (metres). Sized to read on a
// phone at the default camera distance (2026-11-30: the first links, 1.4 cm tube, drew 2.5 px).
export const LINK=Object.freeze({radius:.055,straight:.15,tube:.022,around:10,sides:5});
const CHEST=1.1;
const SHIELD_PARTS=/^(Bunnyguard_Shield|Shield_)/;
const GOLD=[1,.86,.46];
const COIL_SCALE=.6;

export function linkGeometry({radius:R,straight:L,tube:r,around:S,sides:T}=LINK){
 const perimeter=2*L+2*Math.PI*R,positions=[],normals=[],indices=[];
 for(let i=0;i<S;i++){
  let u=perimeter*i/S,cx,cz,nx,nz;
  if(u<L){cx=R;cz=-L/2+u;nx=1;nz=0;}
  else if((u-=L)<Math.PI*R){const a=u/R;cx=R*Math.cos(a);cz=L/2+R*Math.sin(a);nx=Math.cos(a);nz=Math.sin(a);}
  else if((u-=Math.PI*R)<L){cx=-R;cz=L/2-u;nx=-1;nz=0;}
  else{u-=L;const a=Math.PI+u/R;cx=R*Math.cos(a);cz=-L/2+R*Math.sin(a);nx=Math.cos(a);nz=Math.sin(a);}
  for(let j=0;j<T;j++){
   const p=2*Math.PI*j/T,c=Math.cos(p),s=Math.sin(p);
   positions.push(cx+r*c*nx,r*s,cz+r*c*nz);normals.push(c*nx,s,c*nz);
  }
 }
 for(let i=0;i<S;i++)for(let j=0;j<T;j++){
  const a=i*T+j,b=((i+1)%S)*T+j,c=((i+1)%S)*T+(j+1)%T,d=i*T+(j+1)%T;
  indices.push(a,d,b,b,d,c);
 }
 const data=new VertexData();data.positions=positions;data.normals=normals;data.indices=indices;return data;
}
// Centre to centre of two links in a chain (each passes through the next).
export const LINK_PITCH=LINK.straight+2*LINK.radius-2*LINK.tube*.9;

const vertexSource=`precision highp float;
attribute vec3 position;attribute vec3 normal;
#include<instancesDeclaration>
uniform mat4 viewProjection;
varying vec3 vWorld;varying vec3 vNormal;
void main(void){
 #include<instancesVertex>
 vec4 p=finalWorld*vec4(position,1.0);vWorld=p.xyz;vNormal=(finalWorld*vec4(normal,0.0)).xyz;
 gl_Position=viewProjection*p;
}`;
const fragmentSource=cave=>`precision mediump float;
varying vec3 vWorld;varying vec3 vNormal;
uniform vec3 cameraPosition;uniform vec3 chainColor;uniform float chainTime;uniform float chainGlow;
${cave?CAVE_FOG_GLSL:''}
void main(void){
 ${cave?'if(caveFogHidesInk(vWorld))discard;':''}
 // 2026-12-23: flat yellow with a white rim read as plastic. Now light inside worked metal: a white-gold heart where a
 // link faces the eye, amber toward its sides, an ink line round it like everything else in this world, and a short
 // bright run of light that travels out along the chain.
 vec3 n=normalize(vNormal),v=normalize(cameraPosition-vWorld);
 float facing=abs(dot(n,v)),beat=0.5+0.5*sin(fract(dot(vWorld,vec3(2.3,1.7,2.9))*0.4775-chainTime*1.4324)*6.2832);
 float run=beat*beat*beat*beat*beat,top=0.5+0.5*n.y;
 vec3 amber=vec3(0.50,0.25,0.07)+vec3(0.14,0.09,0.03)*top;
 vec3 c=mix(amber,chainColor*(0.80+0.20*top),smoothstep(0.30,0.62,facing));
 c=mix(c,vec3(1.0,0.97,0.86),smoothstep(0.62,0.98,facing)*(0.30+0.55*run+0.25*chainGlow));
 c+=chainColor*run*(0.16+0.22*chainGlow);
 gl_FragColor=vec4(mix(vec3(0.075,0.045,0.035),c,smoothstep(0.16,0.36,facing)),1.0);
}`;
function chainMaterial(scene,cave){
 const material=new ShaderMaterial('v03-light-chain',scene,{vertexSource,fragmentSource:fragmentSource(cave)},{
  attributes:['position','normal'],
  uniforms:['world','viewProjection','cameraPosition','chainColor','chainTime','chainGlow',...(cave?['caveFogRect','caveFogActive','caveFogOrigin']:[])],
  samplers:cave?['caveFogMap']:[],
 });
 material.setColor3('chainColor',{r:GOLD[0],g:GOLD[1],b:GOLD[2]});material.setFloat('chainTime',0);material.setFloat('chainGlow',0);
 if(cave){bindCaveFogMaterial(scene,material);material.onBindObservable.add(()=>bindCaveFogMaterial(scene,material,material._activeEffect));}
 return material;
}
// A link's matrix (Babylon's row layout: X, Y, Z axes then the position).
function writeLink(m,i,px,py,pz,fx,fy,fz,sx,sy,sz,ux,uy,uz){
 const o=i*16;
 m[o]=sx;m[o+1]=sy;m[o+2]=sz;m[o+3]=0;m[o+4]=ux;m[o+5]=uy;m[o+6]=uz;m[o+7]=0;
 m[o+8]=fx;m[o+9]=fy;m[o+10]=fz;m[o+11]=0;m[o+12]=px;m[o+13]=py;m[o+14]=pz;m[o+15]=1;
}
// The coil on the hand, in hand space (metres after the hand's scale is undone): a turn and a
// quarter around the wrist, in smaller links.
function coilMatrices(count){
 const m=new Float32Array(count*16),k=COIL_SCALE;
 for(let i=0;i<count;i++){
  const a=i/count*2.5*Math.PI,r=.075,y=-.05+.06*i/count;
  const fx=-Math.sin(a)*k,fz=Math.cos(a)*k,nx=Math.cos(a),nz=Math.sin(a);
  // Alternate links lie flat and upright, as in a real chain.
  if(i&1)writeLink(m,i,r*nx,y,r*nz,fx,0,fz,0,k,0,-nx*k,0,-nz*k);
  else writeLink(m,i,r*nx,y,r*nz,fx,0,fz,nx*k,0,nz*k,0,k,0);
 }
 return m;
}
const defaultPrepare=meshes=>prepareModelShaders({meshes},{includeInstanceVariants:false,keepPrograms:false});

// The chain lines (one mesh), the rings on a bound foe (one mesh) and the coil, using the same link shape
// and one material. Lines and rings are written between begin() and end().
export function createChainVisual(scene,{cave=false,links=CHAIN_RULES.links,lines=2,coilLinks=CHAIN_RULES.coilLinks,
 rings=CHAIN_RULES.rings,ringLinks=CHAIN_RULES.ringLinks,prepare=defaultPrepare}={}){
 const chain=new Mesh('v03-light-chain',scene),coil=new Mesh('v03-light-chain-coil',scene),wrap=new Mesh('v03-light-chain-rings',scene),material=chainMaterial(scene,cave);
 // Babylon stores thin-instance world0..3 attributes on Geometry. Each draw needs its own
 // geometry so the wrist coil cannot replace the flight or binding ring matrices.
 const shape=linkGeometry();
 for(const mesh of [chain,coil,wrap])shape.applyToMesh(mesh);
 const capacity=links*lines,ringCapacity=rings*ringLinks,matrices=new Float32Array(capacity*16),ringMatrices=new Float32Array(ringCapacity*16),coilData=coilMatrices(coilLinks);
 for(const mesh of [chain,coil,wrap]){mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.checkCollisions=false;}
 // World-space instances: no culling box to keep in step, never culled while shown.
 for(const [mesh,data] of [[chain,matrices],[wrap,ringMatrices]]){
  mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;
  writeLink(data,0,0,0,0,0,0,1,1,0,0,0,1,0);
  mesh.thinInstanceSetBuffer('matrix',data,16,false);mesh.thinInstanceCount=1;
  mesh.freezeWorldMatrix();mesh.setEnabled(false);
 }
 coil.thinInstanceSetBuffer('matrix',coilData,16,true);coil.setEnabled(false);
 let disposed=false,ready=false,failed=false,hand=null,time=0,shown=0,ringsShown=0,cursor=0,ringCursor=0;
 const preparation=Promise.resolve().then(()=>disposed?null:prepare([chain,coil,wrap])).then(()=>{if(!disposed)ready=true;},error=>{failed=true;if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] light chain preparation',error);});
 const scratch={m:null};
 function show(mesh,count,was){
  if(count){mesh.thinInstanceCount=count;mesh.thinInstanceBufferUpdated('matrix');if(!was)mesh.setEnabled(true);}
  else if(was)mesh.setEnabled(false);
  return count;
 }
 const api={chain,coil,wrap,material,preparation,capacity,ringCapacity,
  get ready(){return ready;},get failed(){return failed;},get shownLinks(){return shown;},get shownRingLinks(){return ringsShown;},
  // The instance buffers as written (inspection and tests: link i's position is [i*16+12..14]).
  get matrices(){return matrices;},get ringMatrices(){return ringMatrices;},
  begin(){cursor=0;ringCursor=0;},
  // One line from `from` to `to` (world points): sag lowers its middle (metres) as a parabola, each
  // link along the curve. At most `links` per line; a longer line spaces them out. Returns the count.
  line(from,to,sag=0){
   if(disposed)return 0;
   const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,length=hyp(dx,dy,dz);
   if(length<.05)return 0;
   const count=Math.min(links,capacity-cursor,Math.max(1,Math.ceil(length/LINK_PITCH)));
   for(let i=0;i<count;i++){
    const t=(i+.5)/count,drop=sag*4*t*(1-t),slope=sag*4*(1-2*t);
    let fx=dx,fy=dy-slope,fz=dz;const f=hyp(fx,fy,fz);fx/=f;fy/=f;fz/=f;
    // Side axis: level and across the chain (a straight-up chain takes world X).
    let sx=fz,sz=-fx;const side=hyp(sx,sz);if(side<1e-4){sx=1;sz=0;}else{sx/=side;sz/=side;}
    const ux=fy*sz,uy=fz*sx-fx*sz,uz=-fy*sx;
    const px=from.x+dx*t,py=from.y+dy*t-drop,pz=from.z+dz*t,j=cursor+i;
    if(j&1)writeLink(matrices,j,px,py,pz,fx,fy,fz,ux,uy,uz,-sx,0,-sz);
    else writeLink(matrices,j,px,py,pz,fx,fy,fz,sx,0,sz,ux,uy,uz);
   }
   cursor+=count;return count;
  },
  // One ring of links around (cx,cy,cz): radius, a tilt (rise per metre along X and Z), the links'
  // scale (an unwrap shrinks them) and the turn of its first link.
  ring(cx,cy,cz,radius,tiltX,tiltZ,scale,turn){
   if(disposed||!(radius>0)||!(scale>0))return 0;
   const count=Math.min(ringLinks,ringCapacity-ringCursor,Math.max(8,Math.round(2*Math.PI*radius/LINK_PITCH)));
   for(let i=0;i<count;i++){
    const a=turn+2*Math.PI*i/count,c=Math.cos(a),s=Math.sin(a);
    const px=cx+radius*c,py=cy+radius*(tiltX*c+tiltZ*s),pz=cz+radius*s;
    let fx=-s,fy=tiltZ*c-tiltX*s,fz=c;const f=hyp(fx,fy,fz)/scale;fx/=f;fy/=f;fz/=f;
    const j=ringCursor+i;
    if(j&1)writeLink(ringMatrices,j,px,py,pz,fx,fy,fz,0,scale,0,-c*scale,0,-s*scale);
    else writeLink(ringMatrices,j,px,py,pz,fx,fy,fz,c*scale,0,s*scale,0,scale,0);
   }
   ringCursor+=count;return count;
  },
  end(glow=0){
   if(disposed)return;
   shown=show(chain,cursor,shown);ringsShown=show(wrap,ringCursor,ringsShown);
   if(shown||ringsShown)material.setFloat('chainGlow',glow);
  },
  // One line on its own (begin, line, end).
  draw(from,to,sag=0,glow=0){api.begin();const count=api.line(from,to,sag);api.end(glow);return count;},
  hide(){if(shown){chain.setEnabled(false);shown=0;}if(ringsShown){wrap.setEnabled(false);ringsShown=0;}},
  tick(dt){if(dt>0){time=(time+dt)%600;material.setFloat('chainTime',time);}},
  // The coil follows the left hand; the hand's own scale is undone so the coil is sized in metres.
  bindHand(node){
   if(disposed||node===hand)return;
   hand=node??null;coil.parent=hand;
   if(!hand){coil.setEnabled(false);return;}
   hand.computeWorldMatrix?.(true);scratch.m=hand.getWorldMatrix?.()?.m;
   const scale=scratch.m?hyp(scratch.m[0],scratch.m[1],scratch.m[2]):1;
   coil.scaling.setAll(scale>1e-6?1/scale:1);coil.position.setAll(0);coil.setEnabled(true);
  },
  get hand(){return hand;},
  dispose(){
   if(disposed)return;disposed=true;hand=null;
   coil.parent=null;coil.dispose();wrap.dispose();chain.dispose();material.dispose();
   // Babylon announces mesh additions on its next task. If a map removes its listeners in the
   // meantime, its reused notification state can hold the disposed ring and material indefinitely.
   const added=scene.onNewMeshAddedObservable;
   TimingTools.SetImmediate(()=>{
    const state=added._eventState,last=state?.lastReturnValue;
    if(last===wrap||last===chain||last===coil)state.lastReturnValue=undefined;
   });
  },
 };
 return api;
}

// ---------------------------------------------------------------------------------------------
// Targeting and the pull (pure: tests/v03-light-chain.test.js).
// A tap. origin: the player's feet; yaw: the facing (forward is (sin yaw, cos yaw)). sight(a,b):
// nothing in between. findScenery(origin, dirX, dirZ, range, cosHalf): a tree or rock {point, material}.
export function pickChainTarget({origin,yaw,lock=null,foes=[],sight=()=>true,findScenery=()=>null,rules=CHAIN_RULES}){
 const fx=Math.sin(yaw),fz=Math.cos(yaw),half=rules.coneDegrees*Math.PI/360,range=rules.range;
 if(livingFoe(lock)&&reachOf(lock,origin)<=range&&sight(origin,lock.actor.position))return {kind:'foe',foe:lock};
 let best=null,nearest=Infinity;
 for(let i=0;i<foes.length;i++){
  const foe=foes[i];if(!livingFoe(foe))continue;
  const p=foe.actor.position,dx=p.x-origin.x,dz=p.z-origin.z,d=hyp(dx,dz),r=foe.radius??.5;
  if(d-r>range||d>=nearest)continue;
  // The cone widens by the foe's own body; a foe touching the warrior counts when it is in front.
  const ahead=d>1e-4?(dx*fx+dz*fz)/d:1,allowed=d<=r+.6?0:Math.cos(Math.min(Math.PI/2,half+Math.atan2(r,d)));
  if(ahead<allowed||!sight(origin,p))continue;
  best=foe;nearest=d;
 }
 if(best)return {kind:'foe',foe:best};
 const hook=findScenery(origin,fx,fz,range,Math.cos(half));
 if(hook?.point)return {kind:'scenery',point:hook.point,material:hook.material??'stone'};
 return {kind:'miss',point:{x:origin.x+fx*range,y:origin.y+CHEST,z:origin.z+fz*range}};
}
// Opposite impulses preserve the horizontal centre of mass. The same eased progress must be
// applied to both endpoints each frame. A body blocked by navigation stops on its own side.
export function planPull({player,foe,playerRadius=.34,foeRadius=.5,playerWeight=CHAIN_PLAYER_KG,foeWeight,anchored=false,viewGap=0,rules=CHAIN_RULES}){
 const dx=foe.x-player.x,dz=foe.z-player.z,d=hyp(dx,dz);
 const gap=Math.max(anchored?rules.zipTo:rules.meetGap,playerRadius+foeRadius+.15,viewGap);
 const limit=Math.max(rules.minTugMeters,rules.tugMeters*playerWeight/foeWeight);
 const closable=d>gap?Math.min(d-gap,limit)/d:0;
 const playerShare=anchored?1:foeWeight/(playerWeight+foeWeight);
 const advance=closable*playerShare,retreat=closable*(1-playerShare);
 return {mover:anchored?'player':'both',playerTo:{x:player.x+dx*advance,z:player.z+dz*advance},
  foeTo:{x:foe.x-dx*retreat,z:foe.z-dz*retreat}};
}

// ---------------------------------------------------------------------------------------------
// The running chain.
const ease=t=>1-(1-t)*(1-t)*(1-t);
const smooth=t=>t*t*(3-2*t);
// Phases of a line: throw (still in the hand), out, bite (taking hold), pull, hang, bound (a foe's
// beat after the pull), drop (a miss falling), back (coming home), idle.
const WORKING=new Set(['throw','out','bite','pull','hang']);
// A point reached lower than this above the ground is stood on, not hung from.
const HANG_FROM=.3;
const NONE=Object.freeze([]);
const TAUT=new Set(['bite','pull','hang','anchor','bound']);
const PHASE_ORDER=['idle','back','drop','anchor','bound','throw','out','bite','pull','hang'];
function makeLine(){return {phase:'idle',kind:null,foe:null,held:false,anchored:false,mover:null,material:'stone',timer:0,
 head:new Vector3(),aim:new Vector3(),vel:new Vector3()};}

export function createLightChain({scene,cave=false,battle=null,getWorld=()=>null,getPlayer=()=>null,getController=()=>null,getHand=()=>null,getHead=()=>null,getCamera=()=>null,
 lockFoe=()=>null,noteFoe=()=>{},findScenery=()=>null,constrainPlayer=null,playerRadius=()=>.34,
 feel=()=>{},sound=()=>{},prepare=defaultPrepare,rules=CHAIN_RULES}={}){
 // The stride plays on the whole rig. Sample only the throwing arm from the
 // authored shield push while moving, using the same clip clock as the throw.
 let armClip=null,armTracks=[],armApplied=false;
 function restoreArm(){
  if(!armApplied)return;
  for(const row of armTracks){
   const q=row.node.rotationQuaternion;
   if(q&&q.equals(row.written))q.copyFrom(row.before);
  }
  armApplied=false;
 }
 function runningThrowPose(result,animator){
  if(!equipped||result.state!=='chainThrow'||!result.moving||result.airborne)return;
  const group=animator?.clips?.shieldPush;
  if(!group)return;
  if(armClip!==group){
   armClip=group;armTracks=[];
   for(const {target,animation} of group.targetedAnimations){
    if(animation.targetProperty!=='rotationQuaternion'||!/^mixamorig:Left(Shoulder|Arm|ForeArm|Hand.*)$/.test(target.name))continue;
    const keys=animation.getKeys();
    if(keys.length&&target.rotationQuaternion)armTracks.push({node:target,keys,fps:animation.framePerSecond,before:new Quaternion(),written:new Quaternion()});
   }
  }
  const blend=Math.min(1,result.actionElapsed/.10);
  for(const row of armTracks){
   const q=row.node.rotationQuaternion;row.before.copyFrom(q);
   sampleRotationKeys(row.keys,group.from+result.clipTime*row.fps,row.written);
   Quaternion.SlerpToRef(row.before,row.written,blend,q);row.written.copyFrom(q);
  }
  armApplied=true;
 }
 let equipped=false,visual=null,disposed=false,cooldown=0,actionId=null,shot=-1,airChains=0,observer=null,lastLength=0;
 const lines=[makeLine(),makeLine()];
 const press={down:false,detached:false,attached:-1,source:null,time:0,screenY:rules.aimScreenY,aiming:false,drag:0,hook:'miss',clock:0};
 const flight={active:false,line:-1,time:0,seconds:0,arc:0,stalls:0,from:new Vector3(),to:new Vector3(),worldY:0};
 const hang={active:false,line:-1,height:0};
 const pull={active:false,line:-1,time:0,seconds:0,progress:0,grounded:false,foeDelta:new Vector3(),playerDelta:new Vector3()};
 const rings={foe:null,phase:'off',t:0,turn:0};
 const shield=[],hidden=[];let shieldHand=null;
 const worn={at:null,scene:null,way:new Vector3()};
 const hand=new Vector3(),drawHand=new Vector3(),before=new Vector3(),rayO=new Vector3(),rayD=new Vector3();
 const hit={kind:'miss',foe:null,material:null,t:0,x:0,y:0,z:0};
 function world(){return getWorld?.()??null;}
 function jump(){return getController?.()?.jump??null;}
 function handPosition(out){
  const node=getHand?.(),player=getPlayer?.();
  if(!node){if(player){out.copyFrom(player.position);out.y+=CHEST;}return out;}
  // Babylon propagates a forced update up the parent chain itself.
  const m=node.computeWorldMatrix(true).m;out.set(m[12],m[13],m[14]);return out;
 }
 function foePoint(foe,out){const p=foe.actor.position;out.set(p.x,p.y+foeHoldHeight(foe),p.z);return out;}
 // The shield and its straps are hidden while the chain is worn, and kept hidden if riding or a
 // story pose shows them again.
 function scanShield(node){
  shieldHand=node;shield.length=0;
  for(const mesh of node?.getChildMeshes?.(false)??[])if(SHIELD_PARTS.test(mesh.name))shield.push(mesh);
 }
 function keepShieldHidden(){
  for(let i=0;i<shield.length;i++){const mesh=shield[i];if(!mesh.isDisposed?.()&&mesh.isEnabled(false)){mesh.setEnabled(false);if(!hidden.includes(mesh))hidden.push(mesh);}}
 }
 function restoreShield(){for(const mesh of hidden)if(!mesh.isDisposed?.())mesh.setEnabled(true);hidden.length=0;shield.length=0;shieldHand=null;}
 function bindHand(){
  const node=getHand?.()??null;
  if(node!==shieldHand){restoreShield();scanShield(node);}
  keepShieldHidden();visual?.bindHand(world()?.firstPerson?.hand??getPlayer?.()?.metadata?.rikaNew?.joint('LeftHand')??node);
 }
 function ensureVisual(){
  if(!visual&&scene&&!scene.isDisposed){
   visual=createChainVisual(scene,{cave,links:rules.links,coilLinks:rules.coilLinks,rings:rules.rings,ringLinks:rules.ringLinks,prepare});
   observer=scene.onBeforeRenderObservable.add(draw);
  }
  return visual;
 }
 function dropVisual(){if(observer){scene?.onBeforeRenderObservable?.remove(observer);observer=null;}visual?.dispose();visual=null;}
 const airborne=()=>{const j=jump();return flight.active||hang.active||!!(j&&(j.airborne||j.carried));};
 function busyOnGround(){
  if(flight.active||pull.active||hang.active)return true;
  for(let i=0;i<lines.length;i++)if(WORKING.has(lines[i].phase))return true;
  return false;
 }

 // ----- the warrior's flight (carried by the jump) -----
 function endFlight(){
  flight.active=false;hang.active=false;flight.line=-1;hang.line=-1;
  jump()?.uncarry?.();
 }
 function startFlight(tx,ty,tz,arc,index){
  const player=getPlayer?.(),j=jump();if(!player)return false;
  const height=j&&(j.airborne||j.carried)?Math.max(0,j.height):0;
  flight.from.set(player.position.x,player.position.y+height,player.position.z);flight.to.set(tx,ty,tz);
  const travel=hyp(tx-flight.from.x,ty-flight.from.y,tz-flight.from.z);
  if(travel<(lines[index].kind==='foe'?1e-6:.05))return false;
  flight.seconds=Math.max(rules.minMove,Math.min(rules.maxMove,travel/rules.zipSpeed));flight.time=0;flight.stalls=0;flight.arc=arc;
  flight.line=index;flight.active=true;flight.worldY=flight.from.y;hang.active=false;hang.line=-1;
  j?.carry?.(height,0,0,0);
  face(player,flight.to);
  sound('slash',{position:player.position,volume:.45,rate:.8});
  return true;
 }
 function movePlayer(player,w,x,z){
  before.copyFrom(player.position);
  player.position.x=x;player.position.z=z;
  if(constrainPlayer)constrainPlayer(before);else w?.navigation?.constrain?.(player.position,before,playerRadius());
  w?.terrain?.place?.(player.position);
 }
 function stepFlight(dt){
  const player=getPlayer?.(),w=world(),j=jump();if(!player){endFlight();return;}
  flight.time+=dt;const t=Math.min(1,flight.time/flight.seconds),k=ease(t),f=flight.from,to=flight.to;
  const x=f.x+(to.x-f.x)*k,z=f.z+(to.z-f.z)*k,lineY=f.y+(to.y-f.y)*k,y=lineY+flight.arc*4*t*(1-t);
  movePlayer(player,w,x,z);
  const ground=player.position.y,height=Math.max(0,y-ground),inverse=dt>0?1/dt:0;
  const vx=(player.position.x-before.x)*inverse,vz=(player.position.z-before.z)*inverse,vy=(ground+height-flight.worldY)*inverse;
  flight.worldY=ground+height;
  if(j?.carry)j.carry(height,vx,vy,vz);
  // Something in the way (a tree, a rock, a wall): when the height is reached too, stop there.
  const wanted=hyp(x-before.x,z-before.z),moved=hyp(player.position.x-before.x,player.position.z-before.z);
  if(wanted>.02&&moved<wanted*.25&&Math.abs(to.y-lineY)<.1){if(++flight.stalls>=2){arrive();return;}}else flight.stalls=0;
  if(t>=1)arrive();
 }
 // On arrival keep the selected target latched until the next tap or deliberate replacement.
 function arrive(){
  const index=flight.line,line=lines[index];flight.active=false;flight.line=-1;
  if(!line||line.kind==='foe'){jump()?.uncarry?.();if(line&&!pull.active)finishFoe(line);return;}
  latchHook(index);
 }
 function latchHook(index){
  const j=jump();
  if(j?.carried&&j.height>HANG_FROM){
   hang.active=true;hang.line=index;hang.height=j.height;lines[index].phase='hang';j.carry(j.height,0,0,0);
  }else{lines[index].phase='anchor';j?.uncarry?.();}
 }
 function attachedLine(){
  for(let i=0;i<lines.length;i++)if(TAUT.has(lines[i].phase))return i;
  return -1;
 }
 function detach(index){
  if(index<0)return;
  if(hang.line===index||flight.line===index)endFlight();
  if(pull.line===index)pull.active=false;
  letLineGo(lines[index]);
 }

 // ----- a foe pulled in -----
 function stepPull(dt){
  const line=lines[pull.line],foe=line?.foe;
  if(!line.held||!(foe?.externalHold>0)||!livingFoe(foe)){
   pull.active=false;if(flight.line===pull.line)endFlight();finishFoe(line);return;
  }
  pull.time+=dt;const t=Math.min(1,pull.time/pull.seconds),k=ease(t),step=k-pull.progress,p=foe.actor.position;
  pull.progress=k;
  if(step>0){
   foe.moveExternally(p.x+pull.foeDelta.x*step,p.z+pull.foeDelta.z*step);
   const player=getPlayer?.();
   if(pull.grounded&&player)movePlayer(player,world(),player.position.x+pull.playerDelta.x*step,player.position.z+pull.playerDelta.z*step);
  }
  if(t>=1){pull.active=false;if(!flight.active)finishFoe(line);}
 }
 // End the pull. Ordinary foes remain restrained; bosses can act once their initial hold expires.
 function finishFoe(line){
  const foe=line.foe;
  if(livingFoe(foe)){line.phase='bound';}
  else letLineGo(line);
 }

 // ----- lines -----
 function letLineGo(line){
  if(line.held){
   if(line.foe?.externalHold>0)line.foe.releaseExternalHold?.();
   line.held=false;
   if(rings.foe===line.foe&&rings.phase!=='off'){rings.phase='unwrap';rings.t=0;}
  }
  if(line.phase!=='idle'&&line.phase!=='back'&&line.phase!=='drop')line.phase='back';
 }
 // Every other line that still holds something lets go (a new chain took hold).
 function releaseOthers(index){
  for(let i=0;i<lines.length;i++){if(i===index)continue;const line=lines[i];if(TAUT.has(line.phase))letLineGo(line);}
  if(hang.active&&hang.line!==index){hang.active=false;hang.line=-1;}
  if(flight.active&&flight.line!==index){flight.active=false;flight.line=-1;}
  if(pull.active&&pull.line!==index)pull.active=false;
 }
 function resolve(index){
  const line=lines[index],player=getPlayer?.();
  if(line.kind==='foe'&&!(livingFoe(line.foe))){line.kind='miss';line.foe=null;}
  if(line.kind==='foe'){
   const foe=line.foe,bind=foeBind(foe);
   line.held=bind>0&&foe.holdExternally?.(bind)===true;line.anchored=!line.held;
   try{noteFoe(foe);}catch{}
   feel('chain',line.head);sound('block',{position:line.head,volume:.6});
   if(line.held){rings.foe=foe;rings.phase='tighten';rings.t=0;}
   line.phase='bite';line.timer=rules.wrap;
   releaseOthers(index);
   return;
  }
  if(line.kind==='hook'){
   feel('chain',line.head);sound(line.material==='tree'||line.material==='ground'?'land':'parry',{position:line.head,volume:.55});
   line.phase='bite';line.timer=rules.bite;
   releaseOthers(index);
   return;
  }
  // A miss: its head falls a moment, then the chain comes back. Whatever held the warrior lets go.
  line.phase='drop';line.timer=rules.missFall;
  line.vel.set(line.head.x-hand.x,0,line.head.z-hand.z);
  const along=hyp(line.vel.x,line.vel.z);if(along>1e-6)line.vel.scaleInPlace(rules.flySpeed*.1/along);
  if(player&&(flight.active||hang.active)){releaseOthers(index);endFlight();}
 }
 // After the bite: who moves where.
 function startPull(index){
  const line=lines[index],player=getPlayer?.(),w=world();
  if(!player){letLineGo(line);return;}
  line.phase='pull';
  if(line.kind==='foe'){
   const foe=line.foe;
   if(!(foe?.brain?.hp>0)||foe.active===false){letLineGo(line);return;}
   const p=foe.actor.position;
   const plan=planPull({player:player.position,foe:p,playerRadius:playerRadius(),foeRadius:foe.radius??.5,
    foeWeight:foeWeight(foe),anchored:line.anchored,rules,
    viewGap:w?.firstPerson?.active?(foe.radius??.5)+Math.min(1.25,.5+foeHoldHeight(foe)*.42):0});
   line.mover=plan.mover;
   const foeTravel=hyp(plan.foeTo.x-p.x,plan.foeTo.z-p.z),playerTravel=hyp(plan.playerTo.x-player.position.x,plan.playerTo.z-player.position.z);
   const duration=Math.max(rules.minMove,Math.min(rules.maxMove,Math.max(foeTravel/rules.pullSpeed,playerTravel/rules.zipSpeed)));
   if(foeTravel<=1e-6&&playerTravel<=1e-6){finishFoe(line);return;}
   if(line.held&&!foe.holdExternally(duration+1/30)){letLineGo(line);return;}
   const seconds=duration;
   const air=airborne();
   if(line.held&&seconds>0&&foeTravel>1e-6){
    pull.active=true;pull.line=index;pull.time=0;pull.progress=0;pull.seconds=seconds;pull.grounded=!air;
    pull.foeDelta.set(plan.foeTo.x-p.x,0,plan.foeTo.z-p.z);
    pull.playerDelta.set(plan.playerTo.x-player.position.x,0,plan.playerTo.z-player.position.z);
    if(!air)sound('slash',{position:player.position,volume:.45,rate:.8});
   }
   if((air||line.anchored)&&playerTravel>1e-6){
    const ground=w?.terrain?.heightAt?.(plan.playerTo.x,plan.playerTo.z)??player.position.y;
    if(startFlight(plan.playerTo.x,ground,plan.playerTo.z,rules.hookArc*.6*Math.min(1,playerTravel/6),index))flight.seconds=seconds;
   }
   if(!pull.active&&!flight.active)finishFoe(line);
   return;
  }
  // A hooked point: the feet end hookStop before it, on the ground when it is low, else hanging below it.
  const a=line.aim,dx=a.x-player.position.x,dz=a.z-player.position.z,d=hyp(dx,dz);
  const k=d>rules.hookStop?(d-rules.hookStop)/d:0,tx=player.position.x+dx*k,tz=player.position.z+dz*k;
  const ground=w?.terrain?.heightAt?.(tx,tz)??player.position.y;
  const high=a.y-ground>rules.hangDrop+.3,ty=high?a.y-rules.hangDrop:ground;
  if(!startFlight(tx,ty,tz,high?0:rules.hookArc*Math.min(1,d/6),index)){
   latchHook(index);
  }
 }
 function stepLine(index,dt){
  const line=lines[index];
  switch(line.phase){
   case 'out':{
    if(line.kind==='foe'){if(livingFoe(line.foe))foePoint(line.foe,line.aim);else{line.kind='miss';line.foe=null;}}
    const a=line.aim,dx=a.x-line.head.x,dy=a.y-line.head.y,dz=a.z-line.head.z,left=hyp(dx,dy,dz),step=rules.flySpeed*dt;
    if(left<=step||left<1e-3){line.head.copyFrom(a);resolve(index);}
    else{const k=step/left;line.head.x+=dx*k;line.head.y+=dy*k;line.head.z+=dz*k;}
    break;
   }
   case 'bite':
    if(line.kind==='foe'&&line.foe?.actor)foePoint(line.foe,line.head);
    if((line.timer-=dt)<=0){
     if(line.kind==='foe')finishFoe(line);
     else startPull(index);
    }
    break;
   case 'pull':case 'hang':
    if(line.kind==='foe'&&line.foe?.actor)foePoint(line.foe,line.head);
    break;
   case 'bound':
    if(livingFoe(line.foe)&&battle?.encounters?.includes(line.foe)){
     if(line.held&&!resistsSustainedBind(line.foe))line.foe.holdExternally(.15);
     foePoint(line.foe,line.head);
    }else letLineGo(line);
    break;
   case 'drop':{
    const ground=world()?.terrain?.heightAt?.(line.head.x,line.head.z);
    line.vel.y-=JUMP.gravity*dt;line.head.x+=line.vel.x*dt;line.head.y+=line.vel.y*dt;line.head.z+=line.vel.z*dt;
    if(Number.isFinite(ground)&&line.head.y<ground+.05){line.head.y=ground+.05;line.vel.set(0,0,0);}
    if((line.timer-=dt)<=0)line.phase='back';
    break;
   }
  }
  if(line.phase==='back'){
   const dx=hand.x-line.head.x,dy=hand.y-line.head.y,dz=hand.z-line.head.z,left=hyp(dx,dy,dz),step=rules.returnSpeed*dt;
   if(left<=step||left<.06){line.phase='idle';line.kind=null;line.foe=null;line.held=false;return;}
   const k=step/left;line.head.x+=dx*k;line.head.y+=dy*k;line.head.z+=dz*k;
  }
 }
 // Rings around the bound foe: tighten on the hit, hold while it is bound, unwrap after.
 function stepRings(dt){
  if(rings.phase==='off')return;
  const foe=rings.foe,bound=livingFoe(foe)&&((lines[0].held&&lines[0].foe===foe)||(lines[1].held&&lines[1].foe===foe));
  rings.turn=(rings.turn+dt*1.6)%(Math.PI*2);
  if(rings.phase==='tighten'){rings.t=Math.min(1,rings.t+dt/.18);if(rings.t>=1)rings.phase='hold';}
  if(rings.phase!=='unwrap'&&!bound){rings.phase='unwrap';rings.t=0;}
  else if(rings.phase==='unwrap'&&(rings.t+=dt/.25)>=1){rings.phase='off';rings.foe=null;rings.t=0;}
 }

 // ----- throwing -----
 function face(player,point){const dx=point.x-player.position.x,dz=point.z-player.position.z;if(dx*dx+dz*dz>1e-6)player.rotation.y=Math.atan2(dx,dz);}
 function freeSlot(){
  // The line that holds the warrior or a foe stays; the other one is taken (a line still coming back vanishes).
  for(let i=0;i<lines.length;i++)if(lines[i].phase==='idle')return i;
  for(let i=0;i<lines.length;i++)if(!TAUT.has(lines[i].phase))return i;
  return hang.active||flight.active?(hang.active?1-hang.line:1-flight.line):0;
 }
 // The view's centre ray from the hand (aimed throws, and every throw from the air).
 // One query object, rewritten per cast (the crosshair asks ten times a second).
 const query={o:rayO,d:rayD,hand,range:rules.range,foes:null,world:null,assist:rules.aimAssist,exact:false,skip:null};
 function aimAlong(exact,screenY){
  const camera=getCamera?.();
  handPosition(hand);
  if(!cameraRay(camera,rayO,rayD,screenY)){
   const player=getPlayer?.(),yaw=player?.rotation.y??0;
   rayO.copyFrom(hand);rayD.set(Math.sin(yaw),0,Math.cos(yaw));
  }
  query.foes=battle?.encounters??NONE;query.world=world();query.exact=exact;
  try{return castChainRay(query,hit);}finally{query.foes=null;query.world=null;}
 }
 // A tap throw's pickChainTarget arguments: one object, filled per throw and emptied after it.
 let pickWorld=null;
 const pick={origin:null,yaw:0,lock:null,foes:null,rules,
  sight:(a,b)=>!pickWorld?.navigation?.segmentClear||pickWorld.navigation.segmentClear(a,b,0,true),
  findScenery:(origin,fx,fz,range,cos)=>findScenery?.(pickWorld,origin,fx,fz,range,cos)??null};
 function fire(aimed,replace=-1){
  const controller=getController?.(),player=getPlayer?.();if(!controller?.chainThrow||!player)return false;
  const air=airborne();
  if(air?airChains>=rules.airChains:cooldown>0||(replace<0&&busyOnGround())){sound('ui_error');return false;}
  // A throw still in the hand is replaced; otherwise a line that holds nothing is taken.
  const index=shot>=0?shot:freeSlot(),line=lines[index];
  // From the air (a jump, a flight, a hang) the chain leaves the hand almost at once.
  const id=controller.chainThrow({again:air||controller.action?.state==='chainThrow'});if(!id){sound('ui_error');return false;}
  if(replace>=0)detach(replace);
  actionId=id;
  if(air)airChains++;else cooldown=rules.cooldown;
  line.phase='throw';line.kind=null;line.foe=null;line.held=false;line.anchored=false;line.mover=null;line.timer=0;line.vel.set(0,0,0);
  if(aimed||air){
   aimAlong(true,aimed?press.screenY:.5);
   line.kind=hit.kind;line.foe=hit.foe;hit.foe=null;line.material=hit.material??'stone';line.aim.set(hit.x,hit.y,hit.z);
  }else{
   pickWorld=world();
   pick.origin=player.position;pick.yaw=player.rotation.y;pick.lock=lockFoe?.()??null;pick.foes=battle?.encounters??[];
   let target;
   try{target=pickChainTarget(pick);}finally{pickWorld=null;pick.origin=pick.lock=pick.foes=null;}
   line.kind=target.kind==='scenery'?'hook':target.kind;line.foe=target.foe??null;line.material=target.material??'stone';
   if(line.foe)foePoint(line.foe,line.aim);else line.aim.set(target.point.x,target.point.y,target.point.z);
  }
  shot=index;
  // From the air a throw at nothing lets go at once: the warrior falls on with what speed he has.
  if(air&&line.kind==='miss'){releaseOthers(index);endFlight();}
  if(!flight.active&&!hang.active&&line.kind!=='miss')face(player,line.aim);
  return true;
 }
 function endPress(){press.down=false;press.detached=false;press.attached=-1;press.source=null;press.time=0;press.aiming=false;press.drag=0;press.hook='miss';}
 // Pick the sight height once per hold. Following the head while the camera pitches
 // would move the target out from under a stationary finger or mouse.
 function startAim(){
  press.aiming=true;press.clock=0;press.screenY=rules.aimScreenY;
  const camera=getCamera?.(),head=getHead?.();
  if(!head||!camera)return;
  const p=head.computeWorldMatrix(true).m,v=camera.getViewMatrix().m;
  const x=p[12],y=p[13]+.19,z=p[14];
  const depth=(x*v[2]+y*v[6]+z*v[10]+v[14])*(scene.useRightHandedSystem?-1:1);
  if(depth<=.65)return;
  const projected=.5-.5*(x*v[1]+y*v[5]+z*v[9]+v[13])*camera.getProjectionMatrix().m[5]/depth;
  press.screenY=Math.max(.12,Math.min(press.screenY,projected-.055));
 }
 // An interrupted wind-up or missed throw returns. Once hooked, the line owns the pull and hold.
 function lose(){
  actionId=null;
  if(shot>=0){const pending=lines[shot];pending.phase='idle';pending.kind=null;pending.foe=null;shot=-1;}
  for(const line of lines){if(line.phase==='out')letLineGo(line);}
 }
 // Map left, unequipped, disposed: nothing stays held or lifted.
 function reset(){
  restoreArm();armClip=null;armTracks=[];
  if(actionId!=null)getController?.()?.releaseChain?.(actionId);
  actionId=null;shot=-1;endPress();pull.active=false;endFlight();
  for(const line of lines){if(line.held&&line.foe?.externalHold>0)line.foe.releaseExternalHold?.();line.phase='idle';line.kind=null;line.foe=null;line.held=false;}
  if(rings.foe?.externalHold>0)rings.foe.releaseExternalHold?.();
  rings.phase='off';rings.foe=null;visual?.hide();
 }

 // ----- drawing (before render: after the animation and the pose layers) -----
 function draw(){
  if(!visual||disposed)return;
  // the new Rika is posed after this: her hand is that of the picture before, and she has come so far since
  const at=getPlayer?.()?.position,came=worn.at&&at&&worn.scene===scene?worn.way.set(at.x-worn.at.x,at.y-worn.at.y,at.z-worn.at.z):null;if(at&&getPlayer().metadata?.rikaNew){(worn.at??=new Vector3()).copyFrom(at);worn.scene=scene;}else worn.at=null;
  let any=rings.phase!=='off';
  for(let i=0;i<lines.length&&!any;i++)if(lines[i].phase!=='idle'&&lines[i].phase!=='throw')any=true;
  if(!any){visual.hide();return;}
  const grip=world()?.firstPerson?.hand,her=grip?null:getPlayer?.()?.metadata?.rikaNew?.joint('LeftHand');
  if(grip??her){(grip??her).computeWorldMatrix(true);drawHand.copyFrom((grip??her).absolutePosition);if(her&&came)drawHand.addInPlace(came);}else handPosition(drawHand);
  visual.begin();let glow=.35;lastLength=0;
  for(let i=0;i<lines.length;i++){
   const line=lines[i],phase=line.phase;if(phase==='idle'||phase==='throw')continue;
   if(TAUT.has(phase)&&line.kind==='foe'&&line.foe?.actor)foePoint(line.foe,line.head);
   const length=hyp(line.head.x-drawHand.x,line.head.y-drawHand.y,line.head.z-drawHand.z);
   const sag=TAUT.has(phase)?0:phase==='drop'?Math.min(2.5,length*.1*(1-Math.max(0,line.timer)/rules.missFall)+length*.02):Math.min(phase==='back'?.6:.35,length*.03);
   if(TAUT.has(phase))glow=1;
   visual.line(drawHand,line.head,sag);if(length>lastLength)lastLength=length;
  }
  const foe=rings.foe;
  if(rings.phase!=='off'&&foe?.actor&&!foe.actor.isDisposed?.()){
   const p=foe.actor.position,base=(foe.radius??.5)+.08,height=foeHoldHeight(foe),t=rings.t;
   const radius=rings.phase==='tighten'?base*(1+.7*(1-smooth(t))):rings.phase==='unwrap'?base*(1+.5*t):base;
   const scale=rings.phase==='unwrap'?Math.max(.01,1-t):1,step=Math.min(.24,height*.3);
   for(let r=0;r<rules.rings;r++){
    const lean=r===1?0:r===0?.12:-.1;
    visual.ring(p.x,p.y+height+(r-1)*step,p.z,radius*(1-.06*Math.abs(r-1)),lean,r===1?.08:-.05,scale,rings.turn*(r&1?-1:1)+r*.7);
   }
  }
  visual.end(glow);
 }

 const api={
  runningThrowPose,
  get equipped(){return equipped;},get cooldown(){return cooldown;},
  get cooldownRatio(){return cooldown>0?cooldown/rules.cooldown:0;},
  // The furthest along of the lines (tests and inspect()).
  get phase(){
   if(hang.active)return 'hang';if(flight.active||pull.active)return 'pull';
   let shown='idle';
   for(const line of lines)if(PHASE_ORDER.indexOf(line.phase)>PHASE_ORDER.indexOf(shown))shown=line.phase;
   return shown;
  },
  get foe(){for(const line of lines)if(line.kind==='foe'&&line.foe&&line.phase!=='idle')return line.foe;return null;},
  get target(){const line=lines[shot>=0?shot:0];return line.kind?{kind:line.kind,foe:line.foe,point:line.aim}:null;},
  get visual(){return visual;},get lines(){return lines;},
  get aiming(){return press.down&&press.aiming;},get pressed(){return press.down;},get aimHook(){return press.hook;},get aimScreenY(){return press.screenY;},
  get engaged(){return press.down||actionId!=null||lines[0].phase!=='idle'||lines[1].phase!=='idle'||rings.phase!=='off';},
  get hanging(){return hang.active;},get flying(){return flight.active;},get airChainsLeft(){return Math.max(0,rules.airChains-airChains);},
  equip(on){
   on=!!on&&!disposed;if(on===equipped)return;equipped=on;
   if(on){ensureVisual();bindHand();}
   else{reset();restoreShield();dropVisual();}
  },
  // The shield button with the chain worn: the press. True when it is taken (the throw leaves on release).
  press(source='keyboard'){
   if(!equipped||disposed)return false;
   if(press.down)return true;
   const air=airborne();
   press.attached=attachedLine();
   if(press.attached<0&&(air?airChains>=rules.airChains:cooldown>0||busyOnGround())){sound('ui_error');return false;}
   press.down=true;press.source=source;press.time=0;press.aiming=false;press.drag=0;press.hook='miss';press.clock=0;
   return true;
  },
  // Its release: a tap throws as before (from the air, along the view), an aim at the crosshair.
  release(source){
   if(!press.down||(source!==undefined&&source!==press.source))return false;
   const aimed=press.aiming,index=press.attached,detached=press.detached;endPress();
   if(detached)return true;
   if(index>=0&&!TAUT.has(lines[index].phase))return false;
   if(index>=0&&lines[index].kind==='foe'){
    const line=lines[index],controller=getController?.();
    if(!livingFoe(line.foe)||!battle?.encounters?.includes(line.foe)){detach(index);return true;}
    if(controller?.captured||controller?.dead||controller?.groggy)return false;
    if(line.phase==='bound'||line.phase==='bite')startPull(index);
    return true;
   }
   if(index>=0&&!aimed){detach(index);return true;}
   return fire(aimed,index);
  },
  // Cancel only this input gesture. A settled tether needs an explicit release.
  cancel(source){
   if(!press.down||(source!==undefined&&source!==press.source))return false;
   endPress();return true;
  },
  // The finger on the button moved (CSS pixels). True when it turns the camera (aiming).
  drag(dx,dy){
   if(!press.down||press.detached||lines[press.attached]?.kind==='foe')return false;
   if(!press.aiming){press.drag+=hyp(dx,dy);if(press.drag>=rules.dragAim)startAim();return press.aiming;}
   return true;
  },
  // A press and release at once (the button activated from the keyboard).
  tap(){return api.press('tap')&&api.release('tap');},
  update(dt){
   if(disposed)return;
   restoreArm();
   dt=dt>0?dt:0;
   if(cooldown>0)cooldown=Math.max(0,cooldown-dt);
   if(!equipped)return;
   bindHand();visual?.tick(dt);
   const controller=getController?.(),j=controller?.jump;
   if(!flight.active&&!hang.active&&!(j&&(j.airborne||j.carried)))airChains=0;
   if(press.down){
    press.time+=dt;
    if(!press.aiming&&!press.detached&&press.time>=rules.holdSeconds){
     if(press.attached>=0&&lines[press.attached].kind==='foe'){
      detach(press.attached);press.detached=true;
     }else startAim();
    }
   }
   if(actionId!=null){const a=controller?.action;if(!(a?.state==='chainThrow'&&a.id===actionId))lose();}
   // The hand (thrown from, coming back to) only while a chain is out: an idle frame touches no node.
   if(shot>=0||lines[0].phase!=='idle'||lines[1].phase!=='idle')handPosition(hand);
   if(shot>=0&&actionId!=null&&controller.action.time>=rules.clip.release){
    const line=lines[shot];shot=-1;line.phase='out';line.head.copyFrom(hand);
   }
   for(let i=0;i<lines.length;i++)stepLine(i,dt);
   if(controller?.action?.state==='chainThrow'){
    controller.action.chainPulling=pull.active||flight.active||hang.active;
    controller.action.chainHanging=hang.active;
   }
   if(pull.active)stepPull(dt);
   if(flight.active)stepFlight(dt);else if(hang.active)j?.carry(hang.height,0,0,0);
   stepRings(dt);
   // Aiming: the warrior turns with the view (not while the chain carries him); the crosshair learns
   // what it is on ten times a second.
   if(press.down&&press.aiming){
    const player=getPlayer?.(),camera=getCamera?.();
    if(player&&!flight.active&&cameraRay(camera,rayO,rayD)&&hyp(rayD.x,rayD.z)>1e-3){
     const yaw=Math.atan2(rayD.x,rayD.z),delta=Math.atan2(Math.sin(yaw-player.rotation.y),Math.cos(yaw-player.rotation.y));
     player.rotation.y+=delta*(1-Math.exp(-rules.aimTurn*dt));
    }
    if((press.clock-=dt)<=0){press.clock=1/rules.aimHz;press.hook=aimAlong(false,press.screenY).kind;hit.foe=null;}
   }
   // Control comes back once nothing is thrown, flying or pulling; nothing carries the warrior then.
   let working=shot>=0||flight.active||hang.active||pull.active,biting=false;
   for(let i=0;i<lines.length;i++){if(WORKING.has(lines[i].phase))working=true;if(lines[i].phase==='bite')biting=true;}
   if(actionId!=null&&!working){controller?.releaseChain?.(actionId);actionId=null;}
   if(j?.carried&&!flight.active&&!hang.active&&!biting)j.uncarry();
  },
  reset,
  inspect(){
   const a=lines[0],b=lines[1];
   return {equipped,phase:api.phase,lines:[a.phase,b.phase],cooldown:+cooldown.toFixed(2),target:a.kind??b.kind??null,held:a.held||b.held,
    mover:a.mover??b.mover??null,flying:flight.active,hanging:hang.active,pulling:pull.active,airChains,aiming:api.aiming,hook:press.hook,
    rings:rings.phase,links:visual?.shownLinks??0,ringLinks:visual?.shownRingLinks??0,ready:visual?.ready??false,shieldHidden:hidden.length,length:+lastLength.toFixed(2)};
  },
  dispose(){if(disposed)return;reset();restoreShield();dropVisual();equipped=false;disposed=true;},
 };
 return api;
}
