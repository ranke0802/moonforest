// Live-tunable Cape Cloth & Legacy Spring A/B wrapper for the Motion Review Lab.
// Supports instant 1-click A/B switching between:
//   - 'cloth'  : New 40-particle silky XPBD/Verlet cloth simulation (src/v03/cape-cloth-sim.js)
//   - 'legacy' : Previous baked-keyframe rubber-band spring (src/v03/cape-spring.js)
//   - 'off'    : Native clip keyframes only
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {CAPE_COLS,CAPE_ROWS,CAPE_TUNING,createCapeSim} from '../v03/cape-spring.js';
import {
 CAPE_WIND_PRESETS,
 CLOTH_TUNING,
} from '../v03/cape-cloth-sim.js';
import {createRoyalCapeMesh} from '../v03/royal-cape-mesh.js';

export {CAPE_WIND_PRESETS};

export const CAPE_CLOTH_PRESETS=Object.freeze({
 silky:Object.freeze({
  label:'찰랑이는 천 (추천)',
  tuning:CLOTH_TUNING,
 }),
 airy:Object.freeze({
  label:'하늘하늘 실크',
  tuning:Object.freeze({
   ...CLOTH_TUNING,
   gravity:7.2,damping:0.986,dragNormal:1.85,dragTangent:0.92,
   flutterAmp:3.2,flutterFreq:1.12,shearStiff:0.38,bendStiff:0.14,liftBias:0.11,
  }),
 }),
 knight:Object.freeze({
  label:'묵직한 기사 천',
  tuning:Object.freeze({
   ...CLOTH_TUNING,
   gravity:10.8,damping:0.976,dragNormal:1.25,dragTangent:0.82,
   flutterAmp:1.7,flutterFreq:0.86,shearStiff:0.50,bendStiff:0.26,liftBias:0.04,
  }),
 }),
});

// Backward-compatible export name
export const CAPE_PRESETS=CAPE_CLOTH_PRESETS;

const SPINE='mixamorig:Spine2';
const LEGACY_COLLIDERS=[
 ['mixamorig:Hips',null,.17],
 ['mixamorig:Spine',null,.155],
 ['mixamorig:LeftUpLeg','mixamorig:LeftLeg',.1],
 ['mixamorig:RightUpLeg','mixamorig:RightLeg',.1],
 ['mixamorig:LeftLeg','mixamorig:LeftFoot',.08],
 ['mixamorig:RightLeg','mixamorig:RightFoot',.08],
];

