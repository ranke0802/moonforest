// User 2026-12-25: "리카의 망토 전후 품질 비교 확실하게.", "품질도 중요해", "망토는 움직임도 중요". Rika's cape asks some twenty joints of
// her body where they are; they are built once a step now, not once per question. Two capes on two of her bodies go through the same
// day, the old way and the new, and every corner, every shade and every joint must be the same number in every frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Matrix,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createRoyalCapeMesh} from '../src/v03/royal-cape-mesh.js';
import {CAPE_WIND_PRESETS} from '../src/v03/cape-cloth-sim.js';
import {createWarriorRig} from './helpers/warrior-rig.js';

const CLIPS=['idle','run','attack','slash','judgment','shieldPush','dodge','knockdown','getUp'];
// Seconds a frame: a steady 60 and 30, a phone that wavers, and a hitch.
const PACES={sixty:()=>1/60,thirty:()=>1/30,wavering:k=>[.016,.021,.034,.017,.049][k%5],hitch:k=>k%23===11?.05:1/60};

test('the cape moves the same to the last bit through every clip, wind and pace, with a small share of the matrices',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;scene.activeCamera=new ArcRotateCamera('c',0,1,5,Vector3.Zero(),scene);
 let built=0;const compose=Matrix.ComposeToRef;Matrix.ComposeToRef=(...args)=>{built++;return compose.apply(Matrix,args);};t.after(()=>{Matrix.ComposeToRef=compose;scene.dispose();engine.dispose();});
 const make=async(name,freshOnce)=>{const rig=await createWarriorRig(scene,name),hand=rig.container.transformNodes.find(node=>node.name==='mixamorig:Hips'),sheath=new TransformNode(name+' sheath',scene);sheath.parent=hand;sheath.position.set(.12,0,-.05);return {rig,sheath,cape:createRoyalCapeMesh({scene,root:rig.root,freshOnce}),built:0};};
 const old=await make('old',false),now=await make('now',true),both=[old,now];assert.ok(old.cape&&now.cape);
 const joints=old.rig.container.transformNodes.map((node,i)=>[node,now.rig.container.transformNodes[i]]),kinds=['position','normal','color'];
 let frames=0,moved=0,corners=0;const was=new Float32Array(3);
 function frame(dt,args,label,draw){
  for(const one of both){const before=built;one.cape.step(dt,args);one.built+=built-before;}
  for(const kind of kinds){const a=old.cape.cloakMesh.getVerticesData(kind),b=now.cape.cloakMesh.getVerticesData(kind);assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.fail(`${label}: ${kind} ${i}: ${a[i]} ${b[i]}`);corners+=a.length;}
  const p=now.cape.cloakMesh.getVerticesData('position'),e=p.length/2-3;moved+=Math.hypot(p[e]-was[0],p[e+1]-was[1],p[e+2]-was[2]);was.set(p.subarray(e,e+3));
  const x=old.cape.cloakMesh.getBoundingInfo().boundingBox,y=now.cape.cloakMesh.getBoundingInfo().boundingBox;assert.ok(x.minimumWorld.equals(y.minimumWorld)&&x.maximumWorld.equals(y.maximumWorld),label+' bounds');
  if(draw){scene.render();for(const [a,b] of joints)assert.ok(a.getWorldMatrix().equals(b.getWorldMatrix()),`${label} drawn: ${a.name}`);
   for(let s=0;s<old.rig.container.skeletons.length;s++){const a=old.rig.container.skeletons[s].getTransformMatrices(null),b=now.rig.container.skeletons[s].getTransformMatrices(null);for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.fail(`${label} bones ${i}`);}}
  frames++;
 }
 let round=0;
 for(const [wind,preset] of Object.entries(CAPE_WIND_PRESETS))for(const [pace,seconds] of Object.entries(PACES)){
  for(const one of both){one.cape.setEnvironment({...preset,id:wind});one.cape.setBackShieldActive(round%2===1);one.cape.setScabbardAnchor(round%3===1?null:one.sheath);}
  const mounted=wind==='gallop';let x=0,yaw=round,speed=0;
  for(const clip of CLIPS){
   for(const one of both)one.rig.animator.transition(clip,{clipTime:0,loop:true});
   for(let k=0;k<26;k++){
    // She sets off, runs, turns about, stops dead, leaps; and once she is carried off to another place.
    const dt=seconds(k);speed=clip==='run'?(k<18?6:0):clip==='dodge'?7:mounted?11:0;yaw+=(clip==='run'&&k>8&&k<14?6:clip==='slash'?1.5:.1)*dt;x+=speed*dt;if(clip==='knockdown'&&k===13)x+=30;
    const lift=clip==='judgment'?Math.max(0,Math.sin(k/26*Math.PI))*1.6:0;
    for(const one of both){one.rig.root.position.set(Math.sin(yaw)*x,lift,Math.cos(yaw)*x);one.rig.root.rotation.y=yaw;one.rig.animator.update(dt);}
    frame(dt,{floorY:0,mounted},`${wind} ${pace} ${clip} ${k}`,k%13===0);
   }
  }
  round++;
 }
 t.diagnostic(`${frames} frames, ${corners} numbers alike; the hem went ${moved.toFixed(0)} m; matrices a step ${Math.round(old.built/frames)} -> ${Math.round(now.built/frames)}`);
 assert.ok(frames>4000&&moved>100);assert.ok(now.built<old.built*.3);
});
