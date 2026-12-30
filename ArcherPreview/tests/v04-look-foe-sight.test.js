// The foe she fights is to be seen: a crown between him and the lens gives way as it does for her, slowly, as a whole, and does not flicker while he runs along its rim (look/trees-foe.js, look/sky-veil.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {FOE,createFoeSight} from '../src/v03/look/trees-foe.js';
import {VEIL,createVeil} from '../src/v03/look/sky-veil.js';
const foe=(x,z,more={})=>({active:true,brain:{hp:10},actor:{position:{x,y:0,z},isEnabled:()=>true},...more}),her={x:0,y:0,z:0};
test('the foe her blows go to, else the nearest within nine metres; he is kept until another is clearly nearer; dead, unseen or far ones do not count',()=>{
 const sight=createFoeSight(),a=foe(5,0),b=foe(0,4.4),c=foe(14,0);
 assert.equal(sight([c],her),null);assert.equal(sight([a,c],her).x,5);
 // b is nearer, but not by a metre and a half
 assert.equal(sight([a,b,c],her).x,5);b.actor.position.z=3;assert.equal(sight([a,b,c],her).z,3);
 // whom she strikes at goes first
 assert.equal(sight([a,b,c],her,a).x,5);a.brain.hp=0;assert.equal(sight([a,b,c],her).z,3);
 b.actor.position.z=FOE.keep-.1;assert.ok(sight([b],her),'he steps back a little: still he');b.actor.position.z=FOE.keep+.2;assert.equal(sight([b],her),null);
 const gone=foe(2,0,{renderVisible:false});assert.equal(sight([gone],her),null);assert.equal(sight(null,her),null);assert.equal(sight([foe(1,1)],null),null);
 const one=sight([foe(1,1)],her);assert.equal(sight([foe(1,1)],her),one,'no object is made in a picture');
});
// a cherry over the road: its crown hides what is beyond it from the lens, she herself stands beside it in the open
const CHERRY=[0,0,-4,.27,4.2,2.4,6.9,2],eye={x:1.5,y:4.6,z:-11.5},she={x:9,y:0,z:-9},wolf={x:0,y:0,z:1.5,tall:1.2};
test('a crown between the lens and the foe gives way as a whole, and not before he stands behind it',()=>{
 const veil=createVeil();veil.trees(Float32Array.from(CHERRY));
 for(let i=0;i<60;i++)veil.update(1/30,eye,she,1.7,null,null);assert.equal(veil.share[0],1,'she herself is not hidden by it');
 let least=1,last=1;for(let i=0;i<60;i++){veil.update(1/30,eye,she,1.7,null,wolf);const v=veil.share[0];assert.ok(v<=last+1e-6);assert.ok(last-v<=(1-VEIL.least)/30/VEIL.away+1e-6,'step by step');last=v;least=Math.min(least,v);}
 assert.ok(Math.abs(least-VEIL.least)<1e-6,'a quarter of it stays: '+least);
 // he is gone: it waits a second, then it is whole again
 let t=0;while(veil.share[0]<=VEIL.least+1e-6&&t<3){veil.update(1/30,eye,she,1.7,null,null);t+=1/30;}assert.ok(t>VEIL.fight-.05&&t<VEIL.fight+.15,'it waits '+t.toFixed(2)+' s');
 for(let i=0;i<30;i++)veil.update(1/30,eye,she,1.7,null,null);assert.equal(veil.share[0],1);
});
test('he runs to and fro at the rim of the crown: it stays open and does not flicker',()=>{
 const veil=createVeil();veil.trees(Float32Array.from(CHERRY));const at={...wolf};let turns=0,was=1,goes=0;
 for(let i=0;i<600;i++){at.x=3.2*Math.sin(i/30*2.6)+1.5;at.z=1.5+Math.cos(i/30*1.7);veil.update(1/30,eye,she,1.7,null,at);const v=veil.share[0],d=Math.sign(v-was);if(d&&d!==goes){turns++;goes=d;}was=v;}
 assert.ok(turns<=2,'it turned '+turns+' times in twenty seconds');
});
test('what it costs: a wood of 700 trees, she, a partner and a foe',()=>{
 const n=700,spots=new Float32Array(n*8);let s=3;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<n;i++)spots.set([r()*240-120,0,r()*240-120,.3,3+r()*2,2.4,7+r()*3,i%3],i*8);
 const veil=createVeil();veil.trees(spots);const run=foe=>{const p={x:0,y:0,z:0},e={x:0,y:4,z:-8},f={x:0,y:0,z:5,tall:1.2};let t=performance.now();for(let i=0;i<4000;i++){p.x=Math.sin(i*.002)*40;p.z=Math.cos(i*.0017)*40;e.x=p.x+3;e.z=p.z-8;f.x=p.x-3;f.z=p.z+5;veil.update(1/45,e,p,1.7,null,foe?f:null);}return (performance.now()-t)/4000;};
 run(true);run(false);const without=Math.min(run(false),run(false)),withFoe=Math.min(run(true),run(true));console.log('  a picture: '+(without*1000).toFixed(1)+' us without a foe, '+(withFoe*1000).toFixed(1)+' us with one');assert.ok(withFoe<.25,'under a quarter of a millisecond on this machine');
});
