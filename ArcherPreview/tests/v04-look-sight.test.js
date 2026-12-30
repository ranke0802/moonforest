// What stands before her and takes much of the picture gives way as well, though it hides nothing of her (the author after the tutorial's fight, 2026-12-30, 17:52, the road's cherries before the glass on both sides of her:
// "캐릭터를 가리지 않더라도 물체가 시아를 가리면 안보이게 해줘"): src/v03/look/sky-veil.js, asked with the lens (crown-share.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FreeCamera,NullEngine,Scene,Vector3} from '@babylonjs/core';
import '../src/babylon-side-effects.js';
import {readLens} from '../src/crown-share.js';
import {VEIL,createVeil} from '../src/v03/look/sky-veil.js';
import {readLibrary} from '../src/v03/look/trees-library.js';
import {OLD,makeRoom,plant,spotsOf} from '../src/v03/look/trees-place.js';
import {cherryPlaces} from '../src/v03/cherry-layout.js';
import {settlementPlacements} from '../src/v03/settlement-scenery.js';
import {mapTerrainFactory} from '../src/map-terrain-factory.js';
import {PLAINS_ROUTES} from '../src/great-plains-layout-base.js';
import plainsList from '../src/generated/great-plains-placements.js';

const CHERRY=(x,z)=>[x,0,z,.36,4.8,2.4,7.4,2],HER={x:0,y:0,z:0},TALL=1.6;
// The game's own camera (ArcRotateCamera: alpha, beta, radius round her chest), as the view matrix the rule reads; her place in the lower half of the picture as camera-framing.js has it.
function camera(at,{alpha=-Math.PI/2,beta=1.25,radius=13.08,aspect=2.04,fov=.65}={}){
 const t=[at.x,at.y+1.35,at.z],e=[t[0]+radius*Math.cos(alpha)*Math.sin(beta),t[1]+radius*Math.cos(beta),t[2]+radius*Math.sin(alpha)*Math.sin(beta)],f=t.map((v,i)=>(v-e[i])/radius),l=Math.hypot(f[0],f[2]),r=[f[2]/l,0,-f[0]/l],u=[f[1]*r[2]-f[2]*r[1],f[2]*r[0]-f[0]*r[2],f[0]*r[1]-f[1]*r[0]],lift=(TALL+.4-1.35)*Math.sin(beta),L=e.map((v,i)=>v+u[i]*lift),d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 return {eye:{x:e[0],y:e[1],z:e[2]},L,r,u,f,lens:{m:[r[0],u[0],f[0],0,r[1],u[1],f[1],0,r[2],u[2],f[2],0,-d(L,r),-d(L,u),-d(L,f),1],tan:Math.tan(fov/2),aspect,side:1,deep:radius}};
}
const stand=(veil,view,seconds=1,at=HER)=>{for(let t=0;t<seconds;t+=1/60)veil.update(1/60,view.eye,at,TALL,null,null,view.lens);};

