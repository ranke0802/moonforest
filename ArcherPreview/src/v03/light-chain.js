// The Chain of Light (빛의 사슬, 2026-11-30, user): worn in the shield slot, the shield button throws it.
// - Target: the foe being fought (combat-target.js), else the nearest foe in a forward cone, else a
//   tree or rock in that cone (scenery-strikes.js findSceneryHook), else the chain flies out and back.
// - A foe is bound through the one outside hold every encounter honours (BossEncounter.holdExternally:
//   rooted, AI paused, attack cancelled, no damage), then weight decides who is pulled
//   (data/light-chain.js). A tree or rock: the warrior flies to it.
// - All movement goes through the map's navigation; heights follow the terrain.
// Drawing: one mesh of thin instances of one link geometry (bounded count) with one emissive material,
// plus a small coil on the left hand that shares both (the shield is hidden while the chain is worn).
// Lifetime: created when the chain is worn on a map (boot.js), its shader prepared then; everything
// it made is released on unequip, on leaving the map and on dispose. Nothing here allocates per frame.
import {Mesh,ShaderMaterial,Vector3,VertexData} from '@babylonjs/core';
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration.js';
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CHAIN_RULES,foeWeight,foeBind,foeBeat,foeHoldHeight,playerWeight,pullMover} from './data/light-chain.js';

// One link: a stadium-shaped ring in the local X-Z plane, long axis +Z (metres).
export const LINK=Object.freeze({radius:.045,straight:.09,tube:.014,around:12,sides:5});
const CHEST=1.1;
const SHIELD_PARTS=/^(Bunnyguard_Shield|Shield_)/;
const GOLD=[1,.86,.46];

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
 vec3 n=normalize(vNormal),v=normalize(cameraPosition-vWorld);
 float rim=1.0-abs(dot(n,v)),pulse=0.5+0.5*sin(dot(vWorld,vec3(2.3,1.7,2.9))*3.0-chainTime*9.0);
 gl_FragColor=vec4(chainColor*(0.78+0.4*pulse*chainGlow)+vec3(1.0,0.97,0.86)*rim*rim*0.85,1.0);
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
// quarter around the wrist.
function coilMatrices(count){
 const m=new Float32Array(count*16);
 for(let i=0;i<count;i++){
  const a=i/count*2.5*Math.PI,r=.06,y=-.045+.05*i/count;
  const fx=-Math.sin(a),fz=Math.cos(a),nx=Math.cos(a),nz=Math.sin(a),roll=i&1;
  // Alternate links lie flat and upright, as in a real chain.
  if(roll)writeLink(m,i,r*nx,y,r*nz,fx,0,fz,0,1,0,-nx,0,-nz);
  else writeLink(m,i,r*nx,y,r*nz,fx,0,fz,nx,0,nz,0,1,0);
 }
 return m;
}
const defaultPrepare=meshes=>prepareModelShaders({meshes},{includeInstanceVariants:false,keepPrograms:false});

