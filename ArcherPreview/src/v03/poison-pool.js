// The goblin shaman's poison (2026-12-08, user: the shaman should have a flamethrower or a poison skill
// with a real effect). Its spell bursts where it lands and leaves a pool of poison that hurts the warrior
// a little every half second while they stand in it.
//
// Lifetime: one set per scene, shared by every shaman that holds it (retain/unuse); the last shaman to
// go frees it, and so does the scene's disposal. Nothing here refers to a map. Three slots: each is one
// flat disc and one bounded particle system (vapour), so at most 6 draw calls while pools are out and
// none otherwise (discs hidden, particles stopped).
import {ParticleSystem} from '@babylonjs/core/Particles/particleSystem.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';

export const POISON=Object.freeze({radius:1.35,seconds:3.6,tick:.5,damage:9,slots:3});
const sets=new WeakMap();

// Radial alpha masks as raw RGBA (no canvas: the same in workers and tests; Babylon keeps the buffer
// for a lost context). stops: [radius 0..1, alpha 0..1], ascending.
function radial(scene,name,size,stops){
 const data=new Uint8Array(size*size*4),half=size/2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=Math.min(1,Math.hypot(x+.5-half,y+.5-half)/half);let a=0;
  for(let k=1;k<stops.length;k++)if(r<=stops[k][0]){const [r0,a0]=stops[k-1],[r1,a1]=stops[k];a=a0+(a1-a0)*(r-r0)/Math.max(1e-6,r1-r0);break;}
  const o=(y*size+x)*4;data[o]=data[o+1]=data[o+2]=255;data[o+3]=Math.round(a*255);
 }
 const texture=RawTexture.CreateRGBATexture(data,size,size,scene,true,false);texture.name=name;texture.hasAlpha=true;return texture;
}
function createSet(scene){
 const puff=radial(scene,'v03-poison-puff',32,[[0,.95],[.4,.45],[1,0]]);
 const pool=radial(scene,'v03-poison-pool',64,[[0,.7],[.72,.5],[.9,.85],[1,0]]);
 const material=new StandardMaterial('v03-poison-pool',scene);
 material.disableLighting=true;material.emissiveTexture=pool;material.opacityTexture=pool;material.emissiveColor=new Color3(.42,.9,.24);
 material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();material.backFaceCulling=false;material.disableDepthWrite=true;material.fogEnabled=false;
 material.zOffset=-2;
 const slots=[];let lastFrame=null,warmed=false;
 for(let i=0;i<POISON.slots;i++){
  const disc=MeshBuilder.CreateDisc('v03-poison-pool-'+i,{radius:POISON.radius,tessellation:28},scene);
  disc.rotation.x=Math.PI/2;disc.material=material;disc.isPickable=false;disc.receiveShadows=false;disc.isVisible=false;
  disc.metadata={moonforestWarmMaterial:true};
  const emitter=new Vector3(0,-1000,0);
  const vapour=new ParticleSystem('v03-poison-vapour-'+i,70,scene);
  vapour.particleTexture=puff;vapour.emitter=emitter;vapour.blendMode=ParticleSystem.BLENDMODE_STANDARD;
  vapour.minEmitBox=new Vector3(-POISON.radius*.75,0,-POISON.radius*.75);vapour.maxEmitBox=new Vector3(POISON.radius*.75,.1,POISON.radius*.75);
  vapour.color1=new Color4(.46,.92,.28,.55);vapour.color2=new Color4(.62,.4,.86,.45);vapour.colorDead=new Color4(.3,.5,.2,0);
  vapour.minSize=.25;vapour.maxSize=.6;vapour.minLifeTime=.7;vapour.maxLifeTime=1.4;
  vapour.direction1=new Vector3(-.1,1,-.1);vapour.direction2=new Vector3(.1,1,.1);vapour.minEmitPower=.25;vapour.maxEmitPower=.6;
  vapour.gravity=new Vector3(0,.15,0);vapour.emitRate=0;vapour.updateSpeed=.016;
  slots.push({disc,vapour,emitter,owner:null,left:0,tick:0,x:0,y:0,z:0,running:false});
 }
 function stop(slot){
  slot.owner=null;slot.left=0;slot.disc.isVisible=false;slot.vapour.emitRate=0;
  // Vapour already in the air rises and fades; the system stops once it has (update()).
  slot.fade=1.5;
 }
 const set={
  slots,users:0,
  retain(){set.users++;return set;},
  // The last shaman gone: everything is freed (the next one builds a fresh set).
  unuse(){if(--set.users<=0)set.dispose();},
  // A pool where a spell landed; the oldest pool gives way when all three are out.
  spawn(owner,x,y,z,{hideVisual=false}={}){
   let slot=slots[0];
   for(const s of slots){if(!s.owner){slot=s;break;}if(s.left<slot.left)slot=s;}
   slot.owner=owner;slot.left=POISON.seconds;slot.tick=POISON.tick*.5;slot.x=x;slot.y=y;slot.z=z;slot.fade=0;
   if(hideVisual){
    slot.disc.isVisible=false;
    slot.vapour.emitRate=0;
   }else{
    slot.disc.position.set(x,y+.04,z);slot.disc.scaling.setAll(.2);slot.disc.isVisible=true;
    slot.emitter.set(x,y+.05,z);slot.vapour.emitRate=46;
    if(!slot.running){slot.running=true;slot.vapour.start();}
   }
   return slot;
  },
  hideSlotVisual(slot){
   if(!slot)return;
   slot.disc.isVisible=false;
   slot.vapour.emitRate=0;
   if(slot.running){slot.running=false;slot.vapour.stop();}
  },
  // owner.poisonPlayer(damage) is called for each tick the warrior stands in that owner's pool.
  // Once per frame, whichever shaman calls first (every living shaman calls it).
  update(dt,player){
   const frame=scene.getFrameId?.();if(frame!==undefined&&frame===lastFrame)return;lastFrame=frame;
   for(const slot of slots){
    if(!slot.owner){
     if(slot.running&&(slot.fade-=dt)<=0){slot.running=false;slot.vapour.stop();}
     continue;
    }
    if(!slot.owner.active||slot.owner.corpseGone||!(slot.owner.brain?.hp>0)){stop(slot);continue;}
    slot.left-=dt;
    const grow=Math.min(1,(POISON.seconds-slot.left)/.25),shrink=Math.min(1,slot.left/.4);
    slot.disc.scaling.setAll(Math.max(.05,Math.min(grow,shrink)));
    if(slot.left<=0){stop(slot);continue;}
    slot.tick-=dt;
    if(slot.tick<=0){
     slot.tick+=POISON.tick;
     const p=player?.position;
     if(p&&Math.hypot(p.x-slot.x,p.z-slot.z)<=POISON.radius&&Math.abs(p.y-slot.y)<1.2)slot.owner.poisonPlayer?.(POISON.damage);
    }
   }
  },
  // A shaman that dies or leaves takes its pools with it.
  release(owner){for(const slot of slots)if(slot.owner===owner)stop(slot);},
  clear(){for(const slot of slots)if(slot.owner)stop(slot);},
  meshes:()=>slots.map(s=>s.disc),
  // Asks for both shaders ahead of the first pool (once per scene; later calls are free).
  warm(){
   if(warmed)return;warmed=true;
   // isReady starts the compile once; forceCompilationAsync polls on a timer until ready, which in a
   // headless run never ends (it kept the test process alive).
   try{material.isReady(slots[0].disc);}catch{/* compiled on first use */}
   for(const slot of slots){try{slot.vapour.isReady();}catch{/* compiled on first use */}}
  },
  dispose(){
   sets.delete(scene);scene.onDisposeObservable?.remove(gone);
   for(const slot of slots){slot.vapour.dispose(false);slot.disc.dispose(false,false);slot.owner=null;}
   material.dispose(false,false);puff.dispose();pool.dispose();
  },
 };
 const gone=scene.onDisposeObservable?.addOnce(()=>{if(sets.get(scene)===set)set.dispose();})??null;
 return set;
}

export function poisonPools(scene){
 let set=sets.get(scene);
 if(!set){set=createSet(scene);sets.set(scene,set);}
 return set;
}
