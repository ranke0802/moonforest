// Draws the blossom road (cherry-layout.js) for one visit of the plains (story.js buildCast, disposed with the cast).
// One model in two weights (4,494 and 1,830 triangles, the plains' own oak cut slimmer with a blossom's paint), each a
// single thin-instanced mesh; which tree is drawn by which is sorted eight times a second, and in the very frame of a cut (a crown in front of the player is seen through,
// a tree behind the eye and too far off for its shadow to reach the picture is not drawn, nor one wholly past the end of the fog
// at the view distance the player chose). Fallen petals are a third mesh that never moves and goes with the last tree drawn; drifting petals a fourth, only near the trees and never more than PETALS.
// Shadows (user 2026-12-23: the same way as the other trees): those near whom the camera follows cast one, fainter towards the
// edge (village-shadow-policy.js), phones draw them again only when something changed (static-shadow-cache.js). One mesh no camera
// sees, an outline of 600 triangles (cherry-shade.js) in place of the 1,830 the other oaks cast with. ?cherryshade=0 leaves them out.
// In a told picture (told()) the trees simply stand: none is seen through, none ends with the fog. What the user saw go and come back in the
// first scene of chapter 2 (2026-12-23, filmed): at every cut two or three trees some 45 to 60 m off were missing from the first frame.
// 'leaving': the same, but a crown the camera passes through on its way to the play's own view is seen through (the end of the opening).
// season: 'bloom' in spring (and in chapter 1), 'green' after it.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {applyMonsterToon} from '../monster-toon.js';
import {applyNpcLook} from '../npc-look.js';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {createBossPreparation} from '../boss-preparation.js';
import {loadOwnedModel} from './owned-model.js';
import {plainsRenderRange} from '../plains-view-distance.js';
import {shadowFadeAttribute} from '../village-shadow-fade.js';
import {markStaticShadowCaster,staticShadowCasters,stillCastersWait} from '../static-shadow-cache.js';
import {CHERRY_SHADE} from './cherry-shade.js';
import {CROWN_SHARE,crownShare,lensDepth,readLens} from '../crown-share.js';
import {fastSwitch} from '../fast-switch.js';

