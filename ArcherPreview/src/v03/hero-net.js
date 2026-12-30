// The heroine at the distance of play (0.4, 2026-12-30; a trial: ?heronet=1, and ?heronet=2 with a third of the error for her face and her hands, which are whole otherwise).
// She is 90,000 triangles with her ink and her sword, and 8.5 m from the camera a phone shows her 120 points tall: four triangles share one point, and the graphics
// chip works out the joints of every corner twice. While she is that small in the picture the same corners are drawn under a shorter list of triangles, a third of them.
//  - The list is the only thing that changes. Mesh, paint, skeleton, corners, joints, the light on her when she is hit: all of it is what it was. All lists of a shape stand in
//    one buffer; which one is drawn is where the drawing begins (SubMesh.indexStart). Skin and ink change in the same picture, each to a list made for it.
//  - Every list has its error in metres. It is drawn only while that error is less than MOST of one point of the picture (errors, most), whatever the screen, the lens
//    and the distance are; back to the finer one 10 % later. Her face and her hands are whole in all of them (fine: that share of the error).
//  - Whoever is close (closed: a talk, a told scene, first person, a window with her picture) sees her whole, at once and before the camera moves.
//  - Whoever asks the shape for its triangles gets the whole list.
// The lists are worked out beside the game (mesh-simplify-worker.js); nothing waits for them, and until they are there she is whole. dispose(): before the model goes (dispose(true): just before).
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {lighterNets} from '../mesh-simplify.js';

export const HERO_NET=Object.freeze({errors:Object.freeze([.002,.003,.006]),most:.25,back:1.1,smallest:1500,
 // Beside the place of her surface: shade: how much the normals of skin and clothes count against it; line: the same for the ink, which is pushed out along them; ink: its error against that
 // of the skin. hull: the older one (thin pale ink that came with the model, many small plates); shell: the new one (dark ink a point wide, drawn over her skin, smooth shapes).
 // Both sets were chosen by pictures (8.5 m, 540 lines): they change less than moving her by a tenth of a point does. The older one's two hulls were not in those pictures.
 hull:Object.freeze({shade:.1,line:.05,ink:1}),shell:Object.freeze({shade:.3,line:.3,ink:.5}),
 // The face: so far round the point between her eyes.
 face:.105});
const asked=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('heronet');}catch{return null;}};
export const heroNetWanted=()=>/^[12]$/.test(asked()??'');
const NETS=Symbol('the lists of who stands in this scene');
// Pictures of her that are not drawn with the scene (the character window): whole while they are drawn.
export function wholeHero(scene,draw){
 const nets=scene[NETS];if(!nets?.size)return draw();for(const net of nets)net.show(0);
 try{return draw();}finally{for(const net of nets)net.look();}
}
const isInk=mesh=>isRuntimeOutline(mesh)||/outline/i.test(mesh.name+(mesh.material?.name??''));
// The lists already worked out in this session, by the model and the shape.
const known=new Map();

// Which corners belong to her hands (those that hang on one) and to her face. low: where her soles are, metre: how long a metre is in her shape.
function kept(mesh,low,metre,eyes){
 const {skeleton}=mesh,joints=mesh.getVerticesData(VertexBuffer.MatricesIndicesKind),weights=mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);if(!skeleton||!joints||!weights)return null;
 const places=mesh.getVerticesData(VertexBuffer.PositionKind),n=places.length/3,keep=new Uint8Array(n),hand=skeleton.bones.map(bone=>/Hand/.test(bone.name)),wide=(HERO_NET.face*metre)**2;
 for(let i=0;i<n;i++){
  let hands=0;for(let k=i*4;k<i*4+4;k++)if(hand[joints[k]])hands+=weights[k];
  if(hands>.5||eyes&&(places[i*3]-eyes[0]*metre)**2+(places[i*3+1]-low-eyes[1]*metre)**2+(places[i*3+2]-eyes[2]*metre)**2<wide)keep[i]=1;
 }
 return keep;
}