test('crowns before the lens on both sides of her go altogether, though she stands free; the ones beside her, behind her and far away stay whole',()=>{
 const veil=createVeil();veil.trees([...CHERRY(-4.6,-6),...CHERRY(4.8,-7),...CHERRY(-7,.5),...CHERRY(7,1),...CHERRY(0,9),...CHERRY(-3,30)]);const view=camera(HER);
 for(let t=0;t<1;t+=1/60)veil.update(1/60,view.eye,HER,TALL);assert.deepEqual([...veil.share.slice(0,6)],[1,1,1,1,1,1],'none of them hides her: the rule of before leaves them all');
 stand(veil,view);assert.deepEqual([...veil.share.slice(0,6)],[0,0,1,1,1,1]);assert.equal(veil.count,2);const seen=veil.changed;stand(veil,view,.5);assert.equal(veil.changed,seen,'nothing moves: nobody has to write lists anew');
});
test('softly: a quarter of a second for it, .4 s back, and not before it has been gone a moment',()=>{
 const veil=createVeil(),view=camera(HER),aside=camera(HER,{alpha:-Math.PI/2+1.5});veil.trees([...CHERRY(-4.6,-6),...CHERRY(40,40)]);veil.update(1/60,view.eye,HER,TALL);veil.update(1/60,view.eye,HER,TALL);assert.equal(veil.share[0],1);
 let last=1,t=0;while(veil.share[0]>0&&t<1){veil.update(1/60,view.eye,HER,TALL,null,null,view.lens);assert.ok(last-veil.share[0]<=1/60/VEIL.away+1e-6);last=veil.share[0];t+=1/60;}assert.ok(t>VEIL.away-.02&&t<VEIL.away+.06,'gone in '+t.toFixed(2)+' s');
 // the camera is turned away in a third of a second, without a cut
 for(let k=1;k<=20;k++){const v=camera(HER,{alpha:-Math.PI/2+1.5*k/20});veil.update(1/60,v.eye,HER,TALL,null,null,v.lens);}
 t=0;while(veil.share[0]<1&&t<2){const was=veil.share[0];veil.update(1/60,aside.eye,HER,TALL,null,null,aside.lens);assert.ok(veil.share[0]-was<=1/60/VEIL.back+1e-6);t+=1/60;}assert.ok(t>.3&&t<1.2,'back after '+t.toFixed(2)+' s');
});
test('a stem as broad as a door before the lens goes, a thin one at the side stays; a rock at the lens goes, the one she stands on does not',()=>{
 const view=camera(HER,{radius:7,beta:1.45}),stem=(x,z,r)=>[x,0,z,r,.2,9,12,0],veil=createVeil();veil.trees([...stem(1.6,-4.4,.62),...stem(-3,-1.2,.08)]);stand(veil,view);assert.deepEqual([...veil.share.slice(0,2)],[0,1]);
 const ROCK=(x,z,w,h)=>[x,0,z,0,w,0,h,5],rocks=createVeil();rocks.trees([...ROCK(2,-4,1.7,2.6),...ROCK(0,1.4,2.4,1.5)]);stand(rocks,view);assert.deepEqual([...rocks.share.slice(0,2)],[0,1]);
 const up={x:0,y:3,z:0},high=createVeil();high.trees(ROCK(0,-1.9,3.4,3));stand(high,camera(up,{radius:9}),1,up);assert.equal(high.share[0],1,'the ground under her feet');
});
test('no flicker where it begins: the camera trembles there and nothing turns round more than once',()=>{
 for(const x of [-7.4,-6.9,-6.4,-5.9]){const veil=createVeil();veil.trees(CHERRY(x,-3));let turns=0,goes=0,was=1;for(let i=0;i<900;i++){const v=camera(HER,{alpha:-Math.PI/2+.035*Math.sin(i*.21),radius:13+.12*Math.sin(i*.13)});veil.update(1/60,v.eye,HER,TALL,null,null,v.lens);const d=Math.sign(veil.share[0]-was);if(d&&d!==goes){turns++;goes=d;}was=veil.share[0];}assert.ok(turns<=1,x+': '+turns);}
});
test('after a cut everything is at once as it has to be, and the lens the game reads is the same one',()=>{
 const engine=new NullEngine({renderWidth:1020,renderHeight:500}),scene=new Scene(engine);try{
  const veil=createVeil(),view=camera(HER),cam=new FreeCamera('lens',new Vector3(...view.L),scene);cam.fov=.65;cam.setTarget(new Vector3(view.L[0]+view.f[0],view.L[1]+view.f[1],view.L[2]+view.f[2]));
  const lens=readLens(cam,2.04);lens.deep=13.08;veil.trees([...CHERRY(-4.6,-6),...CHERRY(4.8,-7),...CHERRY(-7,.5)]);veil.update(1/60,view.eye,HER,TALL,null,null,lens);assert.deepEqual([...veil.share.slice(0,3)],[0,0,1],'the first picture of a place');
  const back=camera(HER,{alpha:Math.PI/2});veil.update(1/60,back.eye,HER,TALL,null,null,back.lens);assert.deepEqual([...veil.share.slice(0,2)],[1,1],'cut to the other side');
 }finally{scene.dispose();engine.dispose();}
});

