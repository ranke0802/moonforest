// The village meets Rika at the gate (chapter 1, 'home-again'): each line has a shot of its own, the one who speaks is in the
// picture wherever she came to stand, nobody blocks the view, and the play's own camera comes back exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGather} from '../src/v03/story-gather.js';
import {DIALOGUES,QUESTS} from '../src/v03/data/chapter1.js';
import {elenaJournal} from '../src/v03/data/chapter2.js';
import {VillageNavigation} from '../src/village-navigation.js';
import {villageObstacles} from '../src/village-layout.js';

const STEP=QUESTS.find(quest=>quest.id==='M14').steps.find(step=>step.id==='home'),LINES=DIALOGUES['home-again'],WHO={제프리:'youth',약초사:'herbalist',대장장이:'smith',할머니:'elder',나:'hero'},HEIGHT={youth:1.5,herbalist:1.62,smith:1.78,elder:1.45};
function stage(x,z,{clear=()=>true}={}){
 const camera={alpha:.7,beta:1.02,radius:12,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:.8},hero={position:{x,y:0,z},rotation:{y:2}},looks=[];
 const cast=STEP.gather.map(row=>({npc:{id:row.id,x:0,z:0},visual:{height:HEIGHT[row.id],position:{x:row.x,y:0,z:row.z},roam(){},place(){},walkTo(){}}}));
 const api={world:{camera,terrain:{heightAt:()=>0},navigation:{segmentClear:clear}},getPlayer:()=>hero,viewPartner:point=>looks.push(point)};
 const gather=createGather({api,cast,log:{step:()=>STEP}});return {camera,hero,cast,gather,looks};
}
// Where a point falls in the picture (16:9): x -1 left .. 1 right, y -1 .. 1, and how far off it is.
function shown({camera:c,gather},x,y,z){
 const f=gather.cameraFocus,eye=[f.x+c.radius*Math.cos(c.alpha)*Math.sin(c.beta),f.y+c.radius*Math.cos(c.beta),f.z+c.radius*Math.sin(c.alpha)*Math.sin(c.beta)],w=[f.x-eye[0],f.y-eye[1],f.z-eye[2]],n=Math.hypot(...w),F=w.map(v=>v/n),r=Math.hypot(F[0],F[2]);
 // Screen right is (sin alpha, -cos alpha) on this side of the world (elena-fight.js: left is its opposite).
 const R=[Math.sin(c.alpha),0,-Math.cos(c.alpha)],U=[-F[0]*F[1]/r,r,-F[2]*F[1]/r],d=[x-eye[0],y-eye[1],z-eye[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],far=dot(d,F),k=1/Math.tan(c.fov/2);
 return {x:dot(d,R)/far*k*9/16,y:dot(d,U)/far*k,far,eye};
}
const spot=(s,id)=>{const row=STEP.gather.find(one=>one.id===id),h=s.hero.position,dx=row.x-h.x,dz=row.z-h.z,d=Math.hypot(dx,dz),near=Math.min(d,row.near);return {x:h.x+dx/d*near,z:h.z+dz/d*near};};

test('there is a shot for every line, and it is on the one who speaks',()=>{
 assert.equal(STEP.shots.length,LINES.length);
 LINES.forEach((line,i)=>{const shot=STEP.shots[i],who=WHO[line.who];assert.ok(shot.wide||(shot.two??shot.on)===who,`${i}: ${line.who}`);});
});

test('wherever she stops inside the gate, the speaker’s face is in the clear part of the picture and nobody stands in the way',()=>{
 for(const [x,z] of [[.3,59.5],[.3,61.6],[-1.8,60.4],[2.4,58.6],[1.6,61.8],[-.6,57.6]]){
  const s=stage(x,z);s.gather.begin(STEP);
  LINES.forEach((line,i)=>{
   s.gather.line(i);const at=`${line.who} (${i}) with her at ${x},${z}`,who=WHO[line.who],p=who==='hero'?s.hero.position:spot(s,who),head=(who==='hero'?1.6:HEIGHT[who])-.13,seen=shown(s,p.x,head,p.z);
   assert.ok(seen.far>.9&&Math.abs(seen.x)<.55,`${at}: x ${seen.x.toFixed(2)}`);
   if(!STEP.shots[i].wide){assert.ok(seen.y>.12&&seen.y<.86,`${at}: y ${seen.y.toFixed(2)}`);
    for(const id of Object.keys(HEIGHT)){if(id===who||STEP.shots[i].wide)continue;const q=spot(s,id),e=seen.eye;assert.ok(Math.hypot(e[0]-q.x,e[2]-q.z)>.42,`${at}: the eye stands in ${id}`);}}
   else for(const id of Object.keys(HEIGHT)){const q=spot(s,id),v=shown(s,q.x,HEIGHT[id]*.8,q.z);assert.ok(Math.abs(v.x)<.98&&v.y<.9&&v.y>-.6,`${at}: ${id} is in the wide picture (${v.x.toFixed(2)}, ${v.y.toFixed(2)})`);}
  });s.gather.end();
 }
});

test('a push within a shot, a cut between two, and the play’s camera back to the last digit',()=>{
 const s=stage(.3,60),before={...s.camera};assert.equal(s.gather.cameraFocus,null);s.gather.begin(STEP);assert.equal(s.gather.shotUp,true);
 const first=s.camera.radius;for(let i=0;i<90;i++)s.gather.update(1/30);assert.ok(s.camera.radius<first&&s.camera.radius>first*.94);
 assert.ok(Math.abs(Math.atan2(Math.sin(s.hero.rotation.y-Math.PI),Math.cos(s.hero.rotation.y-Math.PI)))<.6,'she has turned to those who came');
 const alpha=s.camera.alpha;s.gather.line(1);assert.notEqual(s.camera.alpha,alpha);s.gather.line(1);s.gather.end();
 assert.deepEqual(s.camera,{...before,inertialAlphaOffset:0,inertialBetaOffset:0,inertialRadiusOffset:0});assert.equal(s.gather.cameraFocus,null);assert.equal(s.looks.at(-1),null);
 // Cut off in the middle (the title, another map).
 s.gather.begin(STEP);s.gather.line(3);s.gather.clear();assert.equal(s.camera.radius,before.radius);assert.equal(s.camera.lowerRadiusLimit,before.lowerRadiusLimit);assert.equal(s.gather.shotUp,false);
 // Another talk has nothing to do with it.
 s.gather.line(0);assert.equal(s.gather.shotUp,false);
});

test('a wall on one side: the eye goes to the other',()=>{
 const free=stage(.3,60);free.gather.begin(STEP);free.gather.line(5);const eye=shown(free,0,1,0).eye,side=Math.sign(eye[0]-.3)||1;
 const walled=stage(.3,60,{clear:(a,b)=>Math.sign(b.x-.3)!==side});walled.gather.begin(STEP);walled.gather.line(5);assert.notEqual(Math.sign(shown(walled,0,1,0).eye[0]-.3),side);
});

// Filmed 2026-12-26: the herbalist's head and shoulders on Elena's outline as the boy runs in. She goes a step aside while the picture is on him, into nothing, and home again afterwards.
test('nobody of the village stands behind her where her face is shown: the herbalist goes a step aside, and home again',()=>{
 const step=elenaJournal('ko').QUESTS.find(quest=>quest.id==='E22').steps.find(one=>one.id==='alarm'),line=step.shots.findIndex(shot=>shot.on==='hero'),nav=new VillageNavigation(villageObstacles()),home={x:-4.4,z:-2.8};assert.ok(line>0);
 const outline=(eye,p,half)=>{const a=Math.atan2(p.x-eye[0],p.z-eye[2]),d=Math.hypot(p.x-eye[0],p.z-eye[2]);return [a,half/d,d];};let moved=0,places=0;
 for(let turn=0;turn<12;turn++)for(const far of [1.2,1.7,2.4]){
  const at={x:home.x+Math.sin(turn/12*6.2832)*far,z:home.z+Math.cos(turn/12*6.2832)*far};if(!nav.free(at,.34))continue;places++;
  const camera={alpha:.7,beta:1.02,radius:12,lowerRadiusLimit:4,upperRadiusLimit:18,upperBetaLimit:1.5,minZ:.2,fov:.8},hero={position:{...at,y:0},rotation:{y:2}};
  const one=(id,x,z,height)=>{const position={x,y:0,z};return {npc:{id,x,z},x,z,visual:{height,position,roam(){},place(nx,y,nz){position.x=nx;position.z=nz;},walkTo(nx,nz){position.x=nx;position.z=nz;}}};},cast=[one('youth',-1.4,12,1.5),one('herbalist',home.x,home.z,1.62)];
  const gather=createGather({api:{world:{camera,terrain:{heightAt:()=>0},navigation:nav},getPlayer:()=>hero},cast,log:{step:()=>step},stroll:member=>strolls.push(member.npc.id)}),strolls=[];gather.begin(step);gather.line(line);
  const p=cast[1].visual.position,eye=shown({camera,gather},p.x,1.5,p.z).eye,[a,ha,da]=outline(eye,at,.27),[b,hb,db]=outline(eye,p,.27),between=Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));if(Math.hypot(p.x-home.x,p.z-home.z)>.1)moved++;
  assert.ok(db<da||between>ha+hb,`with her at ${at.x.toFixed(1)},${at.z.toFixed(1)}: ${(between-ha-hb).toFixed(2)} between them`);assert.ok(db>da||db>.5,'nor before her');assert.ok(nav.free(p,.3));
  const went=Math.hypot(p.x-home.x,p.z-home.z)>.1;gather.end();assert.ok(Math.hypot(p.x-home.x,p.z-home.z)<.41,'home again');cast[1].walkingIn=null;gather.update(1/30);gather.update(1/30);assert.deepEqual(strolls,went?['herbalist']:[]);
 }
 assert.ok(places>12&&moved>0,places+' '+moved);
});
