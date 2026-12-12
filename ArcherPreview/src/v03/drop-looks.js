// What a ground drop looks like in 0.3 (2026-11-30, user: "drop the real model where one exists;
// leather from its picture; cut what looks odd"). Before this a sword dropped as a goblin club and
// every material as a satchel (town-treasure.js modelFor).
//
// kind(drop) reads the drop's first reward:
//  - a sword or shield of the town catalog: its real shape (equipment.js piece: the same geometry and
//    finish as when worn, an owned copy), lying flat;
//  - potions and other quick supplies, the moon herb, or anything outside the catalog: null, the
//    drop view's own prop model (the potion vial, as before 2026-11-30);
//  - everything else (materials, armour): the item's picture from the icon atlas (the bag's
//    pictures), cut out and turned to the camera about the vertical axis.
// Every drop is outlined in its grade colour along its own silhouette and floats, bobbing, above
// the ground (2026-11-30, user, second pass: "the border on the item itself, not a tile or a ring
// on the ground; models lie flat and are hard to see, let them float"). The picture's outline is
// drawn by its own shader from the picture's alpha (no extra mesh); a piece's outline is its ink
// hull in the grade colour (character-outlines.js outlineTint); a prop model's outline is the drop
// view's tinted village ink, as chest drops already had.
//
// Cost: one picture material and the 1024×768 atlas (about 4 MB with mipmaps, uncompressed: the
// bag's own picture file), one small quad per item kind, one owned piece per gear kind in use. A
// picture drop is one mesh, a piece two (piece and ink). The picture material compiles in prepare(),
// with the chest effects, before any drop shows. A drop floats on one transform node.
// Lifetime: the drop view's map visit. clear() disposes everything here; a piece that arrives
// after clear() is disposed at once.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Quaternion,Vector2,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {TOWN_ITEMS,itemTier,itemPicture} from './town-items.js';
import {lootRarity} from '../loot-rarity.js';
import {pieceAxes} from './forge-bench.js';
import {outlineMaterial} from '../character-outlines.js';
import {configureCharacterExteriorStencil} from '../character-ink-stencil.js';
import {createBossPreparation} from '../boss-preparation.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';

// A piece's grade outline is drawn outside its silhouette only (2026-12-02, user: "only the edge in the grade
// colour; the inside is painted thick too and the item looks odd"). The worn piece's hull showed through the
// piece wherever the piece did not cover it (holes, the thin plate seen edge-on or from behind). The drop's
// own piece material writes this stencil bit, the hull is the exterior-only ink that skips it (the pets' bit,
// character-outlines.js), and the hull draws after the piece (a hair below full visibility: the blended pass).
const DROP_STENCIL_BIT=8,DROP_INK_VISIBILITY=.999;

// The picture's URL comes from a module loaded on first use (drop-atlas.js): not a startup request.
const atlasUrl=()=>import('./drop-atlas.js').then(module=>module.DROP_ATLAS_URL);
// The atlas (scripts/build-town-item-icons.py): 8 × 6 cells of 128 px, in the catalog's order.
export const DROP_ATLAS=Object.freeze({columns:8,rows:6,cell:128,inset:2});
const ORDER=Object.keys(TOWN_ITEMS);
// Sizes in metres: a picture's side and its foot above the floating node, the longest side of a piece.
export const DROP_SIZE=Object.freeze({card:.62,lift:0,sword:.86,shield:.56});
// The float: height of the node above the drop's ground point, bob amplitude and rate, the turn of a
// model (radians a second), and the rise from the ground after landing (seconds).
// A picture floats lower: its foot is the node, the model's middle is.
export const DROP_FLOAT=Object.freeze({height:.42,card:.2,bob:.07,rate:2.2,spin:.9,rise:.35});
// The picture's outline: atlas pixels out from the picture's edge, and the alpha that counts as inside.
export const DROP_OUTLINE=Object.freeze({pixels:10,cut:.45,piecePixels:2.6});
const MODEL_KEEPS=new Set(['moon-herb']);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
export function dropTier(drop){const id=dropItem(drop);return id&&TOWN_ITEMS[id]?itemTier(id):1;}
export function tierColor(tier){return rgb(lootRarity(tier).color);}