export function createCapeTuner({scene,root,scabbardAnchor=null,shadows=null}={}){
 const nodes=new Map();
 for(const node of root?.getDescendants?.(false)??[]){
  if(node.getClassName?.()==='TransformNode'&&!nodes.has(node.name))nodes.set(node.name,node);
 }
 const spine=nodes.get(SPINE),grid=[];
 for(let r=0;r<CAPE_ROWS;r++){
  for(let c=0;c<CAPE_COLS;c++){
   const node=nodes.get(`DEF-Cloth.0${r}.0${c}`);
   if(node&&node.parent===spine)grid.push(node);
  }
 }
 if(!spine||grid.length!==CAPE_ROWS*CAPE_COLS)return null;

 // 1. New intact front-clasp-anchored royal silk cape mesh (replaces tattered Warrior_Cape in 'cloth' mode!)
 const cloth=createRoyalCapeMesh({
  scene:scene??spine.getScene(),
  root,
  tuning:CLOTH_TUNING,
  environment:CAPE_WIND_PRESETS['plains-clear'],
  scabbardAnchor,
  shadows,
 });

 // 2. Legacy rubber-band spring (for instant A/B visual comparison!)
 let legacySim=createCapeSim({tuning:CAPE_TUNING});
 const count=legacySim.count;
 const spheres=LEGACY_COLLIDERS.map(([name,toward,radius])=>({node:nodes.get(name),toward:toward?nodes.get(toward):null,radius})).filter(r=>r.node);
 const legacyColliders=new Float32Array((spheres.length+1)*4);
 const baked=new Float32Array(count*3),wrote=new Float32Array(count*3).fill(NaN);
 const bakedRot=new Float32Array(count*4),wroteRot=new Float32Array(count*4).fill(NaN);
 const local=new Float32Array(count*3);
 const ownPos=grid.map(()=>new Vector3()),ownRot=grid.map(()=>new Quaternion());
 const inverse=new Matrix(),a=new Vector3(),b=new Vector3(),q=new Quaternion(),turn=new Quaternion();
 const backDir=new Vector3();

 let engineMode='cloth'; // 'cloth' | 'legacy' | 'off'
 let windPresetId='plains-clear';
 let clothPresetId='silky';
 let backShieldActive=false;

 function snapshotBaked(){
  for(let i=0;i<count;i++){
   const node=grid[i],p=node.position,o=i*3,r=node.rotationQuaternion,o4=i*4;
   if(p!==ownPos[i]||p.x!==wrote[o]||p.y!==wrote[o+1]||p.z!==wrote[o+2]){baked[o]=p.x;baked[o+1]=p.y;baked[o+2]=p.z;}
   if(r&&(r!==ownRot[i]||r.x!==wroteRot[o4]||r.y!==wroteRot[o4+1]||r.z!==wroteRot[o4+2]||r.w!==wroteRot[o4+3])){
    bakedRot[o4]=r.x;bakedRot[o4+1]=r.y;bakedRot[o4+2]=r.z;bakedRot[o4+3]=r.w;
   }
  }
 }

 function restoreBaked(){
  for(let i=CAPE_COLS;i<count;i++){
   const node=grid[i],o=i*3,o4=i*4;
   if(!Number.isNaN(baked[o]))node.position.set(baked[o],baked[o+1],baked[o+2]);
   if(!Number.isNaN(bakedRot[o4])&&node.rotationQuaternion){
    node.rotationQuaternion.set(bakedRot[o4],bakedRot[o4+1],bakedRot[o4+2],bakedRot[o4+3]);
   }
  }
  wrote.fill(NaN);wroteRot.fill(NaN);
 }

 function stepLegacy(dt,floorY){
  const h=Number.isFinite(dt)?Math.max(0,Math.min(0.1,dt)):0;
  const world=spine.computeWorldMatrix(true),m=world.m;
  snapshotBaked();
  for(let i=0;i<count;i++){
   const o=i*3,x=baked[o],y=baked[o+1],z=baked[o+2];
   legacySim.rest[o]=x*m[0]+y*m[4]+z*m[8]+m[12];
   legacySim.rest[o+1]=x*m[1]+y*m[5]+z*m[9]+m[13];
   legacySim.rest[o+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
  }
  let nCol=spheres.length;
  for(let n=0;n<spheres.length;n++){
   const row=spheres[n],at=row.node.computeWorldMatrix(true).m,o=n*4;
   let x=at[12],y=at[13],z=at[14];
   if(row.toward){const to=row.toward.computeWorldMatrix(true).m;x=(x+to[12])*0.5;y=(y+to[13])*0.5;z=(z+to[14])*0.5;}
   legacyColliders[o]=x;legacyColliders[o+1]=y;legacyColliders[o+2]=z;legacyColliders[o+3]=row.radius;
  }
  if(backShieldActive){
   backDir.set(-m[0],-m[1],-m[2]).normalize();
   const o=nCol*4;
   legacyColliders[o]=m[12]+backDir.x*0.01;legacyColliders[o+1]=m[13]+0.02;legacyColliders[o+2]=m[14]+backDir.z*0.01;
   legacyColliders[o+3]=0.13;nCol++;
  }
  if(!(h>0))legacySim.reset();
  else legacySim.step(h,legacyColliders,nCol);
  if(Number.isFinite(floorY)){
   const minY=floorY+0.035;
   for(let i=CAPE_COLS;i<count;i++){const o=i*3+1;if(legacySim.pos[o]<minY)legacySim.pos[o]=minY;}
  }
  world.invertToRef(inverse);const w=inverse.m;
  for(let i=0;i<count;i++){
   const o=i*3,x=legacySim.pos[o],y=legacySim.pos[o+1],z=legacySim.pos[o+2];
   local[o]=x*w[0]+y*w[4]+z*w[8]+w[12];local[o+1]=x*w[1]+y*w[5]+z*w[9]+w[13];local[o+2]=x*w[2]+y*w[6]+z*w[10]+w[14];
  }
  for(let i=CAPE_COLS;i<count;i++){
   const node=grid[i],o=i*3,up=o-CAPE_COLS*3,o4=i*4;
   const p=ownPos[i];p.set(local[o],local[o+1],local[o+2]);node.position=p;
   wrote[o]=p.x;wrote[o+1]=p.y;wrote[o+2]=p.z;
   if(!node.rotationQuaternion)continue;
   const r=ownRot[i];
   a.set(baked[o]-baked[up],baked[o+1]-baked[up+1],baked[o+2]-baked[up+2]);
   b.set(local[o]-local[up],local[o+1]-local[up+1],local[o+2]-local[up+2]);
   const la=a.length(),lb=b.length();
   q.set(bakedRot[o4],bakedRot[o4+1],bakedRot[o4+2],bakedRot[o4+3]);
   if(la>1e-6&&lb>1e-6){a.scaleInPlace(1/la);b.scaleInPlace(1/lb);Quaternion.FromUnitVectorsToRef(a,b,turn);turn.multiplyToRef(q,q);}
   r.copyFrom(q);node.rotationQuaternion=r;
   wroteRot[o4]=r.x;wroteRot[o4+1]=r.y;wroteRot[o4+2]=r.z;wroteRot[o4+3]=r.w;
  }
  return true;
 }

 function step(dt,floorY=null,virtualVel=null){
  if(engineMode==='off')return false;
  if(engineMode==='legacy')return stepLegacy(dt,floorY);
  // Capture latest clip poses before overwriting so switching to 'off' restores cleanly
  snapshotBaked();
  return cloth.step(dt,{floorY,virtualVel});
 }

 return {
  get mode(){return engineMode;},
  get enabled(){return engineMode!=='off';},
  get windPreset(){return windPresetId;},
  get clothPreset(){return clothPresetId;},
  get backShieldActive(){return backShieldActive;},
  get tuning(){return cloth.tuning;},
  get environment(){return cloth.environment;},
  setMode(next){
   const want=next==='legacy'?'legacy':next==='off'?'off':'cloth';
   engineMode=want;
   cloth.setEnabled(want==='cloth');
   if(want==='off'){restoreBaked();}
   else if(want==='cloth'){cloth.reset();}
   else{legacySim=createCapeSim({tuning:CAPE_TUNING});}
  },
  setEnabled(v){this.setMode(v?(engineMode==='off'?'cloth':engineMode):'off');},
  setBackShieldActive(v){backShieldActive=!!v;cloth.setBackShieldActive(backShieldActive);},
  setScabbardAnchor(node){cloth.setScabbardAnchor(node);},
  setTuning(partial){cloth.setTuning(partial);},
  setWindPreset(id){
   const p=CAPE_WIND_PRESETS[id];if(!p)return false;
   windPresetId=id;
   cloth.setEnvironment(p);
   return true;
  },
  applyPreset(id){
   const p=CAPE_CLOTH_PRESETS[id];if(!p)return false;
   clothPresetId=id;
   cloth.setTuning(p.tuning);
   if(engineMode!=='cloth')this.setMode('cloth');
   return true;
  },
  reset(){
   if(engineMode==='cloth')cloth.reset();
   else if(engineMode==='legacy')legacySim=createCapeSim({tuning:CAPE_TUNING});
  },
  step,
  dispose(){restoreBaked();cloth.dispose();grid.length=0;spheres.length=0;nodes.clear();},
 };
}
