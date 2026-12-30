// What a story body (cast-direct.js) costs to draw where nobody can tell the difference (0.4, 2026-12-23).
// Each of the two of chapter 2 is some 40,000 to 50,000 triangles, drawn three times: the body, its ink hull, its shadow;
// the villagers at the far end of the village are 14,000 to 19,000 each.
// Nothing here depends on the model files: the copies are made from whatever was loaded.
//  - Out of the camera's sight a body and its hull are not drawn. (The skin's own bounds are those of the bind pose, so the
//    models were marked "always draw"; a sphere round the whole figure, wide enough for a fall or a leap, decides now.)
//  - Phones and PCs without a GPU: the shadow pass takes a copy with an error of SHADOW metres, a sixth of one texel of
//    their shadow map (56 m over 1024), and from FAR metres on body and hull take a copy whose surface, paint and
//    normals slide by PAINT metres at most: under half a pixel there on a phone's picture (780 lines). From DISTANT metres on
//    the same with COARSE: the villagers at the other end of the village are 30 pixels tall.
// The copies are index lists over the model's own vertex buffers. ?castlod=0 turns them off.
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {followInteriorInk,interiorInkOn} from '../character-interior-ink.js';
import {isRuntimeOutline} from '../character-outlines.js';
import {fewerTriangles,lighterMesh} from '../mesh-simplify.js';

export const CAST_LIGHTER=Object.freeze({far:7,paint:.003,distant:26,coarse:.012,shadow:.010,smallest:6000,middle:.52,reach:1.45});
const wanted=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('castlod')!=='0';}catch{return true;}};
// Where a finer copy is a loss: touch screens and PCs whose shadow map is the small one (world.js lowShadow).
export const castLighterFor=world=>!!world?.gameplayV03&&!!(world.touchDevice||world.lighting?.lowShadow)&&wanted();