export const CHERRY_URL=new URL('./models/cherry.glb',import.meta.url);
// A petal asks for the ground beneath it only when it can have come down to it since it last asked: it has sunk by so much, and nowhere round these trees does
// the ground rise more than RISE metres on one (tests/v04-petal-ground.test.js). Beyond the village gate the 33 answers of a picture took 0.6 ms
// (Node, 2026-12-30), now 0.03: a seventh of the questions, each in a third of the time (quickPlainsHeight). Off: ?fast-petals=0.
export const RISE=8;
let quick=fastSwitch('petals',value=>{quick=value;});
export const petalsQuick=()=>quick;
export const CHERRY_VIEW=Object.freeze({near:30,back:34,sort:.12,petals:44,range:17,fallen:24,brightness:1.5,crown:3.1,ghost:.22,shade:40,turn:.25,cast:32,castTouch:26,castBand:8});
// m: the camera's view-projection; its last row gives the distance ahead of the eye. The whole tree has to be behind it.
export function behindEye(m,row){return !!m&&row.x*m[3]+(row.y+4)*m[7]+row.z*m[11]+m[15]<-5*row.scale;}
const wantsShadows=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('cherryshade')!=='0';}catch{return true;}};
// Whether the tree (crown and trunk as one sphere) lies in the square the light looks at. light: {key, focus}.
export function shadesMap(light,row){
 const d=light?.key?.direction,f=light?.focus,half=light?.key?.shadowFrustumSize*.5;if(!d||!f||!(half>0))return true;
 let rx=d.z,rz=-d.x;const l=Math.hypot(rx,rz)||1;rx/=l;rz/=l;const n=Math.hypot(d.x,d.y,d.z)||1,fx=d.x/n,fy=d.y/n,fz=d.z/n,ux=fy*rz,uy=fz*rx-fx*rz,uz=-fy*rx,x=row.x-f.x,y=row.y+3.6*row.scale-f.y,z=row.z-f.z,limit=half+4.6*row.scale;
 return Math.abs(x*rx+z*rz)<=limit&&Math.abs(x*ux+y*uy+z*uz)<=limit;
}
// How much of its shadow a tree throws: whole near by, none past the reach the other trees have too (village-shadow-policy.js), by sixteenths.
export function shadeShare(distance,scale,touch=false){const reach=touch?CHERRY_VIEW.castTouch:CHERRY_VIEW.cast;return Math.round(16*Math.max(0,Math.min(1,(reach-Math.max(0,distance-CHERRY_VIEW.crown*scale))/CHERRY_VIEW.castBand)))/16;}
function shadeMesh(scene){const mesh=new Mesh('v04-cherry-shade',scene),data=new VertexData();data.positions=CHERRY_SHADE.p.map(v=>v/100);data.indices=[...CHERRY_SHADE.i];data.applyToMesh(mesh);mesh.isPickable=false;mesh.receiveShadows=false;return mesh;}
const S=new Vector3(),P=new Vector3(),Q=new Quaternion(),M=new Matrix();
function petalMesh(name,scene,color){
 const mesh=new Mesh(name,scene),data=new VertexData();
 // A cupped petal with its notch: six triangles would be waste at this size; four do.
 data.positions=[0,0,-.055, .034,.007,-.012, .026,.012,.038, 0,.006,.026, -.026,.012,.038, -.034,.007,-.012];data.indices=[0,1,2,0,2,3,0,3,4,0,4,5];data.normals=[0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0];data.applyToMesh(mesh);
 const material=new StandardMaterial(name+'-paint',scene);material.disableLighting=true;material.emissiveColor=color;material.diffuseColor=Color3.Black();material.specularColor=Color3.Black();material.backFaceCulling=false;mesh.material=material;
 mesh.isPickable=false;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;return mesh;
}
export function createCherryRoad({world,scene,places,season='bloom',random=Math.random,load=loadOwnedModel,day=()=>1,shadows=wantsShadows(),told=()=>false,ground=(x,z)=>world.terrain?.heightAt?.(x,z)??0}){
 const controller=new AbortController(),casters=[];
 let asset=null,near=null,far=null,ghost=null,shade=null,ghostAlpha=1,atLens=false,tries=0,petals=null,fallen=null,disposed=false,clock=0,drift=[],observer=null,lens=null,lensBox={},last=0,hourLight=-1,aheadX=0,aheadZ=0;
 const rows=places.map(p=>({...p,y:(p.y??ground(p.x,p.z))-.05,how:-1,share:0})),buffers={shade:new Float32Array(places.length*16),near:new Float32Array(rows.length*16),far:new Float32Array(rows.length*16),ghost:new Float32Array(rows.length*16)},shares=new Float32Array(rows.length).fill(1);
 for(const row of rows){row.matrix=new Float32Array(16);Quaternion.RotationAxisToRef(Vector3.UpReadOnly,row.yaw,Q);Matrix.ComposeToRef(S.setAll(row.scale),Q,P.copyFromFloats(row.x,row.y,row.z),M);M.copyToArray(row.matrix);}
 const settled=plant();
 function plant(){return load(scene,CHERRY_URL,{signal:controller.signal}).then(async model=>{
  if(disposed||scene.isDisposed){model.dispose();return;}asset=model;
  applyMonsterToon(model);for(const mesh of model.meshes)if(mesh.material)model.own(mesh.material);
  const look={outlinePixels:0,interior:false,brightness:CHERRY_VIEW.brightness};applyNpcLook(model,look);
  // Trees stand in the light of the hour like the other trees (character-air.js), not in the figures' milder one.
  for(const mesh of model.meshes)if(mesh.metadata)mesh.metadata.scenery=true;
  const find=name=>model.meshes.find(mesh=>mesh.name===name||mesh.name.startsWith(name));near=find('cherry-near');far=find('cherry-far');const swatch=find('cherry-swatch');
  if(season==='green'&&swatch?.material)near.material=far.material=swatch.material;swatch?.setEnabled(false);
  for(const [mesh,key] of [[near,'near'],[far,'far']]){mesh.parent=null;mesh.position.setAll(0);mesh.rotationQuaternion=Quaternion.Identity();mesh.scaling.setAll(1);mesh.isPickable=false;mesh.receiveShadows=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.thinInstanceSetBuffer('matrix',buffers[key],16,false);}
  // A crown between the camera and whom it follows is seen through (one more draw, only while it happens).
  ghost=far.clone('v04-cherry-ghost',null);
  // The file's paint says 'opaque', and then alpha counts for nothing: until 2026-12-23 the tree in front of the one played stayed solid.
  // A clone shares its source's geometry, and the matrices of thin instances live in the geometry: with the ghost's (empty) ones
  // put there, no far tree was drawn at all (2026-12-23: only the trees within 30 m stood along the road).
  ghost.makeGeometryUnique();ghost.material=far.material.clone('v04-cherry-ghost');model.own(ghost.material);applyNpcLook({meshes:[ghost]},look);ghost.metadata.scenery=true;ghost.material.transparencyMode=Material.MATERIAL_ALPHABLEND;ghost.material.alpha=.99;ghost.material.needDepthPrePass=true;ghost.thinInstanceSetBuffer('matrix',buffers.ghost,16,false);ghost.thinInstanceCount=0;ghost.setEnabled(false);ghost.alwaysSelectAsActiveMesh=true;
  // Layer mask 0: no camera sees it, the shadow map takes it all the same (it keeps no mask).
  if(shadows&&world.shadows){shade=shadeMesh(scene);shade.material=far.material;shade.layerMask=0;shade.alwaysSelectAsActiveMesh=true;shade.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));
   shade.thinInstanceSetBuffer('matrix',buffers.shade,16,false);shade.thinInstanceSetBuffer(shadowFadeAttribute,shares,1,false);shade.thinInstanceCount=0;shade.setEnabled(false);}
  sort(true);await prepareModelShaders(model,{preparation:createBossPreparation({label:'cherry',scene,isCurrent:()=>!disposed&&!scene.isDisposed}),includeInstanceVariants:false}).catch(error=>{if(error?.name!=='AbortError')throw error;});
  if(disposed)return;
  if(shade)try{markStaticShadowCaster(shade);world.shadows.addShadowCaster(shade,false);casters.push(shade);}catch{/* no shadows on this device */}
  if(season==='bloom')scatter();
  // Once the camera's place and view of this very frame are known (before the frame, both are still the last one's: at every cut the trees
  // that had been behind the eye were missing for a picture), and before the meshes to draw are chosen.
  observer=scene.onBeforeCameraRenderObservable.add(camera=>{if(camera!==scene.activeCamera)return;const now=performance.now(),dt=last?Math.min(.1,(now-last)/1000):0;last=now;update(dt);});
 }).catch(error=>{
  if(disposed||scene.isDisposed||error?.name==='AbortError')return;
  // A slow device may miss the decoder's deadline while the map settles: once more, after it.
  if(!asset&&++tries<3){setTimeout(()=>{if(!disposed&&!scene.isDisposed)void plant();},5000*tries);return;}
  console.warn('[MoonForest 0.4] cherry trees unavailable',error);
 });}
 // The eye in a crown or at its very edge: everything it sees is that crown.
 const inside=(row,eye,room)=>{const R=CHERRY_VIEW.crown*row.scale;return Math.hypot(eye.x-row.x,eye.z-row.z)<R+room&&eye.y>row.y+2.3*row.scale-1&&eye.y<row.y+7*row.scale+1;};
 // Whether a crown stands in the way from the eye to its subject.
 function hides(row,eye,at){
  const R=CHERRY_VIEW.crown*row.scale,low=row.y+2.3*row.scale,high=row.y+7*row.scale,dx=at.x-eye.x,dz=at.z-eye.z,l=dx*dx+dz*dz||1e-6,k=Math.max(0,Math.min(.92,((row.x-eye.x)*dx+(row.z-eye.z)*dz)/l));
  if(lens&&crownShare(lens,row.x,(low+high)/2,row.z,R,lensDepth(lens,at.x,at.y,at.z)-CROWN_SHARE.nearer)>(row.how===2?CROWN_SHARE.back:CROWN_SHARE.out))return true;
  // Right at the lens, beside the view of her: one flat pink corner of a leaf over the first picture that is played (2026-12-24).
  if(inside(row,eye,1.6))return true;
  if(Math.hypot(eye.x+dx*k-row.x,eye.z+dz*k-row.z)>R)return false;const y=eye.y+(at.y-eye.y)*k;return y>low-.4&&y<high;
 }
 // Past this a tree is the colour of the fog and nothing else.
 function fogEnd(){const own=scene.fogEnd;if(!world.mapId||world.villageOverview||!(own>0))return Infinity;const end=plainsRenderRange(world).fogEnd;return end>own?end:own;}
 function show(mesh,n){if(!mesh)return;mesh.thinInstanceCount=n;if(n)mesh.thinInstanceBufferUpdated('matrix');mesh.setEnabled(n>0);}
 // Walking past them their shadows grow and fade by sixteenths, now one tree, now another, and each time all still shadows of the map were drawn anew: 14 times in two
 // seconds of running (2026-12-30). While that goes on this one mesh stands among the moving casters; a second after the last change it rests with the still ones.
 let restless=0;const stir=()=>{if(!stillCastersWait()||casters.length===0){world.lighting?.invalidateStaticShadows?.();return;}restless=1;staticShadowCasters.delete(shade);};
 function sort(force=false){
  const camera=scene.activeCamera,eye=camera?.globalPosition;if(!eye||!near)return;const at=camera.target??eye,m=scene.getTransformMatrix?.()?.m??null;const view=told(),picture=view===true||view==='leaving',end=picture?Infinity:fogEnd(),casts=!!shade&&world.lighting?.shadowsActive!==false;let a=0,b=0,c=0,changed=force,moved=force;if(m){aheadX=m[3];aheadZ=m[11];}
  lens=view!==true&&camera.getViewMatrix?readLens(camera,scene.getEngine().getAspectRatio(camera),lensBox):null;
  for(const row of rows){const d=Math.hypot(row.x-eye.x,row.z-eye.z),how=d>end+5*row.scale||d>CHERRY_VIEW.shade&&behindEye(m,row)?3:view!==true&&d<26&&hides(row,eye,at)?2:(row.how===1?d<CHERRY_VIEW.back:d<CHERRY_VIEW.near)?1:0;const share=casts&&how!==3&&shadesMap(world.lighting,row)?shadeShare(Math.hypot(row.x-at.x,row.z-at.z),row.scale,world.villageVisibility?.touch===true):0;if(share!==row.share){row.share=share;moved=true;}if(how!==row.how){row.how=how;changed=true;}}
  if(moved&&shade){let e=0;for(const row of rows)if(row.share>0){buffers.shade.set(row.matrix,16*e);shares[e++]=row.share;}show(shade,e);if(e)shade.thinInstanceBufferUpdated(shadowFadeAttribute);stir();}
  // Such a one is gone altogether, not a veil over the whole picture (user 2026-12-28: "캐릭터가 물체 뒤에 있지 않은 상태에서 화면을 가리는 경우 그냥 깨끗하게 보이도록").
  let veil=false;for(const row of rows)if(row.how===2&&inside(row,eye,atLens?1.6:.8)){veil=true;break;}atLens=veil;
  if(!changed)return;for(const row of rows){if(row.how===2)buffers.ghost.set(row.matrix,16*c++);else if(row.how===1)buffers.near.set(row.matrix,16*a++);else if(row.how===0)buffers.far.set(row.matrix,16*b++);}
  if(c&&!ghost.thinInstanceCount)ghostAlpha=.9;
  show(near,a);show(far,b);show(ghost,c);
  fallen?.setEnabled(a+b+c>0);
 }
 // Petals on the grass under each crown, laid once.
 function scatter(){
  const n=rows.length*CHERRY_VIEW.fallen,data=new Float32Array(n*16);let i=0;
  for(const row of rows)for(let k=0;k<CHERRY_VIEW.fallen;k++){const a=random()*6.283,d=.5+Math.sqrt(random())*2.9*row.scale,x=row.x+Math.cos(a)*d,z=row.z+Math.sin(a)*d;Quaternion.RotationYawPitchRollToRef(random()*6.283,(random()-.5)*.5,(random()-.5)*.5,Q);Matrix.ComposeToRef(S.setAll(1+random()*.9),Q,P.copyFromFloats(x,ground(x,z)+.03,z),M);M.copyToArray(data,16*i++);}
  fallen=petalMesh('v04-cherry-fallen',scene,new Color3(.93,.72,.78));fallen.thinInstanceSetBuffer('matrix',data,16,true);fallen.alwaysSelectAsActiveMesh=true;fallen.setEnabled(rows.some(row=>row.how!==3));
  petals=petalMesh('v04-cherry-petals',scene,new Color3(.98,.80,.85));drift=Array.from({length:CHERRY_VIEW.petals},()=>({x:0,y:-1,z:0,room:0,on:false,a:random()*6.283,b:random()*6.283,s:1+random()*.8,v:.5+random()*.5}));
  petals.thinInstanceSetBuffer('matrix',petalData,16,false);petals.thinInstanceCount=0;petals.alwaysSelectAsActiveMesh=true;petals.setEnabled(false);
 }
 const petalData=new Float32Array(CHERRY_VIEW.petals*16);
 function blow(dt){
  if(!petals)return;const eye=scene.activeCamera?.globalPosition,target=scene.activeCamera?.target??eye;if(!eye)return;let live=0;
  for(const p of drift){
   if(!p.on){
    // From the crown of a tree near what the camera looks at.
    if(random()<dt*1.6){const row=rows[Math.floor(random()*rows.length)];if(Math.hypot(row.x-target.x,row.z-target.z)<CHERRY_VIEW.range){const a=random()*6.283,d=random()*2.4*row.scale;p.x=row.x+Math.cos(a)*d;p.z=row.z+Math.sin(a)*d;p.y=row.y+(2.6+random()*2.6)*row.scale;p.floor=row.y;p.room=0;p.on=true;}}
    continue;
   }
   p.a+=dt*(1.3+p.v);p.b+=dt*(.9+p.v*1.4);const sunk=dt*(.42+.22*Math.sin(p.b)),east=dt*(.75+.35*Math.sin(p.a*.7)),south=dt*.45*Math.cos(p.b*.8);p.y-=sunk;p.x+=east;p.z+=south;p.room-=sunk+RISE*(Math.abs(east)+Math.abs(south));
   if(p.y<p.floor-.6){p.on=false;continue;}
   if(!quick||!(p.room>0)){p.room=p.y-(ground(p.x,p.z)+.02);if(p.room<0){p.on=false;continue;}}
   Quaternion.RotationYawPitchRollToRef(p.a,Math.sin(p.b)*1.1,Math.cos(p.a*.9)*.9,Q);Matrix.ComposeToRef(S.setAll(p.s),Q,P.copyFromFloats(p.x,p.y,p.z),M);M.copyToArray(petalData,16*live++);
  }
  petals.thinInstanceCount=live;if(live)petals.thinInstanceBufferUpdated('matrix');if(petals.isEnabled(false)!==live>0)petals.setEnabled(live>0);
 }
 function update(dt){
  if(restless>0&&(restless-=dt)<=0&&shade&&!shade.isDisposed())markStaticShadowCaster(shade);
  // A cut or a quick turn does not wait for the next sort.
  const m=scene.getTransformMatrix?.()?.m;if(m&&Math.abs(m[3]-aheadX)+Math.abs(m[11]-aheadZ)>CHERRY_VIEW.turn)clock=0;
  if((clock-=dt)<=0){clock=CHERRY_VIEW.sort;sort();
   // Unlit petals follow the hour.
   const light=Math.max(.16,Math.min(1,day()));if(petals&&Math.abs(light-hourLight)>.03){hourLight=light;petals.material.emissiveColor.set(.98*light,.80*light,.85*light);fallen.material.emissiveColor.set(.93*light,.72*light,.78*light);}}
  if(ghost?.isEnabled(false)){const to=atLens?0:CHERRY_VIEW.ghost;if(ghostAlpha!==to){ghostAlpha=ghostAlpha>to?Math.max(to,ghostAlpha-dt*(atLens?8:3.2)):Math.min(to,ghostAlpha+dt);ghost.material.alpha=ghostAlpha;ghost.isVisible=ghostAlpha>.01;}}
  blow(dt);
 }
 return {
  settled,season,get count(){return rows.length;},update,drawn:id=>rows.some(row=>row.id===id&&row.how!==3),
  inspect:()=>({trees:rows.length,near:near?.thinInstanceCount??0,far:far?.thinInstanceCount??0,petals:petals?.thinInstanceCount??0,shades:shade?.thinInstanceCount??0}),
  dispose(){
   if(disposed)return;disposed=true;controller.abort();if(observer)scene.onBeforeCameraRenderObservable.remove(observer);
   for(const mesh of casters)try{world.shadows?.removeShadowCaster?.(mesh,false);}catch{/* gone */}
   for(const mesh of [petals,fallen])if(mesh){mesh.material?.dispose();mesh.dispose();}for(const mesh of [ghost,shade])mesh?.dispose(false,false);ghost=shade=null;asset?.dispose();asset=null;
  },
 };
}
