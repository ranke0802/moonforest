// node scripts/cast-rig/bridle-fit.mjs : lays the bridle of the wagon horse (src/v03/wagon-reins.js) on the shipped head. Every
// point of a strap is the horse's own surface, 3 mm off it, with the surface's normal, in the head joint's bind coordinates.
import {NullEngine,Scene,Vector3} from '@babylonjs/core';
import {bareCast} from '../../tests/helpers/cast-rig.js';

const scene=new Scene(new NullEngine());scene.useRightHandedSystem=true;
const horse=await bareCast.load(scene,new URL('../../src/v03/models/wagon-horse-rig.glb',import.meta.url)),mesh=horse.meshes.find(one=>one.name!=='harness'&&one.getTotalVertices()),bones=mesh.skeleton.bones;
const local=name=>bones.find(bone=>bone.name===name).getAbsoluteInverseBindMatrix(),P=mesh.getVerticesData('position'),I=mesh.getIndices(),into=local('head'),q=new Vector3(),V=[];
for(let i=0;i<P.length;i+=3){Vector3.TransformCoordinatesFromFloatsToRef(P[i],P[i+1],P[i+2],into,q);V.push([q.x,q.y,q.z]);}
const near=[];for(let t=0;t<I.length;t+=3){const T=[V[I[t]],V[I[t+1]],V[I[t+2]]];if(T.every(v=>v[1]>-9&&v[1]<24&&Math.abs(v[0])<9&&v[2]>-9&&v[2]<14))near.push(T);}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
// From outside toward the middle of the head: the first surface met.
function lay(from,to){
 const d=unit(sub(to,from));let best=null,far=Infinity;
 for(const [a,b,c] of near){const e1=sub(b,a),e2=sub(c,a),p=cross(d,e2),det=dot(e1,p);if(Math.abs(det)<1e-9)continue;const s=sub(from,a),u=dot(s,p)/det;if(u<0||u>1)continue;const w=cross(s,e1),v=dot(d,w)/det;if(v<0||u+v>1)continue;const t=dot(e2,w)/det;if(t>0&&t<far){far=t;let n=unit(cross(e1,e2));if(dot(n,d)>0)n=n.map(x=>-x);best=n;}}
 if(!best)throw new Error('nothing at '+from);return [from.map((v,k)=>v+d[k]*far),best];
}
const OFF=.13; // 3 mm
// strap: [ray's start, where it aims] per point; the left half only, the middle first or last (x 0).
const side=(y,z,x0=0,z0=1)=>[[12,y,z],[x0,y,z0]],round=(y,deg,cz=1.2)=>{const a=deg*Math.PI/180;return [[Math.sin(a)*14,y,cz-Math.cos(a)*14],[0,y,cz]];};
const straps={
 // Over the poll behind the ears and down the cheek to the bit.
 cheek:[round(-3.0,0,2),round(-3.0,30,2),round(-2.7,55,2),side(-1.6,.3),side(.4,.8),side(3.2,1.0),side(6.3,1.2),side(9.5,1.5),side(12.6,1.8),side(15.2,2.0),side(17.2,2.15)],
 nose:[0,26,52,80,108,136,160,180].map(deg=>round(13.2,deg,1.4)),
 brow:[round(3.4,0),round(3.2,25),round(2.7,50),round(2.0,72),side(1.4,.4)],
 throat:[side(1.6,1.4),side(4.2,4.2),round(5.6,138,2),round(6.6,160,2),round(6.9,180,2)],
};
const out={};for(const [name,rows] of Object.entries(straps))out[name]=rows.map(([a,b])=>{const [p,n]=lay(a,b);return [...p.map((v,k)=>v+n[k]*OFF),...n].map(v=>Math.round(v*1000)/1000);});
for(const [name,rows] of Object.entries(out))console.log(' '+name+':['+rows.map(r=>'['+r.join(',')+']').join(',')+'],');
const pad=(x,y,z)=>{Vector3.TransformCoordinatesFromFloatsToRef(x,y,z,local('chest'),q);return [q.x,q.y,q.z].map(v=>Math.round(v*1000)/1000);};
console.log(' terret',pad(6,69.6,11),'pad top',pad(6,68.3,11),'ears',['ear.L','ear.R'].map(name=>{const m=bones.find(b=>b.name===name).getAbsoluteInverseBindMatrix().clone().invert().multiply(into).getTranslation();return [m.x,m.y,m.z].map(v=>v.toFixed(1)).join(' ');}));
process.exit(0);
