// Elena's turn (0.4, user 2026-12-24): the witch's own body crawls out of the flesh. Run with both real models, the real
// BossBattle and the real cut on a stepped clock: what must never be seen is measured, not looked at.
import test from 'node:test';
import assert from 'node:assert/strict';
import {ArcRotateCamera,Quaternion,Vector3} from '@babylonjs/core';
import {parseHTML} from 'linkedom';
import {elenaFixture} from './helpers/elena-fixture.js';
import {createElenaFight,ELENA_FIGHT} from '../src/v03/elena-fight.js';
import {OMEN,OMEN_SHOTS,omenFlow,omenHeart,omenPool,omenReach,omenView} from '../src/v03/elena-omen.js';
import {TURN_CUT,TURN_SHOTS,createTurnShow,turnBeat,turnSeconds} from '../src/v03/elena-turn-cut.js';
import {createTurnMass,createTurnVeil,MASS_LOBES,skinReach} from '../src/v03/elena-turn-mass.js';
import {createTurnRig,RIG_LIMBS} from '../src/v03/elena-turn-rig.js';
import {ELENA_2P_SFX} from '../src/v03/elena-sfx.js';
import {V03_SOUNDS} from '../src/v03/sfx-extra.js';
import {isRuntimeOutline} from '../src/character-outlines.js';
import {SHORT,shortenBends} from '../src/mourning-elbows.js';
import * as chapter1 from '../src/v03/data/chapter1.js';

// Ticks of what comes before the turn (elena-omen.js).
const BEFORE=Math.ceil((OMEN.fall+OMEN.seconds)*30)+2;
const step=chapter1.QUESTS.find(q=>q.id==='M08').steps[0];
async function stage(t,{seen=false,reduced=false}={}){
 const f=await elenaFixture(t),{battle,player,world,scene}=f;player.position.set(29,6,-22);
 const camera=world.camera=new ArcRotateCamera('turn',1,1.2,6,new Vector3(29,7,-25),scene);scene.activeCamera=camera;
 const {document}=parseHTML('<html><body></body></html>'),sounds=[],marked=[],music=[];
 await battle.activateResident(player);await battle.preloadMourning();
 const api={battle,world,input:{setSuspended(){}},playSound:key=>sounds.push(key),takeMusic:o=>music.push(['take',o.next]),enterMusic:(key,o)=>music.push(['enter',key,o,fight.parts().fx.show.beat]),giveMusicBack:now=>music.push(['give',now])};
 const fight=createElenaFight({api,doc:document,line:(id,i)=>id+i,say(){},ground:(x,z)=>world.terrain.heightAt(x,z),introduced:()=>true,turnSeen:()=>seen,onTurnSeen:()=>marked.push(1),reduced:()=>reduced,makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve()})});
 fight.prepare('witch-cave');t.after(()=>fight.dispose());
 const tick=async(dt=1/30)=>{fight.update(dt,{mapId:'witch-cave',step,player});battle.update(dt,player);scene._animate(0);for(let i=0;i<40;i++)await Promise.resolve();};
 await tick();const saint=battle.encounters[0];return {...f,document,camera,fight,tick,saint,sounds,marked,music,parts:()=>fight.parts(),witch:()=>battle.mourningPool[0]};
}
// The witch's skin in the world now: [x,y,z, joint] of every nth corner.
function skinOf(witch,every=5){
 const mesh=witch.asset.meshes.find(m=>m.skeleton&&m.getTotalVertices()>30000);mesh.skeleton.prepare(true);
 const P=mesh.getPositionData(true,true),W=mesh.computeWorldMatrix(true).m,J=mesh.getVerticesData('matricesIndices'),B=mesh.skeleton.bones,out=[];
 for(let i=0;i<P.length/3;i+=every){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];out.push([x*W[0]+y*W[4]+z*W[8]+W[12],x*W[1]+y*W[5]+z*W[9]+W[13],x*W[2]+y*W[6]+z*W[10]+W[14],B[J[i*4]].name]);}
 return out;
}
const pose=witch=>witch.asset.transformNodes.map(n=>[n.name,n.position.asArray(),n.rotationQuaternion?.asArray()??n.rotation.asArray(),n.scaling.asArray()]);

