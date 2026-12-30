// Soft light in a told picture (plays/act3-*.js): torches far off, a pool of their light on the ground, a lit window, her light that goes out. Squares that are only added to what lies behind them, all of
// one play in one mesh and one draw; no light of the engine's, which would have every material of the village built anew.
// createGlowCards(scene, n) → face(i, …) a square that looks at the lens, flat(i, …) one that lies on the ground, wall(i, …) one on a wall; send() writes what has changed. Nothing is made per frame; dispose() with the play.
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {prepareModelShaders} from '../../../boss-shader-warmup.js';
import {createBossPreparation} from '../../../boss-preparation.js';

// How the light falls off from the middle of a square (0) to its edge (1): a soft dot; a pane, even to near its edge; a flame, narrow above, its heart low.
const SHAPES=Object.freeze({
 dot:(x,y)=>{const d=Math.sqrt(x*x+y*y);return d>=1?0:(1-d*d)*(1-d*d)*(1-d*.35);},
 pane:(x,y)=>{const d=Math.max(Math.abs(x),Math.abs(y));return d>=1?0:Math.min(1,(1-d)*9);},
 flame:(x,y)=>{const v=(y+1)/2,w=v<.3?.30+v*.9:.57*(1-(v-.3)/.7)**.8,d=Math.abs(x)/Math.max(.02,w);return v<=0||d>=1?0:(1-d*d)*Math.min(1,v*6)*(1-.25*v);},
});
export function createGlowCards(scene,n,{name='v04-told-glow',shape='dot',through=false,size=32}={}){
 const positions=new Float32Array(n*12),colors=new Float32Array(n*16),uvs=new Float32Array(n*8),indices=[];
 for(let q=0;q<n;q++){uvs.set([0,0,1,0,1,1,0,1],q*8);indices.push(q*4,q*4+1,q*4+2,q*4,q*4+2,q*4+3);for(let i=0;i<4;i++)colors[q*16+i*4+3]=1;}
 const S=size,dots=new Uint8Array(S*S*4),fall=SHAPES[shape];for(let y=0;y<S;y++)for(let x=0;x<S;x++){const v=Math.round(255*Math.max(0,Math.min(1,fall((x-(S-1)/2)/(S/2-.5),(y-(S-1)/2)/(S/2-.5)))));dots.set([v,v,v,255],(y*S+x)*4);}
 const texture=RawTexture.CreateRGBATexture(dots,S,S,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE),paint=new StandardMaterial(name,scene),mesh=new Mesh(name,scene),data=new VertexData();texture.wrapU=texture.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;
 Object.assign(data,{positions,colors,uvs,indices});data.applyToMesh(mesh,true);
 paint.disableLighting=true;paint.emissiveColor=Color3.White();paint.specularColor=Color3.Black();paint.diffuseTexture=texture;paint.alpha=.999;paint.alphaMode=Constants.ALPHA_ADD;paint.disableDepthWrite=true;paint.backFaceCulling=false;paint.fogEnabled=false;if(through)paint.depthFunction=Constants.ALWAYS;
 mesh.material=paint;mesh.isPickable=false;mesh.hasVertexAlpha=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;mesh.metadata={scenery:true};
 let gone=false,rx=1,ry=0,rz=0,ux=0,uy=1,uz=0;
 // A square round a point: (ax…) and (bx…) the halves of its sides, k: how bright.
 function square(q,x,y,z,ax,ay,az,bx,by,bz,tint,k){
  for(let i=0;i<4;i++){const a=i===0||i===3?-1:1,b=i<2?-1:1,p=q*12+i*3,c=q*16+i*4;positions[p]=x+ax*a+bx*b;positions[p+1]=y+ay*a+by*b;positions[p+2]=z+az*a+bz*b;colors[c]=tint[0]*k;colors[c+1]=tint[1]*k;colors[c+2]=tint[2]*k;}
 }
 return {
  mesh,ready:prepareModelShaders({meshes:[mesh]},{preparation:createBossPreparation({label:name,scene,isCurrent:()=>!scene.isDisposed&&!mesh.isDisposed()})}).catch(()=>{}),
  square,
  /** The lens of this frame: ask before face(). */
  look(){const v=scene.activeCamera?.getViewMatrix?.().m;if(!v)return;rx=v[0];ry=v[4];rz=v[8];ux=v[1];uy=v[5];uz=v[9];},
  // w, h: half width and half height in metres.
  face(q,x,y,z,w,h,tint,k){square(q,x,y,z,rx*w,ry*w,rz*w,ux*h,uy*h,uz*h,tint,k);},
  // Upright, turned to the lens about its own foot: a flame does not lie back when it is looked at from above.
  stand(q,x,y,z,w,h,tint,k){const l=Math.sqrt(rx*rx+rz*rz)||1;square(q,x,y,z,rx/l*w,0,rz/l*w,0,h,0,tint,k);},
  flat(q,x,y,z,w,d,yaw,tint,k){const s=Math.sin(yaw),c=Math.cos(yaw);square(q,x,y,z,c*w,0,-s*w,s*d,0,c*d,tint,k);},
  // On a wall whose outside looks along `yaw`.
  wall(q,x,y,z,w,h,yaw,tint,k){square(q,x,y,z,Math.cos(yaw)*w,0,-Math.sin(yaw)*w,0,h,0,tint,k);},
  none(q){square(q,0,-50,0,0,0,0,0,0,0,DARK,0);},
  show(on){if(!gone&&mesh.isEnabled(false)!==on)mesh.setEnabled(on);},
  send(){if(gone)return;mesh.updateVerticesData(VertexBuffer.PositionKind,positions,false,false);mesh.updateVerticesData(VertexBuffer.ColorKind,colors,false,false);},
  dispose(){if(gone)return;gone=true;mesh.dispose();paint.dispose();texture.dispose();},
 };
}
const DARK=Object.freeze([0,0,0]);
