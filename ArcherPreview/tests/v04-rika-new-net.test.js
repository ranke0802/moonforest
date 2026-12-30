// The new Rika from afar (src/v03/hero-net.js, rika-new/stage.js small): she is the most of what a phone draws while she walks; small in the picture she is drawn by fewer triangles, the same corners under shorter lists. Seen
// 2026-12-30 with real programs, 540 and 1080 lines, 5.5 to 16 m, walking and in a guard: at most a quarter of the dots change that change when she moves by a tenth of a dot.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '@babylonjs/core';
import {HERO_NET,heroNetOff} from '../src/v03/hero-net.js';
import {attachScenes} from '../src/v03/rika-new/stage.js';
import {newRikaPlayer,newRikaStage,newRikaStep} from './helpers/new-rika-stage.js';

test('small in the picture she is less than half her triangles, her face and her hands are whole; the lists are begun after some seconds of play, a small thing in a picture',async t=>{
 const st=newRikaStage();t.after(()=>st.release());const p=await newRikaPlayer(st,{newRika:true}),{rika}=p.played,v03={playing:false},world={scene:st.scene,heroNear:()=>near,v03};let near=false;
 // (in a browser a face that fights makes the head's corners writable: page/src/battle-face.js)
 const skins=rika.record.encounter.asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()>0&&m.metadata?.moonforestOutline!==true),head=skins.reduce((a,b)=>b.getTotalVertices()>a.getTotalVertices()&&/0$/.test(b.name)?b:a);head.setVerticesData('position',Float32Array.from(head.getVerticesData('position')),true);
 attachScenes({world,actor:p.actor,container:p.container,played:p.played});for(let i=0;i<600&&!rika.cloak.ready;i++)await new Promise(done=>setTimeout(done,10));assert.equal(heroNetOff(),false);const own=p.played.net;assert.ok(own,'without a word in the address she has it');
 // Nothing is read of her and nothing worked out before she has been played for HERO_NET.after seconds: not while the title stands, not in a talk, not in the first seconds of play. Then one small thing in a picture.
 let read=0;for(const m of skins){const get=m.getVerticesData;m.getVerticesData=function(...a){read++;return get.apply(this,a);};}const step=async n=>{for(let i=0;i<n;i++){newRikaStep(st,[p],.1);await new Promise(done=>setImmediate(done));}},made=()=>own.inspect().shapes.length;
 await step(20);v03.playing=true;v03.story={dialogueOpen:true};await step(20);v03.story={};read=0;await step(Math.round(HERO_NET.after*10)-2);assert.equal(read,0,'read in the first seconds of play');assert.equal(made(),0);
 let most=0,had=0,pictures=0;for(;pictures<900&&made()<3;pictures++){const r=read,m=made();await step(1);most=Math.max(most,read-r);assert.ok(made()-m<=1,'one shape a picture');had=made();}assert.equal(had,3,'head, body and corset');assert.ok(most<=2*skins.length+1,'at one time '+most);
 const mine=new Set(rika.record.encounter.asset.meshes),drawn=()=>{let n=0;for(const m of rika.meshes)if(mine.has(m)&&m.isEnabled()&&m.isVisible&&m.getTotalVertices?.()>0)n+=m.subMeshes.reduce((s,x)=>s+x.indexCount/3,0);return n;},levels=[0,1,2,3].map(l=>{own.hold(l);own.look();return drawn();});own.hold(null);
 assert.ok(levels[0]>155e3&&levels[0]<166e3,'whole '+levels[0]);assert.ok(levels[1]<levels[0]*.46&&levels[2]<levels[0]*.38&&levels[3]<levels[0]*.28,levels.join(', '));
 // every triangle whose corners lie round her eyes, and those of her hands, are in every list
 const eye=rika.record.living.eyePoint,P=head.getVerticesData('position'),whole=Array.from(head.getIndices());if(eye){const bone=head.skeleton.bones.find(b=>/(^|[: .])Head$/.test(b.name)),at=Vector3.TransformCoordinates(Vector3.FromArray(eye),bone.getAbsoluteInverseBindMatrix().clone().invert()),in_=i=>Math.hypot(P[i*3]-at.x,P[i*3+1]-at.y,P[i*3+2]-at.z)<HERO_NET.face*.9,key=(a,b,c)=>[a,b,c].sort((x,y)=>x-y).join();
  const face=[];for(let i=0;i<whole.length;i+=3)if(in_(whole[i])&&in_(whole[i+1])&&in_(whole[i+2]))face.push(key(whole[i],whole[i+1],whole[i+2]));assert.ok(face.length>2500,'her face '+face.length);
  for(const l of [1,2,3]){own.hold(l);own.look();const {indexStart,indexCount}=head.subMeshes[0],all=head.geometry._indices,have=new Set();for(let i=indexStart;i<indexStart+indexCount;i+=3)have.add(key(all[i],all[i+1],all[i+2]));const gone=face.filter(k=>!have.has(k)).length;assert.ok(gone<=face.length*.01,`list ${l}: ${gone} of ${face.length} triangles of her face are gone`);}own.hold(null);}
 // who comes near sees her whole in the same picture
 const camera=st.scene.activeCamera;camera.fov=.8;camera.radius=30;camera.getViewMatrix(true);own.look();assert.ok(own.level>0);near=true;own.look();assert.equal(own.level,0);assert.equal(drawn(),levels[0]);near=false;own.look();assert.ok(own.level>0);
 // Seen through (she fades behind a tree, her ink by its strength) her parts are drawn from far to near, by bounds each of them has to have: with every list, back again, and on the next map, where the lists are there at once.
 // (30 December, 23:07: with a far list none had any and the game stopped in that picture. The check page and this test had only ever had her solid: solid parts are not asked where they are.)
 const parts=rika.meshes.filter(m=>mine.has(m)&&m.isVisible&&m.isEnabled()&&m.getTotalVertices?.()>0),clear=(net,which)=>{for(const l of which){net.hold(l);net.look();for(const m of parts)for(const part of m.subMeshes)assert.equal(part.getBoundingInfo(),m.getBoundingInfo(),`list ${l}: ${m.name} has no bounds`);st.scene.render();
   const list=st.scene.renderingManager._renderingGroups.filter(Boolean).flatMap(g=>g._transparentSubMeshes.data.slice(0,g._transparentSubMeshes.length));for(const m of parts){const part=list.find(o=>o.getMesh()===m);assert.ok(part,m.name+' is not among what is sorted');assert.ok(Math.abs(part._distanceToCamera-Vector3.Distance(m.getBoundingInfo().boundingSphere.centerWorld,camera.globalPosition))<1e-4);}}net.hold(null);};
 for(const m of rika.meshes)if(m.getTotalVertices?.()>0)for(const part of m.subMeshes)assert.ok(part.getBoundingInfo(),m.name+' has no bounds (her cape has nets of its own: page/src/fur-cape/fine.js)');
 camera.setTarget(p.actor.position.add(new Vector3(0,.9,0)));camera.radius=6;for(const m of parts)m.visibility=.5;clear(own,[0,1,2,3,1,0]);
 own.dispose();assert.equal(drawn(),levels[0]);const next=p.played.small();await next.settled;assert.equal(next.inspect().shapes.length,3,'on the next map they are there');clear(next,[3,0,2]);for(const m of parts)m.visibility=1;next.dispose();assert.equal(drawn(),levels[0]);newRikaStep(st,[p],1/60);t.diagnostic('triangles of her, whole and from afar: '+levels.join(', ')+`; the lists were there ${(pictures*.1).toFixed(1)} s of play after they were begun`);p.dispose();
});