test('the clock: long and short run the same beats, forward only, in the order of the story',()=>{
 const C=TURN_CUT;assert.ok(turnSeconds()>=13&&turnSeconds()<=17,'13 to 17 s');assert.ok(turnSeconds(true)<=5.5,'about 5 s for who has seen it');
 for(const short of [false,true]){let last=-1;for(let s=0;s<=turnSeconds(short)+1;s+=1/60){const b=turnBeat(s,short);assert.ok(b>=last);last=b;}assert.ok(Math.abs(turnBeat(turnSeconds(short),short)-C.end)<1e-9);}
 assert.ok(C.swell<C.swap&&C.swap<C.gate&&C.gate<=C.crawl&&C.crawl<C.rise&&C.rise<C.pray&&C.pray<C.end);
 for(const l of C.limbs)assert.ok(l.press<l.split&&l.split<l.land&&l.land<C.rise&&l.press>=C.crawl);
 assert.equal(C.limbs.length,RIG_LIMBS.length);let from=-1;for(const s of Object.values(TURN_SHOTS)){assert.ok(s.from>from);from=s.from;}
});

test('the skin on the CPU: one ball is a ball; a bulge stands out only on its own side',()=>{
 const lobes=new Float32Array(MASS_LOBES*4);lobes[3]=1;
 for(const [x,y,z] of [[1,0,0],[0,1,0],[0,0,-1]])assert.ok(Math.abs(skinReach(lobes,.0001,x,y,z)-1)<1e-3);
 lobes.set([1,0,0,.3],24);assert.ok(skinReach(lobes,.1,1,0,0)>1.25);assert.ok(Math.abs(skinReach(lobes,.1,-1,0,0)-1)<.02);
});

test('the whole cut with the real witch: nothing pops, hands keep the floor, the fight gets her as her idle has her',async t=>{
 const s=await stage(t),C=TURN_CUT;s.saint.brain.hp=0;
 let first=null,seen=null,cutShot=null;const still=new Map(),floorLow=[],early=[];
 for(let i=0;i<900+BEFORE;i++){
  await s.tick();const {cut,fx}=s.parts();if(!cut.active)break;const w=s.witch(),b=fx.show.beat;
  // Whatever frame is drawn from here on: if she is there at all, she is in the cut's hands and folded up small.
  if(w?.active&&w.actor.isEnabled()){assert.equal(cut.held,w,'held the moment she is in: '+b);if(b<C.crawl)assert.ok(fx.rig.headAt.y-cut.at.y<1.6,'folded: '+(fx.rig.headAt.y-cut.at.y).toFixed(2));}
  if(w?.active&&cut.held===w){
   first??=b;
   // Until the picture of all her limbs, what is out of the flesh is limbs and the edge of her skirts, never her face or chest.
   if(b>C.gate&&b<9.84&&i%9===0){let out=0,n=0;for(const [x,y,z,j] of skinOf(w))if(/Head|Neck|Chest/.test(j)&&!/Hair/.test(j)){n++;if(fx.mass.depth(x,y,z)<-.05)out++;}assert.ok(out/n<.04,`her face and chest are inside at ${b.toFixed(2)}: ${out}/${n}`);}
   // Nothing of a limb shows before the skin has torn for it.
   if(b>C.gate+.3&&b<C.rise&&i%6===0){const count={};for(const [x,y,z,j] of skinOf(w)){const k=fx.rig.limbs.findIndex(l=>j.includes(l.spec.name+'_'));if(k<0||b>C.limbs[k].split-.04)continue;const row=count[k]??=[0,0];row[0]++;if(fx.mass.depth(x,y,z)<-.05)row[1]++;}for(const k in count)early.push([b,C.limbs[k]&&fx.rig.limbs[k].spec.name,count[k][1]/count[k][0]]);}
   // Under the black between the swallowing and the crawl she must be hidden but for a little cloth.
   if(b>6.05&&b<6.4&&!seen){let out=0,n=0;for(const [x,y,z] of skinOf(w)){n++;if(fx.mass.depth(x,y,z)<-.10)out++;}seen=out/n;}
   // A planted hand does not slide or lift while the body works over it.
   for(let k=0;k<4;k++){const l=fx.rig.limbs[k],c=C.limbs[k];if(b>c.land+1.4&&b<C.rise+2){const p=l.wrist.asArray(),q=still.get(k);if(q)assert.ok(Math.hypot(p[0]-q[0],p[2]-q[2])<.05,`${l.spec.name} slides at ${b.toFixed(2)}`);still.set(k,p);}}
   if(i%15===0&&b>C.gate){let low=9;for(const [x,y,z,j] of skinOf(w,9))if(/Finger|Palm|Toe/.test(j))low=Math.min(low,y-s.world.terrain.heightAt(x,z));floorLow.push([b,low]);}
  }
  // The camera is where the shot wants it: no rock in the way at her place.
  if(cut.staged&&b<C.end){cutShot=fx.show.view.shot;assert.ok(s.camera.radius>=fx.show.view.radius*.97,`${cutShot} is free of rock: ${s.camera.radius.toFixed(2)}/${fx.show.view.radius.toFixed(2)}`);}
 }
 assert.ok(first!==null&&first<C.gate,'she is brought in while the flesh covers the place: '+first);assert.ok(seen<.06,'hidden: '+seen);
 if(process.env.SHOW)console.log(early.filter(r=>r[2]>.02).map(r=>r[1]+' '+r[0].toFixed(2)+' '+(r[2]*100).toFixed(0)+'%').join('\n'));
 for(const [b,name,part] of early)assert.ok(part<.10,`${name} shows before its tear at ${b.toFixed(2)}: ${(part*100).toFixed(0)} %`);
 for(const [b,low] of floorLow)assert.ok(low>-.05,`no finger under the floor at ${b.toFixed(2)}: ${low.toFixed(3)}`);
 assert.equal(s.fight.stage,2);assert.equal(s.marked.length,1);assert.equal(s.witch().storyHold,null);
 for(const slot of ['turnHeart','turnHeave','turnTear','turnSlap','turnBone','turnRise','turnPrayer'])assert.ok(s.sounds.includes(ELENA_2P_SFX[slot][0].key),slot);
 // Put back exactly: the same joints as an idle sampled at the same moment on her own animator.
 const w=s.witch(),was=pose(w);w.animator.sample(0);const now=pose(w);let worst=0;
 for(let i=0;i<was.length;i++)for(let k=1;k<4;k++)for(let c=0;c<was[i][k].length;c++)worst=Math.max(worst,Math.abs(was[i][k][c]-now[i][k][c]));
 assert.ok(worst<1e-6,'restored: '+worst);
});

