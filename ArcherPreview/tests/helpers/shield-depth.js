// How deep her body stands in the board of the shield (cm), for tests: the board as two heights over its own plane, the points of the skin (corners and
// middles of its triangles) against them. The full measure with every layer is joints/shield.mjs; this is the short one.
import {Matrix,Vector3} from '@babylonjs/core';
export function createShieldDepth(asset,{cell=.012}={}){
 const nodes=[...asset.meshes,...asset.transformNodes],board=nodes.find(n=>n.name==='Bunnyguard_Shield'),hand=nodes.find(n=>n.name==='mixamorig:LeftHand'),p=board.getVerticesData('position'),t=board.getIndices(),near=new Map(),far=new Map(),key=(x,y)=>(Math.round(x/cell)+2048)*4096+Math.round(y/cell)+2048;
 let mid=0;for(let i=2;i<p.length;i+=3)mid+=p[i];mid/=p.length/3;hand.computeWorldMatrix(true);
 const side=Math.sign(Vector3.TransformCoordinates(hand.getAbsolutePosition(),board.computeWorldMatrix(true).clone().invert()).z-mid);
 for(let i=0;i<t.length;i+=3){const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3],n=Math.ceil(Math.max(Math.hypot(p[a]-p[b],p[a+1]-p[b+1]),Math.hypot(p[b]-p[c],p[b+1]-p[c+1]),Math.hypot(p[a]-p[c],p[a+1]-p[c+1]))/cell*1.5)+1;
  for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){const w=n-u-v,at=k=>(p[a+k]*u+p[b+k]*v+p[c+k]*w)/n,k=key(at(0),at(1)),z=at(2)*side;if(!(near.get(k)>z))near.set(k,z);if(!(far.get(k)<z))far.set(k,z);}}
 const skins=asset.meshes.filter(m=>m.skeleton&&m.getTotalVertices()&&!/outline|hair|ear|face|cape/i.test(m.name)).map(m=>({m,P:m.getVerticesData('position'),I:m.getVerticesData('matricesIndices'),W:m.getVerticesData('matricesWeights'),T:m.getIndices(),out:new Float32Array(m.getTotalVertices()*3)})),M=new Matrix();
 return ()=>{let deep=0;for(let n=board;n;n=n.parent)n.computeWorldMatrix(true);const inv=board.getWorldMatrix().clone().invert(),cm=board.absoluteScaling.y*100;
  const look=(x,y,z)=>{const k=key(x,y),f=near.get(k);if(f===undefined)return;const d=f-z;if(d>0&&d<=f-far.get(k)+.02)deep=Math.max(deep,d*cm);};
  for(const {m,P,I,W,T,out} of skins){m.skeleton.prepare(true);m.computeWorldMatrix(true);const B=m.skeleton.getTransformMatrices(m);m.getWorldMatrix().multiplyToRef(inv,M);const w=M.m;
   for(let i=0;i<P.length/3;i++){let x=0,y=0,z=0;const a=P[i*3],b=P[i*3+1],c=P[i*3+2];for(let k=0;k<4;k++){const g=W[i*4+k];if(!g)continue;const q=I[i*4+k]*16;x+=g*(a*B[q]+b*B[q+4]+c*B[q+8]+B[q+12]);y+=g*(a*B[q+1]+b*B[q+5]+c*B[q+9]+B[q+13]);z+=g*(a*B[q+2]+b*B[q+6]+c*B[q+10]+B[q+14]);}
    out[i*3]=x*w[0]+y*w[4]+z*w[8]+w[12];out[i*3+1]=x*w[1]+y*w[5]+z*w[9]+w[13];out[i*3+2]=(x*w[2]+y*w[6]+z*w[10]+w[14])*side;}
   for(let i=0;i<T.length;i+=3){const a=T[i]*3,b=T[i+1]*3,c=T[i+2]*3;look(out[a],out[a+1],out[a+2]);look(out[b],out[b+1],out[b+2]);look(out[c],out[c+1],out[c+2]);look((out[a]+out[b]+out[c])/3,(out[a+1]+out[b+1]+out[c+1])/3,(out[a+2]+out[b+2]+out[c+2])/3);}}
  return deep;};
}
