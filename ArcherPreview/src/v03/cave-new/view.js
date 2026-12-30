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
import {STONE_PAINT_GLSL,TINT_SCALE,TONES} from './paint.js';
import {newCave,prepareNewCave,inspectNewCave} from './ready.js';
import {floorMesh} from './terrain.js';
import {lights} from './light.js';
import {BARS} from './plan.js';
import {stonesGeometry,barGeometry} from './gems.js';

const none=new WeakMap();
// One grey texel for the moment before the land's pictures are there: a sampler of this kind must never be empty. (Tests run on an engine that paints nothing: none there.)
function plainArt(scene){let t=none.get(scene);if(!t){if(!scene.getEngine()._gl)return null;t=new RawTexture2DArray(new Uint8Array([140,0,128,128]),1,1,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE);t.name='cave-new-plain';none.set(scene,t);scene.onDisposeObservable.addOnce(()=>none.delete(scene));}return t;}
const artOf=scene=>groundArt({scene,asset:name=>LOOK_FILES[name]});
const lampOf=(world,out)=>{const p=world.caveFog?.playerView,on=p?.w>0?1:0;out[0]=p?.x??0;out[1]=p?.y??0;out[2]=p?.z??0;out[3]=on;return out;};

// ----- the floor: the ground mesh every map has, but only where one walks
export function createCaveGround(scene,terrain){
 const made=newCave()?.floor,g=made??floorMesh(terrain),mesh=new Mesh('forest-floor',scene),data=new VertexData();
 data.positions=g.positions;data.normals=g.normals;data.indices=g.indices;const uv=new Float32Array(g.positions.length/3*2);for(let i=0;i<uv.length/2;i++){uv[i*2]=(g.positions[i*3]+terrain.half)/terrain.size;uv[i*2+1]=(g.positions[i*3+2]+terrain.half)/terrain.size;}data.uvs=uv;data.applyToMesh(mesh,false);
 mesh.metadata={caveNewGround:true};return mesh;
}
const wear=(mesh,coat)=>{const engine=mesh.getEngine();for(const [name,data] of [['caveLight',coat.light],['caveKind',coat.kind],['caveTint',coat.tint]])mesh.setVerticesBuffer(new VertexBuffer(engine,data,name,{updatable:false,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true}));};
class CaveFloorPaint extends MaterialPluginBase{
 constructor(material,world){super(material,'CaveNewFloor',330,{MOONFOREST_CAVE_NEW:true},true,true);this.doNotSerialize=true;this.world=world;this.lamp=[0,0,0,0];this.active=true;}
 getClassName(){return 'MoonforestCaveFloorPaint';}
 getAttributes(attributes){attributes.push('caveLight','caveKind','caveTint');}
 getSamplers(samplers){samplers.push('caveStoneArt');}
 getUniforms(){return {ubo:[{name:'caveLamp',size:4,type:'vec4'},{name:'caveArt',size:1,type:'float'}],fragment:'uniform vec4 caveLamp;uniform float caveArt;'};}
 bindForSubMesh(buffer){const scene=this._material.getScene(),art=artOf(scene),l=lampOf(this.world,this.lamp);buffer.updateFloat4('caveLamp',l[0],l[1],l[2],l[3]);buffer.updateFloat('caveArt',art.ready?1:0);buffer.setTexture('caveStoneArt',art.ready?art.layers:plainArt(scene));}
 getCustomCode(type){
  if(type==='vertex')return {CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 caveLight;attribute vec4 caveKind;attribute vec4 caveTint;varying vec4 vCaveLight;varying vec3 vCaveKind;varying vec3 vCaveTint;',CUSTOM_VERTEX_MAIN_END:`vCaveLight=caveLight;vCaveKind=caveKind.xyz;vCaveTint=caveTint.rgb*${(1/TINT_SCALE).toFixed(4)};`};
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
attribute vec3 position;attribute vec3 normal;attribute vec4 caveLight;attribute vec4 caveKind;attribute vec4 caveTint;
uniform mat4 world,viewProjection;varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec3 vK;varying vec3 vT;
void main(){vec4 at=world*vec4(position,1.);vP=at.xyz;vN=mat3(world)*normal;vL=caveLight;vK=caveKind.xyz;vT=caveTint.rgb*${(1/TINT_SCALE).toFixed(4)};gl_Position=viewProjection*at;}`;
const ROCK_FRAGMENT=`precision highp float;precision highp sampler2DArray;
varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec3 vK;varying vec3 vT;
uniform vec3 eye;uniform vec4 caveLamp;uniform float caveArt;uniform highp sampler2DArray caveStoneArt;
${STONE_PAINT_GLSL}
void main(){gl_FragColor=vec4(caveStonePaint(vP,vN,vL,vK,vT,eye,caveLamp,1.),1.);}`;
export function createRockMaterial(scene,world){
 const material=new ShaderMaterial('cave-new-rock',scene,{vertexSource:ROCK_VERTEX,fragmentSource:ROCK_FRAGMENT},{attributes:['position','normal','caveLight','caveKind','caveTint'],uniforms:['world','viewProjection','eye','caveLamp','caveArt'],samplers:['caveStoneArt']}),lamp=[0,0,0,0];
 const plain=plainArt(scene);if(plain)material.setTexture('caveStoneArt',plain);material.setFloat('caveArt',0);
 material.onBindObservable.add(()=>{const e=material.getEffect();if(!e)return;const art=artOf(scene),l=lampOf(world,lamp),c=(world.camera??scene.activeCamera).globalPosition;e.setVector3('eye',c);e.setFloat4('caveLamp',l[0],l[1],l[2],l[3]);e.setFloat('caveArt',art.ready?1:0);e.setTexture('caveStoneArt',art.ready?art.layers:plainArt(scene));});
 return material;
}
function rockMesh(scene,world,rock,material){
 const mesh=new Mesh('cave-new-rock',scene),data=new VertexData();data.positions=rock.positions;data.normals=rock.normals;data.indices=rock.indices;data.applyToMesh(mesh,false);wear(mesh,rock);
 mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={caveNoShadow:true,caveRock:true};mesh.releaseSubMeshes();const n=rock.positions.length/3;for(const t of rock.tiles)new SubMesh(0,0,n,t.start,t.count,mesh);
 return mesh;
}

// ----- the mana stones (gems.js): each face flat, its ridges a thin bright line, veils and motes inside that move against the eye, dark at the root where it stands in the stone
const GEM_VERTEX=`precision highp float;attribute vec3 position;attribute vec3 normal;attribute vec4 gem;attribute vec4 edge;uniform mat4 world,viewProjection;varying vec3 vP;varying vec3 vN;varying vec4 vG;varying vec4 vE;void main(){vec4 at=world*vec4(position,1.);vP=at.xyz;vN=mat3(world)*normal;vG=gem;vE=edge;gl_Position=viewProjection*at;}`;
const GEM_FRAGMENT=`precision highp float;varying vec3 vP;varying vec3 vN;varying vec4 vG;varying vec4 vE;uniform vec3 eye;uniform float time;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main(){vec3 to=eye-vP;float far=length(to);to/=far;vec3 n=normalize(vN);float face=abs(dot(n,to)),rim=1.-face,up=vG.a,beat=.93+.07*sin(time*.9+vE.w*6.28);
 vec3 inside=refract(-to,n,.66);// what lies a hand deep in it, seen along the bent ray
 float veil=n3((vP+inside*.22)*vec3(5.2,2.1,5.2)+vE.w*17.),deep=n3((vP+inside*.55)*vec3(9.,3.4,9.)+vE.w*9.),mote=smoothstep(.80,.93,n3((vP+inside*.4)*19.+vE.w*5.));
 float side=.5+.5*dot(n,normalize(vec3(-.42,.62,.55)));
 vec3 c=vG.rgb*(.16+.60*up*up+.34*side*side)*beat;
 c+=vG.rgb*(veil*veil*.75+deep*deep*.45)*(.35+.65*up);
 c+=(vG.rgb*.55+vec3(.10,.16,.20))*rim*rim*rim*.95;
 c+=mix(vG.rgb,vec3(.75,.95,1.),.65)*mote*(.30+.35*up);
 c+=vec3(.75,.93,1.)*smoothstep(.90,1.,dot(reflect(-to,n),normalize(vec3(.28,.86,-.42))))*.55;
 vec3 w=fwidth(vE.xyz)*1.25+.0001,l=smoothstep(vec3(0.),w,vE.xyz);float ridge=1.-min(l.x,min(l.y,l.z));ridge*=smoothstep(46.,8.,far);
 c=mix(c,vG.rgb*.55+vec3(.42,.62,.68)*(.35+.65*up),ridge*.55);
 c*=mix(.30,1.,smoothstep(-.02,.30,up));
 float haze=1.-exp(-max(0.,far-6.)*.0085);c=mix(c,vec3(${TONES.air.join(',')})*3.+vG.rgb*.10,haze*.72);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.4545)),1.);}`;
export function createGemMaterial(scene,world){
 const material=new ShaderMaterial('cave-new-stones',scene,{vertexSource:GEM_VERTEX,fragmentSource:GEM_FRAGMENT},{attributes:['position','normal','gem','edge'],uniforms:['world','viewProjection','eye','time']});material.setFloat('time',0);
 material.onBindObservable.add(()=>material.getEffect()?.setVector3('eye',(world.camera??scene.activeCamera).globalPosition));return material;
}
function gemMesh(scene,name,g,material){
 const mesh=new Mesh(name,scene),data=new VertexData();data.positions=g.positions;data.normals=g.normals;data.indices=g.indices;data.applyToMesh(mesh,false);mesh.setVerticesData('gem',g.gem,false,4);mesh.setVerticesData('edge',g.edge,false,4);
 mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.metadata={caveNoShadow:true};return mesh;
}
// ----- what shuts a way (doors.js says when): the stones of the fall before the dawn gap, each by itself, and the rows of mana stones. k: 0 it stands, 1 it is gone
function shutThings(scene,world,rockMaterial,gemsMaterial,made){
 const plug=(made.plug??[]).map((stone,i)=>{const mesh=new Mesh('cave-new-fall-'+i,scene),data=new VertexData(),p=new Float32Array(stone.positions);for(let k=0;k<p.length;k+=3){p[k]-=stone.x;p[k+1]-=stone.y;p[k+2]-=stone.z;}data.positions=p;data.normals=stone.normals;data.indices=stone.indices;data.applyToMesh(mesh,false);wear(mesh,stone);
  mesh.material=rockMaterial;mesh.isPickable=false;mesh.receiveShadows=false;mesh.metadata={caveNoShadow:true,caveRock:true};mesh.position.set(stone.x,stone.y,stone.z);return {mesh,stone,turn:(i*2.4)%1-.5,late:.10+.85*(1-Math.min(1,(stone.y-stone.foot)/8.2))*.35+(i%3)*.05};}),
  bars=new Map(BARS.map(bar=>{const g=barGeometry(bar),mesh=gemMesh(scene,'cave-new-bar-'+bar.id,g,gemsMaterial);mesh.position.set(g.x,g.y,g.z);return [bar.id,{mesh,y:g.y,high:bar.high}];}));
 return {
  meshes:()=>[...plug.map(p=>p.mesh),...[...bars.values()].map(b=>b.mesh)],
  pose(id,k){
   if(id==='dawn'){const seconds=k*2.6;for(const p of plug){
     // It lets go, falls, breaks on the floor and goes down into the dust.
     const t=Math.max(0,seconds-p.late),rest=p.stone.foot+p.stone.b*.35,drop=Math.min(p.stone.y-rest,4.9*t*t),down=Math.sqrt(Math.max(0,p.stone.y-rest)/4.9),after=Math.max(0,t-down),size=Math.max(0,1-after/.75);
     p.mesh.position.y=p.stone.y-drop-after*1.1*p.stone.b;p.mesh.rotation.set(p.turn*Math.min(t,down)*1.5,0,-p.turn*Math.min(t,down));p.mesh.scaling.setAll(.35+.65*size);p.gone=k>=1||size<=0;}return;}
   const b=bars.get(id);if(!b)return;// they lose their hold: down into the floor, thinner on the way
   const e=k*k*(3-2*k);b.mesh.position.y=b.y-e*(b.high+.5);b.mesh.scaling.set(1-.18*e,1-.25*e,1-.18*e);b.gone=k>=1;
  },
  seen(id){return id==='dawn'?plug.map(p=>[p.mesh,!p.gone]):bars.has(id)?[[bars.get(id).mesh,!bars.get(id).gone]]:[];},
  dispose(){for(const p of plug)p.mesh.dispose();for(const b of bars.values())b.mesh.dispose();},
 };
}

// ----- one visit
/** style: how loaded models join the cave's light (witch-cave-surfaces.js), water: its sheets; both as the old atmosphere has them. */
export function installNewCave(world,{style,water,paint,glows=[],supports=null,facing=()=>{}}){
 const scene=world.scene,material=createRockMaterial(scene,world),gemsMaterial=createGemMaterial(scene,world);let mesh=null,stones=null,things=null,gone=false,hidden=false;const doors=new Map();
 scene.clearColor=new Color4(.012,.020,.050,1);
 const meshes=()=>[mesh,stones].filter(m=>m&&!m.isDisposed()),still=()=>{for(const id of ['dawn',...BARS.map(b=>b.id)])for(const [m,seen] of things?.seen(id)??[])m.setEnabled(seen&&!hidden);};
 const dress=made=>{
  if(gone||mesh)return;mesh=rockMesh(scene,world,made.rock,material);stones=gemMesh(scene,'cave-new-stones',made.stones??stonesGeometry(),gemsMaterial);stones.freezeWorldMatrix();for(const m of meshes())m.setEnabled(!hidden);
  things=shutThings(scene,world,material,gemsMaterial,made);for(const [id,k] of doors)things.pose(id,k);still();
  if(world.ground?.metadata?.caveNewGround&&!world.ground.isDisposed()&&world.ground.getTotalVertices()===made.floor.positions.length/3)wear(world.ground,made.floor);
 };
 const ready=newCave()?(dress(newCave()),Promise.resolve(true)):prepareNewCave().then(made=>{dress(made);return !gone;});ready.catch(error=>console.error('[MoonForest 0.4] the new cave could not be grown',error));
 let clock=0;const right=Vector3.Right(),up=Vector3.Up();
 return {
  water,ready,attachMaterial:m=>style.attach(m),places:()=>({rock:mesh,rockMaterial:material,stones,stonesMaterial:gemsMaterial,lights:lights()}),
  // doors.js: how far a shut thing has gone (0 it stands, 1 it is no more). What is said before the cave has been grown holds when it has.
  shut:{set(id,k){k=Math.max(0,Math.min(1,k));if(doors.get(id)===k)return;doors.set(id,k);if(things){things.pose(id,k);for(const [m,seen] of things.seen(id))m.setEnabled(seen&&!hidden);}},get:id=>doors.get(id)??0},
  setDomainHidden(next){next=next===true;if(next===hidden)return;hidden=next;water.setEnabled(!next);for(const m of meshes())m.setEnabled(!next);still();for(const g of glows)g.setEnabled(!next);if(supports?.mesh&&!supports.mesh.isDisposed?.())supports.mesh.setEnabled(!next);},
  activateLaboratoryGeometry:()=>false,
  tick(time){if(hidden)return;clock=time;gemsMaterial.setFloat('time',clock);water.tick(time);const m=world.camera.getWorldMatrix().m;right.set(m[0],m[1],m[2]);up.set(m[4],m[5],m[6]);facing(right,up);},
  inspect:()=>({...style.inspect(),paintedLight:paint.inspect(),newCave:inspectNewCave(),domainHidden:hidden}),
  dispose(){if(gone)return;gone=true;mesh?.dispose();stones?.dispose();things?.dispose();material.dispose();gemsMaterial.dispose();for(const g of glows)g.dispose();supports?.dispose?.();style.dispose();water.dispose();paint.dispose();},
 };
}
