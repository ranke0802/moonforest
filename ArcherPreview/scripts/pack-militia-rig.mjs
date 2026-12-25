// The skeleton the companion's cuts were recorded on (data/party-strokes.json), as bare numbers (0.4, 2026-12-24): the village's
// fighters take those cuts over with party-rig.js createRetarget, and chapter 1 has no Joachim to read them from.
//   node scripts/pack-militia-rig.mjs   -> src/v03/data/militia-rig.json
// joints: [name, parent, scale above, place x3, bind turn x4, bind place x3, own turn x4], parents first. blade: which way the hilt runs through
// his right fist (both fists of every cut and the guard, in the space of that hand), palm: the middle of the closed fingers.
import {readFileSync,writeFileSync} from 'node:fs';
import {NullEngine,Quaternion,Scene,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF/index.js';
import {MeshoptCompression} from '@babylonjs/core/Meshes/Compression/meshoptCompression.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {readBinaryMapContainer} from '../src/map-container.js';
import {readPose,readRig} from '../src/v03/party/party-rig.js';
import {readStrokes} from '../src/v03/party/party-strokes.js';

export async function bareModel(scene,url){
 await MeshoptDecoder.ready;MeshoptCompression._Default={decodeGltfBufferAsync:async(data,count,stride,mode,filter)=>{const out=new Uint8Array(count*stride);MeshoptDecoder.decodeGltfBuffer(out,count,stride,data,mode,filter);return out;},dispose(){}};
 const raw=readFileSync(url),length=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+length));
 for(const key of ['textures','images','samplers'])delete doc[key];doc.materials=(doc.materials??[]).map(({name})=>({name}));
 for(const list of ['extensionsUsed','extensionsRequired'])if(doc[list])doc[list]=doc[list].filter(name=>!/texture|materials/i.test(name));
 const json=Buffer.from(JSON.stringify(doc)),padded=Math.ceil(json.length/4)*4,bytes=Buffer.alloc(20+padded+raw.length-20-length,32);
 raw.copy(bytes,0,0,20);bytes.writeUInt32LE(bytes.length,8);bytes.writeUInt32LE(padded,12);json.copy(bytes,20);raw.copy(bytes,20+padded,20+length);
 return readBinaryMapContainer(scene,new Uint8Array(bytes),new URL('.',url).href,{fileName:'model.glb'});
}
if(process.argv[1]?.endsWith('pack-militia-rig.mjs')){
 const engine=new NullEngine(),scene=new Scene(engine);scene.useRightHandedSystem=true;
 const model=await bareModel(scene,new URL('../src/v03/models/joachim.glb',import.meta.url));for(const group of model.animationGroups)group.stop();
 const rig=readRig(model),n=v=>+v.toFixed(5),raw=JSON.parse(readFileSync(new URL('../src/v03/data/party-strokes.json',import.meta.url),'utf8')),strokes=readStrokes(raw);
 // Without his cloth: nothing of it is carried over.
 const kept=rig.joints.filter(row=>!/^cloth|_End$|headfront/.test(row.name)),joints=kept.map(j=>({...j,parent:j.parent<0?-1:kept.indexOf(rig.joints[j.parent])}));
 // Their own turn as the file has it: what no cut writes (the armature over the hips).
 const own=new Map(joints.map(j=>[j.name,j.node.rotationQuaternion.asArray().map(n)]));
 // The hilt: from fist to fist, over every cut.
 const LOOP=['Index1','Index2','Index3','Index4','Middle1','Middle2','Middle3','Middle4','Ring1','Ring2','Ring3','Ring4'],palm=side=>{const p=new Vector3();for(const name of LOOP)p.addInPlace(rig.joint(side+'Hand'+name).p);return p.scaleInPlace(1/LOOP.length);},turn=new Quaternion();
 const sum=new Vector3(),rows=[],at=new Vector3();
 for(const clip of Object.values(strokes.clips))for(let i=0;i<24;i++){
  clip.write(rig,clip.seconds*i/24);readPose(rig);const r=palm('Right'),l=palm('Left'),hand=rig.joint('RightHand');
  const d=r.subtract(l);turn.copyFrom(hand.q).conjugateInPlace();const v=d.normalizeToNew().applyRotationQuaternion(turn);sum.addInPlace(v);rows.push([clip.id,v,d.length()]);at.addInPlace(r.subtract(hand.p).applyRotationQuaternion(turn));
 }
 const blade=sum.normalizeToNew();
 // The left hand leaves the hilt for a moment in some cuts: those are not asked.
 for(let k=0;k<6;k++){const near=rows.filter(([,v])=>Vector3.Dot(v,blade)>Math.cos(.28));sum.setAll(0);for(const [,v] of near)sum.addInPlace(v);blade.copyFrom(sum).normalize();}
 // Since 2026-12-25 the recording says it itself (record-party-strokes.mjs): the blade keeps one place in that hand.
 if(raw.hilt){blade.copyFromFloats(...raw.hilt.along);at.copyFromFloats(...raw.hilt.at).scaleInPlace(rows.length);}
 const spread=rows.map(([,v])=>Math.acos(Math.min(1,Vector3.Dot(v,blade)))*180/Math.PI).sort((a,b)=>a-b);at.scaleInPlace(1/rows.length);
 console.log('blade',blade.asArray().map(n),'palm',at.asArray().map(n),'spread median',n(spread[spread.length>>1]),'most',n(spread.at(-1)),'fists apart',n(Math.min(...rows.map(r=>r[2]))),n(Math.max(...rows.map(r=>r[2]))));
 for(const group of model.animationGroups)group.stop();
 const data={blade:blade.asArray().map(n),palm:at.asArray().map(n),joints:joints.map(j=>[j.name,j.parent,n(j.above),...j.offset.asArray().map(n),...(j.restQ?j.restQ.asArray():[0,0,0,1]).map(n),...(j.restP?j.restP.asArray():[0,0,0]).map(n),...own.get(j.name)])};
 writeFileSync(new URL('../src/v03/data/militia-rig.json',import.meta.url),JSON.stringify(data));console.log(joints.length,'joints',JSON.stringify(data).length,'bytes',joints.map(j=>j.name).join(' ').slice(0,900));
 engine.dispose();process.exit(0);
}
