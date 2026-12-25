// A villager in a hurry runs (0.4, chapter 2, 2026-12-23: Jeffrey leads the way to the forest). Their models carry a walk
// only, and at a running pace it was the walk played twice as fast with the feet sliding. One cycle of Joachim's run, carried
// over to their skeleton (data/cast-run.js), is laid over the walk by how fast the body goes; the steps keep to the ground covered.
// Per actor: the joints of its own skeleton. No observer, nothing to release, no allocation per frame.
import {Quaternion} from '@babylonjs/core/Maths/math.vector.js';
import {CAST_RUN} from './data/cast-run.js';
import {careForFrames} from './joint-care.js';

export const RUN_PACE=Object.freeze({from:2.2,full:2.9,ease:5});
const A=new Quaternion(),B=new Quaternion();let frames=null;
function decoded(){
 if(frames)return frames;
 const raw=atob(CAST_RUN.q),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return frames=new Int16Array(bytes.buffer);
}
export function createRunStep(asset,{id=null}={}){
 // On this body's own arms (joint-care.js): the run is Joachim's.
 const q=careForFrames(asset,CAST_RUN,decoded(),{id}),n=CAST_RUN.joints.length,find=name=>asset.transformNodes.find(node=>node.name===name||node.name.endsWith(' '+name)||node.name.endsWith('.'+name));
 const nodes=CAST_RUN.joints.map(name=>find('mixamorig:'+name)??null),hips=nodes[CAST_RUN.joints.indexOf('Hips')];if(!hips||nodes.some(node=>!node?.rotationQuaternion))return null;
 const read=(frame,k,out)=>{const at=(frame*n+k)*4;return out.copyFromFloats(q[at]/32767,q[at+1]/32767,q[at+2]/32767,q[at+3]/32767);};
 let weight=0,phase=0;
 return {
  get weight(){return weight;},get phase(){return phase;},
  // Once a frame, after the walk has been sampled. speed: metres a second (0: standing); size: the model's scale.
  update(speed,dt,size=1){
   const want=Math.max(0,Math.min(1,(speed-RUN_PACE.from)/(RUN_PACE.full-RUN_PACE.from)));
   weight+=Math.max(-dt*RUN_PACE.ease,Math.min(dt*RUN_PACE.ease,want-weight));
   if(!(weight>1e-3)){weight=0;return;}
   phase=(phase+Math.max(speed,RUN_PACE.from)*dt/(CAST_RUN.stride*size))%1;
   const at=phase*CAST_RUN.frames,i=Math.min(CAST_RUN.frames-1,Math.floor(at)),j=(i+1)%CAST_RUN.frames,f=at-i,k=weight*weight*(3-2*weight);
   for(let joint=0;joint<n;joint++){const node=nodes[joint];read(i,joint,A);read(j,joint,B);Quaternion.SlerpToRef(A,B,f,A);Quaternion.SlerpToRef(node.rotationQuaternion,A,k,node.rotationQuaternion);node.markAsDirty?.();}
   hips.position.y+=(CAST_RUN.hips[i]+(CAST_RUN.hips[j]-CAST_RUN.hips[i])*f)*k;
  },
 };
}
