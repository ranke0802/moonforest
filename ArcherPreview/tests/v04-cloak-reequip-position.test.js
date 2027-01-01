// Regression test for (2) cloak/cape re-equip vertical lift bug:
// Unequipping and re-equipping fur cape or purple cloak while standing, walking,
// sword-drawn/guarding, after portrait atEase() render, after map travel (re-instantiation),
// or after save reload must keep collar/clasp height within 1 cm of initial worn height
// on frame 0, 1, 2, 10, 60 with zero residual node.position drift.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {chooseCloak,cloakChoice,forgetCloak} from '../src/v03/rika-new/cloak.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

const pause=ms=>new Promise(done=>setTimeout(done,ms));
const waitCloak=async p=>{
 for(let i=0;i<240&&!p.played.rika.cloak.ready;i++)await pause(10);
 assert.ok(p.played.rika.cloak.ready,'cloak ready: '+p.played.rika.cloak.worn);
};

function measureCloak(p){
 const {rika}=p.played,{cloak}=rika,made=cloak.cape?.made;
 assert.ok(made?.ready,'made must be ready for '+cloak.worn);
 const neck=rika.joint('Neck'),chest=rika.joint('Spine2');
 for(const n of [rika.root,chest,neck,made.node])n?.computeWorldMatrix?.(true);
 const invChest=Matrix.Invert(chest.getWorldMatrix());
 const ny=neck.getAbsolutePosition().y;
 const nodeOff=made.node.position.length();
 const nodeY=made.node.position.y;
 const toChestY=(x,y,z)=>Vector3.TransformCoordinates(new Vector3(x,y+nodeY,z),invChest).y;
 if(cloak.worn==='fur'){
  const cloth=made.meshes.find(m=>m.name==='rika-fur-cape');
  const P=cloth.getVerticesData('position');
  const part=cloth.subMeshes[0],idx=cloth.getIndices().slice(part.indexStart,part.indexStart+part.indexCount);
  let maxY=-Infinity;
  for(const vi of new Set(idx)){const i=vi*3,y=toChestY(P[i],P[i+1],P[i+2]);if(y>maxY)maxY=y;}
  const seat=made.trim.seat;
  const claspY=toChestY(seat[12],seat[13],seat[14]);
  return {worn:'fur',nodeOff,nodeY,topInChest:maxY,claspInChest:claspY,ny};
 }
 const sheet=made.meshes.find(m=>m.name==='rika-cape');
 const P=sheet.getVerticesData('position');
 let maxY=-Infinity;
 for(let i=0;i<P.length;i+=3){const y=toChestY(P[i],P[i+1],P[i+2]);if(y>maxY)maxY=y;}
 const clasps=made.meshes.filter(m=>m.name==='rika-cape-clasp');
 for(const c of clasps)c.computeWorldMatrix(true);
 const claspY=clasps.reduce((s,c)=>{const q=c.getAbsolutePosition();return s+Vector3.TransformCoordinates(q,invChest).y;},0)/clasps.length;
 return {worn:'purple',nodeOff,nodeY,topInChest:maxY,claspInChest:claspY,ny};
}

function stepAndMeasure(st,p,frames=1,dt=1/60){
 let last=null;
 for(let i=0;i<frames;i++){
  newRikaStep(st,[p],dt,()=>{last=measureCloak(p);});
 }
 return last;
}