// One chain mesh and one coil mesh over one geometry and one material.
export function createChainVisual(scene,{cave=false,links=CHAIN_RULES.links,coilLinks=CHAIN_RULES.coilLinks,prepare=defaultPrepare}={}){
 const chain=new Mesh('v03-light-chain',scene),coil=new Mesh('v03-light-chain-coil',scene),material=chainMaterial(scene,cave);
 linkGeometry().applyToMesh(chain);chain.geometry.applyToMesh(coil);
 const matrices=new Float32Array(links*16),coilData=coilMatrices(coilLinks);
 for(const mesh of [chain,coil]){mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.checkCollisions=false;}
 chain.doNotSyncBoundingInfo=true;chain.alwaysSelectAsActiveMesh=true;
 writeLink(matrices,0,0,0,0,0,0,1,1,0,0,0,1,0);
 chain.thinInstanceSetBuffer('matrix',matrices,16,false);chain.thinInstanceCount=1;
 chain.freezeWorldMatrix();chain.setEnabled(false);
 coil.thinInstanceSetBuffer('matrix',coilData,16,true);coil.setEnabled(false);
 let disposed=false,ready=false,failed=false,hand=null,time=0,shown=0;
 const preparation=Promise.resolve().then(()=>disposed?null:prepare([chain,coil])).then(()=>{if(!disposed)ready=true;},error=>{failed=true;if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.3] light chain preparation',error);});
 const scratch={m:null};
 return {chain,coil,material,preparation,
  get ready(){return ready;},get failed(){return failed;},get shownLinks(){return shown;},
  // Draws the chain from `from` to `to` (world points); sag lowers its middle (metres).
  draw(from,to,sag=0,glow=0){
   if(disposed)return 0;
   const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,length=Math.hypot(dx,dy,dz);
   if(length<.05){if(shown){chain.setEnabled(false);shown=0;}return 0;}
   const count=Math.max(1,Math.min(links,Math.ceil(length/LINK_PITCH))),step=length/count;
   const fx=dx/length,fy=dy/length,fz=dz/length;
   // Side axis: level and across the chain (a straight-up chain takes world X).
   let sx=fz,sz=-fx;const side=Math.hypot(sx,sz);if(side<1e-4){sx=1;sz=0;}else{sx/=side;sz/=side;}
   const ux=fy*sz,uy=fz*sx-fx*sz,uz=-fy*sx;
   for(let i=0;i<count;i++){
    const t=(i+.5)/count,drop=sag*4*t*(1-t);
    const px=from.x+dx*t,py=from.y+dy*t-drop,pz=from.z+dz*t;
    if(i&1)writeLink(matrices,i,px,py,pz,fx,fy,fz,ux,uy,uz,-sx,0,-sz);
    else writeLink(matrices,i,px,py,pz,fx,fy,fz,sx,0,sz,ux,uy,uz);
   }
   void step;
   chain.thinInstanceCount=count;chain.thinInstanceBufferUpdated('matrix');
   material.setFloat('chainGlow',glow);
   if(!shown)chain.setEnabled(true);shown=count;return count;
  },
  hide(){if(shown){chain.setEnabled(false);shown=0;}},
  tick(dt){if(dt>0){time=(time+dt)%600;material.setFloat('chainTime',time);}},
  // The coil follows the left hand; the hand's own scale is undone so the coil is sized in metres.
  bindHand(node){
   if(disposed||node===hand)return;
   hand=node??null;coil.parent=hand;
   if(!hand){coil.setEnabled(false);return;}
   hand.computeWorldMatrix?.(true);scratch.m=hand.getWorldMatrix?.()?.m;
   const scale=scratch.m?Math.hypot(scratch.m[0],scratch.m[1],scratch.m[2]):1;
   coil.scaling.setAll(scale>1e-6?1/scale:1);coil.position.setAll(0);coil.setEnabled(true);
  },
  get hand(){return hand;},
  dispose(){
   if(disposed)return;disposed=true;hand=null;
   coil.parent=null;coil.dispose();chain.dispose();material.dispose();
  },
 };
}

// ---------------------------------------------------------------------------------------------
// Targeting and the pull (pure: tests/v03-light-chain.test.js).
const living=foe=>!!foe&&foe.active!==false&&!foe.corpseGone&&foe.brain?.hp>0&&!!foe.actor?.position&&!foe.storyHold&&
 foe.fogVisible!==false&&(foe.kind!=='elena'||foe.engaged===true);
// origin: the player's feet; yaw: the facing (forward is (sin yaw, cos yaw)). sight(a,b): nothing in
// between. findScenery(origin, dirX, dirZ, range, cosHalf): a tree or rock {point, material} or null.
export function pickChainTarget({origin,yaw,lock=null,foes=[],sight=()=>true,findScenery=()=>null,rules=CHAIN_RULES}){
 const fx=Math.sin(yaw),fz=Math.cos(yaw),half=rules.coneDegrees*Math.PI/360,range=rules.range;
 const reach=foe=>{const p=foe.actor.position;return Math.hypot(p.x-origin.x,p.z-origin.z)-(foe.radius??.5);};
 if(living(lock)&&reach(lock)<=range&&sight(origin,lock.actor.position))return {kind:'foe',foe:lock};
 let best=null,nearest=Infinity;
 for(let i=0;i<foes.length;i++){
  const foe=foes[i];if(!living(foe))continue;
  const p=foe.actor.position,dx=p.x-origin.x,dz=p.z-origin.z,d=Math.hypot(dx,dz),r=foe.radius??.5;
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
// Where each side ends: player and foe are {x,z}. A lighter foe stops pullTo in front of the player,
// the player stops zipTo from a heavier foe, close weights meet in the middle. Never closer than the
// two bodies allow.
export function planPull({player,foe,playerRadius=.34,foeRadius=.5,playerWeight:pw,foeWeight:fw,anchored=false,rules=CHAIN_RULES}){
 let dx=foe.x-player.x,dz=foe.z-player.z;const d=Math.hypot(dx,dz);
 if(d>1e-6){dx/=d;dz/=d;}else{dx=0;dz=1;}
 const bodies=playerRadius+foeRadius+.15,mover=anchored?'player':pullMover(pw,fw,rules);
 const out={mover,distance:d,playerTo:{x:player.x,z:player.z},foeTo:{x:foe.x,z:foe.z}};
 if(mover==='foe'){const gap=Math.max(rules.pullTo,bodies);if(d>gap){out.foeTo.x=player.x+dx*gap;out.foeTo.z=player.z+dz*gap;}}
 else if(mover==='player'){const gap=Math.max(rules.zipTo,bodies);if(d>gap){out.playerTo.x=foe.x-dx*gap;out.playerTo.z=foe.z-dz*gap;}}
 else{
  const gap=Math.max(rules.meetGap,bodies);
  if(d>gap){const mx=(player.x+foe.x)/2,mz=(player.z+foe.z)/2;out.playerTo.x=mx-dx*gap/2;out.playerTo.z=mz-dz*gap/2;out.foeTo.x=mx+dx*gap/2;out.foeTo.z=mz+dz*gap/2;}
 }
 return out;
}

// ---------------------------------------------------------------------------------------------
// The running chain.
const ease=t=>1-(1-t)*(1-t)*(1-t);
export function createLightChain({scene,cave=false,battle=null,getWorld=()=>null,getPlayer=()=>null,getController=()=>null,getHand=()=>null,getLift=()=>null,
 lockFoe=()=>null,noteFoe=()=>{},findScenery=()=>null,constrainPlayer=null,playerRadius=()=>.34,armor=()=>null,
 feel=()=>{},sound=()=>{},prepare=defaultPrepare,rules=CHAIN_RULES}={}){
 let equipped=false,visual=null,disposed=false,phase='idle',actionId=null,cooldown=0,target=null,foe=null,held=false;
 let wrapLeft=0,moveTime=0,moveSeconds=0,mover=null,arc=0,stalls=0,lastLength=0;
 const shield=[],hidden=[];let shieldHand=null;
 const hand=new Vector3(),head=new Vector3(),aim=new Vector3(),playerFrom=new Vector3(),playerTo=new Vector3(),foeFrom=new Vector3(),foeTo=new Vector3(),before=new Vector3();
 const ancestry=[];
 function world(){return getWorld?.()??null;}
 function handPosition(out){
  const node=getHand?.(),player=getPlayer?.();
  if(!node){if(player){out.copyFrom(player.position);out.y+=CHEST;}return out;}
  ancestry.length=0;for(let n=node;n;n=n.parent)ancestry.push(n);
  for(let i=ancestry.length-1;i>=0;i--)ancestry[i].computeWorldMatrix?.(true);
  ancestry.length=0;
  const m=node.getWorldMatrix().m;out.set(m[12],m[13],m[14]);return out;
 }
 function foePoint(out){const p=foe.actor.position;out.set(p.x,p.y+foeHoldHeight(foe),p.z);return out;}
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
  keepShieldHidden();visual?.bindHand(node);
 }
 function ensureVisual(){if(!visual&&scene&&!scene.isDisposed)visual=createChainVisual(scene,{cave,links:rules.links,coilLinks:rules.coilLinks,prepare});return visual;}
 function resetLift(){const lift=getLift?.();if(lift&&arc&&!lift.isDisposed?.()){lift.position.y=0;lift.markAsDirty?.();}arc=0;}
 function letGo(){
  const c=getController?.();if(actionId!=null)c?.releaseChain?.(actionId);
 }
 function releaseFoe(){if(held&&foe?.externalHold>0)foe.releaseExternalHold?.();held=false;foe=null;}
 function retract(){resetLift();letGo();phase='back';mover=null;}
 // Map left, unequipped, disposed: nothing stays held or lifted.
 function reset(){resetLift();letGo();releaseFoe();phase='idle';actionId=null;target=null;mover=null;visual?.hide();}
 function hit(){
  const bind=foeBind(foe);
  held=bind>0&&foe.holdExternally?.(bind)===true;
  try{noteFoe(foe);}catch{}
  feel('chain');sound('block',{position:head,volume:.6});
  phase='wrap';wrapLeft=rules.wrap;
 }
 function hook(material){
  feel('chain');sound(material==='tree'?'land':'parry',{position:head,volume:.55});
  phase='wrap';wrapLeft=rules.wrap*.6;
 }
 function startMove(){
  const player=getPlayer?.();if(!player){retract();return;}
  playerFrom.copyFrom(player.position);playerTo.copyFrom(player.position);
  if(target.kind==='foe'){
   if(!(foe?.brain?.hp>0)||foe.active===false){retract();return;}
   const p=foe.actor.position;
   const plan=planPull({player:player.position,foe:p,playerRadius:playerRadius(),foeRadius:foe.radius??.5,
    playerWeight:playerWeight(armor?.()),foeWeight:foeWeight(foe),anchored:!held,rules});
   mover=plan.mover;foeFrom.copyFrom(p);foeTo.set(plan.foeTo.x,p.y,plan.foeTo.z);playerTo.set(plan.playerTo.x,player.position.y,plan.playerTo.z);
  }else{
   // A tree or rock: land hookStop before the hooked point, on the line from the warrior.
   const dx=aim.x-player.position.x,dz=aim.z-player.position.z,d=Math.hypot(dx,dz);
   mover='player';
   if(d>rules.hookStop+.05){const k=(d-rules.hookStop)/d;playerTo.set(player.position.x+dx*k,player.position.y,player.position.z+dz*k);}
  }
  const travel=Math.max(Math.hypot(playerTo.x-playerFrom.x,playerTo.z-playerFrom.z),Math.hypot(foeTo.x-foeFrom.x,foeTo.z-foeFrom.z));
  if(travel<.05){finish();return;}
  const speed=mover==='foe'?rules.pullSpeed:rules.zipSpeed;
  moveSeconds=Math.max(rules.minMove,Math.min(rules.maxMove,travel/speed));moveTime=0;stalls=0;phase='pull';
  if(mover!=='foe')face(player,target.kind==='foe'?foe.actor.position:aim);
  sound('slash',{position:player.position,volume:.45,rate:.8});
 }
 function face(player,point){const dx=point.x-player.position.x,dz=point.z-player.position.z;if(dx*dx+dz*dz>1e-6)player.rotation.y=Math.atan2(dx,dz);}
 function stepMove(dt){
  const player=getPlayer?.(),w=world();if(!player){retract();return;}
  moveTime+=dt;const t=Math.min(1,moveTime/moveSeconds),k=ease(t);let wanted=0,moved=0;
  if(mover==='foe'||mover==='meet'){
   if(held&&foe?.externalHold>0&&foe.brain?.hp>0){
    const x=foeFrom.x+(foeTo.x-foeFrom.x)*k,z=foeFrom.z+(foeTo.z-foeFrom.z)*k,p=foe.actor.position;
    wanted+=Math.hypot(x-p.x,z-p.z);moved+=foe.moveExternally(x,z);
   }else if(mover==='foe'){finish();return;}
  }
  if(mover==='player'||mover==='meet'){
   before.copyFrom(player.position);
   const x=playerFrom.x+(playerTo.x-playerFrom.x)*k,z=playerFrom.z+(playerTo.z-playerFrom.z)*k;
   wanted+=Math.hypot(x-before.x,z-before.z);player.position.x=x;player.position.z=z;
   if(constrainPlayer)constrainPlayer(before);else w?.navigation?.constrain(player.position,before,playerRadius());
   w?.terrain?.place?.(player.position);moved+=Math.hypot(player.position.x-before.x,player.position.z-before.z);
   if(target.kind==='scenery'){
    const lift=getLift?.();arc=rules.hookArc*4*t*(1-t);
    if(lift&&!lift.isDisposed?.()){lift.position.y=arc;lift.markAsDirty?.();}
   }
  }
  // Something in the way (a tree, a rock, a wall): stop where navigation left us.
  if(wanted>.02&&moved<wanted*.25){if(++stalls>=2){finish();return;}}else stalls=0;
  if(t>=1)finish();
 }
 function finish(){
  // The foe stays bound a short beat for a follow-up hit.
  if(held&&foe?.externalHold>0&&foe.brain?.hp>0)foe.holdExternally(foeBeat(foe));
  retract();
 }
 function aimPoint(out){
  if(target.kind==='foe'){if(foe?.actor&&foe.brain?.hp>0&&foe.active!==false)return foePoint(out);target={kind:'miss',point:{x:aim.x,y:aim.y,z:aim.z}};foe=null;return out.copyFrom(aim);}
  return out.copyFrom(aim);
 }
 const api={
  get equipped(){return equipped;},get phase(){return phase;},get cooldown(){return cooldown;},
  get cooldownRatio(){return cooldown>0?cooldown/rules.cooldown:0;},
  get foe(){return foe;},get target(){return target;},get visual(){return visual;},
  equip(on){
   on=!!on&&!disposed;if(on===equipped)return;equipped=on;
   if(on){ensureVisual();bindHand();}
   else{reset();restoreShield();visual?.dispose();visual=null;}
  },
  // The shield button with the chain worn. True when the throw began.
  press(){
   if(!equipped||disposed)return false;
   if(cooldown>0||phase!=='idle'){sound('ui_error');return false;}
   const controller=getController?.(),player=getPlayer?.();if(!controller?.chainThrow||!player)return false;
   const id=controller.chainThrow();if(!id)return false;
   actionId=id;cooldown=rules.cooldown;phase='throw';
   const w=world(),list=battle?.encounters??[];
   target=pickChainTarget({origin:player.position,yaw:player.rotation.y,lock:lockFoe?.()??null,foes:list,rules,
    sight:(a,b)=>!w?.navigation?.segmentClear||w.navigation.segmentClear(a,b,0,true),
    findScenery:(origin,fx,fz,range,cos)=>findScenery?.(w,origin,fx,fz,range,cos)??null});
   foe=target.kind==='foe'?target.foe:null;held=false;
   if(foe)foePoint(aim);else aim.set(target.point.x,target.point.y,target.point.z);
   if(target.kind!=='miss')face(player,aim);
   return true;
  },
  update(dt){
   if(disposed)return;
   dt=dt>0?dt:0;
   if(cooldown>0)cooldown=Math.max(0,cooldown-dt);
   if(!equipped)return;
   bindHand();visual?.tick(dt);
   if(phase==='idle')return;
   const controller=getController?.(),action=controller?.action;
   const ours=action?.state==='chainThrow'&&action.id===actionId;
   if(!ours&&phase!=='back'){
    // A hit, a dodge or a knockdown took the throw away: the chain comes back, the bind keeps its time.
    if(phase==='throw'){reset();return;}
    resetLift();phase='back';mover=null;
   }
   handPosition(hand);
   if(phase==='throw'){
    if(action.time<rules.clip.release)return;
    phase='out';head.copyFrom(hand);
   }
   if(phase==='out'){
    aimPoint(aim);
    const dx=aim.x-head.x,dy=aim.y-head.y,dz=aim.z-head.z,left=Math.hypot(dx,dy,dz),step=rules.flySpeed*dt;
    if(left<=step||left<1e-3){
     head.copyFrom(aim);
     if(target.kind==='foe')hit();
     else if(target.kind==='scenery')hook(target.material);
     else{letGo();phase='back';}
    }else{const k=step/left;head.x+=dx*k;head.y+=dy*k;head.z+=dz*k;}
   }else if(phase==='wrap'){
    if(target.kind==='foe'&&foe)foePoint(head);
    if((wrapLeft-=dt)<=0)startMove();
   }else if(phase==='pull'){
    stepMove(dt);
    if(target?.kind==='foe'&&foe)foePoint(head);
   }
   if(phase==='back'){
    const dx=hand.x-head.x,dy=hand.y-head.y,dz=hand.z-head.z,left=Math.hypot(dx,dy,dz),step=rules.returnSpeed*dt;
    if(left<=step||left<.06){phase='idle';actionId=null;target=null;if(!held)foe=null;visual?.hide();return;}
    const k=step/left;head.x+=dx*k;head.y+=dy*k;head.z+=dz*k;
   }
   if(held&&!(foe?.externalHold>0)){held=false;if(phase==='back')foe=null;}
   const taut=phase==='wrap'||phase==='pull',length=Math.hypot(head.x-hand.x,head.y-hand.y,head.z-hand.z);
   lastLength=length;
   visual?.draw(hand,head,taut?0:Math.min(.35,length*.03),taut?1:.35);
  },
  reset,
  inspect(){return {equipped,phase,cooldown:+cooldown.toFixed(2),target:target?.kind??null,held,mover,links:visual?.shownLinks??0,ready:visual?.ready??false,shieldHidden:hidden.length,length:+lastLength.toFixed(2)};},
  dispose(){if(disposed)return;reset();restoreShield();visual?.dispose();visual=null;equipped=false;disposed=true;},
 };
 return api;
}