test('the short version for who has seen it, and the skip',async t=>{
 const s=await stage(t,{seen:true});s.saint.brain.hp=0;let n=0;while(!s.parts().cut.domainFired&&n<400+BEFORE){await s.tick();n++;}
 assert.ok((n-BEFORE)/30<6,'to the domain in '+((n-BEFORE)/30).toFixed(1)+' s after what is said before it, which is said every time (2026-12-28)');assert.equal(s.parts().cut.held,s.witch());s.fight.reset();
 // Skipped before she is in: the veil holds until she stands there, then the fight.
 const q=await stage(t);q.saint.brain.hp=0;for(let i=0;i<30;i++)await q.tick();const button=q.document.querySelector('.v03-ending-skip');assert.ok(button);button.click();
 assert.equal(q.fight.cutActive,true);assert.ok(q.document.querySelector('.v03-turn-veil').classList.contains('is-on'));
 for(let i=0;i<30&&q.fight.cutActive;i++)await q.tick();
 assert.equal(q.fight.cutActive,false);assert.equal(q.fight.stage,2);assert.equal(q.witch().active,true);assert.equal(q.saint.actor.isEnabled(),false);assert.equal(q.document.querySelector('.v03-turn-veil'),null);assert.equal(q.document.querySelector('.v03-ending-skip'),null);
});