export function dropItem(drop){for(const id in drop?.rewards??{})return id;return null;}
export function atlasCell(id){
 const i=ORDER.indexOf(itemPicture(id));if(i<0)return null;
 const {columns,rows,cell,inset}=DROP_ATLAS,w=columns*cell,h=rows*cell,col=i%columns,row=Math.floor(i/columns);
 // Babylon textures are read with invertY: v=1 is the image's top row.
 return {u0:(col*cell+inset)/w,u1:((col+1)*cell-inset)/w,v0:1-((row+1)*cell-inset)/h,v1:1-(row*cell+inset)/h};
}

// The picture: inside its alpha it is the picture; within DROP_OUTLINE.pixels outside it, the
// grade colour (36 samples on three rings; the atlas outside the item's own cell counts as empty);
// beyond, discarded. The quad reaches past the cell by the outline (2026-11-30, user: in the cave the
// border was cut off; those pictures fill their cell, so the ring had no room inside it).
// 10 px read as a clear border in the game (5 px was a hairline; checked on the public build 2026-11-30).
const CARD_VERTEX=`precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec4 color;attribute vec4 cell;
uniform mat4 world;uniform mat4 viewProjection;
varying vec2 vUV;varying vec4 vCell;varying vec3 vTint;
void main(){vUV=uv;vCell=cell;vTint=color.rgb;gl_Position=viewProjection*world*vec4(position,1.0);}`;
const CARD_FRAGMENT=`precision highp float;
uniform sampler2D atlas;uniform vec2 reach;uniform float cut;
varying vec2 vUV;varying vec4 vCell;varying vec3 vTint;
float inCell(vec2 p){return step(vCell.x,p.x)*step(vCell.y,p.y)*step(p.x,vCell.z)*step(p.y,vCell.w);}
float near(vec2 o){vec2 p=vUV+o;return texture2D(atlas,p).a*inCell(p);}
void main(){
 vec4 c=texture2D(atlas,vUV);c.a*=inCell(vUV);
 if(c.a>=cut){gl_FragColor=vec4(c.rgb,1.0);return;}
 float edge=0.0;
 for(int i=0;i<12;i++){float a=float(i)*0.523599;vec2 d=vec2(cos(a),sin(a))*reach;edge=max(edge,max(near(d),max(near(d*0.66),near(d*0.33))));}
 if(edge<cut)discard;
 gl_FragColor=vec4(vTint,1.0);
}`;

