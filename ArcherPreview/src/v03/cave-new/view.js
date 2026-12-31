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
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {groundArt,gather,releaseGroundArt} from '../look/ground-art.js';
import {turn} from '../look/turns.js';
import {lookOn} from '../look/options.js';
import {LOOK_FILES} from '../look/files.js';
import {STONE_PAINT_GLSL,TINT_SCALE,TONES} from './paint.js';
import {GIVE_GLSL} from './give-way.js';
import {newCave,prepareNewCave,inspectNewCave} from './ready.js';
import {floorMesh} from './terrain.js';
import {lights} from './light.js';
import {BARS,OUTLETS} from './plan.js';
import {stonesGeometry,barGeometry} from './gems.js';
import {struckRock} from './struck.js';

// ----- the pictures the stone is painted with. Who holds what, and for how long (tests/v04-cave-new-start.test.js goes through all of it with pictures that come early, late and never):
//  - one texel each for the moment before a picture is there. They live as long as the scene and are NEVER disposed before it: the rock's material holds them from its first moment, and a material that holds a
//    texture which is gone is never ready (2026-12-30: the cave stood at 116 of 117 on the author's PC);
//  - the cave's own stone (files/cave-rock.webp): one a scene, kept from visit to visit; asked for when one enters, once a visit, and again on the next one if it did not come;
//  - the land's grounds (look/ground-art.js): theirs, not ours. They may be let go of while one stands here (the look switched off): then they are asked for again, once; if they failed, not before the next visit.
// Each frame says anew which of them the paint reads (onBind, bindForSubMesh); nothing here keeps a texture that somebody else may take away.
const pictures=new WeakMap();
function picturesOf(scene){
 let p=pictures.get(scene);if(p)return p;const real=!!scene.getEngine()._gl;
 // (Tests run on an engine that paints nothing: no array of layers there.)
 const layer=real?new RawTexture2DArray(new Uint8Array([140,0,128,128]),1,1,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE):null,grey=RawTexture.CreateRGBATexture(new Uint8Array([143,255,128,128]),1,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE);
 if(layer)layer.name='cave-new-plain';grey.name='cave-rock-plain';p={real,layer,grey,rock:null,asked:false,land:null,landDone:false};pictures.set(scene,p);scene.onDisposeObservable.addOnce(()=>pictures.delete(scene));return p;
}
const ROCK=new URL('./files/cave-rock.webp',import.meta.url).href; // (beside the cave's own code: nobody fetches it who does not enter)
// Four grey quarters put together to one picture of tone, openness and slope, as ground-art.js does it for the grounds.
// Sliced across micro-tasks/macro-tasks so unpacking cave-rock.webp never stalls a live frame on mobile.
function askForRock(scene){
 const p=picturesOf(scene),doc=globalThis.document;if(p.rock||p.asked||!p.real||!doc?.createElement)return;p.asked=true;const n=512;
 (async()=>{
  const image=new (doc.defaultView??globalThis).Image(),own=globalThis.__lookBytes?.('cave-rock.webp'),url=own?URL.createObjectURL(new Blob([own])):null;image.decoding='async';image.src=url??ROCK;try{await image.decode();}finally{if(url)URL.revokeObjectURL(url);}
  if(scene.isDisposed)return;await turn();if(scene.isDisposed)return;
  const canvas=doc.createElement('canvas');canvas.width=canvas.height=2*n;const pen=canvas.getContext('2d',{willReadFrequently:true});pen.drawImage(image,0,0);const pixels=pen.getImageData(0,0,2*n,2*n).data;canvas.width=canvas.height=0;
  if(scene.isDisposed)return;await turn();if(scene.isDisposed)return;
  const all=new Uint8Array(n*n*4),w=2*n,q0=0,q1=n,q2=w*n,q3=w*n+n;
  for(let row0=0;row0<n;row0+=128){
   const row1=Math.min(n,row0+128);
   for(let r=row0;r<row1;r++)for(let c=0;c<n;c++){const k=(r*n+c)*4,s=r*w+c;all[k]=pixels[(s+q0)*4];all[k+1]=pixels[(s+q1)*4];all[k+2]=pixels[(s+q2)*4];all[k+3]=pixels[(s+q3)*4];}
   if(row1<n){await turn();if(scene.isDisposed)return;}
  }
  const t=RawTexture.CreateRGBATexture(all,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.name='cave-rock';t.wrapU=t.wrapV=Texture.WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=4;t.gammaSpace=false;p.rock=t;
 })().catch(error=>console.warn('[MoonForest 0.4] the stone of the cave did not come',error));
}
function askForLand(scene){const p=picturesOf(scene);if(!p.real||!globalThis.document?.createElement)return;p.landDone=false;const art=p.land=groundArt({scene,asset:name=>LOOK_FILES[name]}),done=()=>{if(p.land===art)p.landDone=true;};art.promise.then(done,done);}
/** Whoever enters: what has not come so far is asked for once more. */
function enterPictures(scene){const p=picturesOf(scene);if(!p.rock)p.asked=false;askForRock(scene);if(!p.land||p.landDone&&!p.land.ready)askForLand(scene);}
/** What the paint reads now, in `out`: {layers, rock, whole}. */
function picturesNow(scene,out){
 const p=picturesOf(scene),land=p.land;if(land&&p.landDone&&!land.ready&&!land.failed)askForLand(scene);// let go of by its owner (the look was switched off), not failed: once more
 const there=!!(land?.ready&&land.layers?.getInternalTexture()),own=p.rock?.getInternalTexture()?p.rock:null;out.layers=there?land.layers:p.layer;out.rock=own??p.grey;out.whole=there&&own?1:0;return out;
}
const beat={t:0};// seconds of the visit, for water that runs in the paint
const lampOf=(world,out)=>{const p=world.caveFog?.playerView,on=p?.w>0?1:0;out[0]=p?.x??0;out[1]=p?.y??0;out[2]=p?.z??0;out[3]=on;return out;};

// ----- the floor: the ground mesh every map has, but only where one walks
export function createCaveGround(scene,terrain){
 const made=newCave()?.floor,g=made??floorMesh(terrain),mesh=new Mesh('forest-floor',scene),data=new VertexData();
 data.positions=g.positions;data.normals=g.normals;data.indices=g.indices;const uv=new Float32Array(g.positions.length/3*2);for(let i=0;i<uv.length/2;i++){uv[i*2]=(g.positions[i*3]+terrain.half)/terrain.size;uv[i*2+1]=(g.positions[i*3+2]+terrain.half)/terrain.size;}data.uvs=uv;data.applyToMesh(mesh,false);
 mesh.metadata={caveNewGround:true};return mesh;
}
const wear=(mesh,coat)=>{const engine=mesh.getEngine();for(const [name,data] of [['caveLight',coat.light],['caveKind',coat.kind],['caveTint',coat.tint],['caveWay',coat.way]])mesh.setVerticesBuffer(new VertexBuffer(engine,data,name,{updatable:false,size:4,type:VertexBuffer.UNSIGNED_BYTE,normalized:true}));};
class CaveFloorPaint extends MaterialPluginBase{
 constructor(material,world){super(material,'CaveNewFloor',330,{MOONFOREST_CAVE_NEW:true},true,true);this.doNotSerialize=true;this.world=world;this.lamp=[0,0,0,0];this.now={};this.active=true;}
 getClassName(){return 'MoonforestCaveFloorPaint';}
 getAttributes(attributes){attributes.push('caveLight','caveKind','caveTint','caveWay');}
 getSamplers(samplers){samplers.push('caveStoneArt','caveRockArt');}
 getUniforms(){return {ubo:[{name:'caveLamp',size:4,type:'vec4'},{name:'caveArt',size:1,type:'float'},{name:'caveTime',size:1,type:'float'}],fragment:'uniform vec4 caveLamp;uniform float caveArt;uniform float caveTime;'};}
 bindForSubMesh(buffer){const now=picturesNow(this._material.getScene(),this.now),l=lampOf(this.world,this.lamp);buffer.updateFloat4('caveLamp',l[0],l[1],l[2],l[3]);buffer.updateFloat('caveArt',now.whole);buffer.updateFloat('caveTime',beat.t);buffer.setTexture('caveStoneArt',now.layers);buffer.setTexture('caveRockArt',now.rock);}
 getCustomCode(type){
  if(type==='vertex')return {CUSTOM_VERTEX_DEFINITIONS:'attribute vec4 caveLight;attribute vec4 caveKind;attribute vec4 caveTint;attribute vec4 caveWay;varying vec4 vCaveLight;varying vec4 vCaveKind;varying vec4 vCaveTint;varying vec4 vCaveWay;',CUSTOM_VERTEX_MAIN_END:`vCaveLight=caveLight;vCaveKind=caveKind;vCaveTint=vec4(caveTint.rgb*${(1/TINT_SCALE).toFixed(4)},caveTint.a);vCaveWay=vec4(caveWay.xyz*2.-1.,caveWay.w);`};
  return {CUSTOM_FRAGMENT_DEFINITIONS:'precision highp sampler2DArray;varying vec4 vCaveLight;varying vec4 vCaveKind;varying vec4 vCaveTint;varying vec4 vCaveWay;'+STONE_PAINT_GLSL,
   CUSTOM_FRAGMENT_BEFORE_FOG:`float caveShade=1.;if(numLights>0.)caveShade=clamp(1.-numLights*(1.-aggShadow),0.,1.);
#ifdef NORMAL
color.rgb=caveStonePaint(vPositionW,normalW,vCaveLight,vCaveKind,vCaveTint,vCaveWay,vEyePosition.xyz,caveLamp,caveShade);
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
attribute vec3 position;attribute vec3 normal;attribute vec4 caveLight;attribute vec4 caveKind;attribute vec4 caveTint;attribute vec4 caveWay;
uniform mat4 world,viewProjection;uniform vec3 eye;uniform vec4 caveLamp;varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec4 vK;varying vec4 vT;varying vec4 vW;
${GIVE_GLSL}
// (vP stays where the point was: the paint does not swim over a stone that draws back)
void main(){vec4 at=world*vec4(position,1.);vP=at.xyz;vN=mat3(world)*normal;vL=caveLight;vK=caveKind;vT=vec4(caveTint.rgb*${(1/TINT_SCALE).toFixed(4)},caveTint.a);vW=vec4(caveWay.xyz*2.-1.,caveWay.w);
 float go=caveGive(at.xyz,caveKind.zw,caveWay.w,eye,caveLamp);at.y+=go;if(caveGives(caveWay.w))vK.zw=vec2(0.);gl_Position=viewProjection*at;}`;
const ROCK_FRAGMENT=`precision highp float;precision highp sampler2DArray;
varying vec3 vP;varying vec3 vN;varying vec4 vL;varying vec4 vK;varying vec4 vT;varying vec4 vW;
uniform vec3 eye;uniform vec4 caveLamp;uniform float caveArt,caveTime;
${STONE_PAINT_GLSL}
void main(){gl_FragColor=vec4(caveStonePaint(vP,vN,vL,vK,vT,vW,eye,caveLamp,1.),1.);}`;
export function createRockMaterial(scene,world){
 const material=new ShaderMaterial('cave-new-rock',scene,{vertexSource:ROCK_VERTEX,fragmentSource:ROCK_FRAGMENT},{attributes:['position','normal','caveLight','caveKind','caveTint','caveWay'],uniforms:['world','viewProjection','eye','caveLamp','caveArt','caveTime'],samplers:['caveStoneArt','caveRockArt']}),lamp=[0,0,0,0],now={},own=picturesOf(scene);
 // (the material itself holds the two single texels only, which nobody takes away: so it is ready as soon as its program is, whatever the pictures do)
 if(own.real){material.setTexture('caveStoneArt',own.layer);material.setTexture('caveRockArt',own.grey);}material.setFloat('caveArt',0);
 // Bind per-pass uniforms and textures once per (renderId, pass) rather than once for each of the 64 rock submeshes.
 let lastRid=-1,lastPass=-1,lastEffect=null;
 material.onBindObservable.add(()=>{const e=material.getEffect();if(!e)return;const pass=scene._mirroredCameraPosition?1:0,rid=scene.getRenderId?.()??-1;if(rid>=0&&rid===lastRid&&pass===lastPass&&e===lastEffect)return;lastRid=rid;lastPass=pass;lastEffect=e;picturesNow(scene,now);const l=lampOf(world,lamp),c=scene._mirroredCameraPosition??(world.camera??scene.activeCamera).globalPosition;e.setVector3('eye',c);e.setFloat4('caveLamp',l[0],l[1],l[2],l[3]);e.setFloat('caveTime',beat.t);e.setFloat('caveArt',now.whole);if(own.real)e.setTexture('caveStoneArt',now.layers);e.setTexture('caveRockArt',now.rock);});
 return material;
}
function rockMesh(scene,world,rock,material){
 const mesh=new Mesh('cave-new-rock',scene),data=new VertexData();data.positions=rock.positions;data.normals=rock.normals;data.indices=rock.indices;data.applyToMesh(mesh,false);wear(mesh,rock);
 mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={caveNoShadow:true,caveRock:true};mesh.releaseSubMeshes();const n=rock.positions.length/3;for(const t of rock.tiles)new SubMesh(0,0,n,t.start,t.count,mesh);
 return mesh;
}

// ----- what one sees through the ways out: the wood at night before the mouth, the dawn beyond the gap. Painted by formula on one sheet each, a little behind the opening
const OUT_VERTEX=`precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;uniform mat4 viewProjection;varying vec2 vU;varying vec4 vC;varying vec3 vP;void main(){vU=uv;vC=color;vP=position;gl_Position=viewProjection*vec4(position,1.);}`;
// how much further apart two places are across the sheet than up it, for the same number (outside() below makes the sheets)
const SHEET=(()=>{const o=OUTLETS[0];return ((o.high*3.4+1.8)/1.05/((o.wide*1.9+1.4)*2/2.6)).toFixed(3);})();
// where the moon stands on the sheet: the only stretch of sky that is seen whole, under the lintel, from every place one first stands at (measured from six of them, 30 Dec 2026: up to .54, from .02 to .24)
const MOON=['.140','.496'];
const OUT_FRAGMENT=`precision highp float;varying vec2 vU;varying vec4 vC;varying vec3 vP;uniform float time;uniform vec3 eye;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
// a row of firs: x along it, y up from their foot, how high, how far apart. Each its own height, a bare foot, branches in storeys that hang down and thin out toward the tip. 1 inside
// The wood stands lower round the place of the moon (${MOON[0]}): it is never on a tip. o: how far the row is moved
float firs(vec2 q,vec2 o,float seed,float high,float wide){vec2 p=q-o;float on=0.;for(int k=-1;k<=1;k++){float i=floor(p.x/wide)+float(k),r=h(vec2(i,seed)),at=(i+.5+(r-.5)*.62)*wide,x=p.x-at,top=min(high*(.66+.50*h(vec2(i,seed+4.))),.345+.10*h(vec2(i,seed+7.))+1.05*max(0.,abs(at+o.x-${MOON[0]})-.13)-o.y),y=p.y/top;if(y>1.)continue;
 float t=1.-y,out_=abs(x)/wide,s=fract(t*(15.+9.*r)-out_*1.5+n(vec2(i*5.+x/wide*3.,t*8.))*.6),wide_=wide*(.36+.16*r)*pow(t,.80)*(.60+.40*s)*(.74+.52*n(vec2(t*46.+i*7.,x>0.?3.:9.)));on=max(on,smoothstep(.0030,-.0030,abs(x)-max(wide_*smoothstep(.02,.10,y),wide*.026*(.3+t))));}return on;}
// hills one behind the other, as the plains have them on their rim: how high the line of the land is here
float ridge(float x,float seed,float high,float wide){return high*(.42+.58*(n(vec2(x/wide+seed,seed))*.62+n(vec2(x/wide*2.7+seed*3.,5.))*.27+n(vec2(x/wide*7.+seed,9.))*.11));}
void main(){float dawn=vC.r;vec2 p=vec2((vU.x-.5)*2.6,vU.y*1.05-.06);vec3 c;
 if(dawn<.5){
  c=mix(vec3(.120,.195,.255),vec3(.060,.100,.185),smoothstep(.18,.50,p.y));c=mix(c,vec3(.022,.038,.090),smoothstep(.45,.95,p.y));
  // the moon and its haze (SHEET: a circle stays one)
  vec2 q=(p-vec2(${MOON}))*vec2(1.,${SHEET});float disc=smoothstep(.052,.047,length(q));c+=vec3(.20,.25,.30)*exp(-length(q)*3.4)*1.15;c=mix(c,vec3(.93,.96,.95)*(.86+.14*smoothstep(.30,.62,n(q*34.+4.))),disc);
  c+=vec3(.55,.62,.75)*step(.9965,h(floor(p*vec2(70.,64.))))*smoothstep(.45,.7,p.y)*(.6+.4*sin(time*1.7+p.x*40.));
  float cloud=smoothstep(.46,.80,n(vec2(p.x*1.3+time*.004,p.y*6.))*.7+n(vec2(p.x*3.7,p.y*15.))*.3);c=mix(c,vec3(.085,.115,.150),cloud*.5);
  // three rows of firs, each nearer and darker, the night's mist lying between them
  c=mix(c,vec3(.066,.104,.140),firs(p,vec2(.3,.10),2.,.44,.070)*.85);c=mix(c,vec3(.110,.158,.186),smoothstep(.46,.14,p.y)*(.30+.50*n(vec2(p.x*1.5-time*.010,p.y*4.+4.))));
  c=mix(c,vec3(.032,.054,.076),firs(p,vec2(-.1,.04),7.,.50,.128)*.95);c=mix(c,vec3(.098,.140,.162),smoothstep(.34,.08,p.y)*(.22+.48*n(vec2(p.x*1.9+time*.013,p.y*5.+9.))));
  c=mix(c,vec3(.010,.018,.028),firs(p,vec2(.05,-.02),13.,.60,.230)*.98);c=mix(c,vec3(.050,.072,.084),smoothstep(.22,.02,p.y)*.70);
 }else{
  // the first light: gold under the rim of the land, rose over it, the night still blue above
  c=mix(vec3(1.0,.64,.34),vec3(.95,.50,.42),smoothstep(.26,.46,p.y));c=mix(c,vec3(.52,.38,.52),smoothstep(.42,.66,p.y));c=mix(c,vec3(.23,.25,.45),smoothstep(.62,.98,p.y));
  c+=vec3(.60,.34,.12)*exp(-length((p-vec2(-.18,.31))*vec2(.9,2.4))*3.4);
  float band=smoothstep(.52,.74,n(vec2(p.x*.9+time*.003,p.y*11.+3.))*.68+n(vec2(p.x*3.1,p.y*27.))*.32)*smoothstep(.36,.50,p.y);c=mix(c,mix(vec3(1.0,.66,.46),vec3(.48,.36,.50),smoothstep(.46,.80,p.y)),band*.62);
  float a=ridge(p.x,3.,.40,.75),b=ridge(p.x+2.,8.,.32,.52),d=ridge(p.x+5.,13.,.235,.40),e=ridge(p.x+9.,21.,.15,.33);
  c=mix(c,vec3(.72,.44,.45),smoothstep(.004,-.004,p.y-a));c=mix(c,vec3(.52,.33,.38),smoothstep(.004,-.004,p.y-b));c=mix(c,vec3(.93,.58,.42),smoothstep(b+.02,b-.12,p.y)*smoothstep(d-.02,d+.05,p.y)*.5);
  c=mix(c,vec3(.31,.215,.265),smoothstep(.004,-.004,p.y-d));c=mix(c,vec3(.86,.54,.40),smoothstep(d+.01,d-.09,p.y)*smoothstep(e-.02,e+.04,p.y)*.42);c=mix(c,vec3(.135,.105,.110),smoothstep(.004,-.004,p.y-e-.018*n(vec2(p.x*60.,3.))));
 }
 gl_FragColor=vec4(pow(c,vec3(.80)),1.);}`;
export function outside(scene){
 const P=[],U=[],K=[],I=[];for(const o of OUTLETS){const [ax,,az]=o.a,[bx,by,bz]=o.b,dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),X=dx/l,Z=dz/l,cx=bx-X*1.2,cz=bz-Z*1.2,w=o.wide*1.9+1.4,y0=by-o.high*1.6-.6,y1=by+o.high*1.8+1.2,s=P.length/3,dawn=o.sky==='dawn'?1:0;for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){P.push(cx+Z*(u-.5)*2*w,y0+(y1-y0)*v,cz-X*(u-.5)*2*w);U.push(u,v);K.push(dawn,0,0,1);}I.push(s,s+1,s+2,s,s+2,s+3);}
 const mesh=new Mesh('cave-new-outside',scene),data=new VertexData();data.positions=P;data.uvs=U;data.colors=K;data.indices=I;data.applyToMesh(mesh,false);
 const material=new ShaderMaterial('cave-new-outside',scene,{vertexSource:OUT_VERTEX,fragmentSource:OUT_FRAGMENT},{attributes:['position','uv','color'],uniforms:['viewProjection','time','eye']});material.backFaceCulling=false;material.setFloat('time',0);material.setVector3('eye',Vector3.Zero());
 mesh.material=material;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={caveNoShadow:true};return {mesh,material};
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
 const scene=world.scene;enterPictures(scene);world.caveRock=struckRock;const material=createRockMaterial(scene,world),gemsMaterial=createGemMaterial(scene,world);const open=outside(scene);let mesh=null,stones=null,things=null,gone=false,hidden=false;const doors=new Map();
 scene.clearColor=new Color4(.012,.020,.050,1);
 const meshes=()=>[mesh,stones,open.mesh].filter(m=>m&&!m.isDisposed()),still=()=>{for(const id of ['dawn',...BARS.map(b=>b.id)])for(const [m,seen] of things?.seen(id)??[])m.setEnabled(seen&&!hidden);};
 let tileMeta=[],sortX=1e9,sortY=1e9,sortZ=1e9;
 function sortTiles(eye){
  if(!mesh||mesh.isDisposed()||!tileMeta.length||!eye)return;
  const dx=eye.x-sortX,dy=eye.y-sortY,dz=eye.z-sortZ;if(dx*dx+dy*dy+dz*dz<3.24)return;
  sortX=eye.x;sortY=eye.y;sortZ=eye.z;
  for(let i=0;i<tileMeta.length;i++){const t=tileMeta[i],tx=t.x-sortX,ty=t.y-sortY,tz=t.z-sortZ;t.d=tx*tx+ty*ty+tz*tz;}
  tileMeta.sort((a,b)=>a.d-b.d);
  const list=mesh.subMeshes;for(let i=0;i<tileMeta.length;i++)list[i]=tileMeta[i].sub;
 }
 const dress=made=>{
  if(gone||mesh)return;mesh=rockMesh(scene,world,made.rock,material);
  tileMeta=mesh.subMeshes.map(sub=>{const c=sub.getBoundingInfo().boundingBox.centerWorld;return {sub,x:c.x,y:c.y,z:c.z,d:0};});sortX=1e9;
  stones=gemMesh(scene,'cave-new-stones',made.stones??stonesGeometry(),gemsMaterial);stones.freezeWorldMatrix();for(const m of meshes())m.setEnabled(!hidden);
  things=shutThings(scene,world,material,gemsMaterial,made);for(const [id,k] of doors)things.pose(id,k);still();
  if(world.ground?.metadata?.caveNewGround&&!world.ground.isDisposed()&&world.ground.getTotalVertices()===made.floor.positions.length/3)wear(world.ground,made.floor);
  sortTiles(world.camera?.globalPosition);
 };
 const ready=newCave()?(dress(newCave()),Promise.resolve(true)):prepareNewCave().then(made=>{dress(made);return !gone;});ready.catch(error=>console.error('[MoonForest 0.4] the new cave could not be grown',error));
 let clock=0;const right=Vector3.Right(),up=Vector3.Up();
 return {
  water,ready,attachMaterial:m=>style.attach(m),places:()=>({rock:mesh,rockMaterial:material,stones,stonesMaterial:gemsMaterial,lights:lights()}),
  // doors.js: how far a shut thing has gone (0 it stands, 1 it is no more). What is said before the cave has been grown holds when it has.
  shut:{set(id,k){k=Math.max(0,Math.min(1,k));if(doors.get(id)===k)return;doors.set(id,k);if(things){things.pose(id,k);for(const [m,seen] of things.seen(id))m.setEnabled(seen&&!hidden);}},get:id=>doors.get(id)??0},
  setDomainHidden(next){next=next===true;if(next===hidden)return;hidden=next;water.setEnabled(!next);for(const m of meshes())m.setEnabled(!next);still();for(const g of glows)g.setEnabled(!next);if(supports?.mesh&&!supports.mesh.isDisposed?.())supports.mesh.setEnabled(!next);},
  activateLaboratoryGeometry:()=>false,
  tick(time){if(hidden)return;clock=beat.t=time;gemsMaterial.setFloat('time',clock);open.material.setFloat('time',clock);water.tick(time);const m=world.camera.getWorldMatrix().m;right.set(m[0],m[1],m[2]);up.set(m[4],m[5],m[6]);facing(right,up);sortTiles(world.camera.globalPosition);},
  inspect:()=>({...style.inspect(),paintedLight:paint.inspect(),newCave:inspectNewCave(),domainHidden:hidden}),
  dispose(){if(gone)return;gone=true;tileMeta=[];if(world.caveRock===struckRock)world.caveRock=null;mesh?.dispose();stones?.dispose();things?.dispose();open.mesh.dispose();open.material.dispose();material.dispose();gemsMaterial.dispose();for(const g of glows)g.dispose();supports?.dispose?.();style.dispose();water.dispose();paint.dispose();if(!lookOn())releaseGroundArt(scene);/* (with the look off nobody else would) */},
 };
}
