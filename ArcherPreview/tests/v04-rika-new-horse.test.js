// The new Rika's black cape on her horse (src/v03/rika-new/horse-back.js, ride.js rest): its hem sank 14 cm into the horse's back behind the saddle where she sat still, 19 in the gallop (measured 2026-12-30). It lies on it
// now: the back is asked in every picture, from the horse's own joints. Here against the drawn coat itself, triangle by triangle.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix,Vector3} from '@babylonjs/core';
import {createWagonHorse} from '../src/v03/wagon-horse.js';
import {createRidingSaddle,placeRidingSaddle} from '../src/v03/riding-saddle.js';
import {createHorseBack} from '../src/v03/rika-new/horse-back.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {decoders} from './helpers/cast-rig.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('what comes down behind the saddle lies on the horse, standing and in the gallop',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rika}=p.played,{cloak}=rika,world={scene:st.scene,newRika:p.played,riding:null};attachScenes({world,actor:p.actor,container:p.container,played:p.played});
 await decoders();const file=readFileSync(new URL('../src/v03/models/wagon-horse-rig.glb',import.meta.url));t.mock.method(globalThis,'fetch',async()=>new Response(file));t.mock.method(console,'warn',()=>{});
 for(let i=0;i<600&&!cloak.ready;i++)await new Promise(done=>setTimeout(done,10));assert.equal(cloak.worn,'fur');assert.ok(cloak.ready);
 const horse=createWagonHorse({scene:st.scene,wagon:{x:0,z:0,yaw:0,exact:true},mounted:true});assert.ok(await horse.ready);const saddle=createRidingSaddle(horse.root),contact=new Vector3(),inverse=new Matrix(),coat=horse.root.getChildMeshes(false,m=>m.name==='wagon_horse')[0];saddle.parent=horse.root;
 const clips=Object.fromEntries(['Horse_Idle','Horse_Gallop'].map(n=>[n,st.scene.animationGroups.find(g=>g.name===n)])),back=createHorseBack();
 // coat and saddle from above, as they are drawn: the highest triangle over a place (saddle's metres)
 const roof=()=>{coat.skeleton.prepare(true);const W=saddle.getWorldMatrix().m,rows=[];for(const [m,P] of [[coat,coat.getPositionData(true,true)],[saddle,saddle.getVerticesData('position')]]){const M=m.computeWorldMatrix(true).m,I=m.getIndices(),L=new Float32Array(P.length);
   for(let i=0;i<P.length;i+=3){const x=P[i]*M[0]+P[i+1]*M[4]+P[i+2]*M[8]+M[12]-W[12],y=P[i]*M[1]+P[i+1]*M[5]+P[i+2]*M[9]+M[13]-W[13],z=P[i]*M[2]+P[i+1]*M[6]+P[i+2]*M[10]+M[14]-W[14];L[i]=x*W[0]+y*W[1]+z*W[2];L[i+1]=x*W[4]+y*W[5]+z*W[6];L[i+2]=x*W[8]+y*W[9]+z*W[10];}
   for(let q=0;q<I.length;q+=3){const [a,b,c]=[I[q]*3,I[q+1]*3,I[q+2]*3];if(Math.max(L[a+1],L[b+1],L[c+1])<-.35||Math.min(L[a+2],L[b+2],L[c+2])>.3||Math.max(L[a+2],L[b+2],L[c+2])<-.7)continue;rows.push([L[a],L[a+1],L[a+2],L[b],L[b+1],L[b+2],L[c],L[c+1],L[c+2]]);}}
  return (x,z)=>{let top=-9;for(const [ax,ay,az,bx,by,bz,cx,cy,cz] of rows){if(x<ax&&x<bx&&x<cx||x>ax&&x>bx&&x>cx||z<az&&z<bz&&z<cz||z>az&&z>bz&&z>cz)continue;const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-12)continue;const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d;if(u<0||v<0||u+v>1)continue;top=Math.max(top,u*ay+v*by+(1-u-v)*cy);}return top;};};
 world.riding={root:horse.root,saddle,phase:'mounted',climbing:1,standing:new Vector3(),whistling:0,reins(){}};
 const cloth=()=>cloak.cape.made.cloth,seen=[];const ride=(name,pictures,every)=>{const g=clips[name],said={deep:-1,at:'',lies:99,off:0,far:0,kink:0};horse.play(name);for(const o of Object.values(clips))o.stop();g.start(true);g.pause();let past=[];
  for(let i=0;i<pictures;i++){g.goToFrame(g.from+(i/60*60*(g.targetedAnimations[0].animation.framePerSecond/60))%(g.to-g.from));horse.root.computeWorldMatrix(true);placeRidingSaddle(horse,saddle,contact,inverse);
   newRikaStep(st,[p],1/60,()=>{const Q=cloth(),X=Q.X,W=saddle.computeWorldMatrix(true).m,now=[];for(let k=6*Q.C;k<Q.N;k++){const x=X[k*3]-W[12],y=X[k*3+1]-W[13],z=X[k*3+2]-W[14];now.push([x*W[0]+y*W[1]+z*W[2],x*W[4]+y*W[5]+z*W[6],x*W[8]+y*W[9]+z*W[10]]);}
    if(i>=30&&past.length===2)/* (she has been put into the saddle at once, and the clip changes at once: that swings out first) */now.forEach((v,k)=>{const a=past[1][k],b=past[0][k];said.kink=Math.max(said.kink,Math.hypot(v[0]-2*a[0]+b[0],v[2]-2*a[2]+b[2]));});past=[...past,now].slice(-2);
    if(i<30||i%every)return;const top=roof();assert.ok(back.of(horse.root,saddle)&&back.read());let lies=0;now.forEach(([x,y,z],k)=>{if(Math.abs(x)>.3||z>-.1)return;const h=top(x,z);if(h<-1)return;const d=h-y;if(d>said.deep){said.deep=d;said.at=`${name} ${i}, row ${6+(k/Q.C|0)} column ${k%Q.C}`;}if(d>-.045)lies++;});said.lies=Math.min(said.lies,lies);
    for(const x of [-.18,-.09,0,.09,.18])for(const z of [-.45,-.36,-.27]){const e=Math.abs(top(x,z)-back.high(x,z));said.off+=e;said.far++;}});}
  seen.push([name,said]);};
 ride('Horse_Idle',70,13);ride('Horse_Gallop',150,17);
 const isShortCape=Math.max(...cloth().len)<0.55;
 for(const [name,s] of seen){t.diagnostic(`${name}: ${(s.deep*1000).toFixed(0)} mm in the back at most (${s.at}); at least ${s.lies} places of the net lie on it; its height is known to ${(s.off/s.far*1000).toFixed(1)} mm; along it no place changes its pace by more than ${(s.kink*1000).toFixed(1)} mm a picture`);
  assert.ok(s.deep<.012,`${name}: ${(s.deep*100).toFixed(1)} cm in the horse, ${s.at}`);if(!isShortCape)assert.ok(s.lies>=10,`${name}: only ${s.lies} places lie on it`);assert.ok(s.off/s.far<.015);assert.ok(s.kink<.012,`${name}: it trembles, ${(s.kink*1000).toFixed(1)} mm`);}
 // without a horse nothing is asked and nothing kept
 world.riding=null;newRikaStep(st,[p],1/60);back.forget();assert.equal(back.high(0,-.3),-9);assert.equal(back.of(null,null),false);assert.equal(back.read(),false);p.dispose();horse.dispose?.();
});
