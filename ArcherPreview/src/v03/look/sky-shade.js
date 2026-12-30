// "softshadow": the shade of everything that stands on a map, laid over the whole land ONCE (a 1024 px picture of the map seen from above), instead of being drawn into a shadow map again and again.
// The key light never turns on a map, so this stays right all day; it reaches to the horizon, where the game's own shadow map ends 28 m round the player.
//  r: the sun past trunks, rocks, walls, fences, houses. Sixteen rays into the sun's disc at every point: sharp at the foot, softer with the distance to what gives the shade.
//  b: the open sky straight above: 0 under a roof and its eaves, what a crown lets through, 1 in the open (for snow, look/ground-snow-glsl.js).
//  g: the sun through the crowns: how much of it comes down there. The shader of the ground breaks that into flecks of light with the leaf pattern of the noise tile (sky-glsl.js lkSunOnGround), so that a coarse picture gives crisp dapple.
// Near by the game's own map goes on giving the shadows of figures and of solid things (scene-lighting.js); crowns do not belong into it any more.
// Everything is worked out from simple bodies (ellipsoids, posts, boxes) and the height of the land under every point: no model has to be there, and a tree that falls costs one new picture (about a millisecond on the graphics chip).
// Lifetime: one visit of one map (index.js): dispose() frees the picture (5.3 MB), the height picture (0.2 MB) and one mesh of a few hundred squares.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Color4} from '@babylonjs/core/Maths/math.color.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget.js';
import {bare} from './sky-glsl.js';
import {VISTA_GROUND,vistaNetHeight,vistaNetReady} from '../village-plains-vista.js';

