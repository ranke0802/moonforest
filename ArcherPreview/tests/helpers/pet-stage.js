// The animals of the village with their shipped skeletons, clips and skins and no paint, and somebody who can lay a hand on them; and the measure of that hand: how near its skin is to the animal's,
// how deep in it, how deep the animal stands in her, every joint of hers (tests/helpers/joint-angles.js).
import {Matrix,TransformNode,Vector3} from '@babylonjs/core';
import {createPetPose,petState} from '../../src/v03/pet-pose.js';
import {PET_MODELS} from '../../src/v03/village-pet-assets.js';
import {bonesOf,HINGES} from '../../src/v03/joint-settle.js';
import {createScabbardStance} from '../../src/v03/scabbard-stance.js';
import {bareCast,decoders} from './cast-rig.js';
import {createMeter} from './joint-angles.js';
import {createWarriorRig} from './warrior-rig.js';

export async function petModel(scene,id){
 await decoders();const asset=await bareCast.load(scene,PET_MODELS[id]);for(const group of asset.animationGroups)group.stop();
 const root=new TransformNode('pet-'+id,scene);for(const node of asset.rootNodes)node.parent=root;root.computeWorldMatrix(true);
 const body=createPetPose({root,nodes:[...asset.transformNodes],clips:new Map(asset.animationGroups.map(group=>[group.name,group]))}),state=petState();
 return {id,root,asset,body,act:(o,dt)=>body.apply(o,dt),pose(x,y,z,yaw,walking,rate,visible){if(body.active)body.release();root.setEnabled(visible);root.position.set(x,y,z);root.rotation.set(0,yaw,0);root.computeWorldMatrix(true);},state,skins:skinsOf(asset.meshes),dispose(){asset.dispose();root.dispose();}};
}
// Rika at peace, her sword in its sheath, as she is drawn.
export async function rikaStanding(scene){
 const rig=await createWarriorRig(scene),stance=createScabbardStance({scene,actor:rig.root,nodes:rig.nodes});stance.setMode('noncombat');
 const pose=dt=>{stance.restore();rig.animator.update(dt);rig.root.computeWorldMatrix(true);stance.apply({dt,state:'idle',moving:false,sprinting:false});};for(let i=0;i<60;i++)pose(1/30);
 return {rig,stance,pose,rows:bonesOf(rig.container),hinge:HINGES.warrior};
}