// gear(id): a promise of an owned piece (equipment.js piece) for a sword or shield id, or null.
export function createDropLooks(scene,{gear=null}={}){
 let material=null,texture=null,generation=0;
 const quads=new Map(),pieces=new Map(),failed=new Set(),floating=new Map(),tints=new Map();
 function kind(drop){
  const id=dropItem(drop),item=TOWN_ITEMS[id];
  if(!item||item.quick||MODEL_KEEPS.has(id))return null;
  if((item.slot==='sword'||item.slot==='shield')&&!item.chain&&gear&&!failed.has(id))return 'gear';
  return 'card';
 }
 function cardMaterial(){
  if(material)return material;
  const made=texture=new Texture(null,scene,{noMipmap:false,samplingMode:Texture.TRILINEAR_SAMPLINGMODE});
  atlasUrl().then(url=>{if(texture===made&&!scene.isDisposed)made.updateURL(url);},()=>{});
  texture.hasAlpha=true;texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;
  material=new ShaderMaterial('v03-drop-card',scene,{vertexSource:CARD_VERTEX,fragmentSource:CARD_FRAGMENT},
   {attributes:['position','uv','color','cell'],uniforms:['world','viewProjection','reach','cut'],samplers:['atlas']});
  material.setTexture('atlas',texture);material.backFaceCulling=false;
  const {columns,rows,cell}=DROP_ATLAS;
  material.setVector2('reach',new Vector2(DROP_OUTLINE.pixels/(columns*cell),DROP_OUTLINE.pixels/(rows*cell)));
  material.setFloat('cut',DROP_OUTLINE.cut);
  return material;
 }
 const tint=tier=>{let c=tints.get(tier);if(!c){c=Color3.FromArray(tierColor(tier));tints.set(tier,c);}return c;};
 // One quad per item kind (its cell's UVs, its grade's colour); every picture of that kind shares it.
 function quad(id){
  let source=quads.get(id);if(source)return source;
  const uv=atlasCell(id),s=DROP_SIZE.card,lift=DROP_SIZE.lift,c=tierColor(itemTier(id)),data=new VertexData();
  // Room for the outline all round: its width plus a pixel, in atlas UVs and in metres.
  const {columns,rows,cell}=DROP_ATLAS,mu=(DROP_OUTLINE.pixels+1)/(columns*cell),mv=(DROP_OUTLINE.pixels+1)/(rows*cell);
  const mx=s*mu/(uv.u1-uv.u0),my=s*mv/(uv.v1-uv.v0),x0=-s/2-mx,x1=s/2+mx,y0=lift-my,y1=lift+s+my;
  data.positions=[x0,y0,0, x1,y0,0, x1,y1,0, x0,y1,0];
  data.indices=[0,1,2,0,2,3];data.normals=[0,0,1,0,0,1,0,0,1,0,0,1];
  data.uvs=[uv.u0-mu,uv.v0-mv,uv.u1+mu,uv.v0-mv,uv.u1+mu,uv.v1+mv,uv.u0-mu,uv.v1+mv];data.colors=[0,1,2,3].flatMap(()=>[...c,1]);
  source=new Mesh('v03-drop-card-source-'+id,scene);data.applyToMesh(source);
  source.setVerticesData('cell',[0,1,2,3].flatMap(()=>[uv.u0,uv.v0,uv.u1,uv.v1]),false,4);
  source.setEnabled(false);source.isPickable=false;
  quads.set(id,source);return source;
 }
 // Rest swords lengthwise and shields on their lower rim. The floating parent only turns around Y.
 function rest(piece,slot){
  if(piece.rest)return piece.rest;
  const positions=piece.geometry.getVerticesData('position')??[],min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<positions.length;i+=3){min.minimizeInPlaceFromFloats(positions[i],positions[i+1],positions[i+2]);max.maximizeInPlaceFromFloats(positions[i],positions[i+1],positions[i+2]);}
  const axes=pieceAxes(min,max,positions),scale=(DROP_SIZE[slot]??DROP_SIZE.sword)/(piece.geometry.moonforestReferenceLength||axes.extent[axes.length]||1);
  const frame=[new Vector3(),new Vector3(),new Vector3()];
  const upright=slot==='shield';
  if(upright){
   frame[axes.length].set(0,1,0);frame[axes.width].set(1,0,0);frame[axes.thin].set(0,0,1);
  }else{
   frame[axes.length].set(1,0,0);frame[axes.width].set(0,0,1);frame[axes.thin].set(0,1,0);
  }
  if(Vector3.Dot(frame[0],Vector3.Cross(frame[1],frame[2]))<0)frame[axes.width].scaleInPlace(-1);
  const rotation=Quaternion.RotationQuaternionFromAxis(frame[0],frame[1],frame[2]),centre=min.add(max).scaleInPlace(.5*scale),turned=centre.rotateByQuaternionToRef(rotation,new Vector3());
  piece.rest={rotation,scale,position:new Vector3(-turned.x,-turned.y+(upright?axes.extent[axes.length]*scale*.5:0),-turned.z)};
  return piece.rest;
 }
 function request(id){
  if(pieces.has(id)||failed.has(id)||!gear)return;
  const ticket=generation,pending={piece:null};pieces.set(id,pending);
  Promise.resolve().then(()=>gear(id)).then(async piece=>{
   if(ticket!==generation||scene.isDisposed){piece?.dispose?.();return;}
   if(!piece?.geometry){pieces.delete(id);failed.add(id);return;}
   // A hidden holder keeps the geometry while no drop shows it (a mesh's dispose frees an unshared geometry).
   const holder=new Mesh('v03-drop-piece-source-'+id,scene);piece.geometry.applyToMesh(holder);holder.setEnabled(false);holder.isPickable=false;
   // The piece's material is its own copy (equipment.js piece): both faces draw, and it marks its pixels for the hull.
   if(piece.material){
    piece.material.backFaceCulling=false;configureCharacterExteriorStencil(piece.material,null,DROP_STENCIL_BIT);
    holder.material=piece.material;if(piece.sideOrientation!=null)holder.sideOrientation=piece.sideOrientation;
    holder.metadata={...piece.metadata};
    // Warm the equipment-palette shader off-screen before exposing the drop so first loot drops
    // never stall mid-combat draw submission (S23 12-12: 62-181 ms per first drop piece).
    const texturesReady=(piece.material.getActiveTextures?.()??[]).every(t=>t?.isReady?.()!==false);
    if(scene.getEngine?.()&&scene.activeCamera&&texturesReady){
     const job=createBossPreparation({label:'drop-piece',scene,timeoutMs:1500,frame:()=>Promise.resolve(),isCurrent:()=>ticket===generation&&!scene.isDisposed});
     const origSleep=job.sleep.bind(job);let firstSleep=true;
     job.sleep=ms=>origSleep(firstSleep?(firstSleep=false,0):ms);
     try{await prepareModelShaders({meshes:[holder]},{preparation:job,includeInstanceVariants:false,keepPrograms:true});}catch{/* optional warmup */}
    }
    if(ticket!==generation||scene.isDisposed){holder.dispose(false,false);piece.dispose?.();return;}
   }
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
    return [mesh];
   }
   const piece=pieces.get(id)?.piece;if(!piece)return [];
   const slot=TOWN_ITEMS[id].slot,place=rest(piece,slot);
   const mesh=new Mesh('v03-drop-piece-'+drop.id,scene);piece.geometry.applyToMesh(mesh);mesh.material=piece.material;
   if(piece.sideOrientation!=null)mesh.sideOrientation=piece.sideOrientation;mesh.metadata={...piece.metadata};
   mesh.rotationQuaternion=place.rotation.clone();mesh.scaling.setAll(place.scale);mesh.position.copyFrom(place.position);mesh.isPickable=false;mesh.parent=root;
   const out=[mesh];
   // The piece's ink hull, in the grade colour and a few pixels wide (not the worn hairline), outside the piece only.
   if(piece.ink){const ink=new Mesh('v03-drop-piece-ink-'+drop.id,scene);piece.geometry.applyToMesh(ink);ink.material=outlineMaterial(scene,'pet');ink.sideOrientation=piece.ink.sideOrientation;ink.visibility=DROP_INK_VISIBILITY;
    ink.metadata={...piece.ink.metadata,characterStyleGroup:'drop',characterStyleOverrideGroup:undefined,outlinePixels:DROP_OUTLINE.piecePixels,outlineTint:tint(dropTier(drop))};ink.isPickable=false;ink.parent=mesh;out.push(ink);}
   return out;
  },
  // Once landed, the drop rises onto a floating node that bobs (and turns, for models; a picture
  // already faces the camera). scale: the root's own, undone here.
  decorate(drop,root){
   const node=new TransformNode('v03-drop-float-'+drop.id,scene);node.parent=root;
   for(const child of root.getChildren())if(child!==node)child.parent=node;
   const unit=1/(Math.abs(root.scaling?.x)||1);node.scaling.setAll(1);
   const picture=kind(drop)==='card';
   floating.set(node,{node,unit,height:picture?DROP_FLOAT.card:DROP_FLOAT.height,phase:(drop.id.length*1.7)%6.28,age:0,spin:!picture});node.onDisposeObservable.addOnce(()=>floating.delete(node));
   return node;
  },
  // The float (a position and a turn per drop, nothing allocated).
  update(dt){
   if(!floating.size)return;const step=Math.max(0,Math.min(.1,dt||0));
   for(const state of floating.values()){
    const node=state.node;state.age+=step;const rise=Math.min(1,state.age/DROP_FLOAT.rise),eased=rise*rise*(3-2*rise);
    node.position.y=state.unit*(state.height*eased+DROP_FLOAT.bob*eased*Math.sin(state.age*DROP_FLOAT.rate+state.phase));
    if(state.spin)node.rotation.y+=step*DROP_FLOAT.spin;
   }
  },
  tier:dropTier,
  shadowSize(drop){
   const id=dropItem(drop),item=TOWN_ITEMS[id],look=kind(drop);
   if(look==='gear'){
    if(item?.slot==='shield')return {rx:.42,rz:.34,spin:true};
    return {rx:.54,rz:.28,spin:true};
   }
   if(look==='card')return {rx:.38,rz:.38,spin:false};
   return {rx:.30,rz:.30,spin:false};
  },
  // Compiles the picture material before a drop needs it (the chest effects' preparation).
  prepare(){
   const probe=quad(ORDER[0]),m=cardMaterial();
   return m.forceCompilationAsync(probe).catch(()=>{});
  },
  clear(){
   generation++;
   for(const pending of pieces.values()){pending.holder?.dispose(false,false);pending.piece?.dispose?.();}pieces.clear();failed.clear();
   for(const source of quads.values())source.dispose();quads.clear();floating.clear();
   material?.dispose(false,false);material=null;texture?.dispose();texture=null;
  },
  inspect(){return {quads:quads.size,floating:floating.size,pieces:[...pieces.entries()].filter(([,p])=>p.piece).map(([k])=>k),failed:[...failed],material:!!material};},
 };
}
