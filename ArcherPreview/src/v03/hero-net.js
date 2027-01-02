// The heroine at the distance of play (0.4, 2026-12-30; the new Rika always, but for ?heronet=0; the older one only with ?heronet=1; ?heronet=2: a third of the error for face and hands, which are whole otherwise).
// She is 90,000 triangles with her ink and her sword, and 8.5 m from the camera a phone shows her 120 points tall: four triangles share one point, and the graphics
// chip works out the joints of every corner twice. While she is that small in the picture the same corners are drawn under a shorter list of triangles, a third of them.
//  - The list is the only thing that changes. Mesh, paint, skeleton, corners, joints, the light on her when she is hit: all of it is what it was. All lists of a shape stand in
//    one buffer; which one is drawn is where the drawing begins (SubMesh.indexStart). Skin and ink change in the same picture, each to a list made for it.
//  - Every list has its error in metres. It is drawn only while that error is less than MOST of one point of the picture (errors, most), whatever the screen, the lens
//    and the distance are; back to the finer one 10 % later. Her face and her hands are whole in all of them (fine: that share of the error).
//  - Whoever is close (closed: a talk, a told scene, first person, a window with her picture) sees her whole, at once and before the camera moves.
//  - Whoever asks the shape for its triangles gets the whole list.
// The lists are worked out beside the game (mesh-simplify-worker.js); nothing waits for them, and until they are there she is whole. after: they are not begun before she has been played for so many seconds
// (plays(dt)), and then one small thing is done in a picture and the next a fifth of a second later: nothing of it falls into the start of the game or its first seconds. On the next map they are there already.
// dispose(): before the model goes (dispose(true): just before).
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {lighterNets} from '../mesh-simplify.js';

export const HERO_NET=Object.freeze({errors:Object.freeze([.002,.003,.006]),most:.25,back:1.1,smallest:1500,after:5,pause:.2,
 // Beside the place of her surface: shade: how much the normals of skin and clothes count against it; line: the same for the ink, which is pushed out along them; ink: its error against that
 // of the skin. hull: the older one (thin pale ink that came with the model, many small plates); shell: the new one (dark ink a point wide, drawn over her skin, smooth shapes).
 // Both sets were chosen by pictures (8.5 m, 540 lines): they change less than moving her by a tenth of a point does. The older one's two hulls were not in those pictures.
 hull:Object.freeze({shade:.1,line:.05,ink:1}),shell:Object.freeze({shade:.3,line:.3,ink:.5}),
 // The face: so far round the point between her eyes.
 face:.105});
const asked=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('heronet');}catch{return null;}};
export const heroNetWanted=()=>/^[12]$/.test(asked()??'');
// The new Rika (rika-new/stage.js) has it always (2026-12-30, real programs, 540 and 1080 lines, walking and in a guard: it changes at most a quarter of the dots that moving her by a tenth of a dot does, from the second list on a tenth), but for ?heronet=0.
export const heroNetOff=()=>asked()==='0';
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
function kept({skeleton},{positions:places,joints,weights},low,metre,eyes){
 if(!skeleton||!joints||!weights)return null;
 const n=places.length/3,keep=new Uint8Array(n),hand=skeleton.bones.map(bone=>/Hand/.test(bone.name)),wide=(HERO_NET.face*metre)**2;
 for(let i=0;i<n;i++){
  let hands=0;for(let k=i*4;k<i*4+4;k++)if(hand[joints[k]])hands+=weights[k];
  if(hands>.5||eyes&&(places[i*3]-eyes[0]*metre)**2+(places[i*3+1]-low-eyes[1]*metre)**2+(places[i*3+2]-eyes[2]*metre)**2<wide)keep[i]=1;
 }
 return keep;
}

