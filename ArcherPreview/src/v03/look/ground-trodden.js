// The pieces of the ground in which somebody has trodden (0.4, 2026-12-30). What feet have pressed in is the dearest thing the ground can show, and it lies on a few square metres: so only the squares of its net that a print touches are drawn with the program
// that knows prints, right before the ground, and all the rest of the land with one that knows nothing of them. On both of the author's phones a ground without prints takes a quarter to a third less, also where nobody has ever been
// (state/phones.md: S23 4.13 -> 3.13 ms on a road, iPhone 4.48 -> 3.20): what a program could do costs, not only what it does.
// Same corners, same triangles as the ground's own (its buffers, a list of triangles of ours), so the same picture: where a piece lies the ground behind it is not painted any more. One drawing more, none when no print is there.
// Lifetime: with the ground of one visit (ground-cover.js); the corners belong to the ground's mesh.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Engines/Extensions/engine.dynamicBuffer.js';
import {PER_METRE,REACH} from './trace-map.js';

/** metres from her to the middle of a step that can still be seen */
const FAR=REACH+.4;

/** The even net a ground is made of (terrain-mesh.js): corners a side, metres a square, where its first corner would lie (the outermost ring may be drawn out beyond the haze). null if it is any other. */
export function netOf(ground){
 const n=ground?.getTotalVertices?.()??0,side=Math.round(Math.sqrt(n)),list=ground?.getIndices?.();if(side<4||side*side!==n||list?.length!==(side-1)*(side-1)*6||!ground.getWorldMatrix().isIdentity())return null;
 const p=ground.getVerticesData('position'),at=(c,r)=>(r*side+c)*3,a=at(1,1),b=at(2,1),c=at(1,2),step=p[b]-p[a],down=p[a+2]-p[c+2],k=((side-1)+1)*6;if(!(step>.2)||Math.abs(down-step)>1e-3||Math.abs(p[at(side-2,side-2)]-p[a]-step*(side-3))>.01)return null;
 for(let i=0;i<6;i++){const v=list[k+i],x=v%side,z=(v-x)/side;if(x<1||x>2||z<1||z>2)return null;}   // (square 1,1 has its six numbers where they are looked for)
 return {side,step,x0:p[a]-step,z0:p[a+2]+step,list};
}
/** ground: the mesh, trace: what feet leave (trace-glsl.js traceGround), material: the paint that knows prints. */
export function createTrodden({scene,ground,net,trace,material}){
 const engine=scene.getEngine(),store=trace.map,wide=Math.ceil(2*FAR/net.step)+6,marks=new Uint8Array(wide*wide),out=new Uint32Array(wide*wide*6),mesh=new Mesh('look-ground-trodden',scene);let corners=null,count=0,word=-1,X=NaN,Z=NaN,on=false,gone=false,same=0,laid=0,rest=0;
 // the corners are the ground's own; whoever moves them (the editor of the land) gives it new ones
 function share(){corners=ground.getVertexBuffer(VertexBuffer.PositionKind);for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,VertexBuffer.UVKind]){const own=ground.getVertexBuffer(kind);if(own)mesh.setVerticesBuffer(new VertexBuffer(engine,own.getWrapperBuffer(),kind,{stride:own.getStrideSize(),offset:own.getOffset()}));}}
 share();mesh.setIndices(out,net.side*net.side,true);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=ground.receiveShadows;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.freezeWorldMatrix();mesh.layerMask=ground.layerMask;mesh.metadata={lookTrace:true};mesh.setEnabled(false);
 // Which squares: those the steps reach that lie so near that they are seen (the cells of each, trace-map.js; the outermost ring of the net never). Gives back how many numbers stand in out, and in `same` what they are.
 function gather(x,z){
  const {side,step,x0,z0,list}=net,{bounds}=store,row=side-1,last=side-3,left=Math.floor((x-REACH-x0)/step)-2,top=Math.floor((z0-z-REACH)/step)-2;let n=0;same=0;marks.fill(0);
  for(let o=6;o<bounds.length;o+=6){
   const long=bounds[o+4];if(!(long>0))continue;const px=bounds[o],pz=bounds[o+1],dx=px-x,dz=pz-z;if(dx*dx+dz*dz>FAR*FAR)continue;
   const fx=Math.abs(bounds[o+2]),fz=Math.abs(bounds[o+3]),wide_=bounds[o+5],ex=fx*long+fz*wide_,ez=fz*long+fx*wide_,xa=Math.floor((px-ex)*PER_METRE)/PER_METRE,xb=(Math.floor((px+ex)*PER_METRE)+1)/PER_METRE,za=Math.floor((pz-ez)*PER_METRE)/PER_METRE,zb=(Math.floor((pz+ez)*PER_METRE)+1)/PER_METRE;
   const c0=Math.max(1,Math.floor((xa-x0)/step)),c1=Math.min(last,Math.ceil((xb-x0)/step)-1),r0=Math.max(1,Math.floor((z0-zb)/step)),r1=Math.min(last,Math.ceil((z0-za)/step)-1);
   for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const i=(r-top)*wide+c-left;if(marks[i]!==0)continue;marks[i]=1;const at=r*row+c;same=(same+Math.imul(at+1,2654435761))|0;for(let k=at*6,j=0;j<6;j++)out[n++]=list[k+j];}
  }
  return n;
 }
 return {
  mesh,get count(){return count/3;},
  /** Asked when the picture is drawn. shown: whether the program is there and prints are to be seen. */
  lay(shown){
   if(gone)return;const at=trace.at;if(!shown||!(at[2]>0)||ground.isDisposed()||!ground.isEnabled()||!ground.isVisible){if(on){on=false;mesh.setEnabled(false);}return;}
   if(ground.getVertexBuffer(VertexBuffer.PositionKind)!==corners)share();if(mesh.receiveShadows!==ground.receiveShadows)mesh.receiveShadows=ground.receiveShadows;if(mesh.layerMask!==ground.layerMask)mesh.layerMask=ground.layerMask;
   // (a foot that still settles moves its print by a centimetre in every picture, under the sole where nobody sees it: every third picture will do)
   if(rest>0)rest--;if(!(Math.abs(at[0]-X)+Math.abs(at[1]-Z)<=.25)||store.word!==word&&rest===0){
    word=store.word;X=at[0];Z=at[1];rest=3;const n=gather(X,Z);if(n!==count||same!==laid){count=n;laid=same;if(n>0){engine.updateDynamicIndexBuffer(mesh.geometry.getIndexBuffer(),out.subarray(0,n));mesh.subMeshes[0].indexCount=n;}}
   }
   if(on!==count>0){on=count>0;mesh.setEnabled(on);}
  },
  rest(){if(on){on=false;mesh.setEnabled(false);}},
  dispose(){if(gone)return;gone=true;mesh.dispose();},
 };
}
