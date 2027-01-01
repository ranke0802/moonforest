// (copied from the comparison page by sync.sh: do not change here)
// Recorded motion as the base of Rika's pose at ease, walking, running, stopping and turning (rika-moves.json, clips already on her own skeleton).
// {fps, clips:[{name, seconds, fps, loop, speed, joints:{'mixamorig:Hips':[[x,y,z,w],...]}, hips:[[x,y,z],...]}]}; also taken: clips as an object by name, flat arrays of numbers.
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
const short=n=>n.replace(/^.*mixamorig:?/,''),flat=a=>typeof a==='string'?Float32Array.from(new Int16Array(Uint8Array.from(atob(a),c=>c.charCodeAt(0)).buffer),v=>v/1e4):Float32Array.from(Array.isArray(a?.[0])?a.flat():a??[]);
export function readMoves(data,rig){
 const list=Array.isArray(data)?data:Array.isArray(data.clips)?data.clips:Object.entries(data.clips??data).filter(([,c])=>c&&typeof c==='object').map(([name,c])=>({name,...c})),out={};
 for(const c of list){const tracks=c.joints??c.q??c.rotations??c.tracks,hips=flat(c.hips??c.hipsPosition??c.position),fps=c.fps??data.fps??30,rows=[];let n=hips.length/3;
  for(const [name,v] of Object.entries(tracks)){const joint=rig.joint(short(name));if(!joint||/Hand(Thumb|Index|Middle|Ring|Pinky)|^cloth/.test(joint.name))continue;const q=flat(v);n=Math.max(n,q.length/4);
   for(let i=4;i<q.length;i+=4)if(q[i]*q[i-4]+q[i+1]*q[i-3]+q[i+2]*q[i-2]+q[i+3]*q[i-1]<0)for(let k=0;k<4;k++)q[i+k]*=-1;rows.push({joint,q,last:q.length/4-1});}
  out[c.name]={name:c.name,fps,frames:n,loop:c.loop!==false,seconds:c.seconds??((c.loop===false?n-1:n)/fps),speed:c.speed??c.groundSpeed??0,phase:Math.max(0,(c.contact?.Left??[]).findIndex((v,i,a)=>v&&!a[(i+a.length-1)%a.length]))/Math.max(1,n-1),rows,hips};}
 return out;
}
const STEP=/walk|run|sprint|back/;
// Which clip, how far in it, and the change from one to the next (0.18-0.25 s). Clips that step share one phase, so a walk goes over into a run on the same foot.
export function createMoves({rig,clips,fade=.21}){
 const live=[],q=new Quaternion(),r=new Quaternion(),p=new Vector3(),acc=new Map(),hipsP=new Vector3();for(const j of rig.joints)acc.set(j,new Quaternion());let phase=0,want=null;
 const at=(row,f,loop,out)=>{const n=row.last+(loop?0:1);let i=Math.floor(f),k=f-i,b=i+1;if(loop){i%=n;b%=n;}else{i=Math.min(row.last,i);b=Math.min(row.last,b);}const Q=row.q;q.copyFromFloats(Q[i*4],Q[i*4+1],Q[i*4+2],Q[i*4+3]);r.copyFromFloats(Q[b*4],Q[b*4+1],Q[b*4+2],Q[b*4+3]);Quaternion.SlerpToRef(q,r,k,out);return out;};
 const place=(c,f,out)=>{const H=c.hips,n=H.length/3-(c.loop?1:0);if(!(n>0))return out.setAll(0);let i=Math.floor(f),k=f-i,b=i+1;if(c.loop){i%=n;b%=n;}else{i=Math.min(n-1,i);b=Math.min(n-1,b);}return out.copyFromFloats(H[i*3]+(H[b*3]-H[i*3])*k,H[i*3+1]+(H[b*3+1]-H[i*3+1])*k,H[i*3+2]+(H[b*3+2]-H[i*3+2])*k);};
 return {clips,hips:hipsP,acc,get name(){return want;},get done(){const l=live.at(-1);return !l||!l.c.loop&&l.t>=l.c.seconds;},has:n=>!!clips[n],reset(){live.length=0;want=null;},
  // name: the clip wanted; speed: how fast the ground goes by (m/s)
  update(dt,name,speed=0){
   if(name&&name!==want&&clips[name]){want=name;live.push({c:clips[name],t:0,w:live.length?0:1});}
   if(!live.length)return false;const top=live.at(-1);let stepping=null;for(const l of live)if(STEP.test(l.c.name))stepping=l;
   if(stepping){const c=stepping.c,rate=Math.abs(c.speed)>.1&&speed>.1?Math.max(.75,Math.min(1.3,speed/Math.abs(c.speed))):1;phase=(phase+dt*rate/c.seconds)%1;}
   for(const l of live){if(STEP.test(l.c.name))l.t=((phase+l.c.phase)%1)*l.c.seconds;else{l.t+=dt;if(l.c.loop)l.t%=l.c.seconds;}l.w=l===top?Math.min(1,l.w+dt/fade):l.w;}
   if(top.w>=1)live.splice(0,live.length-1);
   // each later clip lies over the ones before it by its eased weight
   live.forEach((l,i)=>{const k=i?l.w*l.w*(3-2*l.w):1,f=Math.min(l.t*l.c.fps,l.c.loop?1e9:l.c.frames-1);for(const row of l.c.rows){const a=acc.get(row.joint);at(row,f,l.c.loop,rq);if(!i)a.copyFrom(rq);else Quaternion.SlerpToRef(a,rq,k,a);row.joint.moved=true;}place(l.c,f,p);if(!i)hipsP.copyFrom(p);else Vector3.LerpToRef(hipsP,p,k,hipsP);});return true;},
  // over what the nodes hold; the hips are led through the warrior's (play.js) so that belt, sheath and sword go with them
  lay(weight){if(!(weight>0))return;const full=weight>=1;for(const [j,a] of acc)if(j.moved&&j.name!=='Hips'){if(full)j.node.rotationQuaternion.copyFrom(a);else Quaternion.SlerpToRef(j.node.rotationQuaternion,a,weight,j.node.rotationQuaternion);j.node.markAsDirty();}},
 };
}
const rq=new Quaternion();