test('a witch who cannot be had is asked for again while the flesh waits; the cut never hangs',async t=>{
 const s=await stage(t),real=s.battle.activateResident.bind(s.battle);let asked=0;
 s.battle.activateResident=(...a)=>{asked++;return asked<3?Promise.reject(new Error('offline')).catch(()=>false):real(...a);};
 const warn=console.error;console.error=()=>{};t.after(()=>{console.error=warn;});
 s.saint.brain.hp=0;for(let i=0;i<330+BEFORE&&s.parts().cut.held!==s.witch();i++)await s.tick();
 assert.equal(asked,3);assert.equal(s.parts().cut.held,s.witch());
 // Never at all: given up after the cap.
 const q=await stage(t);q.battle.activateResident=()=>Promise.resolve(false);q.saint.brain.hp=0;let n=0;while(n<1500+BEFORE&&(n<5||q.fight.cutActive)){await q.tick();n++;}
 assert.equal(q.fight.cutActive,false);assert.ok((n-BEFORE)/30<ELENA_FIGHT.turn.cap+8,'given up after '+(n/30).toFixed(1)+' s');assert.equal(q.document.querySelector('.v03-turn-veil'),null);
});

test('made and let go four times: nothing stays',async t=>{
 const {scene}=await elenaFixture(t),count=()=>[scene.meshes.length,scene.materials.length,scene.geometries.length,scene.textures.length,scene.transformNodes.length].join('/');
 createTurnMass(scene).dispose();const before=count();
 for(let i=0;i<4;i++){
  const mass=createTurnMass(scene,{light:i%2===1}),veil=createTurnVeil(scene),show=createTurnShow({mass,veil,rig:createTurnRig()});show.at(0,0,0,0);
  for(let b=0;b<16;b+=.1)show.update(b,b,.1);const triangles=mass.meshes[0].getTotalIndices()/3;assert.ok(triangles<=6000,'triangles '+triangles);assert.ok(mass.meshes.length+1<=3,'at most three draws');
  show.reset();mass.dispose();veil.dispose();assert.equal(count(),before);
 }
});

test('an elbow is a hinge: no arm that bursts out or is raised in prayer bends in any other way',async t=>{
 // 2026-12-24, user: a raised arm bent "like a pipe" (its bend went across the modelled elbow and the skin took it up all along the limb).
 const s=await stage(t),rad=180/Math.PI;let idle=null;const seen=new Map();s.saint.brain.hp=0;
 const turnOf=l=>l.upper.absoluteRotationQuaternion.conjugate().multiply(l.fore.absoluteRotationQuaternion);
 for(let i=0;i<900+BEFORE;i++){
  await s.tick();const {cut,fx}=s.parts();if(!cut.active)break;const w=s.witch();if(!w?.active||cut.held!==w)continue;const b=fx.show.beat,R=fx.rig;
  if(!idle){
   // Her idle as modelled: how each forearm lies in its upper arm, and the line the elbow turns about, seen from the upper arm.
   const want=R.limbs.map(l=>({...l.want}));w.animator.sample(0);for(const l of R.limbs)l.palm.computeWorldMatrix(true);
   idle=R.limbs.map(l=>{const a=l.upper.getAbsolutePosition(),e=l.fore.getAbsolutePosition(),h=l.palm.getAbsolutePosition(),n=Vector3.Cross(e.subtract(a),h.subtract(e)).normalize();return {turn:turnOf(l),hinge:n.applyRotationQuaternion(l.upper.absoluteRotationQuaternion.conjugate())};});
   R.limbs.forEach((l,k)=>Object.assign(l.want,want[k]));continue;
  }
  if(b<TURN_CUT.crawl||b>TURN_CUT.end||i%4)continue;
  R.limbs.forEach((l,k)=>{
   if(b<TURN_CUT.limbs[k].split)return;const d=turnOf(l).multiply(idle[k].turn.conjugate()),v=new Vector3(d.x,d.y,d.z).scale(d.w<0?-1:1),along=Vector3.Dot(v,idle[k].hinge);
   const across=2*Math.asin(Math.min(1,v.subtract(idle[k].hinge.scale(along)).length()))*rad;assert.ok(across<8,`${l.spec.name} at ${b.toFixed(2)}: ${across.toFixed(0)} degrees across the hinge`);
   const u=l.elbow.subtract(l.shoulder).normalize(),f=l.wrist.subtract(l.elbow).normalize(),h=l.tip.subtract(l.wrist).normalize();
   seen.set(k,{b,elbow:Math.acos(Math.min(1,Vector3.Dot(u,f)))*rad,wrist:Math.acos(Math.min(1,Vector3.Dot(f,h)))*rad});
  });
 }
 assert.equal(seen.size,RIG_LIMBS.length);
 for(const {i} of TURN_CUT.retable){const r=seen.get(i);assert.ok(r.b>15&&r.elbow>15&&r.elbow<115,`${RIG_LIMBS[i].name} shows an elbow: ${r.elbow.toFixed(0)}`);assert.ok(r.wrist<50,`${RIG_LIMBS[i].name} holds its hand on: ${r.wrist.toFixed(0)}`);}
});

