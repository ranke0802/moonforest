// The torches before the gate on a summer night (chapter 2, party/summer-watch.js): posts with a wrapped head, unlit until somebody lights
// them. The posts are one mesh of thin instances; the flames and the light they throw on the ground are another, additive (as horde-lights.js):
// two draw calls and no light of the engine's, which would have every material in the village built anew. A post is a body to walk round
// (cave-nav-layers.js). Made in the dark as the night begins, gone with it: dispose().
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {MeshBuilder} from '@babylonjs/core/Meshes/meshBuilder.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {releaseCaveNavLayer,syncCaveNavLayer} from '../cave-nav-layers.js';

// post: metres it stands over the ground; body: how wide one goes round it; flame, glow: metres across; flare: seconds it blazes up as it is lit.
export const TORCH=Object.freeze({post:1.62,body:.24,flame:.62,glow:5.4,flare:.7});
const LAYER='v04-watch-torches';
function paint(texture){
 const size=64,ctx=texture.getContext();if(!ctx)return;const g=ctx.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
 g.addColorStop(0,'rgba(255,240,200,1)');g.addColorStop(.2,'rgba(255,182,88,.8)');g.addColorStop(.5,'rgba(236,98,34,.25)');g.addColorStop(1,'rgba(200,60,16,0)');
 ctx.clearRect(0,0,size,size);ctx.fillStyle=g;ctx.fillRect(0,0,size,size);texture.update(false);
}
function part(scene,options,y,color){
 const mesh=MeshBuilder.CreateCylinder('part',{tessellation:8,...options},scene),n=mesh.getTotalVertices(),colors=new Float32Array(n*4);
 for(let i=0;i<n;i++){colors[i*4]=color[0];colors[i*4+1]=color[1];colors[i*4+2]=color[2];colors[i*4+3]=1;}
 mesh.setVerticesData(VertexBuffer.ColorKind,colors);mesh.position.y=y;return mesh;
}
export function createWatchTorches({world,spots,ground=()=>0}){
 const scene=world.scene,n=spots.length,lit=new Array(n).fill(-1),heights=spots.map(p=>{const y=ground(p.x,p.z);return Number.isFinite(y)?y:0;});
 const wood=new StandardMaterial('v04-torch-wood',scene);wood.specularColor=Color3.Black();
 // The foot goes into the ground, so that none hangs in the air on a slope.
 const post=Mesh.MergeMeshes([part(scene,{height:TORCH.post+.3,diameterTop:.075,diameterBottom:.10},TORCH.post/2-.15,[.30,.20,.12]),part(scene,{height:.30,diameterTop:.19,diameterBottom:.12},TORCH.post+.05,[.17,.13,.11])],true,true);
 post.name='v04-watch-torch';post.material=wood;post.isPickable=false;post.receiveShadows=false;post.metadata={scenery:true};
 const posts=new Float32Array(n*16);for(let i=0;i<n;i++){const o=i*16;posts[o]=posts[o+5]=posts[o+10]=posts[o+15]=1;posts[o+12]=spots[i].x;posts[o+13]=heights[i];posts[o+14]=spots[i].z;}
 post.thinInstanceSetBuffer('matrix',posts,16,true);
 const texture=new DynamicTexture('v04-torch-glow',{width:64,height:64},scene,false);paint(texture);texture.hasAlpha=true;
 const engine=scene.getEngine?.(),restored=engine?.onContextRestoredObservable?.add(()=>paint(texture))??null;
 const fire=new StandardMaterial('v04-torch-fire',scene);fire.disableLighting=true;fire.emissiveTexture=texture;fire.opacityTexture=texture;fire.emissiveColor=new Color3(1,.86,.62);
 fire.diffuseColor=Color3.Black();fire.specularColor=Color3.Black();fire.alphaMode=Constants.ALPHA_ADD;fire.backFaceCulling=false;fire.fogEnabled=false;fire.disableDepthWrite=true;
 const flames=new Mesh('v04-watch-flames',scene),data=new VertexData();data.positions=[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0];data.uvs=[0,0,1,0,1,1,0,1];data.indices=[0,1,2,0,2,3];data.applyToMesh(flames);
 flames.material=fire;flames.isPickable=false;flames.alwaysSelectAsActiveMesh=true;flames.receiveShadows=false;flames.metadata={scenery:true};
 // Two for each: the flame, which looks at the camera, and what falls on the ground. Nothing of either until it is lit.
 const matrices=new Float32Array(n*2*16);for(let i=0;i<n*2;i++)matrices[i*16+15]=1;flames.thinInstanceSetBuffer('matrix',matrices,16,false);
 const solid={key:'stand',obstacles:spots.map((p,i)=>({id:LAYER+'-'+i,shape:'circle',x:p.x,z:p.z,radius:TORCH.body,height:TORCH.post,source:LAYER})),removedIds:spots.map((_,i)=>LAYER+'-'+i)};
 try{syncCaveNavLayer(world,LAYER,solid);}catch{/* no navigation here */}
 let time=0,disposed=false;
 function update(dt){
  if(disposed)return;time+=dt;const camera=scene.activeCamera,eye=camera?.globalPosition??camera?.position;let any=false;
  for(let i=0;i<n;i++){
   if(lit[i]<0)continue;any=true;lit[i]+=dt;const p=spots[i],rise=Math.min(1,lit[i]/.18),flare=lit[i]<TORCH.flare?1+.9*Math.sin(Math.PI*lit[i]/TORCH.flare):1,live=1+Math.sin(time*9+i*1.7)*.07+Math.sin(time*23+i)*.05;
   const s=TORCH.flame*rise*flare*live,g=TORCH.glow*rise*(1+(flare-1)*.5)*(1+(live-1)*.35),yaw=eye?Math.atan2(p.x-eye.x,p.z-eye.z):0,c=Math.cos(yaw)*s,w=Math.sin(yaw)*s;let o=i*32;
   matrices[o]=c;matrices[o+2]=-w;matrices[o+5]=s*1.45;matrices[o+8]=w;matrices[o+10]=c;matrices[o+12]=p.x;matrices[o+13]=heights[i]+TORCH.post+.30;matrices[o+14]=p.z;
   // Laid down: its up goes along the ground.
   o+=16;matrices[o]=g;matrices[o+6]=g;matrices[o+9]=1;matrices[o+12]=p.x;matrices[o+13]=heights[i]+.12;matrices[o+14]=p.z;
  }
  if(any)flames.thinInstanceBufferUpdated('matrix');
 }
 return {
  update,light(i){if(!disposed&&lit[i]<0)lit[i]=0;},get lit(){return lit.reduce((sum,t)=>sum+(t>=0?1:0),0);},
  dispose(){if(disposed)return;disposed=true;releaseCaveNavLayer(world,LAYER);if(restored)engine.onContextRestoredObservable.remove(restored);post.dispose();flames.dispose();wood.dispose();fire.dispose();texture.dispose();},
 };
}
