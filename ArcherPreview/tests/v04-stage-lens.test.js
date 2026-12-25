// The lens of the told scenes (party/stage-lens.js): no large face from the angles the heads do not hold (user 2026-12-24).
import test from 'node:test';
import assert from 'node:assert/strict';
import {LENS,alone,askew,face,inPicture,inTheWay,seen,standBack} from '../src/v03/party/stage-lens.js';
import {createChapter2,play,useFrameClock} from './helpers/chapter2-fixture.js';

const one=(role,x=0,z=0,turn=0)=>({role,face:turn,head:{x,y:1.6,z}}),from=(who,deg,far,up=0)=>{const a=who.face+deg*Math.PI/180;return {x:who.head.x+Math.sin(a)*far,y:who.head.y+up,z:who.head.z+Math.cos(a)*far};};

test('a large face is taken from before it, on the side the camera was on, and no further off than it was',()=>{
 for(const role of ['e','j'])for(const deg of [-70,-45,-30,30,45,70])for(const up of [-.5,0,.7]){
  const who=one(role,3,-2,.8),eye=from(who,deg,1.4,up),aim={x:3,y:1.43,z:-2};assert.ok(askew(who,eye),role+deg);
  const was=seen(who,eye).far;assert.equal(face(who,eye,aim),true);const now=seen(who,eye);
  assert.equal(askew(who,eye),false);assert.ok(Math.sign(now.turn)===Math.sign(deg)&&Math.abs(now.turn)<=LENS.front+1e-6);assert.ok(Math.abs(now.far-Math.max(LENS.near,was))<1e-6);
 }
});
test('a front that is a front, a far face at 45 degrees, a back and her true profile stay as they were set',()=>{
 const who=one('e');for(const [deg,far] of [[12,1.4],[45,3.2],[180,1.4],[88,1.4]]){const eye=from(who,deg,far),was={...eye};assert.equal(face(who,eye,{x:0,y:1.4,z:0}),false,deg+'');assert.deepEqual(eye,was);}
 // His profile does not hold near by.
 assert.equal(askew(one('j'),from(one('j'),88,1.4)),true);
});
test('two in one picture: the camera stands back until neither face is large and askew',()=>{
 const people=[one('e',-.4,0,Math.PI/2),one('j',.4,0,-Math.PI/2)],eye={x:.8,y:1.6,z:-.9},aim={x:0,y:1.4,z:0};assert.ok(people.some(who=>askew(who,eye)));
 const gone=standBack(people,eye,aim);assert.ok(gone>0&&gone<2.2);assert.ok(people.every(who=>!inPicture(who,eye,aim)||!askew(who,eye)));
});
test('whoever stands between the lens and the face steps out; who stands beside or behind it does not',()=>{
 const who=one('e'),eye={x:0,y:1.6,z:1.6};assert.equal(inTheWay(one('j',.1,.8),who,eye),true);assert.equal(inTheWay(one('j',.9,.8),who,eye),false);assert.equal(inTheWay(one('j',.1,-.7),who,eye),false);
});
test('a shot of one face: the camera goes to the side where the other one is not, and only who is still there steps out',()=>{
 const who=one('e'),beside=one('j',.75,.1,-1.2),eye=from(who,-15,1.4),aim={x:0,y:1.43,z:0};assert.ok(askew(beside,eye)&&inPicture(beside,eye,aim));
 const left=alone(who,[beside],eye,aim);assert.equal(askew(who,eye),false);assert.ok(left.length||!inPicture(beside,eye,aim)||!askew(beside,eye));
 const far=from(who,10,1.4),was={...far};assert.deepEqual(alone(who,[one('j',3,0)],far,aim),[]);assert.deepEqual(far,was);
});
test('chapter 2 from its first line to its last: no line stands on a large face seen askew',async t=>{
 const real=console.warn;console.warn=()=>{};const restore=useFrameClock(),g=createChapter2({});t.after(()=>{g.dispose();restore();console.warn=real;});
 const bad=new Set();let looked=0;
 const onLine=(line,index,id)=>{const now=g.director.inspect();if(!now.active)return;looked++;if(now.lens.free)return;
  for(const who of now.lens.faces)if(inPicture(who,now.lens.eye,now.lens.aim)&&askew(who,now.lens.eye)){const s=seen(who,now.lens.eye);
   // A head that is still turning when the shot is taken ends a degree or two from where it was.
   if(Math.abs(s.turn)<LENS.front+.05&&s.rise>LENS.low-.09&&s.rise<LENS.high+.1)continue;bad.add(`${id}#${index} ${now.set}/${now.cam} ${who.role} ${(s.turn*57.3).toFixed(0)}deg rise ${(s.rise*57.3).toFixed(0)} share ${s.share.toFixed(2)}`);}};
 for(let i=0;i<200&&g.key()!=='#end';i++)if(!await play(g,g.step,{onLine})){assert.fail('stuck at '+g.key());}
 assert.ok(looked>80,'pictures '+looked);assert.deepEqual([...bad],[]);
});

// Seen on the pictures of the whole game, 2026-12-25: she seemed to smile while she accused Halian; the guards' bell rope stood between the two on the tower.
test('a heavy face does not speak with the smiling mouths',async()=>{
 const {mouthsOf}=await import('../src/v03/face-sheet.js'),all=['A','E','O','I','U'];
 for(const face of ['sad','cry','worried','angry','pain'])for(const id of ['elena','joachim','fallen-elena']){const mouths=mouthsOf(all,face,id);assert.ok(mouths.length>=3&&!mouths.includes('E'),id+' '+face);}
 assert.ok(!mouthsOf(all,'angry','joachim').includes('A'));
 for(const face of ['neutral','smile','warm','bright','shy'])assert.equal(mouthsOf(all,face,'elena'),all);
 const three=['A','E','O'];assert.equal(mouthsOf(three,'sad','guard'),three);
 const {readFileSync}=await import('node:fs');for(const who of ['elena','joachim']){const cells=JSON.parse(readFileSync(new URL(`../src/v03/data/faces-${who}.json`,import.meta.url))).cells.mouth;for(const mouth of mouthsOf(all,'cry',who))assert.ok(cells[mouth],who+' '+mouth);}
});
test('what hangs into a set is put away while it is up and is there again afterwards',async t=>{
 const {TransformNode}=await import('@babylonjs/core'),warn=console.warn;console.warn=()=>{};const restore=useFrameClock();t.after(()=>{restore();console.warn=warn;});
 const g=createChapter2({at:'E27/moon'});try{
  const rope=new TransformNode('v04-bell-rope',g.scene);let told=0;
  await play(g,g.step,{onLine(){if(g.director.inspect().set==='tower'){told++;assert.equal(rope.isEnabled(false),false);}}});
  assert.ok(told>8,'lines '+told);await g.until(()=>!g.director.active,400);if(g.director.active)g.director.end();assert.equal(rope.isEnabled(false),true);
 }finally{g.dispose();}
});
