// The courier bird in the air, on its shipped skin (the user, of the film, 2026-12-29: "새 날개짓도 이상하고"): two wings of its own that beat alike, while its back, tail and head keep their shape.
// Before, the wing joints held its back and half of the tail each and tore both at every beat.
import test from 'node:test';
import assert from 'node:assert/strict';
import {NullEngine,Scene} from '@babylonjs/core';
import {petModel} from './helpers/pet-stage.js';

test('the bird flies with its wings: both alike, a hand’s breadth up and down, its tail whole, its back still; on the ground they are gone',async t=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;const bird=await petModel(scene,'courier-bird');t.after(()=>{bird.dispose();scene.dispose();engine.dispose();});
 const skin=bird.skins[0],o=Object.assign(bird.state,{visible:true,clip:'Idle',rate:0}),names=skin.names,of=i=>names[skin.top[i]],rest=skin.mesh.getVerticesData('position');
 const pick=want=>{const out=[];for(let i=0;i<skin.n;i++)if(want(of(i),rest[i*3],rest[i*3+1],rest[i*3+2]))out.push(i);return out;};
 const wing={L:pick(n=>/^(wing|hand)\.L/.test(n)),R:pick(n=>/^(wing|hand)\.R/.test(n))},tail=pick(n=>n==='tail_1'),back=pick((n,x,y,z)=>/spine|pelvis/.test(n)&&z<.02);
 assert.ok(wing.L.length>300&&wing.L.length===wing.R.length&&tail.length>40&&back.length>60,[wing.L.length,wing.R.length,tail.length,back.length].join());
 // On the ground nothing of them reaches out of the body.
 o.fly=0;bird.act(o,1/60);let p=skin.update();for(const s of 'LR')for(const i of wing[s])assert.ok(Math.hypot(Math.abs(p[i*3])-.05,p[i*3+1]-.146,p[i*3+2]-.03)<.002);
 o.fly=1;o.yaw=0;let high=-9,low=9,wide=0;const width=()=>{let a=9,b=-9;for(const i of tail){a=Math.min(a,p[i*3]);b=Math.max(b,p[i*3]);}return b-a;};
 const span=rows=>{let a=[9,9,9],b=[-9,-9,-9];for(const i of rows)for(let k=0;k<3;k++){a[k]=Math.min(a[k],p[i*3+k]);b[k]=Math.max(b[k],p[i*3+k]);}return [a,b];};let first=null,tailWidth=null;
 for(let f=0;f<48;f++){
  bird.act(o,1/60);p=skin.update();const L=span(wing.L),R=span(wing.R),B=span(back);
  assert.ok(Math.abs(L[1][0]+R[0][0])<1e-4&&Math.abs(L[1][1]-R[1][1])<1e-4&&Math.abs(L[0][1]-R[0][1])<1e-4,'both wings alike');
  const y=bird.root.position.y;let tip=wing.L[0];for(const i of wing.L)if(p[i*3]>p[tip*3])tip=i;high=Math.max(high,p[tip*3+1]-y);low=Math.min(low,p[tip*3+1]-y);wide=Math.max(wide,L[1][0]-R[0][0]);
  const size=B[1].map((v,k)=>v-B[0][k]);first??=size;for(let k=0;k<3;k++)assert.ok(Math.abs(size[k]-first[k])<.002,'its back keeps its shape');tailWidth??=width();assert.ok(Math.abs(width()-tailWidth)<.002,'the tail stays whole');
 }
 assert.ok(high-low>.15,'a beat: '+(high-low));assert.ok(wide>.38&&wide<.50,'span '+wide);
 o.fly=0;bird.act(o,1/60);p=skin.update();for(const i of wing.L)assert.ok(Math.hypot(p[i*3]-.05,p[i*3+1]-.146,p[i*3+2]-.03)<.002,'folded away again');
});
