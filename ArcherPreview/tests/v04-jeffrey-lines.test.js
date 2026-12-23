import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FreeCamera,NullEngine,Scene,TransformNode,Vector3} from '@babylonjs/core';
import {createFaceLine} from '../src/v03/face-line.js';
import {withResidentFaceRig} from '../src/v03/resident-face-models.js';
import {CAST_ENTRIES} from '../src/v03/cast-catalog.js';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
const spec=json('../src/v03/data/face-line-jeffrey.json');

// User 2026-12-24: the ridge of the nose stood on one side only; and "측면에서도 턱선이 보이게 해줘".
test('Jeffrey: the jaw is drawn on the side he is seen from and not from the front, the ridge of the nose on the far side, one mesh for all',()=>{
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 try{
  const head=new TransformNode('mixamorig:Head',scene);head.position.set(0,1.57,-.06);const line=createFaceLine({scene,head,spec,id:'jeffrey'}),camera=new FreeCamera('eye',Vector3.Zero(),scene),names=spec.rows.map(row=>row.name);
  assert.deepEqual(names,['jaw right','jaw left','nose left','nose right']);assert.equal(scene.meshes.length,1);
  const seen=degrees=>{const a=degrees*Math.PI/180;camera.position.set(Math.sin(a)*1.4,1.66,Math.cos(a)*1.4);camera.computeWorldMatrix(true);head.computeWorldMatrix(true);line.update(camera);return Object.fromEntries(names.map((name,i)=>[name,line.strengths[i]]));};
  const front=seen(0);assert.ok(front['jaw left']<.02&&front['jaw right']<.02,'no jaw line from the front');assert.ok(front['nose left']>.05&&front['nose left']<.25,'the ridge barely there');
  const his=seen(50);assert.ok(his['jaw left']>.95&&!his['jaw right']&&his['nose right']>.95&&!his['nose left']);
  const other=seen(-50);assert.ok(other['jaw right']>.95&&!other['jaw left']&&other['nose left']>.95&&!other['nose right']);
  const profile=seen(90);assert.ok(profile['jaw left']>.95&&!profile['nose right'],'in the profile the outline is the nose');
  line.dispose();assert.equal(scene.meshes.length,0);
 }finally{scene.dispose();engine.dispose();}
});
test('jaw and nose lines lie on the head that is shipped, never sunk into it',()=>{
 const entry=withResidentFaceRig(CAST_ENTRIES.find(row=>row.assetId==='moonforest-tripo-youth')),g=json('../public/'+entry.runtime.model),read=(i,K,w)=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],b=readFileSync(new URL('../public/assets/content/'+g.buffers[v.buffer].uri,import.meta.url)),o=(v.byteOffset??0)+(a.byteOffset??0);return new K(b.buffer.slice(b.byteOffset+o,b.byteOffset+o+a.count*w*K.BYTES_PER_ELEMENT));};
 const part=g.meshes[0].primitives[1],P=read(part.attributes.POSITION,Float32Array,3),I=read(part.indices,Uint16Array,1),skin=g.skins[0],k=skin.joints.findIndex(n=>g.nodes[n].name==='mixamorig:Head'),m=read(skin.inverseBindMatrices,Float32Array,16).slice(k*16,k*16+16),at=i=>[0,1,2].map(r=>P[i*3]*m[r]+P[i*3+1]*m[4+r]+P[i*3+2]*m[8+r]+m[12+r]);
 const Q=[];for(let i=0;i<P.length/3;i++)Q.push(at(i));
 // Nearest point of a triangle (Ericson).
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],off=(p,q)=>Math.hypot(...sub(p,q)),mix=(a,b,u,c,v)=>a.map((x,k)=>x+b[k]*u+(c?c[k]*v:0));
 const reach=(p,a,b,c)=>{const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return off(p,a);const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return off(p,b);const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return off(p,mix(a,ab,d1/(d1-d3)));const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return off(p,c);const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return off(p,mix(a,ac,d2/(d2-d6)));const va=d3*d6-d5*d4;if(va<=0&&d4>=d3&&d5>=d6)return off(p,mix(b,sub(c,b),(d4-d3)/(d4-d3+d5-d6)));const n=1/(va+vb+vc);return off(p,mix(a,ab,vb*n,ac,vc*n));};
 for(const {name:side,p} of spec.rows){let worst=0;for(let i=0;i<p.length;i+=3){const q=[p[i],p[i+1],p[i+2]];let near=9;for(let t=0;t<I.length;t+=3)near=Math.min(near,reach(q,Q[I[t]],Q[I[t+1]],Q[I[t+2]]));worst=Math.max(worst,near);}assert.ok(worst<.001,side+' '+(worst*1000).toFixed(1)+' mm');}
});
