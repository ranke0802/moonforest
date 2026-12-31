// The lake, the pools and the falls of the witch's cave (0.4, 2026-12-30): one sheet, one draw, where the old water took six.
// Black and still; it shows the hall - rock, roof, lanterns, whoever stands above it - out of the small mirror (water-mirror.js), which looks at the one pool that is nearest in sight.
// The old water is not drawn meanwhile (isVisible), but the game goes on switching it (setDomainHidden): what is switched off there is off here.
// Lifetime: one visit of the cave.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {CAVE_POOLS,CAVE_WATERFALLS,caveFlowRows} from '../../cave-layout.js';
import {bindCavePaintLight} from '../../cave-painted-light-runtime.js';
import {fallBand,poolSheet} from './water-shape.js';
import {createCaveSurface,RINGS} from './water-surface.js';
import {createWaterMirror} from './water-mirror.js';
import {waterGround} from './water-ground.js';
import {compiled} from './water-part.js';
import {CAVE_NEW} from '../cave-new/switch.js';
import {lakeSheet} from '../cave-new/lake.js';
import {sees} from '../cave-new/light.js';

const lin=c=>c.map(v=>Math.pow(v,2.2)),OLD=/^cave-(still-water|water-pool-\d|waterfall-\d)$/,NOT=/mist|godray|fog|outline|_Outline|look-water|prompt|marker|shadow|v03-weather/i;
const CLEAR=lin([.34,.56,.53]),DEEP=lin([.085,.225,.275]);
export function createCaveWater(ctx){
 const {scene,map,options}=ctx,engine=scene.getEngine(),own=[],keep=x=>(own.push(x),x),heightAt=(x,z)=>map.terrain.heightAt(x,z),wet=waterGround(ctx);own.push({dispose:()=>wet.release()});
 // The old water: there and not drawn, or in the new land not made at all until somebody wants it back (witch-cave-atmosphere.js caveWaterLater).
 const later=map.caveAtmosphere?.water?.back?map.caveAtmosphere.water:null;let old=scene.meshes.filter(m=>OLD.test(m.name));const oldWater=seen=>{if(seen&&later){later.back();old=scene.meshes.filter(m=>OLD.test(m.name));}for(const m of old)if(!m.isDisposed())m.isVisible=seen;};
 const falls=CAVE_WATERFALLS.map(f=>{const rows=caveFlowRows(f),land=rows.findIndex(r=>r[1]<=f.bottom+.02);return {f,rows:rows.slice(0,land+1)};}),feet=falls.map(({f,rows})=>{const a=rows.at(-2),p=rows.at(-1),l=Math.hypot(p[0]-a[0],p[2]-a[2])||1;return {x:p[0]+(p[0]-a[0])/l*.22,y:f.bottom,z:p[2]+(p[2]-a[2])/l*.22};});
 const rocks=(map.placements??[]).filter(p=>p.kind==='rock'&&(p.colliderRadius||p.foundation)).map(p=>({x:p.x,z:p.z,r:p.colliderRadius??1.6*(p.scale??1)}));
 const sheet=CAVE_NEW?lakeSheet({feet}):poolSheet(CAVE_POOLS,heightAt,{rocks,feet});for(const {f,rows} of falls)fallBand(rows,f.yaw,sheet);
 const {material}=keep(createCaveSurface({scene,skin:wet.skin})),shapeMap=keep(new RawTexture(sheet.data,sheet.width,sheet.height,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE));shapeMap.name='look-water-pools';shapeMap.wrapU=shapeMap.wrapV=Texture.CLAMP_ADDRESSMODE;material.setTexture('shapeMap',shapeMap);
 const mesh=keep(new Mesh('look-water-cave',scene)),data=new VertexData();data.positions=sheet.positions;data.uvs=sheet.uvs;data.indices=sheet.indices;data.applyToMesh(mesh,false);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.alphaIndex=-400;mesh.metadata={lookWater:true};
 oldWater(false);own.push({dispose(){for(const m of old)if(!m.isDisposed())m.isVisible=true;}});
 const mirror=keep(createWaterMirror({scene,engine,map,options,touch:ctx.touch,face:wet,still:true})),rings=new Float32Array(RINGS*4),foot=new Float32Array(8);feet.forEach((p,i)=>{foot[i*4]=p.x;foot[i*4+1]=p.y;foot[i*4+2]=p.z;});
 let shown=true,ringAt=0,ringCount=0,time=0,last=0,look=0,walked=0,lastX=1e9,lastZ=1e9;const sight={seen:Infinity,at:0,x:0,z:0,near:(x,z)=>{for(let i=0;i<CAVE_POOLS.length;i++){const p=CAVE_POOLS[i];if(Math.abs(p.height-sight.at)<.1&&((x-p.x)/(p.rx+3.5))**2+((z-p.z)/(p.rz+3.5))**2<1)return true;}return false;}};
 // The nearest water before the camera: its height is the mirror's.
 // In the new cave, rooms separated by solid rock (entrance, laboratory) sit within 46 m of the lake in a straight line:
 // check line-of-sight on a small spread of in-frustum lake points so closed rooms never run the mirror render pass.
 const visible=[];let losX=1e9,losY=1e9,losZ=1e9,losFx=0,losFy=0,losFz=0,losOk=true;
 function find(cam){
  const m=cam.getTransformationMatrix().m,e=cam.globalPosition,list=sheet.points;let best=1e9,at=0;visible.length=0;
  for(let i=0;i<list.length;i++){const r=list[i],dx=r.x-e.x,dy=r.y-e.y,dz=r.z-e.z,d=dx*dx+dy*dy+dz*dz;if(dy>-.2)continue;const w=r.x*m[3]+r.y*m[7]+r.z*m[11]+m[15],X=r.x*m[0]+r.y*m[4]+r.z*m[8]+m[12],Y=r.x*m[1]+r.y*m[5]+r.z*m[9]+m[13],k=(w+5)*1.1;if(w<-4||Math.abs(X)>k||Math.abs(Y)>k*1.2)continue;if(d<best){best=d;at=r.y;}if(CAVE_NEW&&d<2116)visible.push(r);}
  if(CAVE_NEW&&best<2116){
   const moved=(e.x-losX)**2+(e.y-losY)**2+(e.z-losZ)**2>.16||Math.abs(m[2]-losFx)+Math.abs(m[6]-losFy)+Math.abs(m[10]-losFz)>.08;
   if(moved){
    losX=e.x;losY=e.y;losZ=e.z;losFx=m[2];losFy=m[6];losFz=m[10];losOk=false;
    const step=Math.max(1,Math.floor(visible.length/6));
    for(let i=0;i<visible.length;i+=step){const r=visible[i];if(sees(e.x,e.y,e.z,r.x,r.y+.4,r.z)>0){losOk=true;break;}}
   }
   if(!losOk)best=1e9;
  }
  sight.seen=best<1e9?Math.sqrt(best):Infinity;sight.at=at;
 }
 // What the lake can show: the rock, roof and lights of the hall near this pool. Asked once a second (rock is brought in and taken away while one walks).
 function gather(e){
  const list=mirror.still,all=scene.meshes;let n=0;
  for(let i=0;i<all.length&&n<(ctx.touch?44:64);i++){
   const m=all[i];if(m.skeleton||!m.isEnabled()||!m.isVisible||!m.getTotalVertices?.()||NOT.test(m.name))continue;const material=m.material;if(!material||material.name==='moonforest-character-outline')continue;
   const c=m.getBoundingInfo().boundingSphere,p=c.centerWorld,r=c.radiusWorld,glow=m.name.startsWith('cave-glow'),dx=p.x-e.x,dz=p.z-e.z,d=Math.sqrt(dx*dx+dz*dz)-r;if(d>(glow?34:30)||(!glow&&r<1.1)||(m.name==='elena')||m.parent?.name==='elena')continue;
   if(p.y+r<sight.at)continue;list[n++]=m;
  }
  list.length=n;
 }
 const watch=scene.onBeforeRenderObservable.add(()=>{
  const cam=scene.activeCamera;if(!cam||!shown)return;const on=later?later.on:!old.length||old[0].isDisposed()||old[0].isEnabled();if(mesh.isEnabled()!==on)mesh.setEnabled(on);if(!on){wet.mirrorOn=0;return;}
  find(cam);const f=ctx.focus?.(),e=cam.globalPosition;mesh.isVisible=sight.seen<Infinity;if((look-=last)<=0&&sight.seen<46){look=1;gather(e);}sight.x=f?.x??e.x;sight.z=f?.z??e.z;mirror.update(last,sight);last=0;
 });own.push({dispose(){scene.onBeforeRenderObservable.remove(watch);}});
 const bound=material.onBindObservable.add(()=>{
  const e=material.getEffect(),cam=scene.activeCamera;bindCavePaintLight(material,map,e);
  e.setFloat4('clock',time,0,0,2*Math.tan(cam.fov/2)/Math.max(1,engine.getRenderHeight()));e.setVector3('eye',cam.globalPosition);e.setFloat3('clearColor',CLEAR[0],CLEAR[1],CLEAR[2]);e.setFloat3('deepColor',DEEP[0],DEEP[1],DEEP[2]);
  e.setFloat4('how',options.on('mirror')?1:0,2.6,options.on('mirror')?wet.mirrorOn:0,1);e.setFloat4('scale',sheet.deepest,sheet.near,sight.at,0);e.setArray4('rings',rings);e.setFloat('ringCount',ringCount);e.setArray4('feet',foot);e.setTexture('mirrorMap',wet.mirror);e.setMatrix('mirrorView',wet.mirrorView);
 });own.push({dispose(){material.onBindObservable.remove(bound);}});
 let gone=false,broken=false;const part={
  mesh,mirror,sight,sheet,wet,
  show(v){v=v&&!broken;shown=v;oldWater(!v);if(!v){mesh.setEnabled(false);mirror.rest();mirror.still.length=0;}else look=0;},
  update(dt){
   if(!shown)return;
   wet.update(dt);time=(time+dt)%600;last=dt;const f=ctx.focus?.();if(!f)return;const d=Math.hypot(f.x-lastX,f.z-lastZ);walked=d>4?0:walked+d;lastX=f.x;lastZ=f.z;
   if(walked>.45){walked=0;for(const p of CAVE_POOLS)if(((f.x-p.x)/p.rx)**2+((f.z-p.z)/p.rz)**2<1.3&&(f.y??1e3)<p.height+.2&&heightAt(f.x,f.z)<p.height-.02){const o=ringAt*4;rings[o]=f.x;rings[o+1]=f.z;rings[o+2]=time;rings[o+3]=.8;ringAt=(ringAt+1)%RINGS;ringCount=Math.min(RINGS,ringCount+1);break;}}
  },
  cost(){return {draws:1-old.length,triangles:sheet.indices.length/3,textureMB:+((sheet.data.length+128*128*4*1.33)/1048576).toFixed(2)};},
  dispose(){gone=true;for(let i=own.length-1;i>=0;i--)own[i].dispose();own.length=0;},
 };
 part.ready=compiled(scene,[mesh]).then(ok=>{if(ok||gone)return;broken=true;part.show(false);console.warn('[look] the new water could not be built here; the old pools stay');});
 return part;
}
