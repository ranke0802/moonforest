// The new cave in the scene: the floor (the game's own ground mesh, its material painted as stone), the rock round it in one drawing cut into tiles, and the mana stones.
// Lifetime: one visit. configureNewCave (witch-cave-atmosphere.js calls it with the map) hands back what the old atmosphere handed back, and dispose() takes everything away again;
// what was worked out (ready.js) stays for the next visit.
// For the look: the paint is paint.js, the light places light.js, where a zone begins skin.js; the meshes are world.caveAtmosphere.places().
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture2DArray} from '@babylonjs/core/Materials/Textures/rawTexture2DArray.js';
import {Color3,Color4} from '@babylonjs/core/Maths/math.color.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {SubMesh} from '@babylonjs/core/Meshes/subMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {groundArt} from '../look/ground-art.js';
import {LOOK_FILES} from '../look/files.js';
import {STONE_PAINT_GLSL,ZONE_TINT_GLSL,TONES} from './paint.js';
import {newCave,prepareNewCave,inspectNewCave} from './ready.js';
import {floorMesh} from './terrain.js';
import {fields,at} from './fields.js';
import {STONES,lights} from './light.js';

const none=new WeakMap();
// One grey texel for the moment before the land's pictures are there: a sampler of this kind must never be empty.
function plainArt(scene){let t=none.get(scene);if(!t){t=new RawTexture2DArray(new Uint8Array([140,0,128,128]),1,1,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE);t.name='cave-new-plain';none.set(scene,t);scene.onDisposeObservable.addOnce(()=>none.delete(scene));}return t;}
const artOf=scene=>groundArt({scene,asset:name=>LOOK_FILES[name]});
const lampOf=(world,out)=>{const p=world.caveFog?.playerView,on=p?.w>0?1:0;out[0]=p?.x??0;out[1]=p?.y??0;out[2]=p?.z??0;out[3]=on;return out;};