// root: the node she stands on; meshes: all that is drawn of her; height: her size in metres; key: names the model; closed(): somebody looks at her from near;
// eyes: the point between her eyes as she was made, in metres over her soles, for a face that is part of a large skin (the older one's is a small mesh of its own, always whole);
// fine: face and hands, 0: whole, or that share of the error; care: HERO_NET.hull or .shell.
// steady(mesh): the corners of this one may be written anew and still it keeps its shape (a chin that goes down with the mouth, by millimetres, beside a face that is whole). Else a mesh whose corners are written is whole.
export function createHeroNet({scene,root,meshes,height,key=null,closed=()=>false,eyes=null,fine=asked()==='2'?1/3:0,care=HERO_NET.hull,steady=()=>false}){
 const engine=scene.getEngine(),sets=[],errors=HERO_NET.errors;let level=0,gone=false,held=null;
 // How many points of the picture a metre of her is; half a metre of her may be nearer than her middle.
 function points(){
  const camera=scene.activeCamera;if(!camera)return Infinity;const a=camera.globalPosition,b=root.getAbsolutePosition(),x=a.x-b.x,y=a.y-b.y-height*.5,z=a.z-b.z;
  return engine.getRenderHeight()/(2*Math.tan(camera.fov*.5)*Math.max(.1,Math.sqrt(x*x+y*y+z*z)-.4));
 }
 function wants(){
  if(held!==null)return held;if(closed())return 0;const metre=points();let to=0;
  for(let i=0;i<errors.length;i++)if(metre*errors[i]<HERO_NET.most*(level>i?HERO_NET.back:1))to=i+1;
  return to;
 }
 // Every mesh that wears one of these shapes, also one that came to it since the last picture (another sword and back, the glow round her). Somebody else in her shape (a skeleton
 // of his own) is whole: how near he is, is not asked here. A range that is none of ours stays.
 const hers=(mesh,source)=>mesh===source||(source.skeleton?mesh.skeleton===source.skeleton:mesh.parent===source||mesh.parent===source.parent);
 function put(now){
  level=now;
  for(let s=0;s<sets.length;s++){const {geometry,source,skin,ink,ours}=sets[s],all=geometry.meshes;for(let m=0;m<all.length;m++){
   const mesh=all[m],parts=mesh.subMeshes;if(!parts||parts.length!==1)continue;const part=parts[0],{starts,counts}=isRuntimeOutline(mesh)?ink:skin,to=now!==0&&hers(mesh,source)?now:0;
   if(part.indexStart===starts[to]&&part.indexCount===counts[to]||ours.get(part.indexStart)!==part.indexCount)continue;
   part.indexStart=starts[to];part.indexCount=counts[to];
  }}
 }
 function look(){if(sets.length!==0)put(wants());}
 const observer=scene.onBeforeRenderObservable.add(look);
 // All lists of a shape in one buffer, the whole one first. skin, ink: the lists of either, from fine to coarse; one of them may be missing.
 function join(geometry,source,skin,ink){
  const full=geometry.getIndices(),total=geometry.getTotalVertices(),ours=new Map([[0,full.length]]),parts=[];let n=full.length;
  for(const mesh of geometry.meshes)if(mesh.subMeshes?.length!==1||mesh.subMeshes[0].indexStart!==0||mesh.subMeshes[0].indexCount!==full.length)return;
  // A list that saves nothing: the next finer one stands in for it.
  const laid=lists=>{const starts=[0],counts=[full.length];for(const list of lists){if(list){parts.push([list,n]);ours.set(n,list.length);starts.push(n);counts.push(list.length);n+=list.length;}else{starts.push(starts.at(-1));counts.push(counts.at(-1));}}return {starts,counts};};
  const one=laid(skin??ink),other=skin&&ink?laid(ink):one;if(!parts.length)return;
  const all=new (total<=65535?Uint16Array:Uint32Array)(n);all.set(full);for(const [list,at] of parts)all.set(list,at);
  geometry.setIndices(all,total,false,true);geometry._disposeVertexArrayObjects?.();
  geometry.getIndices=(shared,force)=>force||shared&&geometry.meshes.length!==1?full.slice():full;geometry.getTotalIndices=()=>full.length;
  sets.push({geometry,source,skin:one,ink:other,ours,full});
 }
 function whole(){put(0);for(const {geometry,full} of sets.splice(0)){delete geometry.getIndices;delete geometry.getTotalIndices;if(geometry.isDisposed()||!geometry.meshes.length)continue;geometry.setIndices(full,geometry.getTotalVertices(),false,true);geometry._disposeVertexArrayObjects?.();}}
 async function make(){
  const shapes=new Map();let low=Infinity,high=-Infinity;
  for(const mesh of meshes){
   if(!mesh.geometry||mesh.isDisposed()||mesh.subMeshes?.length!==1||mesh.isUnIndexed||mesh.getVertexBuffer(VertexBuffer.PositionKind)?.isUpdatable()&&!steady(mesh))continue;
   if(mesh.skeleton&&!isInk(mesh)){const p=mesh.getVerticesData(VertexBuffer.PositionKind);for(let i=1;i<p.length;i+=3){if(p[i]<low)low=p[i];if(p[i]>high)high=p[i];}}
   if(mesh.getTotalIndices()/3<HERO_NET.smallest)continue;const first=shapes.get(mesh.geometry);if(!first||isInk(first)&&!isInk(mesh))shapes.set(mesh.geometry,mesh);
  }
  const body=(high-low)/height;if(!(body>0))return;
  // All that has to be read of her is read now, while the map is still being made; the lists come one after the other later.
  const jobs=[];for(const [geometry,mesh] of shapes){
   // A hull of the model is ink and nothing else; the ink over a skin (character-outlines.js) is drawn from the skin's own corners, under lists of its own.
   const hull=geometry.meshes.every(isInk),shell=!hull&&geometry.meshes.some(isRuntimeOutline),indices=mesh.getIndices(),name=key&&[key,jobs.length,indices.length,hull,shell,fine,...Object.values(care)].join('#'),job={geometry,mesh,hull,shell,name,lists:known.get(name),shape:null,wants:null};jobs.push(job);if(job.lists)continue;
   // Things in her hand are made in a size of their own.
   const metre=mesh.skeleton?body:1/Math.cbrt(Math.abs(mesh.computeWorldMatrix(true).determinant())),read=kind=>{const data=mesh.getVerticesData(kind);return data?data instanceof Float32Array?data.slice():Float32Array.from(data):null;};
   job.shape={positions:read(VertexBuffer.PositionKind),normals:read(VertexBuffer.NormalKind),uvs:read(VertexBuffer.UVKind),joints:read(VertexBuffer.MatricesIndicesKind),weights:read(VertexBuffer.MatricesWeightsKind),indices:new Uint32Array(indices),keep:hull?null:kept(mesh,low,metre,eyes)};
   job.wants=[...hull?[]:errors.map(error=>({error:error*metre,shade:care.shade,fine})),...hull||shell?errors.map(error=>({error:error*metre*care.ink,shade:care.line,ink:true})):[]];
  }
  for(const {geometry,mesh,hull,shell,name,lists:had,shape,wants} of jobs){
   const lists=had??await lighterNets(shape,wants);if(name)known.set(name,lists);if(gone)return;
   if(!geometry.isDisposed()&&geometry.meshes.length)join(geometry,mesh,hull?null:lists.slice(0,errors.length),hull||shell?lists.slice(-errors.length):null);
  }
 }
 const settled=make().catch(error=>console.warn('[MoonForest 0.4] hero net',error));
 const net={settled,look,show:put,get level(){return level;},get points(){return points();},
  // One list wherever she stands, 0 the whole one (to look at them from near); null: by herself.
  hold(which=null){held=which;},
  inspect:()=>({level,shapes:sets.map(({source,skin,ink})=>({name:source.name,triangles:skin.counts.map(n=>n/3),ink:ink===skin?null:ink.counts.map(n=>n/3)}))}),
  // last: the model goes, too, and nobody draws it any more.
  dispose(last=false){if(gone)return;gone=true;scene.onBeforeRenderObservable.remove(observer);scene[NETS].delete(net);if(last)sets.length=0;else whole();}};
 (scene[NETS]??=new Set()).add(net);return net;
}