// --- the real road: every tree of the plains as the game plants it
test('on the plains road, with the game\'s own camera at four distances in eight directions, next to nothing of the picture is lost to what stands before her, and nothing comes and goes in vain',async()=>{
 const terrain=mapTerrainFactory('great-plains',true)(),plains=settlementPlacements('great-plains',plainsList),list=[];for(const p of plains)if(OLD[p.asset])list.push({...p,scale:p.scale??1,yaw:p.yaw??0,collider:p.foot??p.colliderRadius,y:terrain.heightAt(p.x,p.z)});for(const p of cherryPlaces(plains))list.push({...p,asset:'cherry',y:terrain.heightAt(p.x,p.z)});
 const library=await readLibrary(fs.readFileSync(new URL('../src/v03/look/files/trees.bin',import.meta.url)));makeRoom(list,plains.map(placement=>({placement})));const rows=plant(list,library,'great-plains').filter(t=>t.kind!=='fern'&&t.kind!=='log'),spots=spotsOf(rows,list,library),line=PLAINS_ROUTES[0].samples;
 // the measure by itself: 32 x 16 lines through the picture, a tree is an egg of leaves; before her: its middle nearer than .85 of the way
 const W=32,H=16,FULL=[[.90,.94],[.72,.96],[.90,.90],[.92,.94]],cover=(view,share)=>{let n=0;const near=[];for(let k=0;k<share.length;k++){if(share[k]<=.3)continue;const o=k*8,c=[spots[o]-view.L[0],spots[o+1]+(spots[o+5]+spots[o+6])/2-view.L[1],spots[o+2]-view.L[2]],Z=c[0]*view.f[0]+c[1]*view.f[1]+c[2]*view.f[2];if(Z>view.lens.deep*.85||Math.hypot(...c)>view.lens.deep+8||!FULL[spots[o+7]])continue;near.push([c,spots[o+4]*FULL[spots[o+7]][0],(spots[o+6]-spots[o+5])/2*FULL[spots[o+7]][1]]);}
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const x=((i+.5)/W*2-1)*view.lens.tan*view.lens.aspect,y=((j+.5)/H*2-1)*view.lens.tan,d=view.f.map((v,q)=>v+view.r[q]*x+view.u[q]*y);if(near.some(([c,rx,ry])=>{const A=(d[0]*d[0]+d[2]*d[2])/rx/rx+d[1]*d[1]/ry/ry,B=(c[0]*d[0]+c[2]*d[2])/rx/rx+c[1]*d[1]/ry/ry,C=(c[0]*c[0]+c[2]*c[2])/rx/rx+c[1]*c[1]/ry/ry-1;return B>0&&B*B>A*C||C<0;}))n++;}return n/W/H;};
 let before=0,now=0,most=0,pictures=0,wide=0,first=0,turns=0,seconds=0,cost=0,frames=0;const whole=new Float32Array(rows.length).fill(1);
 for(const radius of [13.08,9,6,3.6])for(let dir=0;dir<8;dir++){const veil=createVeil();veil.trees(spots);const goes=new Int8Array(rows.length),was=whole.slice();let yaw=null,s=0,i=1;
  for(let k=0;k<240;k++){s+=4.4/60;while(i<line.length-1&&Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])<s){s-=Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]);i++;}
   const a=line[i-1],b=line[i],q=s/Math.max(1e-6,Math.hypot(b[0]-a[0],b[1]-a[1])),at={x:a[0]+(b[0]-a[0])*q,y:0,z:a[1]+(b[1]-a[1])*q},to=Math.atan2(b[0]-a[0],b[1]-a[1]);at.y=terrain.heightAt(at.x,at.z);yaw=yaw===null?to:yaw+Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw))*.05;
   const view=camera(at,{radius,alpha:-Math.PI/2-yaw+dir*Math.PI/4}),t=performance.now();veil.update(1/60,view.eye,at,TALL,null,null,view.lens);cost+=performance.now()-t;frames++;
   for(let j=0;j<veil.count;j++){const n=veil.list[j],d=Math.sign(veil.share[n]-was[n]);if(d&&d!==goes[n]){turns++;goes[n]=d;}was[n]=veil.share[n];}
   if(k%12===0){const all=cover(view,whole),c=cover(view,veil.share);before=Math.max(before,all);first+=all;most=Math.max(most,c);now+=c;pictures++;if(c>.125)wide++;}}seconds+=4;}
 console.log(`  the plains road: of the picture ${(first/pictures*100).toFixed(1)} % (at most ${(before*100).toFixed(0)}) lie behind crowns before her with all of them whole, now ${(now/pictures*100).toFixed(2)} % (at most ${(most*100).toFixed(1)}, more than an eighth in ${wide} of ${pictures} pictures); ${(turns/seconds).toFixed(2)} times a second one goes or comes; ${(cost/frames*1000).toFixed(0)} us a picture`);
 assert.ok(before>.9&&first/pictures>.05,'the crowns are there: '+before);assert.ok(now/pictures<.01,'now '+now/pictures);
 // (one that comes from behind the lens grows for a quarter of a second while it goes)
 assert.ok(most<=.25&&wide<=pictures*.02,`at most ${most}, wide in ${wide} of ${pictures}`);assert.ok(turns/seconds<1.6,turns/seconds+' a second');assert.ok(cost/frames<.4);
});
