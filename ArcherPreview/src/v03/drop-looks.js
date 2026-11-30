// What a ground drop looks like in 0.3 (2026-11-30, user: "drop the real model where one exists;
// leather from its picture; cut what looks odd"). Before this a sword dropped as a goblin club and
// every material as a satchel (town-treasure.js modelFor).
//
// kind(drop) reads the drop's first reward:
//  - a sword or shield of the town catalog: its real shape (equipment.js piece: the same geometry and
//    finish as when worn, an owned copy), laid flat on the ground;
//  - potions and other quick supplies, the moon herb, or anything outside the catalog: null, the
//    drop view's own prop model (the potion vial, as before 2026-11-30);
//  - everything else (materials, armour): a standing picture card from the item icon atlas (the
//    bag's pictures) on a dark tile framed in the item's grade colour, turned to the camera about
//    the vertical axis.
// Every settled drop, model ones included, also gets a soft pulsing ring on the ground in its grade
// colour (decorate; 2026-11-30, user: "drops are hard to see; frame them by grade").
//
// Cost: three materials (card, frame, ring) and the 1024×768 atlas (about 4 MB with mipmaps,
// uncompressed: the bag's own picture file), one small quad per item kind, one frame and one ring
// geometry per grade in use, one owned piece per gear kind in use. A card drop is three meshes
// (card, frame, ring), a gear drop three (piece, ink, ring), a model drop its model and a ring.
// The materials compile in prepare(), with the chest effects, before any drop shows.
// Lifetime: the drop view's map visit. clear() disposes everything here; a piece that arrives
// after clear() is disposed at once.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {TOWN_ITEMS,itemTier} from './town-items.js';
import {lootRarity} from '../loot-rarity.js';
import {pieceAxes} from './forge-bench.js';

// The picture's URL comes from a module loaded on first use (drop-atlas.js): not a startup request.
const atlasUrl=()=>import('./drop-atlas.js').then(module=>module.DROP_ATLAS_URL);
// The atlas (scripts/build-town-item-icons.py): 8 × 6 cells of 128 px, in the catalog's order.
export const DROP_ATLAS=Object.freeze({columns:8,rows:6,cell:128,inset:2});
const ORDER=Object.keys(TOWN_ITEMS);
// Sizes in metres: a card's side and its height off the ground, the frame's border and margin,
// the longest side of a piece on the ground, and the ground ring (inner fade, bright line, outer fade).
export const DROP_SIZE=Object.freeze({card:.52,lift:.1,border:.035,margin:.012,sword:.86,shield:.56,ring:[.2,.33,.5]});
const MODEL_KEEPS=new Set(['moon-herb']);
const PANEL=[.07,.06,.05],RING_SEGMENTS=32,PULSE=Object.freeze({rate:3.2,depth:.09});
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
// The drop's grade colour (loot-rarity.js), the frame a little brighter so it reads on grass.
export function dropTier(drop){const id=dropItem(drop);return id&&TOWN_ITEMS[id]?itemTier(id):1;}
export function tierColor(tier){return rgb(lootRarity(tier).color);}

export function dropItem(drop){for(const id in drop?.rewards??{})return id;return null;}
export function atlasCell(id){
 const i=ORDER.indexOf(id);if(i<0)return null;
 const {columns,rows,cell,inset}=DROP_ATLAS,w=columns*cell,h=rows*cell,col=i%columns,row=Math.floor(i/columns);
 // Babylon textures are read with invertY: v=1 is the image's top row.
 return {u0:(col*cell+inset)/w,u1:((col+1)*cell-inset)/w,v0:1-((row+1)*cell-inset)/h,v1:1-(row*cell+inset)/h};
}