// root: the node she stands on; meshes: all that is drawn of her; height: her size in metres; key: names the model; closed(): somebody looks at her from near;
// eyes: the point between her eyes as she was made, in metres over her soles, or a function that finds it, for a face that is part of a large skin (the older one's is a small mesh of its own, always whole);
// fine: face and hands, 0: whole, or that share of the error; care: HERO_NET.hull or .shell.
// after: so many seconds of play (plays(dt)) before anything is read of her; 0: at once, all of it.
// steady(mesh): the corners of this one may be written anew and still it keeps its shape (a chin that goes down with the mouth, by millimetres, beside a face that is whole). Else a mesh whose corners are written is whole.
export function createHeroNet({scene,root,meshes,height,key=null,closed=()=>false,eyes=null,fine=asked()==='2'?1/3:0,care=HERO_NET.hull,steady=()=>false,after=0,errors=HERO_NET.errors,inkErrors=null,pause=HERO_NET.pause}){
 const engine=scene.getEngine(),sets=[];let level=0,gone=false,held=null,played=0,turn=null;
 // The next small thing: when she has been played long enough, and some pictures after the one before it.
 const next=()=>after>0&&!gone?new Promise(done=>{turn=done;}):null;
 function plays(dt){if(!turn||!(dt>0))return;played+=dt;if(played<after)return;played=after-pause;const go=turn;turn=null;go();}
 // How many points of the picture a metre of her is; half a metre of her may be nearer than her middle.
 function points(){
  const camera=scene.activeCamera;if(!camera)return Infinity;const a=camera.globalPosition,b=root.getAbsolutePosition(),x=a.x-b.x,y=a.y-b.y-height*.5,z=a.z-b.z;
  return engine.getRenderHeight()/(2*Math.tan(camera.fov*.5)*Math.max(.1,Math.sqrt(x*x+y*y+z*z)-.4));
 }
 function wants(){
  if(held!==null)return held;if(closed())return 0;const metre=points(),curErr=level>0?errors[level-1]:0;let to=0,best=0;
  for(let i=0;i<errors.length;i++){const e=errors[i];if(e>best&&metre*e<HERO_NET.most*(curErr>=e?HERO_NET.back:1)){best=e;to=i+1;}}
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
   // (a part that is not the whole of its mesh any more is asked for bounds of its own, and what is see-through is sorted by them: it has none, so it gets the mesh's; without them the game stopped, 2026-12-30)
   part.indexStart=starts[to];part.indexCount=counts[to];part.setBoundingInfo(mesh.getBoundingInfo());
  }}
 }
 function look(){if(sets.length!==0)put(wants());}
 const observer=scene.onBeforeRenderObservable.add(look);
 const drawnWhole=geometry=>{const all=geometry.getTotalIndices();return geometry.meshes.every(mesh=>mesh.subMeshes?.length===1&&mesh.subMeshes[0].indexStart===0&&mesh.subMeshes[0].indexCount===all);};
 // All lists of a shape in one buffer, the whole one first. skin, ink: the lists of either, from fine to coarse; one of them may be missing.
 function join(geometry,source,skin,ink){
  const full=geometry.getIndices(),total=geometry.getTotalVertices(),ours=new Map([[0,full.length]]),parts=[];let n=full.length;
  if(!drawnWhole(geometry))return;
  // A list that saves nothing: the next finer one stands in for it.
  const laid=lists=>{const starts=[0],counts=[full.length];for(const list of lists){if(list){parts.push([list,n]);ours.set(n,list.length);starts.push(n);counts.push(list.length);n+=list.length;}else{starts.push(starts.at(-1));counts.push(counts.at(-1));}}return {starts,counts};};
  const one=laid(skin??ink),other=skin&&ink?laid(ink):one;if(!parts.length)return;
  const all=new (total<=65535?Uint16Array:Uint32Array)(n);all.set(full);for(const [list,at] of parts)all.set(list,at);
  geometry.setIndices(all,total,false,true);geometry._disposeVertexArrayObjects?.();
  geometry.getIndices=(shared,force)=>force||shared&&geometry.meshes.length!==1?full.slice():full;geometry.getTotalIndices=()=>full.length;
  for(const m of geometry.meshes)if(isRuntimeOutline(m))(m.metadata??={}).heroNetInk={starts:other.starts,counts:other.counts,all};
  sets.push({geometry,source,skin:one,ink:other,ours,full});
 }
 function whole(){put(0);for(const {geometry,full} of sets.splice(0)){for(const m of geometry.meshes)if(m.metadata?.heroNetInk)delete m.metadata.heroNetInk;delete geometry.getIndices;delete geometry.getTotalIndices;if(geometry.isDisposed()||!geometry.meshes.length)continue;geometry.setIndices(full,geometry.getTotalVertices(),false,true);geometry._disposeVertexArrayObjects?.();}}
 async function make(){
  const shapes=new Map();let low=Infinity,high=-Infinity;const usable=mesh=>mesh.geometry&&!mesh.isDisposed()&&mesh.subMeshes?.length===1&&!mesh.isUnIndexed&&(!mesh.getVertexBuffer(VertexBuffer.PositionKind)?.isUpdatable()||steady(mesh));
  for(const mesh of meshes){if(!usable(mesh)||mesh.getTotalIndices()/3<HERO_NET.smallest)continue;const first=shapes.get(mesh.geometry);if(!first||isInk(first)&&!isInk(mesh))shapes.set(mesh.geometry,mesh);}
  const jobs=[];for(const [geometry,mesh] of shapes){
   // A hull of the model is ink and nothing else; the ink over a skin (character-outlines.js) is drawn from the skin's own corners, under lists of its own.
   const hull=geometry.meshes.every(isInk),shell=!hull&&geometry.meshes.some(isRuntimeOutline),name=key&&[key,jobs.length,mesh.getTotalIndices(),hull,shell,fine,errors.join(','),inkErrors?inkErrors.join(','):'',...Object.values(care)].join('#');jobs.push({geometry,mesh,hull,shell,name,lists:known.get(name)});
  }
  const use=({geometry,mesh,hull,shell,lists})=>{if(!geometry.isDisposed()&&geometry.meshes.length)join(geometry,mesh,hull?null:lists.slice(0,errors.length),hull||shell?lists.slice(-errors.length):null);};
  if(jobs.every(job=>job.lists)){jobs.forEach(use);return;}
  // How tall she is in her own measure, and where her eyes are in it.
  await next();if(gone)return;const hasSkin=jobs.some(job=>job.mesh.skeleton);for(const mesh of meshes)if(usable(mesh)&&mesh.skeleton&&!isInk(mesh)){const p=mesh.getVerticesData(VertexBuffer.PositionKind);for(let i=1;i<p.length;i+=3){if(p[i]<low)low=p[i];if(p[i]>high)high=p[i];}}
  const body=hasSkin?(high-low)/height:1;if(hasSkin&&!(body>0))return;const eye=typeof eyes==='function'?eyes():eyes;
  // (while somebody draws only a part of a shape, her skirt by itself in a roll, it waits)
  for(const job of jobs)if(job.lists||await work(job,low,body,eye)){let n=0;do await next();while(!gone&&!drawnWhole(job.geometry)&&++n<600);if(gone)return;use(job);}
 }
 // One kind of numbers is read in a picture; the lists are made in the worker. → false: she or this shape has gone meanwhile.
 async function work(job,low,body,eye){
  const {geometry,mesh,hull,shell,name}=job,shape={},there=()=>!gone&&!geometry.isDisposed();
  // Things in her hand are made in a size of their own.
  const metre=mesh.skeleton?body:1/Math.cbrt(Math.abs(mesh.computeWorldMatrix(true).determinant()));
  for(const [part,kind] of [['positions',VertexBuffer.PositionKind],['normals',VertexBuffer.NormalKind],['uvs',VertexBuffer.UVKind],['joints',VertexBuffer.MatricesIndicesKind],['weights',VertexBuffer.MatricesWeightsKind]]){await next();if(!there())return false;const data=mesh.getVerticesData(kind);shape[part]=data?new Float32Array(data):null;}
  await next();if(!there())return false;shape.indices=new Uint32Array(mesh.getIndices());shape.keep=hull?null:kept(mesh,shape,low,metre,eye);
  job.lists=await lighterNets(shape,[...hull?[]:errors.map(error=>({error:error*metre,shade:care.shade,fine})),...hull||shell?errors.map((error,idx)=>({error:(inkErrors?inkErrors[idx]:error*care.ink)*metre,shade:care.line,ink:true})):[]]);if(name)known.set(name,job.lists);return there();
 }
 const settled=make().catch(error=>console.warn('[MoonForest 0.4] hero net',error));
 const net={settled,look,show:put,plays,get level(){return level;},get points(){return points();},
  // One list wherever she stands, 0 the whole one (to look at them from near); null: by herself.
  hold(which=null){held=which;},
  inspect:()=>({level,shapes:sets.map(({source,skin,ink})=>({name:source.name,triangles:skin.counts.map(n=>n/3),ink:ink===skin?null:ink.counts.map(n=>n/3)}))}),
  // last: the model goes, too, and nobody draws it any more.
  dispose(last=false){if(gone)return;gone=true;turn?.();turn=null;scene.onBeforeRenderObservable.remove(observer);scene[NETS].delete(net);if(last)sets.length=0;else whole();}};
 (scene[NETS]??=new Set()).add(net);return net;
}
