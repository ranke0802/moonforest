// How the new Rika's mouth opens and shuts in a fight (src/v03/rika-new/page/src/battle-face.js; author 2026-12-30: "공격할 때 아무 표정이 없으니 밋밋하네 어울리는 표정 반영하자"). Drawn mouths that jump open look like a slide show, and
// a chin on a way of its own jumped two millimetres when the lips met: measured frame by frame, at the phone's 60, a fast screen's 144 and uneven times.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import {CRIES,MOUTHS,createBattleMood} from '../src/v03/rika-new/page/src/battle-face.js';
import {unpackFace} from '../src/v03/rika-new/page/src/rika-face.js';

const uneven=()=>{let seed=7;return ()=>{seed=(seed*16807)%2147483647;return .004+seed/2147483647*.030;};};
const WHAT={
 ...Object.fromEntries([1,2,3,4].map(tap=>['cut '+tap,{seen:u=>u>=0&&u<.62?{tap,tapTime:u}:{},wide:CRIES[tap-1].open}])),
 thrust:{seen:u=>u>=0&&u<.6?{strike:u,thrust:true}:{},wide:MOUTHS.thrust.open},
 struck:{seen:(u,dt)=>u>=0&&u<dt?{struck:true}:{},wide:1},caught:{seen:(u,dt)=>u>=0&&u<dt?{caught:true}:{},wide:1},
 roll:{seen:u=>u>=0&&u<.6?{roll:true}:{},wide:1},leap:{seen:u=>u>=0&&u<.2?{leap:true}:{},wide:1},
};
// one of them from beginning to end: when the lips part, are as wide as they go, begin to shut, have met; the largest way of the chin in a frame against what that frame allows
function run({seen},step,wide){
 const m=createBattleMood(),T={};let t=0,last={open:0,jaw:0,mouth:null};
 while(t<2.4){const dt=step(),u=(t+=dt)-.2,q=m.step(dt,{guard:true,...seen(u,dt)});
  if(q.mouth&&!last.mouth){T.parts=t-dt;assert.ok(q.open<.62*wide,'the first picture is not the open mouth at once');}
  if(T.parts!==undefined&&T.wide===undefined&&q.open>=.98*wide){T.wide=t;T.wideDt=dt;}
  if(T.wide!==undefined&&T.shuts===undefined&&q.open<last.open-1e-6)T.shuts=t-dt;
  if(last.mouth&&!q.mouth){T.met=t;T.left=last;T.dt=dt;}
  assert.ok(q.mouth?q.open>=0&&q.open<=1&&q.jaw>=0&&q.jaw<=1:q.open===0&&q.jaw===0,'lips and chin are shut together');
  last={open:q.open,jaw:q.jaw,mouth:q.mouth};}
 return T;
}
for(const [rate,make] of Object.entries({60:()=>()=>1/60,144:()=>()=>1/144,uneven})){
 test(`her mouth opens and shuts softly in a fight, and her chin with it (${rate})`,()=>{
  for(const [name,w] of Object.entries(WHAT)){const T=run(w,make(),w.wide);
   // (it is there somewhere within the last frame: at its end at the latest, not yet at its beginning)
   for(const [what,from,to,dt] of [['opens',T.parts,T.wide,T.wideDt],['shuts',T.shuts,T.met,T.dt]])assert.ok(to-from>=.060&&to-dt-from<=.120,`${name}: ${what} in ${((to-dt-from)*1000).toFixed(0)} to ${((to-from)*1000).toFixed(0)} ms`);
   // what is left of the chin's way when the lips meet is less than half a millimetre (its whole way is 11.2 mm); in a frame twice as long twice as much
   const mm=T.left.jaw*11.2;assert.ok(mm<.5*Math.max(1,T.dt*60*1.6),`${name}: the chin has ${mm.toFixed(2)} mm to go when the lips meet`);}
 });
}
test('a cry is no wider than its cut: the fourth is the greatest, and each one ends before the next begins',()=>{
 assert.deepEqual(CRIES.map(c=>c.mood),['shout','shout','shout','roar']);for(let i=1;i<4;i++)assert.ok(CRIES[i].open*CRIES[i].jaw>CRIES[i-1].open*CRIES[i-1].jaw,'cut '+(i+1));for(const c of CRIES)assert.ok(c.from>=.05&&c.to-c.from>=.3&&c.to<=.6);
});
test('the sheet has every face of the fight and of her talks, and no drawing lies on the mark under her left eye',t=>{
 const at=new URL('../public/assets/rika-r1/',import.meta.url),name=existsSync(at)&&readdirSync(at).find(f=>/^faces-.*\.json$/.test(f));if(!name){t.skip('her files are not here');return;}
 const data=unpackFace(JSON.parse(readFileSync(new URL(name,at),'utf8'))),eyes=data.cells.eyes,mouth=data.cells.mouth;
 for(const n of ['focus','shout','roar','teeth','effort','ease','smile','warm','sad','worried','angry','pain','surprised','tired','raise','left','right','closed','half','lid-closed','lid-half','lid-low'])assert.ok(eyes[n],'eyes: '+n);
 for(const n of ['focus','shout','roar','teeth','effort','smile','warm','sad','worried','angry','pain','surprised','A','E','O','e','o','S','s'])assert.ok(mouth[n],'mouth: '+n);
 const net=data.sheets.mouth;assert.equal(net.c.length,net.p.length);assert.equal(net.d.length,net.p.length);assert.equal(data.jaw.p.length,data.jaw.d.length);
 assert.ok(data.mark.covered<.02,'of the mark is covered: '+data.mark.covered);
});