// What the game's models measure at scale 1, metres: wide, high, deep (public/assets/*.json: bounds and height). b: a box, r: a round body.
const SOLID=Object.freeze({
 'rock-01-mossy-boulder':['r',3.43,2.2,3.61],'rock-02-jagged-outcrop':['r',4.75,4.5,3.46],'forest-06-witch-cave-mouth':['r',7.47,5.5,5.55],'forest-03-fallen-log':['b',4.5,1.15,1.05],
 'rail-fence':['b',3.78,1.1,.16],'covered-wagon':['b',2.69,3.1,5.45],'crate-barrel-cluster':['b',1.6,1.4,1.6],waypost:['b',.34,2.2,.24],handcart:['b',1.8,1.0,2.6],firewood:['b',2.1,1.1,1],
 'house-01-cottage':['h',5.11,6,5.99],'house-02-tall-home':['h',5.61,8,4.4],'house-03-workshop':['h',5.87,5,4.36],'house-04-forest-hut':['h',4.3,5,4.08],chapel:['h',6.87,10,8.38],watchtower:['b',2.6,8,3.2],well:['h',3,3.6,2.4],'market-stall':['h',3.7,3.2,2.6],
 'wall-01-straight':['b',5.24,1.8,.8],'wall-02-corner':['b',4.46,1.6,4.05],'wall-03-breached':['b',3.32,1.3,.7],'wood-01-palisade':['b',2.9,2.6,.45],'wood-02-cross-barricade':['b',2.47,1.1,.28],'wood-03-plank-gate':['b',4.29,3.4,.5],
});
// A roof on posts: whoever stands beside it stands in the sun, though within the box it is reckoned with (figure-shade.js). 1: only its roof gives shade. 2: none worth a whole figure's: the well's little roof (she turned dark on bright sand beside it).
const AIRY=Object.freeze({'market-stall':1,well:2});
// Trees of the present game, for as long as nobody has given better ones: crown radius, foot and top of the crown, trunk; how thick the crown is.
const TREES=Object.freeze({'tree-01-round-oak':[4.1,3.2,8.8,.6,1],'tree-02-slender-pine':[2.5,1.6,11.6,.34,1.05],'forest-01-sickly-oak':[2.5,2.4,5.8,.42,.5],'forest-02-dead-tree':[1.9,2.2,5.6,.32,.16],bush:[.95,.05,1.25,0,1.1],'forest-05-thorn-bramble':[1.1,0,1.2,0,.7]});
const KINDS=[1,1.05,.92,1.1,.16],BARE=[.15,1.05,.15,.22,.16];   // spots[7]: broad, fir, cherry, bush, dead. BARE: the same without leaves: in winter all but the firs, in autumn the cherries
const VERTEX=bare(`precision highp float;
attribute vec3 position;attribute vec4 body;attribute vec4 form;attribute vec4 field;
uniform vec4 land;varying vec4 vBody;varying vec4 vForm;varying float vKind;varying vec2 vAt;
void main(){vec2 at=field.xy+(position.xz)*field.zw;vAt=at;vBody=body;vForm=form;vKind=position.y;gl_Position=vec4((at-land.xy)*land.z*2.-1.,0.,1.);}`);
const FRAGMENT=bare(`precision highp float;
varying vec4 vBody;varying vec4 vForm;varying float vKind;varying vec2 vAt;
uniform vec4 land;uniform vec3 toward;uniform vec4 grid;uniform sampler2D heights;uniform sampler2D tile;uniform float crowns;
float read(vec2 c){vec4 v=texture2D(heights,(c+.5)/grid.x);return (v.r*255.*256.+v.g*255.)/65535.*grid.w+grid.z;}
float ground(vec2 at){vec2 g=vec2(at.x-land.x,land.w-at.y)*grid.y,i=floor(g),f=g-i;return mix(mix(read(i),read(i+vec2(1.,0.)),f.x),mix(read(i+vec2(0.,1.)),read(i+vec2(1.,1.)),f.x),f.y);}
float ray(vec3 o,vec3 d){
 float c=cos(vForm.w),s=sin(vForm.w);o=vec3(c*o.x-s*o.z,o.y,s*o.x+c*o.z);d=vec3(c*d.x-s*d.z,d.y,s*d.x+c*d.z);
 if(vBody.w<1.5){vec3 q=o/vForm.xyz,e=d/vForm.xyz;float ee=dot(e,e),t=-dot(q,e)/ee,m=dot(q,q)-t*t*ee;return t>0.&&m<1.?1.:0.;}
 vec3 half_=vForm.xyz,a=(-half_-o)/d,b=(half_-o)/d,lo=min(a,b),hi=max(a,b);float n=max(lo.x,max(lo.y,lo.z)),f=min(hi.x,min(hi.y,hi.z));float hit=n<f&&f>0.?1.:0.;
 if(vBody.w>2.5&&hit<.5){
  // a roof: a prism over the box, its ridge along x
  float top=half_.y,rise=half_.y*.85;vec3 oo=o-vec3(0.,top,0.);
  for(int i=0;i<6;i++){float h=(float(i)+.5)/6.*rise,t=(h-oo.y)/d.y;vec3 p=oo+d*t;if(t>0.&&abs(p.x)<half_.x*1.08&&abs(p.z)<half_.z*1.12*(1.-h/rise))hit=1.;}
 }
 return hit;
}
void main(){
 vec3 p=vec3(vAt.x,ground(vAt)+.03,vAt.y),o=p-vBody.xyz;
 if(crowns>.5){
  // through the crown: how much leaf the way to the sun has to pass. Its edge swells and sinks as clumps of leaves do.
  float lump=texture2D(tile,(vAt+vBody.xz*.37)*.071).r-.5,small=texture2D(tile,vAt*.17).r-.5;vec3 r=vForm.xyz*(1.06+lump*.62+small*.30),q=o/r,e=toward/r;float ee=dot(e,e),t=-dot(q,e)/ee,m=dot(q,q)-t*t*ee;
  // (thinner towards the rim, as crowns are: a small tree's shade 25 m off looked like a hole in the road)
  float chord=t>0.?2.*pow(max(0.,1.-m),.95)/sqrt(ee):0.;float open=exp(-chord*vForm.w*.34);
  // and from straight above: what of the sky comes through
  float over=dot(o.xz/(r.xz*1.12),o.xz/(r.xz*1.12)),shed=exp(-2.*r.y*sqrt(max(0.,1.-over))*vForm.w*.16);gl_FragColor=vec4(1.,max(open,.10),max(shed,.14),1.);return;
 }
 vec3 side=normalize(cross(toward,vec3(0.,1.,0.))),up=cross(side,toward);float shut=0.;
 // sixteen rays over a disc wider than the real sun: a house's shade is crisp at the wall and melts over a stride at its far end, as the shade of the trees does
 for(int i=0;i<16;i++){float a=float(i)*2.39996,k=sqrt((float(i)+.5)/16.)*.042;shut+=ray(o,normalize(toward+side*cos(a)*k+up*sin(a)*k));}
 // under a house's roof, half a metre beyond its walls, nothing falls
 float roof=1.;if(vBody.w>2.5){float c=cos(vForm.w),s=sin(vForm.w);vec2 e=max(abs(vec2(c*o.x-s*o.z,s*o.x+c*o.z))-vForm.xz*1.10,0.);roof=smoothstep(.05,.60,length(e));}
 gl_FragColor=vec4(1.-shut/16.,1.,roof,1.);
}`);
const SIZE=1024;
const THIN=.15;   // a slim stem's shade is still seen: it ties the shade of the crown to its tree
// On the way to the forest road the game turns the light, a little in every frame (plains-boundary-atmosphere.js). A dot of this picture is 28 cm wide: below one degree even the tip of the tallest tree's shade moves by no more than half of one.
// So it is laid anew at every full degree, and once more when the light has come to rest; a turn asks only where each shade lies now, what stands there stays.
const DEGREE=Math.cos(Math.PI/200),REST=.25;   // a little below one, so that two steps of half a degree are enough
// From the village's gate one sees the plains (village-plains-vista.js): what stands there has its shade there as well, as on the plains themselves. The village's picture reaches BEYOND metres on past its northern edge (a dot of it is
// 23 cm wide then, 28 on the plains), and from the edge on it alone holds, near by too: nothing out there throws a live shadow. (Author, 2026-12-30: the meadow behind the border lay in full sun under all its trees.)
export const BEYOND=72,seesPlains=map=>map?.mapId==='village'&&(map.placements??[]).some(p=>p.villagePlainsOutskirts===true);
const EDGE=VISTA_GROUND.minZ,netAt=(x,z)=>vistaNetHeight(x<-63.99?-63.99:x>63.98?63.98:x,z<EDGE?EDGE:z>EDGE+63.98?EDGE+63.98:z);
export function createShade({scene,engine,map,light}){
 if(!(engine.webGLVersion>=2)||!map?.terrain?.heightAt)return null;
 const terrain=map.terrain,over=seesPlains(map)?BEYOND:0,own2=(terrain.size??288)/2,span=own2*2+over,half=span/2,south=-own2,north=south+span,crowns=[],solids=[],dir=light.sun.toward,laid=new Vector3(),seen=new Vector3();let own=null,still=0,stale=true,due=false,ready=false,disposed=false,wait=0,count=0,known=-1,bareNow=0;
 // the height of the land, 16 bits in two bytes. Beyond the gate it is the net that is drawn there; that comes with the village's models, a moment after the map (asked once a second)
 const G=Math.min(256,over?span+1:(terrain.subdivisions??160)+1),step=span/(G-1),px=new Uint8Array(G*G*4),H=new Float32Array(G*G);let lo=0,range=1,netIn=!over;
 const heightAt=(x,z)=>{if(over&&z>EDGE){const h=netAt(x,z);return Number.isFinite(h)?h:terrain.heightAt(x,EDGE)??0;}return terrain.heightAt(x,z)??0;};
 function survey(){
  let hi=-Infinity;lo=Infinity;for(let j=0;j<G;j++)for(let i=0;i<G;i++){const h=heightAt(-half+i*step,north-j*step);H[j*G+i]=h;if(h<lo)lo=h;if(h>hi)hi=h;}range=Math.max(.01,hi-lo);
  for(let i=0;i<H.length;i++){const v=Math.round((H[i]-lo)/range*65535);px[i*4]=v>>8;px[i*4+1]=v&255;px[i*4+3]=255;}netIn||=vistaNetReady();
 }
 survey();
 const heights=RawTexture.CreateRGBATexture(px,G,G,scene,false,false,Texture.NEAREST_SAMPLINGMODE);heights.name='look-heights';heights.wrapU=heights.wrapV=Texture.CLAMP_ADDRESSMODE;
 const target=new RenderTargetTexture('look-shade',SIZE,scene,{generateMipMaps:true,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,format:Constants.TEXTUREFORMAT_RGBA,samplingMode:Texture.TRILINEAR_SAMPLINGMODE,generateDepthBuffer:false,generateStencilBuffer:false});
 target.renderList=[];target.clearColor=new Color4(1,1,1,1);target.wrapU=target.wrapV=Texture.CLAMP_ADDRESSMODE;target.anisotropicFilteringLevel=4;target.renderParticles=target.renderSprites=false;target.ignoreCameraViewport=true;
 const make=name=>{
  const mesh=new Mesh(name,scene),d=new VertexData();d.positions=[0,0,0,1,0,0,1,0,1,0,0,1];d.indices=[0,1,2,0,2,3];d.applyToMesh(mesh);mesh.isPickable=false;mesh.layerMask=0;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.thinInstanceSetBuffer('matrix',null,16);
  const m=new ShaderMaterial(name,scene,{vertexSource:VERTEX,fragmentSource:FRAGMENT},{attributes:['position','body','form','field'],uniforms:['land','toward','grid','crowns'],samplers:['heights','tile'],needAlphaBlending:true});
  m.backFaceCulling=false;m.disableDepthWrite=true;m.alphaMode=Constants.ALPHA_MULTIPLY;m.setVector4('land',new Vector4(-half,south,1/span,north));m.setVector4('grid',new Vector4(G,1/step,lo,range));m.setTexture('heights',heights);m.setTexture('tile',light.tile);m.setFloat('crowns',name==='look-shade-crowns'?1:0);mesh.material=m;target.renderList.push(mesh);return mesh;
 };
 const fields=new Map(),crownMesh=make('look-shade-crowns'),solidMesh=make('look-shade-solids'),both=[crownMesh,solidMesh];
 function lay(mesh,list){
  const n=list.length;mesh.setEnabled(n>0);fields.set(mesh,null);if(!n){mesh.thinInstanceCount=0;return;}
  const matrix=new Float32Array(n*16),body=new Float32Array(n*4),form=new Float32Array(n*4),field=new Float32Array(n*4);
  list.forEach((b,i)=>{
   matrix[i*16]=matrix[i*16+5]=matrix[i*16+10]=matrix[i*16+15]=1;body.set([b.x,b.y,b.z,b.type],i*4);form.set([b.rx,b.ry,b.rz,b.last],i*4);
  });
  aim(list,field);fields.set(mesh,field);
  mesh.thinInstanceSetBuffer('matrix',matrix,16,true);mesh.thinInstanceSetBuffer('body',body,4,true);mesh.thinInstanceSetBuffer('form',form,4,true);mesh.thinInstanceSetBuffer('field',field,4,false);
 }
 // where its shade can lie: from its foot to the end of the longest ray, and room for its girth, its lumps and a slope
 function aim(list,field){
  const ax=-dir.x/Math.max(.2,dir.y),az=-dir.z/Math.max(.2,dir.y);
  for(let i=0;i<list.length;i++){
   const b=list[i];
   const g=b.ground,wide=Math.hypot(b.rx,b.rz)*(b.type===0?1.5:1)+.6,low=Math.max(0,b.y-b.ry-g),high=b.y+b.ry*(b.type===3?2:1)*(b.type===0?1.35:1)-g+2.2,x0=Math.min(b.x,b.x+ax*low,b.x+ax*high)-wide,x1=Math.max(b.x,b.x+ax*low,b.x+ax*high)+wide,z0=Math.min(b.z,b.z+az*low,b.z+az*high)-wide,z1=Math.max(b.z,b.z+az*low,b.z+az*high)+wide;
   field[i*4]=x0;field[i*4+1]=z0;field[i*4+2]=x1-x0;field[i*4+3]=z1-z0;
  }
 }
 // The light has turned: every shade lies elsewhere, the bodies are the same.
 function turned(mesh,list){const field=fields.get(mesh);if(!field)return;aim(list,field);mesh.thinInstanceBufferUpdated('field');}
 function turn(){laid.copyFrom(dir);still=0;due=true;turned(crownMesh,crowns);turned(solidMesh,solids);}
 const crown=(x,y,z,reach,foot,top,thick)=>crowns.push({type:0,x,y:y+(foot+top)/2,z,rx:reach,ry:Math.max(.2,(top-foot)/2),rz:reach,last:thick,ground:y}),post=(x,y,z,r,h)=>solids.push({type:2,x,y:y+h/2,z,rx:r*.86,ry:h/2,rz:r*.86,last:0,ground:y});
 function gather(){
  crowns.length=solids.length=0;
  for(const p of map.placements??[]){
   const s=p.scale??1,tree=TREES[p.asset],solid=SOLID[p.asset];if(p.hidden||Math.abs(p.x)>half+12||p.z<south-12||p.z>north+12)continue;const y=p.elevation??heightAt(p.x,p.z);
   if(tree){if(!own){crown(p.x,y,p.z,tree[0]*s,tree[1]*s,tree[2]*s,tree[4]);if(tree[3])post(p.x,y,p.z,tree[3]*s,tree[1]*s+1);}continue;}
   if(!solid)continue;const [form,w,h,d]=solid,sx=p.length?p.length/w:s,sz=p.depth?p.depth/d:s,round=form==='r',house=form==='h',tall=house?h*.56:h;
   solids.push({type:round?1:house?3:2,x:p.x,y:round?y+h*s*.18:y+tall*s/2,z:p.z,rx:w*sx/2*(round?.94:1),ry:round?h*s*.80:tall*s/2,rz:d*sz/2*(round?.94:1),last:p.yaw??0,ground:y,airy:AIRY[p.asset]??0});
  }
  if(own)for(let i=0;i<own.count;i++){const o=i*8,a=own.spots,kind=a[o+7]|0;if(Math.abs(a[o])>half+14||a[o+2]<south-14||a[o+2]>north+14)continue;crown(a[o],a[o+1],a[o+2],a[o+4],a[o+5],a[o+6],(bareNow===2||bareNow===1&&kind===2?BARE:KINDS)[kind]??1);if(a[o+3]>.05&&kind!==3)post(a[o],a[o+1],a[o+2],Math.max(THIN,a[o+3]),a[o+5]+1);}
  count=crowns.length+solids.length;known=map.placements?.length??0;lay(crownMesh,crowns);lay(solidMesh,solids);
 }
 const restored=engine.onContextRestoredObservable?.add(()=>{due=true;});
 const place={texture:target,x:-half,z:south,size:span,alone:over?EDGE:0};   // alone: from this z on only the baked shade holds (sky-glsl.js lkSunOnGround)
 return {
  texture:target,get ready(){return ready;},get count(){return count;},get crowns(){return crowns;},get solids(){return solids;},
  // The trees that are really drawn, eight numbers each: x, y, z, trunk radius, crown radius, foot of the crown, its top (both over the foot of the tree), kind (0 broad, 1 fir, 2 cherry, 3 bush, 4 dead).
  trees(spots,n=spots?spots.length/8:0){own=spots&&n>0?{spots,count:n}:null;stale=true;},
  // Something fell, or was built.
  dirty(){stale=true;},
  update(dt){
   if(disposed)return;if((wait-=dt)<0){wait=1;if((map.placements?.length??0)!==known)stale=true;if(!netIn&&vistaNetReady()){survey();heights.update(px);for(const mesh of both)mesh.material.setVector4('grid',new Vector4(G,1/step,lo,range));stale=true;}}
   const bare=light.snow?.bare??0;if(bare!==bareNow){bareNow=bare;stale=true;}
   if(stale){stale=false;due=true;laid.copyFrom(dir);still=0;gather();}
   // the picture quality turns the light (scene-lighting.js), and the way to the forest road does
   else if(laid.x!==dir.x||laid.y!==dir.y||laid.z!==dir.z){still=seen.x===dir.x&&seen.y===dir.y&&seen.z===dir.z?still+dt:0;if(still>=REST||Math.abs(laid.y-dir.y)>.005||laid.x*dir.x+laid.z*dir.z<DEGREE*Math.hypot(laid.x,laid.z)*Math.hypot(dir.x,dir.z))turn();}
   seen.copyFrom(dir);
   if(!due)return;for(const mesh of both)mesh.material.setVector3('toward',dir);
   for(const mesh of both)if(mesh.isEnabled()&&!mesh.material.isReady(mesh,true))return;
   target.render(false);due=false;if(!ready){ready=true;light.setShade(place);}
  },
  dispose(){if(disposed)return;disposed=true;engine.onContextRestoredObservable?.remove(restored);light.setShade(null);for(const mesh of both){mesh.material.dispose();mesh.dispose();}target.dispose();heights.dispose();},
 };
}