// User, 2026-12-28 13:26, of the second in which she lets the raised arms down: "이런식으로 휘어지는건 어떻게 안되는건가? 관절처럼 보이게 해달라고 했는데".
test('an arm off the floor is an arm at every moment: the wrist within what a wrist can do, no elbow shut like a hose, no joint that jumps',async t=>{
 const s=await stage(t),rad=180/Math.PI,worst={wrist:[0],elbow:[0],jump:[0]},last=new Map(),angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,Vector3.Dot(a,b))))*rad,put=(k,v,...at)=>{if(v>worst[k][0])worst[k]=[+v.toFixed(0),...at];};s.saint.brain.hp=0;
 let after=0;
 for(let i=0;i<1000+BEFORE;i++){
  await s.tick();const {cut,fx}=s.parts();if(!cut.active)break;const w=s.witch();if(!w?.active||cut.held!==w)continue;const b=fx.show.beat,R=fx.rig,floor=w.actor.position.y;if(b<TURN_CUT.crawl)continue;if(b>TURN_CUT.end+.5)after++;
  R.limbs.forEach((l,k)=>{
   if(l.spec.foot||b<TURN_CUT.limbs[k].split+.35)return;
   const at=n=>{n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();},S=at(l.upper),E=at(l.fore),W=at(l.palm),mid=at(l.fingers.find(f=>/Finger3_1$/.test(f.node.name)).node),u=E.subtract(S).normalize(),f=W.subtract(E).normalize(),h=mid.subtract(W).normalize();
   const name=l.spec.name+' '+b.toFixed(2);put('elbow',angle(u,f),name);if(W.y-l.home.y>.5)put('wrist',angle(f,h),name,(W.y-floor).toFixed(1));
   const was=last.get(k);if(was&&b>TURN_CUT.rise&&b-was.b<.05){put('jump',angle(u,was.u),name,'upper');put('jump',angle(f,was.f),name,'fore');put('jump',angle(h,was.h),name,'hand');}last.set(k,{b,u,f,h});
  });
 }
 assert.ok(after>30,'to the end of the prayer');
 assert.ok(worst.wrist[0]<=45&&worst.elbow[0]<=140&&worst.jump[0]<=20,JSON.stringify(worst));
});

// User, 2026-12-28 14:27: "바닥으로 내려올 때 여전히 휘어져". The bones bent at a point, the skin of two arms over half the forearm.
test('the skin bends where the joint is: over a fifth of the forearm to either side at most, and she looks as before where nothing bends',async t=>{
 const w=Float32Array.of(.5,.5,0,0, .3,.5,.2,0, .9,.1,0,0, 1,0,0,0),i=[0,1,2,3, 0,1,2,3, 0,1,2,3, 2,0,0,0];
 assert.equal(shortenBends(i,w,['DEF_A_UpperArm','DEF_A_Forearm','DEF_Abdomen','DEF_A_Palm']),3);
 for(let v=0;v<4;v++)assert.ok(Math.abs(w.subarray(v*4,v*4+4).reduce((a,b)=>a+b)-1)<1e-6);assert.ok(Math.abs(w[6]-.2)<1e-6&&w[8]===1&&w[0]===.5);
 const s=await stage(t);s.saint.brain.hp=0;for(let n=0;n<400&&!s.witch()?.asset;n++)await s.tick();
 const mesh=s.witch().asset.meshes.find(m=>m.name==='Elina_Chimera_Skin'),bones=mesh.skeleton.bones.map(b=>b.name),I=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),P=mesh.getVerticesData('position');
 const at=n=>{const m=mesh.skeleton.bones[bones.indexOf(n)].getAbsoluteInverseBindMatrix().clone();m.invert();return m.getTranslation();};
 for(const {name,foot} of RIG_LIMBS){if(foot)continue;
  const u=bones.indexOf('DEF_'+name+'_UpperArm'),f=[bones.indexOf('DEF_'+name+'_Forearm'),bones.indexOf('DEF_'+name+'_Forearm_Volume')],S=at('DEF_'+name+'_UpperArm'),E=at('DEF_'+name+'_Forearm'),H=at('DEF_'+name+'_Palm'),long=Vector3.Distance(E,H),along=E.subtract(S).normalize().add(H.subtract(E).normalize()).normalize();let far=0,seen=0;const spread=[];
  for(let v=0;v<P.length/3;v++){let a=0,b=0;for(let k=0;k<4;k++){if(I[v*4+k]===u)a+=W[v*4+k];else if(f.includes(I[v*4+k]))b+=W[v*4+k];}if(!(a+b>.9))continue;const r=b/(a+b);if(r<.12||r>.88)continue;seen++;spread.push(Math.abs(Vector3.Dot(new Vector3(P[v*3],P[v*3+1],P[v*3+2]).subtract(E),along))/long);}
  spread.sort((a,b)=>a-b);far=spread[Math.floor(spread.length*.9)]??0;assert.ok(far<.32,`${name}: ${seen} vertices between the bones, out to ${far.toFixed(2)} of the forearm`);
 }
 assert.ok(SHORT>=3);
});

