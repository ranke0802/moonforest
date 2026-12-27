// Rika's head, finished (0.4, user 2026-12-28: "리카 얼굴 테두리가 좀 이상하고 퀄리티가 떨어짐 … 현재 엘레나 급으로 맞추고 싶음").
// Her model stays the file it is. What was wrong in it was how it had been cut up: 391 triangles of her locks belonged to the face and
// wore skin, the face had strokes of hair painted beside the eyes, the ends of the locks were blunt, and every curve was a few straight
// lines. scripts/cast-rig/hero-head/ makes from the same corners: the locks given back to the hair, their ends drawn together to a point,
// curves between the corners where an eye can see the difference, the drawn line's hull on exactly that shape, and the face's own picture
// (eyes and mouth as they were) without the strokes. This lays them over the loaded model; not to be had, she is as she was before.
//
// Same meshes, same materials, same bones, same draws: 12,547 triangles of hair become 32,800 and the hull is halved as before (mesh-simplify.js).
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';

export const HERO_HEAD=Object.freeze({shape:new URL('./models/rika-head.bin',import.meta.url).href,face:new URL('./models/rika-face.ktx2',import.meta.url).href,material:'V6_Face_Web_Colour',wait:12});
const KIND=Object.freeze({uv:VertexBuffer.UVKind,uv3:VertexBuffer.UV3Kind,uv4:VertexBuffer.UV4Kind}),FIELD=Object.freeze({uv:'uvs',uv3:'uvs3',uv4:'uvs4'});
// The file: length, a list of the meshes (JSON), then their numbers: places in 16 bits of her head's box, directions in 8, one picture coordinate, four bones.
export function readHeroHead(buffer){
 const size=new DataView(buffer).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size))),from=4+size,{lo,hi}=head;
 const rows=head.meshes.map(m=>{
  const at=m.at.map(v=>v+from),n=m.v,p=new Uint16Array(buffer,at[0],n*3),k=new Int8Array(buffer,at[1],n*3),w=new Uint8Array(buffer,at[4],n*4),positions=new Float32Array(n*3),normals=new Float32Array(n*3),weights=new Float32Array(n*4);
  for(let i=0;i<n*3;i++){positions[i]=lo[i%3]+p[i]/65535*(hi[i%3]-lo[i%3]);normals[i]=k[i]/127;}
  for(let i=0;i<n*4;i++)weights[i]=w[i]/255;
  let uv=null;if(m.uv){const u=new Uint16Array(buffer,at[2],n*2);uv=new Float32Array(n*2);for(let i=0;i<n*2;i++)uv[i]=u[i]/65535;}
  return {name:m.name,kind:m.uv||null,positions,normals,uv,joints:Float32Array.from(new Uint8Array(buffer,at[3],n*4)),weights,indices:new (n<65536?Uint16Array:Uint32Array)(buffer,at[5],m.t*3)};
 });
 // The drawn line's hull: the same shape, so much larger along its directions and turned inside out.
 for(const part of [...rows]){
  const positions=new Float32Array(part.positions.length),indices=part.indices.slice();for(let i=0;i<positions.length;i++)positions[i]=part.positions[i]+part.normals[i]*head.ink;
  for(let i=0;i<indices.length;i+=3){const b=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=b;}
  rows.push({...part,name:part.name+'_Outline',kind:null,uv:null,positions,indices});
 }
 return rows;
}
export function layHeroHead(container,parts){
 const rows=parts.map(part=>[part,container.meshes.find(m=>m.name===part.name&&!m.isDisposed())]);if(rows.some(row=>!row[1]))return false;
 for(const [part,mesh] of rows){
  const data=new VertexData();data.positions=part.positions;data.normals=part.normals;data.matricesIndices=part.joints;data.matricesWeights=part.weights;data.indices=part.indices;if(part.uv)data[FIELD[part.kind]]=part.uv;
  for(const kind of [VertexBuffer.UVKind,VertexBuffer.UV2Kind,VertexBuffer.UV3Kind,VertexBuffer.UV4Kind])if(kind!==KIND[part.kind]&&mesh.isVerticesDataPresent(kind))mesh.removeVerticesData(kind);
  data.applyToMesh(mesh,false);mesh.refreshBoundingInfo?.();
 }
 return true;
}
// Resolves true when she wears it. Shape and picture come together or not at all: the picture fits only this shape.
export async function dressHeroHead({scene,container,spec=HERO_HEAD,fetchBuffer=url=>fetch(url).then(r=>{if(!r.ok)throw new Error('hero head '+r.status);return r.arrayBuffer();})}){
 let picture=null;const gone=()=>scene.isDisposed||container.meshes.length===0;
 try{
  const material=container.materials.find(m=>m.name===spec.material),old=material?.albedoTexture??null;if(!old)return false;
  let timer=0;const late=new Promise((_,no)=>{timer=setTimeout(()=>no(new Error('late')),spec.wait*1000);});
  const face=new Promise((ok,no)=>{picture=new Texture(spec.face,scene,{invertY:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,useSRGBBuffer:old._useSRGBBuffer===true,onLoad:()=>ok(),onError:(text,error)=>no(error??new Error(text??'hero face'))});});
  const [buffer]=await Promise.race([Promise.all([fetchBuffer(spec.shape),face]),late]).finally(()=>clearTimeout(timer));
  if(gone()||material.albedoTexture!==old){picture.dispose();return false;}
  if(!layHeroHead(container,readHeroHead(buffer))){picture.dispose();return false;}
  picture.name='rika-face';picture.coordinatesIndex=old.coordinatesIndex;picture.gammaSpace=old.gammaSpace;picture.anisotropicFilteringLevel=old.anisotropicFilteringLevel;picture.wrapU=picture.wrapV=Texture.CLAMP_ADDRESSMODE;
  material.albedoTexture=picture;const at=container.textures.indexOf(old);if(at>=0)container.textures[at]=picture;else container.textures.push(picture);old.dispose();
  return true;
 }catch(error){picture?.dispose();if(!gone())console.warn('[MoonForest 0.4] hero head',error);return false;}
}
