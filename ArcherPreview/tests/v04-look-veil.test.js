// Which trees give way to the eye (src/v03/look/sky-veil.js): only who stands before her, the whole tree, softly and without a flicker.
import test from 'node:test';
import assert from 'node:assert/strict';
import {VEIL,createVeil} from '../src/v03/look/sky-veil.js';
const OAK=(x,z)=>[x,0,z,.55,4.6,3.2,9,0],FIR=(x,z)=>[x,0,z,.4,2.6,.5,12,1],BUSH=(x,z)=>[x,0,z,0,.95,.05,1.25,3];
// she stands at the origin, the lens six metres behind her (-z) at the height of her head
const HER={x:0,y:0,z:0},EYE={x:0,y:1.9,z:-6},run=(veil,seconds,eye=EYE,at=HER,other=null)=>{for(let t=0;t<seconds;t+=1/60)veil.update(1/60,eye,at,1.6,other);};
// the camera goes from one place to another without any time passing, but in steps no cut would be taken for
const glide=(veil,a,b)=>{for(let k=0;k<=12;k++)veil.update(1e-6,{x:a.x+(b.x-a.x)*k/12,y:a.y+(b.y-a.y)*k/12,z:a.z+(b.z-a.z)*k/12},HER,1.6);};
const SIDE={x:6,y:1.9,z:0};
test('a tree beside, behind and above her stays whole, however much of the picture it fills',()=>{
 const veil=createVeil(),rows=[OAK(3,-3),OAK(-1.4,2.5),OAK(0,4),FIR(4,-1),OAK(1.2,.4)];veil.trees(rows.flat());run(veil,1);
 assert.deepEqual([...veil.share.slice(0,5)],[1,1,1,1,1]);assert.equal(veil.count,0);
});
test('a stem before her: the whole tree goes to a quarter in a quarter of a second and is back in .4 s',()=>{
 const veil=createVeil();veil.trees([...OAK(0,-3),...OAK(9,9)]);run(veil,.1,SIDE);assert.equal(veil.share[0],1);glide(veil,SIDE,EYE);run(veil,VEIL.away-.05);assert.ok(veil.share[0]>VEIL.least&&veil.share[0]<.6,String(veil.share[0]));run(veil,.1);assert.equal(veil.share[0],VEIL.least);assert.equal(veil.share[1],1);
 assert.equal(veil.count,1);assert.equal(veil.list[0],0);const seen=veil.changed;run(veil,.2);assert.equal(veil.changed,seen,'nothing moves: nobody has to write lists anew');
 // the camera goes round: it is held a moment, then comes back
 const side=SIDE;glide(veil,EYE,side);run(veil,VEIL.hold-.04,side);assert.equal(veil.share[0],VEIL.least);run(veil,.04+VEIL.back/2,side);assert.ok(veil.share[0]>.4&&veil.share[0]<.95);run(veil,.4,side);assert.equal(veil.share[0],1);assert.equal(veil.count,0);
});
test('after a cut of a told scene, and at an arrival, a tree is at once as it has to be',()=>{
 const veil=createVeil();veil.trees(OAK(0,-3));veil.update(1/60,EYE,HER,1.6);assert.equal(veil.share[0],VEIL.least,'the first picture of a place');
 veil.update(1/60,SIDE,HER,1.6);assert.equal(veil.share[0],1,'cut to the side: whole at once');veil.update(1/60,EYE,HER,1.6);assert.equal(veil.share[0],VEIL.least,'and back');
});
test('the lens in a crown, leaves between a high lens and her, a fir and a bush before her',()=>{
 const veil=createVeil();veil.trees([...OAK(2.5,-6),...OAK(0,-4),...FIR(0,-2),...BUSH(0,-1.5)]);
 run(veil,1,{x:0,y:6,z:-6});assert.equal(+veil.share[0].toFixed(3),VEIL.inside,'the lens is in the first crown: its leaves would be as large as plates');assert.ok(veil.share[1]<1,'leaves between');assert.ok(veil.share[2]<1,'the fir');
 const low=createVeil();low.trees([...BUSH(0,-1.5)]);run(low,1,{x:0,y:.7,z:-4});assert.ok(low.share[0]<1,'a bush before a low lens');run(low,1,{x:0,y:3,z:-4});assert.equal(low.share[0],1,'one looks over it: whole again');
});
test('a stem that covers only her skirt, and a crown whose rim is grazed, do not go',()=>{
 const veil=createVeil();veil.trees([...OAK(0,-1.1).slice(0,5),.2,.45,0]);assert.ok(true);run(veil,1,{x:0,y:4,z:-3});assert.equal(veil.share[0],1);
 const rim=createVeil();rim.trees(OAK(5.0,-3));run(rim,1,{x:0,y:6,z:-6});assert.equal(rim.share[0],1);
});
test('nothing flickers when the camera trembles at the border',()=>{
 const veil=createVeil();veil.trees(OAK(0,-3));let turns=0,was=1,down=null;for(let i=0;i<600;i++){const x=.62+.10*Math.sin(i*.9);veil.update(1/60,{x,y:1.9,z:-6},HER,1.6);const now=veil.share[0];if(now!==was){const d=now<was;if(down!==null&&d!==down)turns++;down=d;}was=now;}
 assert.ok(turns<=1,'turned round '+turns+' times');
});
test('whom she talks to is seen as well, a jump of the camera makes all whole, and a frame of a whole forest is cheap',()=>{
 const veil=createVeil();veil.trees(OAK(3,-3));run(veil,1,EYE,HER);assert.equal(veil.share[0],1);run(veil,1,EYE,HER,{x:6,y:0,z:0});assert.ok(veil.share[0]<1);veil.reset();assert.equal(veil.share[0],1);assert.equal(veil.count,0);
 const wood=[];for(let i=0;i<1336;i++)wood.push(...FIR(Math.cos(i*2.4)*Math.sqrt(i)*2,Math.sin(i*2.4)*Math.sqrt(i)*2));const big=createVeil();big.trees(wood);run(big,.5);
 let best=1e9;for(let r=0;r<20;r++){const t=performance.now();for(let i=0;i<200;i++)big.update(1/60,EYE,HER,1.6);best=Math.min(best,(performance.now()-t)/200);}console.log('veil over 1,336 trees: '+best.toFixed(4)+' ms');assert.ok(best<.15,best+' ms');
 big.trees(null);big.update(1/60,EYE,HER,1.6);assert.equal(big.count,0);
});
test('a rock gives way like a tree, and only when it hides her',()=>{
 const veil=createVeil(),ROCK=(x,z,h=2.4)=>[x,0,z,0,1.8,0,h,5];veil.trees([...ROCK(0,-2.6),...ROCK(3.4,-2.6),...ROCK(0,3)]);run(veil,1,{x:0,y:1.6,z:-6});assert.deepEqual([...veil.share.slice(0,3)],[VEIL.least,1,1]);
 run(veil,1.2,{x:0,y:7.5,z:-6});assert.equal(veil.share[0],1,'one looks over it');
});