test('the ink line: both bodies wear the hero\'s line from the first picture to the last, and get their own back',async t=>{
 const s=await stage(t),hulls=foe=>foe.asset.meshes.filter(isRuntimeOutline),own=foe=>hulls(foe).map(m=>[m.material,{...m.metadata}]);
 for(let i=0;i<20;i++)await s.tick();const saint=own(s.saint),witch=own(s.witch());assert.ok(saint.length&&witch.length);
 const worn=foe=>hulls(foe).every(m=>m.material.name==='moonforest-character-outline-painted-hero-exterior'&&m.metadata.outlineTint===s.parts().fx.ink.tint);
 s.saint.brain.hp=0;let n=0;const inks=new Set();
 for(let i=0;i<900+BEFORE;i++){
  await s.tick();const {cut,fx}=s.parts();if(!cut.active)break;if(!cut.staged)continue;const foe=cut.held;assert.ok(foe&&worn(foe),'worn at beat '+fx.show.beat.toFixed(2));n++;
  inks.add(fx.ink.tint.asArray().join());
 }
 assert.ok(n>300);assert.equal(inks.size,1,'one ink from the first picture to the last');
 const same=(a,b)=>a.length===b.length&&a.every(([m,d],i)=>m===b[i][0]&&JSON.stringify(d)===JSON.stringify(b[i][1]));
 assert.ok(same(saint,own(s.saint)));assert.ok(same(witch,own(s.witch())));
});

test('her sounds are registered; the music of the fight comes in with the moonlight and is handed on',async t=>{
 for(const slot in ELENA_2P_SFX)if(slot.startsWith('turn')&&slot!=='turnHeart')for(const layer of ELENA_2P_SFX[slot])assert.ok(V03_SOUNDS[layer.key]?.url,layer.key);
 const s=await stage(t);s.saint.brain.hp=0;for(let i=0;i<900+BEFORE;i++){await s.tick();if(!s.parts().cut.active)break;}
 assert.deepEqual(s.music.map(m=>m[0]),['take','enter','give']);const [take,enter,give]=s.music;
 assert.equal(take[1],'elena_mourning');assert.equal(enter[1],'elena_mourning');assert.ok(enter[3]>13.3&&enter[3]<13.7,'with the light on her face: '+enter[3]);assert.equal(give[1],false,'it goes on into the fight');
 // Skipped before that: it comes in with the fight, once. Left in the middle: the map has its music back.
 const q=await stage(t);q.saint.brain.hp=0;for(let i=0;i<30;i++)await q.tick();q.document.querySelector('.v03-ending-skip').click();for(let i=0;i<30&&q.fight.cutActive;i++)await q.tick();
 assert.deepEqual(q.music.map(m=>m[0]),['take','enter','give']);assert.equal(q.music[2][1],false);
 const r=await stage(t);r.saint.brain.hp=0;for(let i=0;i<60;i++)await r.tick();r.fight.reset();assert.deepEqual(r.music.map(m=>m[0]),['take','give']);assert.equal(r.music[1][1],true);
});

