// The longsword on a companion who is not being played (0.4): cuts and a guard recorded from the warrior's own
// swordsmanship on his skeleton (scripts/pack-party-strokes.mjs), played back as joint rotations. The file is small
// (16-bit quaternions, 30 frames a second, the fingers once) and fetched with the companion.
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';

const DATA_URL=new URL('../data/party-strokes.json',import.meta.url);
let loaded=null;
const A=new Quaternion(),B=new Quaternion();
function decode(text){
 const raw=atob(text),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return new Int16Array(bytes.buffer);
}
// data: {fps, joints:[name], still:{joint:[x,y,z,w]}, clips:{id:{frames, hit?, power?, loop?, q:base64, hips:[x,y,z per frame]}}}
export function readStrokes(data){
 const n=data.joints.length,still=Object.entries(data.still??{}).map(([name,q])=>[name,new Quaternion(...q)]);
 function clip(id,row){
  const q=decode(row.q),seconds=(row.frames-1)/data.fps;let rig=null,nodes=null,hips=null,rest=null;
  function bind(next){rig=next;nodes=data.joints.map(name=>next.joint(name)?.node??null);hips=next.joint('Hips');rest=still.map(([name,q])=>[next.joint(name)?.node??null,q]);}
  function read(frame,k,out){const at=(frame*n+k)*4;return out.copyFromFloats(q[at]/32767,q[at+1]/32767,q[at+2]/32767,q[at+3]/32767);}
  function write(target,time){
   if(rig!==target)bind(target);
   const at=row.loop?(time%seconds)*data.fps:Math.min(time*data.fps,row.frames-1),i=Math.min(row.frames-1,Math.floor(at)),j=Math.min(row.frames-1,i+1),f=at-i;
   for(let k=0;k<n;k++){const node=nodes[k];if(!node)continue;read(i,k,A);read(j,k,B);Quaternion.SlerpToRef(A,B,f,node.rotationQuaternion);node.markAsDirty?.();}
   for(const [node,q] of rest)node?.rotationQuaternion.copyFrom(q);
   if(row.hips&&hips)hips.node.position.copyFromFloats(...[0,1,2].map(c=>row.hips[i*3+c]+(row.hips[j*3+c]-row.hips[i*3+c])*f));
  }
  return {id,seconds,hit:row.hit??seconds*.45,power:row.power??1,write};
 }
 const clips=Object.fromEntries(Object.entries(data.clips).map(([id,row])=>[id,clip(id,row)]));
 return {cuts:Object.values(clips).filter(row=>row.id!=='guard'),guard:clips.guard.write,clips};
}
export function loadStrokes({fetchJson=url=>fetch(url).then(response=>{if(!response.ok)throw new Error('party strokes '+response.status);return response.json();})}={}){
 return loaded??=Promise.resolve(fetchJson(DATA_URL)).then(readStrokes).catch(error=>{loaded=null;console.warn('[MoonForest 0.4] companion strokes',error);return null;});
}