// gear(id): a promise of an owned piece (equipment.js piece) for a sword or shield id, or null.
export function createDropLooks(scene,{gear=null}={}){
 let material=null,texture=null,frameMat=null,ringMat=null,generation=0,clock=0;
 const quads=new Map(),pieces=new Map(),failed=new Set(),frames=new Map(),rings=new Map(),pulsing=new Map();
 function kind(drop){
  const id=dropItem(drop),item=TOWN_ITEMS[id];
  if(!item||item.quick||MODEL_KEEPS.has(id))return null;
  if((item.slot==='sword'||item.slot==='shield')&&gear&&!failed.has(id))return 'gear';
  return 'card';
 }
 function cardMaterial(){
  if(material)return material;
  const made=texture=new Texture(null,scene,{noMipmap:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE});
  atlasUrl().then(url=>{if(texture===made&&!scene.isDisposed)made.updateURL(url);},()=>{});
  texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  material=new StandardMaterial('v03-drop-card',scene);
  // Unlit: with lighting off only the emissive term lights the texture (black before 2026-11-30),
  // and the alpha test cuts by the picture's own alpha (the whole square drew before).
  material.diffuseTexture=texture;material.useAlphaFromDiffuseTexture=true;
  material.transparencyMode=Material.MATERIAL_ALPHATEST;material.alphaCutOff=.45;
  material.disableLighting=true;material.diffuseColor=Color3.White();material.emissiveColor=Color3.White();material.specularColor=Color3.Black();
  material.backFaceCulling=false;
  return material;
 }
 // The frame and the ring: unlit vertex colour (the frame opaque, drawn just behind the card; the
 // ring blended over the ground, not writing depth: added light washed the colour out on bright
 // paths, checked in the game 2026-11-30).
 function frameMaterial(){
  if(frameMat)return frameMat;
  frameMat=new StandardMaterial('v03-drop-frame',scene);
  frameMat.disableLighting=true;frameMat.emissiveColor=Color3.White();frameMat.diffuseColor=Color3.Black();frameMat.specularColor=Color3.Black();
  frameMat.backFaceCulling=false;frameMat.zOffset=2;
  return frameMat;
 }
 function ringMaterial(){
  if(ringMat)return ringMat;
  ringMat=new StandardMaterial('v03-drop-ring',scene);
  ringMat.disableLighting=true;ringMat.emissiveColor=Color3.White();ringMat.diffuseColor=Color3.Black();ringMat.specularColor=Color3.Black();
  ringMat.backFaceCulling=false;ringMat.disableDepthWrite=true;ringMat.alphaMode=Constants.ALPHA_COMBINE;
  return ringMat;
 }
 // A hidden source mesh holds each shared geometry (a mesh's dispose frees an unshared one).
 function source(name,data,alpha){
  const mesh=new Mesh(name,scene);data.applyToMesh(mesh);mesh.hasVertexAlpha=alpha;mesh.setEnabled(false);mesh.isPickable=false;return mesh;
 }
 // Frame for a grade: a dark tile the card stands on, bordered in the grade's colour.
 function frame(tier){
  let mesh=frames.get(tier);if(mesh)return mesh;
  const c=tierColor(tier),s=DROP_SIZE.card,b=s/2+DROP_SIZE.margin,a=b+DROP_SIZE.border,y=DROP_SIZE.lift+s/2,data=new VertexData();
  const square=r=>[-r,y-r,0, r,y-r,0, r,y+r,0, -r,y+r,0];
  data.positions=[...square(b),...square(b),...square(a)];
  data.colors=[...[0,1,2,3].flatMap(()=>[...PANEL,1]),...[0,1,2,3,4,5,6,7].flatMap(()=>[...c,1])];
  // 0-3 the panel; 4-7 the border's inner edge, 8-11 its outer edge.
  data.indices=[0,1,2,0,2,3];for(let i=0;i<4;i++){const j=(i+1)%4;data.indices.push(4+i,8+i,8+j,4+i,8+j,4+j);}
  data.normals=new Array(36).fill(0).map((_,i)=>i%3===2?1:0);
  mesh=source('v03-drop-frame-source-'+tier,data,false);frames.set(tier,mesh);return mesh;
 }
 // Ground ring for a grade: transparent inside, a bright line, fading out.
 function ring(tier){
  let mesh=rings.get(tier);if(mesh)return mesh;
  const c=tierColor(tier),[r0,r1,r2]=DROP_SIZE.ring,data=new VertexData(),positions=[],colors=[],indices=[];
  for(let i=0;i<RING_SEGMENTS;i++){
   const t=i/RING_SEGMENTS*Math.PI*2,x=Math.cos(t),z=Math.sin(t);
   for(const [r,alpha] of [[r0,0],[r1,.9],[r2,0]]){positions.push(x*r,.02,z*r);colors.push(...c,alpha);}
   const k=i*3,n=((i+1)%RING_SEGMENTS)*3;
   for(const e of [0,1])indices.push(k+e,n+e,n+e+1,k+e,n+e+1,k+e+1);
  }
  data.positions=positions;data.colors=colors;data.indices=indices;data.normals=positions.map((_,i)=>i%3===1?1:0);
  mesh=source('v03-drop-ring-source-'+tier,data,true);rings.set(tier,mesh);return mesh;
 }
 // One quad per item kind (its cell's UVs); every card of that kind shares the geometry.
 function quad(id){
  let source=quads.get(id);if(source)return source;
  const uv=atlasCell(id),s=DROP_SIZE.card,lift=DROP_SIZE.lift,data=new VertexData();
  data.positions=[-s/2,lift,0, s/2,lift,0, s/2,lift+s,0, -s/2,lift+s,0];
  data.indices=[0,1,2,0,2,3];data.normals=[0,0,1,0,0,1,0,0,1,0,0,1];
  data.uvs=[uv.u0,uv.v0,uv.u1,uv.v0,uv.u1,uv.v1,uv.u0,uv.v1];
  source=new Mesh('v03-drop-card-source-'+id,scene);data.applyToMesh(source);source.setEnabled(false);source.isPickable=false;
  quads.set(id,source);return source;
 }
 // How a piece lies on the ground: its length along x, its thickness up, scaled to the slot's size.
 function rest(piece,slot){
  if(piece.rest)return piece.rest;
  const positions=piece.geometry.getVerticesData('position')??[],min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<positions.length;i+=3){min.minimizeInPlaceFromFloats(positions[i],positions[i+1],positions[i+2]);max.maximizeInPlaceFromFloats(positions[i],positions[i+1],positions[i+2]);}
  const axes=pieceAxes(min,max,positions),scale=(DROP_SIZE[slot]??DROP_SIZE.sword)/(axes.extent[axes.length]||1);
  const frame=[new Vector3(),new Vector3(),new Vector3()];
  frame[axes.length].set(1,0,0);frame[axes.width].set(0,0,1);frame[axes.thin].set(0,1,0);
  if(Vector3.Dot(frame[0],Vector3.Cross(frame[1],frame[2]))<0)frame[axes.width].scaleInPlace(-1);
  const rotation=Quaternion.RotationQuaternionFromAxis(frame[0],frame[1],frame[2]),centre=min.add(max).scaleInPlace(.5*scale),turned=centre.rotateByQuaternionToRef(rotation,new Vector3());
  piece.rest={rotation,scale,position:new Vector3(-turned.x,axes.extent[axes.thin]*scale/2+.02-turned.y,-turned.z)};
  return piece.rest;
 }
 function request(id){
  if(pieces.has(id)||failed.has(id)||!gear)return;
  const ticket=generation,pending={piece:null};pieces.set(id,pending);
  Promise.resolve().then(()=>gear(id)).then(piece=>{
   if(ticket!==generation||scene.isDisposed){piece?.dispose?.();return;}
   if(!piece?.geometry){pieces.delete(id);failed.add(id);return;}
   // A hidden holder keeps the geometry while no drop shows it (a mesh's dispose frees an unshared geometry).
   const holder=new Mesh('v03-drop-piece-source-'+id,scene);piece.geometry.applyToMesh(holder);holder.setEnabled(false);holder.isPickable=false;
   pending.piece=piece;pending.holder=holder;
  },()=>{if(ticket===generation){pieces.delete(id);failed.add(id);}});
 }
 return {
  kind,
  // True when attach() can build this drop now; a gear drop starts its piece and waits.
  ready(drop){
   const look=kind(drop);if(look==='card')return true;if(look!=='gear')return false;
   const id=dropItem(drop),pending=pieces.get(id);if(!pending){request(id);return false;}
   return !!pending.piece;
  },
  // The drop's meshes under root (the drop view moves root). Returns the meshes.
  attach(drop,root){
   const id=dropItem(drop),look=kind(drop);
   if(look==='card'){
    const mesh=new Mesh('v03-drop-card-'+drop.id,scene);quad(id).geometry.applyToMesh(mesh);mesh.material=cardMaterial();
    mesh.billboardMode=Mesh.BILLBOARDMODE_Y;mesh.isPickable=false;mesh.parent=root;
    const tile=new Mesh('v03-drop-frame-'+drop.id,scene);frame(dropTier(drop)).geometry.applyToMesh(tile);tile.material=frameMaterial();
    tile.billboardMode=Mesh.BILLBOARDMODE_Y;tile.isPickable=false;tile.parent=root;
    return [mesh,tile];
   }
   const piece=pieces.get(id)?.piece;if(!piece)return [];
   const slot=TOWN_ITEMS[id].slot,place=rest(piece,slot);
   const mesh=new Mesh('v03-drop-piece-'+drop.id,scene);piece.geometry.applyToMesh(mesh);mesh.material=piece.material;
   if(piece.sideOrientation!=null)mesh.sideOrientation=piece.sideOrientation;mesh.metadata={...piece.metadata};
   mesh.rotationQuaternion=place.rotation.clone();mesh.scaling.setAll(place.scale);mesh.position.copyFrom(place.position);mesh.isPickable=false;mesh.parent=root;
   const out=[mesh];
   if(piece.ink){const ink=new Mesh('v03-drop-piece-ink-'+drop.id,scene);piece.geometry.applyToMesh(ink);ink.material=piece.ink.material;ink.sideOrientation=piece.ink.sideOrientation;ink.metadata={...piece.ink.metadata};ink.isPickable=false;ink.parent=mesh;out.push(ink);}
   return out;
  },
  // The ground ring under a settled drop (scale: the root's own, undone here).
  decorate(drop,root){
   const tier=dropTier(drop),mesh=new Mesh('v03-drop-ring-'+drop.id,scene);ring(tier).geometry.applyToMesh(mesh);mesh.hasVertexAlpha=true;
   mesh.material=ringMaterial();mesh.isPickable=false;mesh.parent=root;
   const base=1/(Math.abs(root.scaling?.x)||1);mesh.scaling.setAll(base);
   pulsing.set(mesh,{base,phase:(drop.id.length*1.7)%6.28});mesh.onDisposeObservable.addOnce(()=>pulsing.delete(mesh));
   return mesh;
  },
  // The rings breathe (a scale per ring, nothing allocated).
  update(dt){
   if(!pulsing.size)return;clock+=Math.max(0,Math.min(.1,dt||0));
   for(const [mesh,{base,phase}] of pulsing)mesh.scaling.setAll(base*(1+PULSE.depth*Math.sin(clock*PULSE.rate+phase)));
  },
  tier:dropTier,
  // Compiles the three materials before a drop needs them (the chest effects' preparation).
  prepare(){
   const m=cardMaterial(),f=frameMaterial(),r=ringMaterial();
   return Promise.all([m.forceCompilationAsync(quad(ORDER[0])),f.forceCompilationAsync(frame(1)),r.forceCompilationAsync(ring(1))]).catch(()=>{});
  },
  clear(){
   generation++;
   for(const pending of pieces.values()){pending.holder?.dispose(false,false);pending.piece?.dispose?.();}pieces.clear();failed.clear();
   for(const source of quads.values())source.dispose();quads.clear();
   for(const source of frames.values())source.dispose();frames.clear();
   for(const source of rings.values())source.dispose();rings.clear();pulsing.clear();
   material?.dispose(false,false);material=null;texture?.dispose();texture=null;
   frameMat?.dispose(false,false);frameMat=null;ringMat?.dispose(false,false);ringMat=null;
  },
  inspect(){return {quads:quads.size,frames:frames.size,rings:rings.size,pulsing:pulsing.size,pieces:[...pieces.keys()],failed:[...failed],material:!!material};},
 };
}