// ----- the floor: the ground mesh every map has, but only where one walks
export function createCaveGround(scene,terrain){
 const made=newCave()?.floor,g=made??floorMesh(terrain),mesh=new Mesh('forest-floor',scene),data=new VertexData();
 data.positions=g.positions;data.normals=g.normals;data.indices=g.indices;const uv=new Float32Array(g.positions.length/3*2);for(let i=0;i<uv.length/2;i++){uv[i*2]=(g.positions[i*3]+terrain.half)/terrain.size;uv[i*2+1]=(g.positions[i*3+2]+terrain.half)/terrain.size;}data.uvs=uv;data.applyToMesh(mesh,false);
 mesh.metadata={caveNewGround:true};return mesh;
}
const wear=(mesh,coat)=>{const engine=mesh.getEngine();for(const [name,data] of [['caveLight',coat.light],['caveKind',coat.kind]])mesh.setVerticesBuffer(new VertexBuffer(engine,data,name,{updatable:false,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true}));};
class CaveFloorPaint extends MaterialPluginBase{
 constructor(material,world){super(material,'CaveNewFloor',330,{MOONFOREST_CAVE_NEW:true},true,true);this.doNotSerialize=true;this.world=world;this.lamp=[0,0,0,0];this.active=true;}
 getClassName(){return 'MoonforestCaveFloorPaint';}
 getAttributes(attributes){attributes.push('caveLight','caveKind');}
 getSamplers(samplers){samplers.push('caveStoneArt');}
 getUniforms(){return {ubo:[{name:'caveLamp',size:4,type:'vec4'},{name:'caveArt',size:1,type:'float'}],fragment:'uniform vec4 caveLamp;uniform float caveArt;'};}
 bindForSubMesh(buffer){const scene=this._material.getScene(),art=artOf(scene),l=lampOf(this.world,this.lamp);buffer.updateFloat4('caveLamp',l[0],l[1],l[2],l[3]);buffer.updateFloat('caveArt',art.ready?1:0);buffer.setTexture('caveStoneArt',art.ready?art.layers:plainArt(scene));}
 getCustomCode(type){
  if(type==='vertex')return {CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 caveLight;attribute vec4 caveKind;varying vec4 vCaveLight;varying vec3 vCaveKind;varying vec3 vCaveTint;'+ZONE_TINT_GLSL,CUSTOM_VERTEX_MAIN_END:'vCaveLight=caveLight;vCaveKind=caveKind.xyz;vCaveTint=caveZoneTint(caveKind.w*255.);'};
  return {CUSTOM_FRAGMENT_DEFINITIONS:'precision highp sampler2DArray;uniform highp sampler2DArray caveStoneArt;varying vec4 vCaveLight;varying vec3 vCaveKind;varying vec3 vCaveTint;'+STONE_PAINT_GLSL,
   CUSTOM_FRAGMENT_BEFORE_FOG:`float caveShade=1.;if(numLights>0.)caveShade=clamp(1.-numLights*(1.-aggShadow),0.,1.);
#ifdef NORMAL
color.rgb=caveStonePaint(vPositionW,normalW,vCaveLight,vCaveKind,vCaveTint,vEyePosition.xyz,caveLamp,caveShade);
#endif
`};
 }
}
/** village-ground.js: the floor of the new cave needs no picture of its own. */
export function paintCaveFloor(world){
 world.releaseGround?.();const material=world.floorMaterial;material.unfreeze();material.diffuseTexture=null;material.diffuseColor=new Color3(.4,.4,.44);material.specularColor=Color3.Black();material.fogEnabled=false;
 if(!material.pluginManager?.getPlugin('CaveNewFloor'))new CaveFloorPaint(material,world);
 world.groundProfile={colorSize:0,detailSize:0,gpuBytes:0,extraDrawCalls:0};const release=()=>{if(world.releaseGround===release)world.releaseGround=null;};world.releaseGround=release;world.v03Remaster?.onGroundReady?.();
}

// ----- the rock
const ROCK_VERTEX=`precision highp float;
attribute vec3 position;attribute vec3 normal;attribute vec4 caveLight;attribute vec4 caveKind;
uniform mat4 viewProjection;varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec3 vK;varying vec3 vT;
${ZONE_TINT_GLSL}
void main(){vP=position;vN=normal;vL=caveLight;vK=caveKind.xyz;vT=caveZoneTint(caveKind.w*255.);gl_Position=viewProjection*vec4(position,1.);}`;
const ROCK_FRAGMENT=`precision highp float;precision highp sampler2DArray;
varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec3 vK;varying vec3 vT;
uniform vec3 eye;uniform vec4 caveLamp;uniform float caveArt;uniform highp sampler2DArray caveStoneArt;
${STONE_PAINT_GLSL}
void main(){gl_FragColor=vec4(caveStonePaint(vP,vN,vL,vK,vT,eye,caveLamp,1.),1.);}`;
export function createRockMaterial(scene,world){
 const material=new ShaderMaterial('cave-new-rock',scene,{vertexSource:ROCK_VERTEX,fragmentSource:ROCK_FRAGMENT},{attributes:['position','normal','caveLight','caveKind'],uniforms:['viewProjection','eye','caveLamp','caveArt'],samplers:['caveStoneArt']}),lamp=[0,0,0,0];
 material.setTexture('caveStoneArt',plainArt(scene));material.setFloat('caveArt',0);
 material.onBindObservable.add(()=>{const e=material.getEffect();if(!e)return;const art=artOf(scene),l=lampOf(world,lamp),c=(world.camera??scene.activeCamera).globalPosition;e.setVector3('eye',c);e.setFloat4('caveLamp',l[0],l[1],l[2],l[3]);e.setFloat('caveArt',art.ready?1:0);e.setTexture('caveStoneArt',art.ready?art.layers:plainArt(scene));});
 return material;
}
function rockMesh(scene,world,rock,material){
 const mesh=new Mesh('cave-new-rock',scene),data=new VertexData();data.positions=rock.positions;data.normals=rock.normals;data.indices=rock.indices;data.applyToMesh(mesh,false);wear(mesh,rock);
 mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={caveNoShadow:true,caveRock:true};mesh.releaseSubMeshes();const n=rock.positions.length/3;for(const t of rock.tiles)new SubMesh(0,0,n,t.start,t.count,mesh);
 return mesh;
}

// ----- the mana stones: prisms with a light of their own. A first, plain form: the look worker shapes them (STONES in light.js says where, how large, which colour).
const GEM_VERTEX=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 gem;uniform mat4 viewProjection;varying vec3 vP;varying vec3 vN;varying vec4 vG;void main(){vP=position;vN=normal;vG=gem;gl_Position=viewProjection*vec4(position,1.);}`;
const GEM_FRAGMENT=`precision highp float;varying vec3 vP;varying vec3 vN;varying vec4 vG;uniform vec3 eye;uniform float time;
void main(){vec3 to=eye-vP;float far=length(to);to/=far;vec3 n=normalize(vN);float rim=1.-abs(dot(n,to)),up=vG.a,beat=.94+.06*sin(time*1.1+vP.x*.7);
 vec3 c=vG.rgb*(.30+.62*up*up)*beat+vec3(.72,.92,1.)*(.05+.42*rim*rim*rim)+vG.rgb*step(.70,dot(n,normalize(vec3(-.4,.55,.62))))*.42+vec3(.8,.95,1.)*step(.955,dot(n,normalize(vec3(.35,.5,-.72))))*.35;
 float haze=1.-exp(-max(0.,far-6.)*.0085);c=mix(c,vec3(${TONES.air.join(',')})*3.+vG.rgb*.10,haze*.72);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.);}`;
export function gemGeometry(){
 const P=[],N=[],G=[],I=[],g=fields();
 const prism=(x,y,z,h,r,lx,lz,colour,turn)=>{const n=6,ring=(t,q)=>{const out=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2+turn;out.push([x+lx*t*h+Math.cos(a)*q,y+t*h,z+lz*t*h+Math.sin(a)*q,t]);}return out;},a=ring(-.16,r*.78),b=ring(.70,r),tip=[x+lx*h,y+h,z+lz*h,1];
  const face=(...c)=>{const [p,q,s]=c,u=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],v=[s[0]-p[0],s[1]-p[1],s[2]-p[2]];let m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...m)||1;m=m.map(k=>-k/l);const o=P.length/3;for(const e of c){P.push(e[0],e[1],e[2]);N.push(...m);G.push(...colour,Math.max(0,e[3]));}I.push(o,o+1,o+2);if(c.length>3)I.push(o,o+2,o+3);};
  for(let i=0;i<n;i++){const j=(i+1)%n;face(a[i],a[j],b[j],b[i]);face(b[i],b[j],tip);}};
 STONES.forEach(([x,z,yaw,s,,violet],k)=>{const y=at(g.height,x,z),colour=violet?[.40,.13,.86]:[.03,.50,.66],count=s>2?9:5;for(let i=0;i<=count;i++){const a=i*2.399+yaw,q=i?.30+.26*((i*.618+k*.37)%1):0,lean=i?.22+.34*((i*.414)%1):.03;prism(x+Math.cos(a)*q*s,y,z+Math.sin(a)*q*s,(i?.62+.78*((i*.77+k*.21)%1):2.05)*s,(i?.12+.10*((i*.53+k*.4)%1):.30)*s,Math.cos(a)*lean,Math.sin(a)*lean,colour,a);}});
 return {positions:P,normals:N,gem:G,indices:I};
}
function gems(scene,world){
 const material=new ShaderMaterial('cave-new-stones',scene,{vertexSource:GEM_VERTEX,fragmentSource:GEM_FRAGMENT},{attributes:['position','normal','gem'],uniforms:['viewProjection','eye','time']});material.setFloat('time',0);
 material.onBindObservable.add(()=>material.getEffect()?.setVector3('eye',(world.camera??scene.activeCamera).globalPosition));
 const g=gemGeometry(),mesh=new Mesh('cave-new-stones',scene),data=new VertexData();data.positions=g.positions;data.normals=g.normals;data.indices=g.indices;data.applyToMesh(mesh,false);mesh.setVerticesData('gem',Float32Array.from(g.gem),false,4);mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={caveNoShadow:true};return {mesh,material};
}

// ----- one visit
/** style: how loaded models join the cave's light (witch-cave-surfaces.js), water: its sheets; both as the old atmosphere has them. */
export function installNewCave(world,{style,water,paint,glows=[],supports=null,facing=()=>{}}){
 const scene=world.scene,material=createRockMaterial(scene,world),stones=gems(scene,world);let mesh=null,gone=false,hidden=false;
 scene.clearColor=new Color4(.012,.020,.050,1);
 const meshes=()=>[mesh,stones.mesh].filter(m=>m&&!m.isDisposed()),dress=made=>{if(gone||mesh)return;mesh=rockMesh(scene,world,made.rock,material);mesh.setEnabled(!hidden);if(world.ground?.metadata?.caveNewGround&&!world.ground.isDisposed()&&world.ground.getTotalVertices()===made.floor.positions.length/3)wear(world.ground,made.floor);};
 const ready=newCave()?(dress(newCave()),Promise.resolve(true)):prepareNewCave().then(made=>{dress(made);return !gone;});ready.catch(error=>console.error('[MoonForest 0.4] the new cave could not be grown',error));
 let clock=0;const right=Vector3.Right(),up=Vector3.Up();
 return {
  water,ready,attachMaterial:m=>style.attach(m),places:()=>({rock:mesh,rockMaterial:material,stones:stones.mesh,stonesMaterial:stones.material,lights:lights()}),
  setDomainHidden(next){next=next===true;if(next===hidden)return;hidden=next;water.setEnabled(!next);for(const m of meshes())m.setEnabled(!next);for(const g of glows)g.setEnabled(!next);if(supports?.mesh&&!supports.mesh.isDisposed?.())supports.mesh.setEnabled(!next);},
  activateLaboratoryGeometry:()=>false,
  tick(time){if(hidden)return;clock=time;stones.material.setFloat('time',clock);water.tick(time);const m=world.camera.getWorldMatrix().m;right.set(m[0],m[1],m[2]);up.set(m[4],m[5],m[6]);facing(right,up);},
  inspect:()=>({...style.inspect(),paintedLight:paint.inspect(),newCave:inspectNewCave(),domainHidden:hidden}),
  dispose(){if(gone)return;gone=true;mesh?.dispose();stones.mesh.dispose();material.dispose();stones.material.dispose();for(const g of glows)g.dispose();supports?.dispose?.();style.dispose();water.dispose();paint.dispose();},
 };
}