test('nothing of her is drawn out like toffee: skin, hair and cloth keep their lengths while she crawls out and rises',async t=>{
 // 2026-12-28, user: "모델이 늘어난 엿가락처럼 묘사되는건 원하지 않음". Every edge of her skin against the same edge in her idle, once all
 // of her is in the picture. Before: up to 9,000 edges longer than half again, the longest by 3.9 m.
 const s=await stage(t),w=s.witch(),mesh=w.asset.meshes.find(m=>m.skeleton&&m.getTotalVertices()>30000),I=mesh.getIndices(),edges=[];
 for(let i=0;i<I.length;i+=3)for(let k=0;k<3;k++){const a=I[i+k],b=I[i+(k+1)%3];if(a<b)edges.push([a,b]);}
 const points=()=>{mesh.skeleton.prepare(true);const P=mesh.getPositionData(true,true),M=mesh.computeWorldMatrix(true).m,o=new Float32Array(P.length);for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];for(let k=0;k<3;k++)o[i+k]=x*M[k]+y*M[4+k]+z*M[8+k]+M[12+k];}return o;};
 const long=(P,[a,b])=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
 w.animator.sample(0);w.actor.computeWorldMatrix(true);for(const n of w.asset.transformNodes)n.computeWorldMatrix(true);const rest=points(),was=edges.map(e=>long(rest,e));
 s.saint.brain.hp=0;let seen=0;
 for(let i=0;i<900+BEFORE;i++){
  await s.tick();const {cut,fx}=s.parts();if(!cut.active)break;const b=fx.show.beat;if(cut.held!==w||b<10.75||b>13.6||i%6)continue;
  assert.equal(fx.rig.limbs[0].want.size,1,'one scale for body and limbs at '+b.toFixed(2));
  const P=points();let drawn=0,most=0;edges.forEach((e,k)=>{const more=long(P,e)-was[k];if(more>.08&&more>was[k]*.5){drawn++;most=Math.max(most,more);}});
  assert.ok(drawn<1700,`${drawn} edges drawn out at ${b.toFixed(2)}`);assert.ok(most<.55,`the longest by ${most.toFixed(2)} m at ${b.toFixed(2)}`);seen++;
 }
 assert.ok(seen>8);
});

