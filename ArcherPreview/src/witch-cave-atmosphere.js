import {Color3,Color4,Mesh,MeshBuilder,ShaderMaterial,Vector3,VertexData,Constants} from '@babylonjs/core';
import {CAVE_PLACEMENTS,CAVE_POOLS,CAVE_WATERFALLS,caveRoofHeight} from './witch-cave-layout.js';
import {caveSurfaceStyle} from './witch-cave-surfaces.js';
import {caveFlowGeometry} from './witch-cave-water.js';
import {lookOn} from './v03/look/options.js';
import {CAVE_FOG_START,CAVE_FOG_END,CAVE_VIEW_GLSL,CAVE_VIEW_UNIFORMS} from './witch-cave-visibility.js';
import {CAVE_FOG_GLSL} from './cave-fog-cover.js';
import {CAVE_ROCK_GLSL} from './cave-rock-shell.js';
import {readyShaderEffect} from './cave-fog-binding.js';
import {CavePaintLightRuntime,bindCavePaintLight,CAVE_PAINT_LIGHT_GLSL,CAVE_PAINT_UNIFORMS,CAVE_PAINT_SAMPLERS} from './cave-painted-light-runtime.js';
import {CAVE_LABORATORY_GEOMETRY,laboratoryEnabled,clipLaboratoryCeiling} from './cave-laboratory-geometry.js';
import {createCaveLanternSupports} from './cave-lantern-supports.js';
import {appendLaboratoryVault} from './cave-laboratory-vault.js';
import {CAVE_NEW} from './v03/cave-new/switch.js';
import {installNewCave} from './v03/cave-new/view.js';
const vertexSource=`precision highp float;
attribute vec3 position;uniform mat4 world;uniform mat4 worldViewProjection;varying vec3 p;
void main(){p=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}`;
const fragmentSource=`precision highp float;
varying vec3 p;uniform float time;uniform vec3 eye;
${CAVE_FOG_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
void main(){
 // Reuse the existing static light lookup: its alpha keeps the true terrain
 // height even where RGB receives light on a lower rock face. No shore mesh,
 // extra sampler, transparency, reflection or shadow pass is needed.
 vec4 painted=cavePaintSample(p);
 float waterDepth=max(0.,p.y-cavePaintFloorHeight(painted));
 float shallow=1.-smoothstep(.18,1.15,waterDepth);
 float ripples=sin(p.x*.65+p.z*.43+time*.20)*sin(p.z*.87-p.x*.28-time*.15);
 vec3 color=mix(vec3(.105,.205,.245),vec3(.27,.36,.345),shallow);
 // A narrow submerged rim, still multiplied by the existing cave darkness.
 // The deeper basin and static light field stay unchanged.
 color+=vec3(.16,.21,.20)*(1.-smoothstep(.08,.32,waterDepth));
 color+=vec3(.012,.019,.020)*ripples;
 float haze=caveDistanceHaze(p,eye);
 color=caveFogShadeSurface(color*sqrt(cavePaintFactorFromSample(p,painted)),p,1.);
 gl_FragColor=vec4(mix(color,vec3(.024,.028,.038),haze),1.);
}`;
const glowVertex=`precision highp float;
attribute vec3 position;attribute vec2 uv;varying vec2 glowUV;varying vec3 glowWorldPosition;
uniform mat4 viewProjection;uniform vec3 right;uniform vec3 up;
#include<instancesDeclaration>
void main(){
#include<instancesVertex>
glowUV=uv;vec3 p=finalWorld[3].xyz+right*position.x+up*position.y;
glowWorldPosition=p;
gl_Position=viewProjection*vec4(p,1.);}`;
const glowFragment=`precision highp float;varying vec2 glowUV;varying vec3 glowWorldPosition;uniform vec3 tint;
${CAVE_FOG_GLSL}
void main(){if(caveFogHidesInk(glowWorldPosition))discard;vec2 p=glowUV*2.-1.;float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(tint,a*a*a*.2);}`;
const roofVertex=`precision highp float;attribute vec3 position;attribute vec3 normal;uniform mat4 world;uniform mat4 worldViewProjection;varying vec3 p;varying vec3 caveRoofNormal;void main(){p=(world*vec4(position,1.)).xyz;caveRoofNormal=normalize(mat3(world)*normal);gl_Position=worldViewProjection*vec4(position,1.);}`;
const roofFragment=`precision highp float;varying vec3 p;varying vec3 caveRoofNormal;uniform vec3 eye;uniform vec3 focus;
${CAVE_FOG_GLSL}
${CAVE_ROCK_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
${CAVE_VIEW_UNIFORMS}
${CAVE_VIEW_GLSL}
void main(){
 // Keep the ceiling continuous. The camera guard stays below this surface.
 vec3 color=pow(max(caveRockAlbedo(p,caveRoofNormal)*cavePaintFactor(p),vec3(0.)),vec3(.454545));
 float fog=caveDistanceHaze(p,eye);gl_FragColor=vec4(mix(color,vec3(.024,.028,.038),fog),1.);
}`;
const fallFragment=`precision highp float;varying vec3 p;uniform float time;uniform vec3 eye;
${CAVE_FOG_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
void main(){
 float ribbon=sin(p.x*9.+p.z*6.+sin(p.y*1.4-time*1.8))*.5+.5;
 float foam=pow(max(0.,sin(p.y*8.+time*4.)),7.);
 vec3 color=mix(vec3(.18,.31,.35),vec3(.48,.61,.62),ribbon*.45+foam*.25);
 float haze=caveDistanceHaze(p,eye);
 color=caveFogShadeSurface(color*sqrt(cavePaintFactor(p)),p,1.);
 gl_FragColor=vec4(mix(color,vec3(.024,.028,.038),haze),1.);
}`;
const v03WaterFragment=`precision highp float;
varying vec3 p;uniform float time;uniform vec3 eye;
${CAVE_FOG_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
float cwHash(vec2 q){vec3 p3=fract(vec3(q.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float cwNoise(vec2 q){vec2 i=floor(q),f=fract(q);vec2 u=f*f*(3.-2.*f);
  return mix(mix(cwHash(i),cwHash(i+vec2(1.,0.)),u.x),mix(cwHash(i+vec2(0.,1.)),cwHash(i+vec2(1.,1.)),u.x),u.y);}
void main(){
 vec4 painted=cavePaintSample(p);
 float waterDepth=max(0.,p.y-cavePaintFloorHeight(painted));
 float shallow=1.-smoothstep(.15,1.65,waterDepth);
 vec3 V=normalize(eye-p);
 vec2 rip=vec2(cwNoise(p.xz*.55+time*.26),cwNoise(p.xz*.62-time*.22+7.))-.5;
 vec2 toP=p.xz-cavePaintPlayer.xz;float pd=length(toP);
 float pRing=cavePaintPlayer.w>.5?sin(pd*8.5-time*6.2)*exp(-pd*.65)*smoothstep(.15,.65,pd):0.;
 vec3 n=normalize(vec3(rip.x*.055+toP.x/(pd+1e-3)*pRing*.05,1.,rip.y*.055+toP.y/(pd+1e-3)*pRing*.05));
 vec3 col=mix(vec3(.028,.115,.225),vec3(.115,.45,.52),shallow);
 float caust=cwNoise(p.xz*1.45+vec2(time*.32,-time*.22))*cwNoise(p.xz*2.1-vec2(time*.18,time*.28));
 col+=vec3(.22,.72,.76)*smoothstep(.24,.64,caust)*shallow*.46;
 // Analytic moonlit oculus, warm refuge candlelight, emerald nave & violet boss cathedral reflections
 float moonSpec=exp(-length(p.xz-vec2(-10.,7.))*.052)*(.76+.24*cwNoise(p.xz*.42+time*.28));
 float entrySpec=exp(-length(p.xz-vec2(-35.,32.))*.072);
 float candleSpec=exp(-length(p.xz-vec2(-30.,19.))*.082);
 float bossSpec=exp(-length(p.xz-vec2(29.,-30.))*.044)*(.82+.18*sin(time*2.2));
 col+=vec3(.48,.86,1.0)*moonSpec*.40;
 col+=vec3(.36,.88,.96)*entrySpec*.30;
 col+=vec3(1.0,.74,.34)*candleSpec*.52;
 col+=vec3(.74,.44,1.0)*bossSpec*.74;
 float fres=pow(1.-max(dot(n,V),0.),3.0);
 col=mix(col,vec3(.22,.46,.72),fres*.38);
 col+=vec3(.62,.94,1.0)*abs(pRing)*.26;
 float haze=smoothstep(34.,126.,length(p-eye));
 gl_FragColor=vec4(mix(col,vec3(.032,.056,.145),haze),1.);
}`;
const v03RoofFragment=`precision highp float;varying vec3 p;varying vec3 caveRoofNormal;uniform vec3 eye;uniform vec3 focus;
${CAVE_FOG_GLSL}
${CAVE_ROCK_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
${CAVE_VIEW_UNIFORMS}
${CAVE_VIEW_GLSL}
void main(){
 // 0.3 Open-Oculus Sunken Moonlit Cathedral: two grand natural sky openings
 // — Central Mirror Lake Oculus (-10, 7) and Boss Cathedral Oculus (29, -30) —
 // without thin floating bridge slivers between entry & main lake.
 float oculusAng=atan(p.z-7.,p.x+10.+1e-6);
 float jag=sin(oculusAng*6.)*2.0+cos(oculusAng*10.)*1.1;
 float dMain=length((p.xz-vec2(-10.,7.))/vec2(23.+jag,17.+jag*.75));
 float bossAng=atan(p.z+30.,p.x-29.+1e-6);
 float dBoss=length(p.xz-vec2(29.,-30.))/(15.2+cos(bossAng*5.)*1.4);
 if(dMain<1.0||dBoss<1.0)discard;
 float minD=min(dMain,dBoss);
 float rim=1.-smoothstep(1.0,1.38,minD);
 vec3 color=pow(max(caveRockAlbedo(p,caveRoofNormal)*cavePaintFactor(p)*1.15,vec3(0.)),vec3(.454545));
 color*=mix(.88,1.0,smoothstep(1.0,1.48,minD));
 color+=vec3(.18,.34,.62)*rim*.26;
 float fog=smoothstep(26.,118.,length(p-eye));
 gl_FragColor=vec4(mix(color,vec3(.032,.056,.145),fog*.88),1.);
}`;
const v03FallFragment=`precision highp float;varying vec3 p;uniform float time;uniform vec3 eye;
${CAVE_FOG_GLSL}
${CAVE_PAINT_LIGHT_GLSL}
void main(){
 float ribbon=sin(p.x*9.+p.z*6.+sin(p.y*1.4-time*2.1))*.5+.5;
 float foam=pow(max(0.,sin(p.y*8.+time*4.5)),6.);
 // Unlit: as bright as the rock and the pools about it, not a pale blue sheet in the dark (seen in play 2026-12-24).
 vec3 color=mix(vec3(.055,.155,.235),vec3(.27,.47,.60),ribbon*.5+foam*.38);
 float haze=smoothstep(34.,126.,length(p-eye));
 gl_FragColor=vec4(mix(color,vec3(.032,.056,.145),haze),1.);
}`;
const fogUniforms=['caveFogRect','caveFogActive','caveFogOrigin'];
function bindCaveFog(world,material){
 material.setFloat('caveFogActive',0);
 material.onBindObservable.add(()=>{if(world.caveFog)world.caveFog.bind(material,material._activeEffect);else material.setFloat('caveFogActive',0);if(material.options.samplers.includes('cavePaintLightMap'))bindCavePaintLight(material,world,material._activeEffect);if(material.options.uniforms.includes('eye'))material.setVector3('eye',world.camera.globalPosition);});
 return material;
}
// The new land (0.4, 2026-12-30) has a lake, pools and falls of its own (look/water-cave.js): of the old ones nothing is made. back() makes them after all, when a device cannot build the new ones or the player wants the cave as it was.
// on: whether water is to be seen at all just now (Elena's domain takes the cave away); the new water asks that here.
function caveWaterLater(world){
 let made=null,gone=false,on=true;
 return {meshes:[],get on(){return on;},setEnabled(value){on=value;made?.setEnabled(value);},tick(time){made?.tick(time);},back(){if(!made&&!gone){made=caveWater(world);made.setEnabled(on);}return made;},dispose(){gone=true;made?.dispose();}};
}
function caveWater(world){
 const scene=world.scene,materials=[],meshes=[],v03=world.gameplayV03===true;
 const material=bindCaveFog(world,new ShaderMaterial('cave-painted-water',scene,{vertexSource,fragmentSource:v03?v03WaterFragment:fragmentSource},{attributes:['position'],uniforms:['world','worldViewProjection','time','eye',...fogUniforms,...CAVE_PAINT_UNIFORMS],samplers:['caveFogMap',...CAVE_PAINT_SAMPLERS]}));materials.push(material);
 for(const [i,pool]of CAVE_POOLS.entries()){
  const positions=[pool.x,pool.height,pool.z],indices=[],segments=64;
  for(let k=0;k<=segments;k++){
   const angle=k/segments*Math.PI*2,r=.96+.035*Math.sin(angle*7)+.025*Math.cos(angle*11);
   positions.push(pool.x+Math.cos(angle)*pool.rx*r,pool.height,pool.z+Math.sin(angle)*pool.rz*r);
   if(k)indices.push(0,k+1,k);
  }
  const mesh=new Mesh(i?'cave-water-pool-'+i:'cave-still-water',scene),data=new VertexData();data.positions=positions;data.indices=indices;data.applyToMesh(mesh);
  mesh.material=material;mesh.isPickable=false;mesh.freezeWorldMatrix();meshes.push(mesh);
 }
 material.backFaceCulling=false;
 const falls=bindCaveFog(world,new ShaderMaterial('cave-flowing-water',scene,{vertexSource,fragmentSource:v03?v03FallFragment:fallFragment},{attributes:['position'],uniforms:['world','worldViewProjection','time','eye',...fogUniforms,...CAVE_PAINT_UNIFORMS],samplers:['caveFogMap',...CAVE_PAINT_SAMPLERS]}));falls.backFaceCulling=false;materials.push(falls);
 for(const [i,p]of CAVE_WATERFALLS.entries()){
  const mesh=new Mesh('cave-waterfall-'+i,scene),data=new VertexData();
  Object.assign(data,caveFlowGeometry(p));data.applyToMesh(mesh);
  mesh.material=falls;mesh.isPickable=false;mesh.freezeWorldMatrix();meshes.push(mesh);
 }
 return {meshes,setEnabled(on){for(const m of meshes)if(!m.isDisposed())m.setEnabled(on);},tick(time){for(const mat of materials){mat.setFloat('time',time);mat.setVector3('eye',world.camera.globalPosition);}},dispose(){for(const mesh of meshes)mesh.dispose();for(const mat of materials)mat.dispose();}};
}
function caveCeiling(world){
  const v03=world.gameplayV03===true;
  const positions=[],indices=[],segments=64,rings=12;
  for(let ring=0;ring<=rings;ring++)for(let i=0;i<=segments;i++){
    const a=i/segments*Math.PI*2,r=ring/rings*72,x=Math.cos(a)*r,z=Math.sin(a)*r;
    // 0.3 uses a smooth high cathedral vault around the open sky oculus instead of 0.2's
    // CAVE_LOW_VAULTS dips (which created dangling low-poly ceiling slabs beside the skylight).
    const baseH=v03?(11+.36*Math.sqrt(Math.max(0,72*72-r*r))):caveRoofHeight(x,z);
    positions.push(x,baseH+.6*Math.sin(x*.24)*Math.cos(z*.19),z);
    if(ring&&i){const at=ring*(segments+1)+i;indices.push(at,at-1,at-segments-2);if(ring>1)indices.push(at,at-segments-2,at-segments-1);}
  }
  // A distant lining closes the old open dome edge. It is decoration outside
  // every walking/clearance region: 128 triangles, no collision/shadow/ink.
  const edge=positions.length/3;
  for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2;positions.push(Math.cos(a)*180,-28,Math.sin(a)*180);if(i){const prev=rings*(segments+1)+i;indices.push(prev,edge+i-1,edge+i,prev,prev-1,edge+i-1);}}
  const mesh=new Mesh('cave-distant-ceiling',world.scene),data=new VertexData();data.positions=positions;data.indices=indices;data.normals=[];VertexData.ComputeNormals(positions,indices,data.normals,{useRightHandedSystem:world.scene.useRightHandedSystem});data.applyToMesh(mesh);mesh.isPickable=false;mesh.freezeWorldMatrix();
  const material=bindCaveFog(world,new ShaderMaterial('cave-ceiling-paint',world.scene,{vertexSource:roofVertex,fragmentSource:world.gameplayV03?v03RoofFragment:roofFragment},{attributes:['position','normal'],uniforms:['world','worldViewProjection','eye','focus','cavePlayerView','caveBossView',...fogUniforms,...CAVE_PAINT_UNIFORMS],samplers:['caveFogMap',...CAVE_PAINT_SAMPLERS]}));material.onBindObservable.add(()=>{material.setVector3('eye',world.camera.globalPosition);material.setVector3('focus',world.camera.target);});material.backFaceCulling=false;mesh.material=material;mesh.metadata={caveNoShadow:true,caveBackdrop:true};mesh.receiveShadows=false;
  let laboratoryRevision=null;
  return {mesh,material,setEnabled(on){if(!mesh.isDisposed())mesh.setEnabled(on);},prepareLaboratory:contract=>appendLaboratoryVault(clipLaboratoryCeiling(data,contract),contract),replaceLaboratory(geometry,contract){if(laboratoryRevision===contract.revision)return;const replacement=new VertexData();replacement.positions=geometry.positions;replacement.indices=geometry.indices;replacement.normals=[];VertexData.ComputeNormals(replacement.positions,replacement.indices,replacement.normals,{useRightHandedSystem:world.scene.useRightHandedSystem});replacement.applyToMesh(mesh);mesh.refreshBoundingInfo();laboratoryRevision=contract.revision;mesh.metadata={...mesh.metadata,caveLaboratoryRevision:laboratoryRevision,caveLowerVaultTriangles:288};},dispose(){mesh.dispose();material.dispose();}};
}
function caveGlow(world,asset,tint,height,offsetX=0){
  const material=bindCaveFog(world,new ShaderMaterial('cave-glow-'+asset,world.scene,{vertexSource:glowVertex,fragmentSource:glowFragment},{attributes:['position','uv'],uniforms:['world','viewProjection','right','up','tint',...fogUniforms],samplers:['caveFogMap'],needAlphaBlending:true}));
  material.setColor3('tint',Color3.FromHexString(tint));material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_ADD;
  const source=MeshBuilder.CreatePlane('cave-glow-source-'+asset,{width:1.8,height:1.8},world.scene);source.material=material;source.isVisible=false;source.isPickable=false;
  material.onBindObservable.add(mesh=>{
    // Software instances upload their world matrix through the source mesh's
    // UniformBuffer even without UBO support. ShaderMaterial does not attach
    // that fallback buffer itself; use this draw's ready Effect, never a
    // pending/cached INSTANCES variant from an earlier frame or map.
    const effect=readyShaderEffect(material._activeEffect),buffer=mesh?.getMeshUniformBuffer();
    if(effect&&buffer&&!buffer.useUbo)buffer.bindToEffect(effect,'Mesh');
  });
  const instances=CAVE_PLACEMENTS.filter(p=>p.asset.includes(asset)).map((p,i)=>{
    const mesh=source.createInstance('cave-glow-'+asset+i);mesh.position.set(p.x+Math.cos(p.yaw)*offsetX*p.scale,(p.elevation??world.terrain.heightAt(p.x,p.z))+height*p.scale,p.z-Math.sin(p.yaw)*offsetX*p.scale);mesh.isPickable=false;mesh.freezeWorldMatrix();return mesh;
  });
  return {material,setEnabled(on){for(const m of instances)if(!m.isDisposed())m.setEnabled(on);},dispose(){for(const m of instances)m.dispose();source.dispose();material.dispose();}};
}
export function configureCaveAtmosphere(world){
  world.caveAtmosphere?.dispose();world.caveAtmosphere=null;
  world.sky.mesh.setEnabled(!world.cave);world.mountains.setEnabled(!world.cave);
  if(world.touchDevice)world.mountains?.metadata?.setCaveSuspended?.(world.cave);
  world.lighting.followHeight=world.cave;
  if(!world.cave){world.scene.clearColor=new Color4(.61,.71,.77,1);return;}
  const v03=world.gameplayV03===true;
  world.scene.clearColor=v03?new Color4(.032,.056,.145,1):new Color4(.024,.028,.038,1);
  // Fog adds the colour of distant cave air, never a separate bright wash on
  // characters or legacy materials. Their near lighting/style remains intact.
  world.scene.fogColor=v03?new Color3(.032,.056,.145):new Color3(.024,.028,.038);
  world.scene.fogStart=v03?34:CAVE_FOG_START;world.scene.fogEnd=v03?126:CAVE_FOG_END;
  const paint=new CavePaintLightRuntime(world),water=world.edition==='moonforest-0.4'&&world.look&&lookOn()?caveWaterLater(world):caveWater(world),style=caveSurfaceStyle(world),lanternSupports=createCaveLanternSupports(world,style);
  const glows=[caveGlow(world,'votive-lantern','#e6b46b',.8),caveGlow(world,'soul-collector-arm','#ad8dd3',2.784,.774)];
  if(CAVE_NEW){world.caveAtmosphere=installNewCave(world,{style,water,paint,glows,supports:lanternSupports,facing:(right,up)=>{for(const glow of glows){glow.material.setVector3('right',right);glow.material.setVector3('up',up);}}});world.caveAtmosphere.tick(0);return;}
  const ceiling=caveCeiling(world);
  const right=Vector3.Right(),up=Vector3.Up();
  let laboratoryRevision=null,domainHidden=false;
  world.caveAtmosphere={water,attachMaterial:material=>style.attach(material),setDomainHidden(hidden){
    const next=hidden===true;if(next===domainHidden)return;domainHidden=next;
    water.setEnabled(!next);ceiling.setEnabled(!next);for(const g of glows)g.setEnabled(!next);
    if(lanternSupports?.mesh&&!lanternSupports.mesh.isDisposed?.())lanternSupports.mesh.setEnabled(!next);
  },activateLaboratoryGeometry(contract=CAVE_LABORATORY_GEOMETRY){
    if(!laboratoryEnabled(contract))return false;if(laboratoryRevision===contract.revision)return true;
    const prepared=world.villagePrepared,asset=prepared?.assets.get(contract.assetId);
    if(!asset?.tiers.has(2)||!prepared.records.some(r=>r.placement.asset===contract.assetId&&r.essentialStructural&&r.structuralReady))throw Error('Laboratory enclosure must be ready before retiring source surfaces');
    const geometry=ceiling.prepareLaboratory(contract);style.activateLaboratory(contract);ceiling.replaceLaboratory(geometry,contract);laboratoryRevision=contract.revision;return true;
  },tick(time){if(domainHidden)return;water.tick(time);
    const m=world.camera.getWorldMatrix().m;right.set(m[0],m[1],m[2]);up.set(m[4],m[5],m[6]);
    for(const glow of glows){glow.material.setVector3('right',right);glow.material.setVector3('up',up);}
    ceiling.material.setVector3('eye',world.camera.globalPosition);ceiling.material.setVector3('focus',world.camera.target);
  },inspect:()=>({...style.inspect(),paintedLight:paint.inspect(),projectedRockAtlas:false,laboratoryRevision,v03Sanctuary:v03,domainHidden}),dispose(){lanternSupports.dispose();style.dispose();ceiling.dispose();for(const glow of glows)glow.dispose();water.dispose();paint.dispose();}};
  world.caveAtmosphere.tick(0);
}