// ----- skins laid out in the world -----
export function skinOf(mesh){
 const p=mesh.getVerticesData('position'),J=mesh.getVerticesData('matricesIndices'),W=mesh.getVerticesData('matricesWeights'),tri=mesh.getIndices(),n=p.length/3,out=new Float32Array(n*3),names=mesh.skeleton?.bones.map(b=>b.name.replace(/^.*mixamorig:/,''))??null,top=new Int16Array(n).fill(-1);
 if(J)for(let i=0;i<n;i++){let b=0;for(let k=1;k<4;k++)if(W[i*4+k]>W[i*4+b])b=k;top[i]=J[i*4+b];}
 return {mesh,tri,n,out,names,top,update(){
  let M=null;if(mesh.skeleton){mesh.skeleton.prepare(true);M=mesh.skeleton.getTransformMatrices(mesh);}const w=mesh.computeWorldMatrix(true).m;
  for(let i=0;i<n;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2];let a=x,b=y,c=z;if(M){a=b=c=0;for(let k=0;k<4;k++){const q=W[i*4+k],o=J[i*4+k]*16;if(!q)continue;a+=q*(x*M[o]+y*M[o+4]+z*M[o+8]+M[o+12]);b+=q*(x*M[o+1]+y*M[o+5]+z*M[o+9]+M[o+13]);c+=q*(x*M[o+2]+y*M[o+6]+z*M[o+10]+M[o+14]);}}
   for(let k=0;k<3;k++)out[i*3+k]=a*w[k]+b*w[4+k]+c*w[8+k]+w[12+k];}
  return out;}};
}
export const skinsOf=meshes=>meshes.filter(m=>m.getTotalVertices?.()&&!/outline|silhouette|ink|shadow/i.test(m.name)&&!m.metadata?.moonforestOutline&&m.isEnabled()).map(skinOf);
const HAND=/^RightHand|^hand_\w+R$/,ARM=/^RightForeArm|^(cloth|arm)_\w*R\w?$/;
// Points of `from` (those `mine` picks) against the closed skin `to`: [the least distance, how deep the deepest one stands in it], metres. Two of three rays have to say "inside".
function against(points,o,T,verts){
 const lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(const p of points)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 const near=[];for(let i=0;i<verts;i++)if([0,1,2].every(k=>o[i*3+k]>lo[k]-.05&&o[i*3+k]<hi[k]+.05))near.push(i*3);
 // Each ray's own triangles: those over the box of the points in the two other axes.
 const faces=[0,1,2].map(axis=>{const u=(axis+1)%3,w=(axis+2)%3,list=[];for(let t=0;t<T.length;t+=3){const a=T[t]*3,b=T[t+1]*3,c=T[t+2]*3;if(Math.min(o[a+u],o[b+u],o[c+u])>hi[u]||Math.max(o[a+u],o[b+u],o[c+u])<lo[u]||Math.min(o[a+w],o[b+w],o[c+w])>hi[w]||Math.max(o[a+w],o[b+w],o[c+w])<lo[w])continue;list.push(a,b,c);}return list;});
 let least=9,deep=0;
 for(const p of points){let best=9;for(const i of near){const d=(o[i]-p[0])**2+(o[i+1]-p[1])**2+(o[i+2]-p[2])**2;if(d<best)best=d;}best=Math.sqrt(best);least=Math.min(least,best);if(best>.05||best<=deep)continue;
  let votes=0;for(let axis=0;axis<3;axis++){const u=(axis+1)%3,w=(axis+2)%3,F=faces[axis];let over=0,under=0;for(let t=0;t<F.length;t+=3){const a=F[t],b=F[t+1],c=F[t+2],x=p[u]+1.7e-6,y=p[w]+2.3e-6,cx=o[c+u],cy=o[c+w],d=(o[b+w]-cy)*(o[a+u]-cx)+(cx-o[b+u])*(o[a+w]-cy);if(Math.abs(d)<1e-14)continue;const s=((o[b+w]-cy)*(x-cx)+(cx-o[b+u])*(y-cy))/d,r=((cy-o[a+w])*(x-cx)+(o[a+u]-cx)*(y-cy))/d;if(s<0||r<0||s+r>1)continue;if(s*o[a+axis]+r*o[b+axis]+(1-s-r)*o[c+axis]>p[axis])over++;else under++;}if(over&1&&under&1)votes++;}
  if(votes>1)deep=best;}
 return [least,deep];
}
/** hers: her skins, pet: the animal's one. → {near, deep: of the hand's skin and the animal's; body: how deep the animal stands in her, the hand and its forearm left out}. */
export function contact(hers,pet){
 for(const skin of hers)skin.update();pet.update();const hand=[];for(const s of hers)if(s.names)for(let i=0;i<s.n;i++)if(HAND.test(s.names[s.top[i]]??''))hand.push([s.out[i*3],s.out[i*3+1],s.out[i*3+2]]);
 const [near,deep]=against(hand,pet.out,pet.tri,pet.n),points=[];for(let i=0;i<pet.n;i+=9)points.push([pet.out[i*3],pet.out[i*3+1],pet.out[i*3+2]]);let body=0;
 for(const s of hers){if(!s.names)continue;let own=s.body;if(!own){const list=[];for(let t=0;t<s.tri.length;t+=3){const name=s.names[s.top[s.tri[t]]]??'';if(!HAND.test(name)&&!ARM.test(name))list.push(s.tri[t],s.tri[t+1],s.tri[t+2]);}own=s.body=list;}if(own.length)body=Math.max(body,against(points,s.out,own,s.n)[1]);}
 return {near,deep,body};
}
/** Every joint of a body as it stands: {angles, turns}. */
export function jointsOf(rows,hinge){
 const made=new Map(rows.map(row=>[row.node,row])),all=[],index=new Map();const visit=node=>{if(index.has(node))return index.get(node);const up=node.parent&&made.has(node.parent)?visit(node.parent):-1;index.set(node,all.length);all.push({node,parent:up});return all.length-1;};for(const node of made.keys())visit(node);
 const meter=createMeter(all.map(({node,parent})=>{const row=made.get(node);return {name:node.name,parent,bind:Array.from(Matrix.Compose(Vector3.One(),row.restQ,row.restP).m)};}),{flexTo:{L:hinge[0],R:hinge[1]}});
 return ()=>{for(const one of all)one.node.computeWorldMatrix(true);const kept=all.map(one=>Array.from(one.node.getWorldMatrix().m)),at=i=>kept[i];return {angles:meter.measure(at),turns:meter.turns(at)};};
}