// 2026-12-28 (user: "처치하고 아무런 전조도 없이 갑자기 변신하니까 너무 어색하게 느껴짐. 개연성도 떨어지고"): she goes down, reaches for him, is not left alone, and is answered.
test('before the turn: her fall is seen, one hand goes out to him, Rika steps nearer, the light answers; then the turn, once only',async t=>{
 const s=await stage(t),said=[],seen={reach:0,step:0,shots:new Set(),wrist:0},rad=180/Math.PI;s.fight.dispose();
 const heard=[],stirs=[];let spill=0,came=0;
 const api={battle:s.battle,world:s.world,input:{setSuspended(){}},playSound:key=>heard.push(key),hush(){},takeMusic(){},enterMusic(){},giveMusicBack(){}};
 const fight=createElenaFight({api,doc:s.document,line:(id,i)=>id+i,say:(who,text)=>text&&said.push(text),ground:(x,z)=>s.world.terrain.heightAt(x,z),introduced:()=>true,turnSeen:()=>false,reduced:()=>false,suppressor:()=>({at:{x:37.7,z:-38.6},stir:v=>stirs.push(v)}),makeVivian:()=>({root:null,place(){},dispose(){},settled:Promise.resolve()})});
 t.after(()=>fight.dispose());const player=s.player;
 const tick=async()=>{fight.update(1/30,{mapId:'witch-cave',step,player});s.battle.update(1/30,player);s.scene._animate(0);for(let i=0;i<40;i++)await Promise.resolve();};
 await tick();const saint=s.saint,nodes=saint.nodes,palm=nodes['mixamorig:LeftHand'].getChildTransformNodes(true)[0]??null,at=k=>{const n=nodes['mixamorig:'+k];n.computeWorldMatrix(true);return n.getAbsolutePosition().clone();};
 saint.brain.hp=saint.brain.maxHp*.2;for(let i=0;i<60;i++)await tick();
 assert.ok(heard.includes(ELENA_2P_SFX.turnHeart[0].key),'her heart is heard in the last quarter of the fight');
 saint.brain.hp=0;let before=null,hand=null,low=null,n=0;
 while(n<1200){await tick();n++;const {cut,omen}=fight.parts();if(!omen.on)break;assert.ok(cut.active);
  if(omen.t<-OMEN.dark-.05)assert.equal(omen.staged,false);if(omen.t<0)continue;
  if(omen.answered&&omen.t<OMEN.seconds){const m=s.scene.getMeshByName('v04-elena-omen-spill');assert.ok(m.isEnabled(false));spill++;came=Math.max(came,omenFlow(omen.t));
   const p=m.getVerticesData('position');if(spill===1)for(let i=0;i<p.length;i+=3)assert.ok(Math.abs(p[i+1]-saint.actor.position.y)<.6&&Number.isFinite(p[i]),'on the floor');}
  seen.shots.add(omen.view.shot);before??=player.position.clone();
  assert.ok(s.camera.radius>=omen.view.radius*.97,`shot ${omen.view.shot} is free of rock`);
  if(omen.t>1&&omen.t<2)low=at('LeftHand');
  if(omen.t>4.6&&omen.t<5.2)hand=at('LeftHand');
  const f=at('LeftHand').subtract(at('LeftForeArm')).normalize(),u=at('LeftForeArm').subtract(at('LeftArm')).normalize(),h=palm?(palm.computeWorldMatrix(true),palm.getAbsolutePosition().subtract(at('LeftHand')).normalize()):f;
  assert.ok(Math.acos(Math.min(1,Vector3.Dot(u,f)))*rad<145,'elbow');seen.wrist=Math.max(seen.wrist,Math.acos(Math.min(1,Vector3.Dot(f,h)))*rad);
 }
 assert.ok(Math.abs(n/30-OMEN.fall-OMEN.seconds)<.2,'its length: '+(n/30).toFixed(2));
 assert.ok(hand.y-saint.actor.position.y>.3&&low.z-hand.z>.25,`her hand goes up and out toward the altar: ${(hand.y-low.y).toFixed(2)} ${(low.z-hand.z).toFixed(2)}`);assert.ok(seen.wrist<=35,'wrist '+seen.wrist.toFixed(0));
 assert.equal(seen.shots.size,OMEN_SHOTS.length);assert.deepEqual(said.filter(x=>x.startsWith('elena-omen')),[0,1,2,3].map(i=>'elena-omen'+i));
 assert.equal(chapter1.DIALOGUES['elena-omen'].length,4);
 // It comes out from under the suppressor and reaches her; nothing of it is left when the turn begins.
 assert.ok(spill>60&&came>.98,`shown ${spill} frames, ${came.toFixed(2)} of the way`);assert.equal(s.scene.getMeshByName('v04-elena-omen-spill').isEnabled(false),false);
 assert.ok(Math.max(...stirs)>.6&&stirs.at(-1)===0);
 for(let i=0;i<20;i++)await tick();const {cut}=fight.parts();assert.ok(cut.active&&cut.staged&&cut.held===saint);assert.ok(Math.abs(saint.actor.rotation.y)<1e-6,'she faces the hero again for the turn');
});
test('the numbers of what comes before: shots in order, the last looks past her at the light, or stays without it',()=>{
 let from=-1;for(const s of OMEN_SHOTS){assert.ok(s.from>from);from=s.from;}assert.ok(from<OMEN.seconds);
 const v={shot:-1},w={shot:-1},p={x:0,y:0,z:0};omenView(v,9,p,{x:9,z:-13});omenView(w,9,p,null);assert.equal(v.shot,OMEN_SHOTS.length-1);assert.equal(w.shot,OMEN_SHOTS.length-2);
 for(let t=0;t<=OMEN.seconds;t+=.05){assert.ok(omenReach(t)>=0&&omenReach(t)<=1);assert.ok(omenHeart(t)>=0&&omenHeart(t)<=1);}
 let come=0;for(let t=0;t<=OMEN.seconds;t+=.02){const v=omenFlow(t);assert.ok(v>=come-1e-9&&v-come<.03&&v<=1,`it only comes nearer, without a jump: ${t.toFixed(2)}`);come=v;if(t<OMEN.answer)assert.equal(v,0);if(v<.8)assert.ok(omenPool(t)<.02,'the dark gathers once it is there');}assert.ok(come>.99&&omenPool(OMEN.seconds)>.99);
});