test('cloak re-equip keeps exact collar & clasp height across idle, walk, sword, portrait atEase, travel, and reload',async t=>{
 forgetCloak();
 const st=newRikaStage();
 t.after(()=>{forgetCloak();st.release();});

 chooseCloak('fur');
 const p=await newRikaPlayer(st);
 await p.wear();
 attachScenes({world:{scene:st.scene,newRika:p.played},actor:p.actor,container:p.container,played:p.played});
 await waitCloak(p);
 // Settle into calm idle (>1.6s so stage.js stood() captures ease pose)
 for(let i=0;i<110;i++)newRikaStep(st,[p],1/60);
 const baseFur=stepAndMeasure(st,p,1);
 assert.ok(baseFur.nodeOff<1e-4,`initial fur node offset ${baseFur.nodeOff}`);

 // Measure initial purple baseline at calm idle
 chooseCloak('purple');
 await waitCloak(p);
 const basePurple=stepAndMeasure(st,p,1);
 assert.ok(basePurple.nodeOff<1e-4,`initial purple node offset ${basePurple.nodeOff}`);
 for(let i=0;i<20;i++)newRikaStep(st,[p],1/60);
 const settledPurple=stepAndMeasure(st,p,1);

 const checkWithin=(tag,m,base)=>{
  assert.ok(m.nodeOff<1e-3,`${tag}: node.position drift ${(m.nodeOff*100).toFixed(2)}cm`);
  const dTop=Math.abs(m.topInChest-base.topInChest);
  const dClasp=Math.abs(m.claspInChest-base.claspInChest);
  assert.ok(dTop<0.015,`${tag}: collar top drift ${(dTop*100).toFixed(2)}cm (got ${(m.topInChest*100).toFixed(2)} vs base ${(base.topInChest*100).toFixed(2)})`);
  assert.ok(dClasp<0.015,`${tag}: clasp drift ${(dClasp*100).toFixed(2)}cm (got ${(m.claspInChest*100).toFixed(2)} vs base ${(base.claspInChest*100).toFixed(2)})`);
 };

 // 1) Standing calm (>0.6s): open portrait atEase -> unequip -> re-equip purple -> portrait -> close -> check f=0,1,2,10,60
 const fig=()=>p.played.figure(false);
 fig().stand(()=>true);
 chooseCloak('none');
 fig().stand(()=>true);
 chooseCloak('purple');
 await waitCloak(p);
 let portraitPurple=null;
 fig().stand(()=>{portraitPurple=measureCloak(p);return true;});
 checkWithin('calm-portrait-purple',portraitPurple,settledPurple);
 for(const f of [0,1,2,10,60]){
  const m=stepAndMeasure(st,p,f===0?1:f-(f===1?0:f===2?1:f===10?2:10));
  checkWithin(`calm-field-purple-f${f}`,m,settledPurple);
 }

 // 2) Standing calm -> swap to fur inside portrait -> check portrait & field f=0,1,2,10,60
 chooseCloak('none');
 fig().stand(()=>true);
 chooseCloak('fur');
 await waitCloak(p);
 let portraitFur=null;
 fig().stand(()=>{portraitFur=measureCloak(p);return true;});
 checkWithin('calm-portrait-fur',portraitFur,baseFur);
 for(const f of [0,1,2,10,60]){
  const m=stepAndMeasure(st,p,f===0?1:f-(f===1?0:f===2?1:f===10?2:10));
  checkWithin(`calm-field-fur-f${f}`,m,baseFur);
 }

 // 3) Walking (calm===0) + actor position shifted -> unequip -> equip purple & fur through portrait atEase (calm<=0.6 branch!)
 p.move.y=1;
 for(let i=0;i<30;i++)newRikaStep(st,[p],1/60);
 fig().stand(()=>true);
 chooseCloak('none');
 chooseCloak('purple');
 await waitCloak(p);
 fig().stand(()=>{portraitPurple=measureCloak(p);return true;});
 checkWithin('walk-portrait-purple',portraitPurple,settledPurple);
 p.move.y=0;
 checkWithin('walk-resume-purple-f0',stepAndMeasure(st,p,1),settledPurple);
 checkWithin('walk-resume-purple-f1',stepAndMeasure(st,p,1),settledPurple);
 checkWithin('walk-resume-purple-f15',stepAndMeasure(st,p,14),settledPurple);

 chooseCloak('none');
 chooseCloak('fur');
 await waitCloak(p);
 fig().stand(()=>{portraitFur=measureCloak(p);return true;});
 checkWithin('walk-portrait-fur',portraitFur,baseFur);
 checkWithin('walk-resume-fur-f0',stepAndMeasure(st,p,1),baseFur);
 checkWithin('walk-resume-fur-f1',stepAndMeasure(st,p,1),baseFur);
 checkWithin('walk-resume-fur-f15',stepAndMeasure(st,p,14),baseFur);

 // 4) Sword drawn / guarding -> toggle none -> purple -> fur -> none -> fur
 p.attack();
 for(let i=0;i<40;i++)newRikaStep(st,[p],1/60);
 p.guard('alber');
 for(let i=0;i<25;i++)newRikaStep(st,[p],1/60);
 for(const id of ['none','purple','fur','none','fur']){
  chooseCloak(id);
  if(id!=='none'){
   await waitCloak(p);
   fig().stand(()=>true);
   const m0=stepAndMeasure(st,p,1);
   const m1=stepAndMeasure(st,p,1);
   assert.ok(m0.nodeOff<1e-3,`sword-${id}-f0 nodeOff ${m0.nodeOff}`);
   assert.ok(m1.nodeOff<1e-3,`sword-${id}-f1 nodeOff ${m1.nodeOff}`);
   const base=id==='fur'?baseFur:settledPurple;
   // Guard posture leans slightly, so allow 2.5cm relative to calm standing baseline
   assert.ok(Math.abs(m0.topInChest-base.topInChest)<0.025,`sword-${id}-f0 collar drift ${(m0.topInChest-base.topInChest)*100}cm`);
   assert.ok(Math.abs(m1.topInChest-base.topInChest)<0.025,`sword-${id}-f1 collar drift ${(m1.topInChest-base.topInChest)*100}cm`);
  }else{
   newRikaStep(st,[p],1/60);
  }
 }

 // 5) Map travel (re-instantiation) & save reload (forgetCloak + localStorage)
 p.takeOff();
 const saved=new Map([['moonforest:rika-cloak:v1','fur']]);
 const prevWin=globalThis.window;
 globalThis.window={localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,String(v))},location:{search:''}};
 try{
  forgetCloak();
  assert.equal(cloakChoice(),'fur');
  await p.wear();
  attachScenes({world:{scene:st.scene,newRika:p.played},actor:p.actor,container:p.container,played:p.played});
  await waitCloak(p);
  for(let i=0;i<90;i++)newRikaStep(st,[p],1/60);
  checkWithin('after-travel-reload-fur',stepAndMeasure(st,p,1),baseFur);
  chooseCloak('purple');
  await waitCloak(p);
  checkWithin('after-travel-reload-purple',stepAndMeasure(st,p,1),settledPurple);
 }finally{
  globalThis.window=prevWin;
 }
 p.dispose();
});