// The whole figure as one sphere round its middle. root: the node it stands on; height: its size in metres.
export function cullBody(meshes,root,height){
 let x=0,y=0,z=0,r=0;
 const seen=function(planes){
  root.computeWorldMatrix();const at=root.getAbsolutePosition();x=at.x;y=at.y+height*CAST_LIGHTER.middle;z=at.z;r=height*CAST_LIGHTER.reach;
  for(let i=0;i<planes.length;i++){const plane=planes[i],n=plane.normal;if(n._x*x+n._y*y+n._z*z+plane.d<-r)return false;}
  return true;
 };
 // One answer for all of its meshes (active-mesh-board.js asks it once a round).
 seen.round={at:-1,seen:true};
 for(const mesh of meshes)if(mesh.getTotalVertices?.()){mesh.alwaysSelectAsActiveMesh=false;mesh.isInFrustum=seen;}
}
// The figure's size in metres, from its meshes as they stand in the model's own pose.
export function figureHeight(root,meshes){
 root?.computeWorldMatrix(true);let low=Infinity,high=-Infinity;
 for(const mesh of meshes){mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;low=Math.min(low,box.minimumWorld.y);high=Math.max(high,box.maximumWorld.y);}
 return high>low?high-low:0;
}
// The lists already worked out in this session, by the model's address (a model of the cast is loaded anew on every map).
const known=new Map();
// record: what cast-direct.js add() gave, or a villager's (npc-world.js); height: the figure's size in metres; key: names the
// model; cull: whether its culling is ours. Nothing waits for the copies: they take their places when they are there
// (settled, for tests). dispose(): before the model itself goes.
// drawn: false makes the shadow's copy only (the hero, who is always near).
export function lightenCast(world,record,height,{key=null,cull=true,drawn:pictured=true}={}){
 const model=record.encounter.asset,made=[],inked=[],levels=[],shades=[];let gone=false,entire=false;
 // The interior lines are found in a pass of its own from the model itself: a copy in the picture would not lie on it. While
 // that switch is on (it is off unless the player turns it on) such a model stays whole at every distance.
 const whole=on=>{for(const [drawn,level,from] of inked){level.distanceOrScreenCoverage=on?1e9:from;drawn._sortLODLevels();}},unfollow=followInteriorInk(whole);
 if(cull)cullBody(model.meshes,record.encounter.actor,height);
 async function copies(){
  const bodies=model.meshes.filter(mesh=>mesh.getTotalVertices?.()&&mesh.geometry&&mesh.subMeshes?.length===1&&!mesh.morphTargetManager&&!isRuntimeOutline(mesh)),places=new Map();
  // Some rigs are bound in centimetres: the size of their unit is read from the model's own height.
  let low=Infinity,high=-Infinity;for(const mesh of bodies){const p=mesh.getVerticesData(VertexBuffer.PositionKind);places.set(mesh,p);for(let i=1;i<p.length;i+=3){if(p[i]<low)low=p[i];if(p[i]>high)high=p[i];}}
  const metre=(high-low)/height;if(!(metre>0))return;
  // A face on a sheet of its own (…-face), and a head sewn to its shoulders (the coachman's, Milona's), is a hole in the body round it: the edge of that hole stays, or it would open in the lighter copies.
  const rim=bodies.some(mesh=>/-face|^(chief|valtan|driver|innkeeper|herbalist|elder|chief-son|rika)-head/.test(mesh.material?.name??''));
  for(const [index,mesh] of bodies.entries()){
   const triangles=mesh.getTotalIndices()/3;if(triangles<CAST_LIGHTER.smallest)continue;
   const name=key&&`${key}#${index}#${triangles}`;let lists=known.get(name);
   if(!lists){lists=await fewerTriangles(places.get(mesh),mesh.getVerticesData(VertexBuffer.NormalKind),mesh.getVerticesData(VertexBuffer.UVKind),mesh.getIndices(),[{error:CAST_LIGHTER.paint*metre,painted:true,rim},{error:CAST_LIGHTER.coarse*metre,painted:true,rim},{error:CAST_LIGHTER.shadow*metre}]);if(name)known.set(name,lists);}
   if(gone||mesh.isDisposed())return;
   const [far,distant,shadow]=lists;
   // A head of its own (Elena, Joachim, Jeffrey, the coachman; the Fallen Saint is one piece with hers) stays whole until it is a few pixels tall: seven metres is where the player stands behind them, and a
   // told scene looks at a face from there through a long lens (user 2026-12-23: with a fifth of its triangles it was not her face any more).
   const face=/^((elena|joachim|youth|driver|rika)-head|fallen-elena)/.test(mesh.material?.name??'');
   for(const [list,from,word] of pictured?[[face?null:far,CAST_LIGHTER.far,'far'],[distant,CAST_LIGHTER.distant,'distant']]:[])if(list)for(const drawn of [mesh,...mesh.getChildMeshes(true).filter(isRuntimeOutline)]){
    const copy=lighterMesh(drawn,drawn.name+' / '+word,list);if(!copy)continue;drawn.addLODLevel(entire?1e9:from,copy);made.push(copy);levels.push([drawn,drawn.getLODLevels().find(level=>level.mesh===copy),from]);if(mesh.metadata?.npcLook?.interior)inked.push([drawn,drawn.getLODLevels().find(level=>level.mesh===copy),from]);}
   if(inked.length&&interiorInkOn())whole(true);
   const copy=shadow&&lighterMesh(mesh,mesh.name+' / shadow',shadow);if(copy){copy._masterMesh=mesh;(mesh.metadata??={}).shadowStandIn=entire?null:copy;made.push(copy);shades.push([mesh,copy]);}
  }
 }
 const settled=castLighterFor(world)?copies().catch(error=>console.warn('[MoonForest 0.4] cast copies',error)):Promise.resolve();
 return {settled,get made(){return made.length;},
  // on: the model itself at every distance. The copies are lists over the corners as they stand; cloth laid out another way (ride-cloth.js) would be cut across.
  entire(on){if(on===entire)return;entire=on;for(const [drawn,level,from] of levels){level.distanceOrScreenCoverage=on?1e9:from;drawn._sortLODLevels();}for(const [mesh,copy] of shades)mesh.metadata.shadowStandIn=on?null:copy;},
  dispose(){
   gone=true;unfollow();
   // Babylon keeps a disposed level in its master's list, and beyond that distance draws it: nothing. A body that lives on (the ribbon is
   // tied, bare-arm.js) was then a head and a sword from seven metres on (user, 2026-12-24).
   for(const [drawn,level] of levels)if(level&&!drawn.isDisposed())drawn.removeLODLevel(level.mesh);
   for(const [mesh,copy] of shades)if(mesh.metadata?.shadowStandIn===copy)mesh.metadata.shadowStandIn=null;
   inked.length=levels.length=shades.length=0;for(const mesh of made.splice(0))if(!mesh.isDisposed())mesh.dispose(true,false);}};
}
