// The land is kept while the lens rests (0.4, 2026-12-30). Off: ?reuse=0 (or ?fast=0).
//
// In a talk, reading or standing about, the lens stands still or drifts by a centimetre or two a second, and of all that is drawn only people, sparks and petals have really changed. By his own records of
// 23 to 28 December that is a bit more than half of the time he plays. So the land (ground, grass, trees, houses, sky, the painted distance: whatever is solid and stands still) is drawn into a picture of its own, colour
// and depth, and that picture is put down first in this and the next two pictures; people and all that is clear are drawn on top of it as ever. Grass and leaves then move twenty times a second.
//
// Nothing is moved about by its depth, so nothing can smear. The land is drawn anew, in the very picture in which it is noticed, when
//  - EVERY seconds of the told time are over,   - the lens has moved so far that something in the picture may stand more than MOST of a point beside its place,
//  - a piece of it has come, gone, moved or been painted over, or a switch of the look has changed,   - the picture has another size, or the graphics chip has lost everything,
//  - somebody has gone on by more than a step in a run: his shadow lies on the land,   - a quarter of a second has gone by on the wall, whatever the game tells of the time (a menu lies over it and something in it was changed).
// IN STRIPS (strips 3, the ordinary way): a picture in which the whole land is drawn costs its full price, the others less than half of it, and where the dear one does not fit into a sixtieth of a second the cheap ones do not help. So the land
// is cut into three upright strips, each with a small picture of its own, and in every picture one of them is drawn anew, the oldest, into a target no wider than itself (a chip that draws in tiles has a third of them to go through); then all three
// are put down. Every picture costs about the same, nothing is older than two pictures. In a storm, with a lens that drifts and on a slow phone it is two halves. A strip that is not right any more (a piece of it has gone, the lens has moved too far)
// is not waited for: what cannot be put down is drawn straight into the picture, as ever, so also then no picture costs much more than the usual one.
// A lens that really moves (a step, a turn, a cut) ends it at once: from that picture on everything is drawn as if this file were not there, until the lens has rested for CALM pictures. So does whoever runs before it (a fight).
// What moves by itself in the land (a flock, a door on its hinges, whatever is sent to the chip anew in every picture) is no longer land after a moment and is drawn like people, until it has stood still again.
//
// What can differ from the usual picture: behind the edge of a leaf or a blade somebody's outline is decided once a point, not four times (the kept depth has one value a point).
// What is clear (water, mist, petals, rain) is never kept: it lies over people as well. Only the three painted things behind everything (sky, hills, wood) are.
// Before the first time the chip has to show, on sixteen points and without anybody waiting for it, that it hands depth over and that what is put down hides what lies behind it (prove()). One that cannot draws as ever.
// Lifetime: with the look. Two pictures of the canvas's size, and a third with four samples a point only where the main picture has none to lend; made when the lens first rests, let go of with the map, with
// another size and with a lost context. Nothing is made in a picture.
import {EffectRenderer,EffectWrapper} from '@babylonjs/core/Materials/effectRenderer.js';
import {ThinTexture} from '@babylonjs/core/Materials/Textures/thinTexture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {SmartArray} from '@babylonjs/core/Misc/smartArray.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {WALK,createWalk} from './kept-walk.js';
import {strip} from './kept-strip.js';
import {Crops,Wedge,boxOf,cropOn} from './kept-crop.js';
import {marked,somebodys} from './kept-whose.js';

export const KEPT=Object.freeze({every:.042,most:1/2,calm:6,still:30,samples:4,
 // a storm bends the grass before the lens by some points in a picture: then the land is drawn for every second one. (gust: sky-light.js, 0..1)
 stormy:.025,gust:.45,
 // metres, and points of the picture, that somebody may have gone since the land was drawn: his shadow lies there. Whoever walks, runs or attacks stays below it (nobody sees a shadow two pictures late, looked at four times enlarged,
 // 2026-12-30); a gallop and whom the story sets down somewhere else do not.
 stride:.24,steps:6,
 // so many pictures in which a piece was sent anew, more than in which it was not, and it moves by itself
 stir:12,
 // seconds on the wall after which it is drawn anew whatever the game tells
 stale:.25,
 // strips: told seconds between two of them (one in every picture at sixty a second, one in every second at a hundred and twenty); halves instead of thirds when a picture takes longer than slow, in a storm, and when a third two pictures old
 // would lie more than finer of a point beside its place (a phone's points are a third as large as a computer's)
 turn:.010,slow:.0215,finer:.75,
 // the three behind everything are drawn before all else that is clear (sky.js, mountain-backdrop.js: alphaIndex -1000000, -500, -480; the water comes at -400)
 behind:-480,
 // the painted wood is a ring round the map's middle (mountain-backdrop.js: 142 m on the plains, 96 in the village, 84 in the forest): who stands within this share of it stands before it. Is somebody farther out, everything is drawn as ever
 wood:.9});
// The address: reuse=0 (or fast=0) turns it off for good, then not even the chip is asked; reuse=1 the whole land by turns, reuse=3 in strips, on whatever machine. (Read here: the lab's page has no fast-switch.js.)
const said=()=>{try{const q=new URLSearchParams(globalThis.location?.search??'');return q.get('reuse')??(q.get('fast')==='0'?'0':'');}catch{return '';}};
const refused=()=>said()==='0';
/** 0: off, 1: the whole land in every third picture, 3: a strip of it in every picture: the ordinary way everywhere (phones since 20:55, computers since 21:10 on 30 December, when both had been compared with the usual picture, point by point). */
export const keptWay=(word=said())=>word==='0'?0:word==='1'?1:3;
/** Whether the strips are used while the lens moves, too (kept-walk.js): a trial, reuse=2. */
export const walkWanted=(word=said())=>word==='2';
// LOOK_AS_IT_IS: whoever puts something at the end of every program (colour, noise: sky-done.js) leaves this one alone: the kept picture has it already.
const VERTEX='precision highp float;attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
const FRAGMENT='#define LOOK_AS_IT_IS\nprecision highp float;precision highp int;uniform highp sampler2D landColour;uniform highp sampler2D landDepth;uniform highp float landAt;void main(){ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(int(landAt+.5),0);gl_FragColor=texelFetch(landColour,p,0);gl_FragDepth=texelFetch(landDepth,p,0).r;}';
const UP={x:0,y:1,z:0},LISTS=['_opaqueSubMeshes','_alphaTestSubMeshes','_transparentSubMeshes','_depthOnlySubMeshes'],CLEAR=2,CORNERS=[-1,-1,1,-1,-1,1,1,1];
// What is told of a piece of the land: who, which paint, how much of it is seen, its instances (crowd()), how many thin ones and how often they were sent.
const WORDS=6;
// Thin instances are sent to the chip by whoever moves them, and nothing of the mesh itself tells of it: counted here, on the mesh.
let taught=false;
function teach(){
 if(taught)return;taught=true;
 for(const name of ['thinInstanceBufferUpdated','thinInstancePartialBufferUpdate','thinInstanceSetBuffer']){const native=Mesh.prototype[name];Mesh.prototype[name]=function(a,b,c,d){this._landSent=(this._landSent|0)+1;return native.call(this,a,b,c,d);};}
}
export const keptPossible=engine=>engine.webGLVersion>=2&&!engine.isWebGPU&&typeof engine._gl?.blitFramebuffer==='function'&&typeof engine.wrapWebGLTexture==='function';
const drawnBy=part=>part._renderingMesh??part._mesh;
/** What the chip has to show in its trial (prove() below), n by n points: the left half green, the right half blue, every single one. */
export function proven(bytes,n=16){for(let i=0;i<n*n;i++){const left=i%n<n/2,g=bytes[i*4+1],b=bytes[i*4+2];if(bytes[i*4]>8||(left?g<247||b>8:b<247||g>8))return false;}return true;}
// Houses, fences and carts mark their points (village-toon.js, bit 4), and the ink of each goes only where none of the others is marked. The marks are not handed over with colour and depth. So all of them are land,
// also one that has only just come to a stand; while one moves (a cart that rolls), everything is drawn as ever.
// A shader of its own can put a thing somewhere else than its matrix says: the fur and the brooch of her cape lie in the middle of the map and are carried to her by numbers, a drop turns on its spot. Nothing of the mesh tells of it, so whatever paints itself
// is drawn in every picture, but for the land's own (grass, trees, stones, the bank; the rock of the cave, the hall) and a hull, which goes with its matrix.
const LAND_PAINTS=/^(look|cave-new|v04-hall)-/,byNumbers=mesh=>{const m=mesh.material;return m?.getClassName?.()==='ShaderMaterial'&&!LAND_PAINTS.test(m.name)&&mesh.metadata?.moonforestOutline!==true&&!inked(m)&&!behind(mesh);};
const behind=mesh=>mesh.alphaIndex<=KEPT.behind&&mesh.material?.disableDepthWrite===true;
const INKED=4,inked=material=>{const s=material?.stencil;return !!s&&s.enabled===true&&(s.funcRef&INKED)!==0;};
/** What is never land, however still it stands: whoever has bones or another shape in every picture, turns to the lens, is moved by the numbers of its own paint, or is somebody's (kept-whose.js; not what has the houses' ink: a cart, which is land with them until it rolls). */
export const neverLand=mesh=>!!(mesh.skeleton||mesh.morphTargetManager||mesh.billboardMode||mesh.metadata?.moonforestEffect||mesh.getVertexBuffer?.(VertexBuffer.PositionKind)?.isUpdatable?.()||byNumbers(mesh)||!inked(mesh.material)&&somebodys(mesh));
// Does this picture have its samples, depth and stencil in the form that can be handed over (sky-final.js: the picture before the last pass)?
const lends=target=>!!target&&target._generateDepthBuffer===true&&target._generateStencilBuffer===true&&!target._depthStencilTexture&&!!target._framebuffer&&!target.isMulti&&!target.isCube&&target.texture?.type===Constants.TEXTURETYPE_UNSIGNED_BYTE&&target.texture.format===Constants.TEXTUREFORMAT_RGBA;

/** stamp(): a number that changes with every switch of the look. ground(x,z): the height of the land there. opened(): told after another picture has been bound (sky-done.js keeps a note of it). gust(): how hard the wind blows, 0..1.
 *  now(): seconds on the wall. proof: false: the chip is not asked first whether it can (a stand-in that draws nothing). update(dt): the told time, before the picture. */
export function createKept({scene,engine,camera,stamp=()=>0,ground=null,opened=()=>{},gust=()=>0,now=()=>performance.now()/1000,proof=true,touch=false,on=keptWay()>0,strips=keptWay()||3,walking=walkWanted(),toward=()=>UP,settings=KEPT,crop=cropOn()}){
 if(!keptPossible(engine))return null;teach();
 const S=settings,gl=engine._gl,notes=new WeakMap(),land=LISTS.map(()=>new SmartArray(64)),marks=LISTS.map(()=>new Uint8Array(256)),none=new SmartArray(1),raw=t=>t.getInternalTexture()._hardwareTexture.underlyingResource;
 const counts={plain:0,drawn:0,strip:0,straight:0,carried:0,kept:0,lens:0,piece:0,time:0,stride:0,wall:0,parts:0};
 // since: pictures since the land was drawn; at: when that was, on the wall; laid: goes up with every picture of the land, and while there is none with every picture. tiles: the strips it is cut into now; piece: what they are drawn in.
 // gap: told seconds since the land, or a strip of it, was drawn; beat: told seconds of a picture, and drift: points the lens goes in one, both evened out.
 let disposed=false,valid=false,calm=0,since=0,at=0,laid=0,tiles=[],piece=null,gap=0,beat=1/60,drift=0,walk=null,aside=false,told=0,hurried=0,number=0,said=-1,rows=new Float64Array(WORDS*160),pieces=-1,scale=0;
 let width=0,height=0,colour=null,depth=null,box=null,own=null,ownPiece=null,renderer=null,wrapper=null,able=proof?null:true,asked=null,why=proof?'waiting':'skipped';
 const WAYS=[
  {name:'one',depth:gl.DEPTH24_STENCIL8,split:false,stencil:false,keep:false},
  {name:'split',depth:gl.DEPTH24_STENCIL8,split:true,stencil:false,keep:false},
  {name:'both',depth:gl.DEPTH24_STENCIL8,split:true,stencil:true,keep:false},
  {name:'keep',depth:gl.DEPTH24_STENCIL8,split:true,stencil:false,keep:true},
  {name:'f32',depth:gl.DEPTH32F_STENCIL8,split:true,stencil:false,keep:true},
 ];
 let way=WAYS[0];
 const letGo=[gl.COLOR_ATTACHMENT0,gl.DEPTH_STENCIL_ATTACHMENT],letGoCanvas=[gl.COLOR,gl.DEPTH,gl.STENCIL],chosen=LISTS.map(()=>new SmartArray(64));

 // ---- the lens
 // Eight places that lie in the corners of the picture, four near and four far, and where in the picture they were (in points) when they were noted.
 // Such a note is made of the whole land when it is drawn (all), of every strip, and one more in every picture (last).
 const noteless=()=>({spots:new Float64Array(24),stood:new Float64Array(16)}),back=new Matrix(),all=noteless(),last=noteless(),lens={x:NaN,y:0,z:0},spot=[0,0];
 // How near the nearest of the land can be: the ground at the lower edge of the picture, and what stands on it.
 function near(){
  const e=camera.globalPosition,h=ground?e.y-(ground(e.x,e.z)??0):2,down=Math.min(1,Math.abs(camera.getWorldMatrix().m[9])),low=Math.sin(Math.min(1.5,Math.asin(down)+camera.fov/2));
  return Math.max(.5,Math.min(3,.6*Math.max(.3,h)/Math.max(.2,low)));
 }
 function place(spots,o,m,w,h){const x=spots[o],y=spots[o+1],z=spots[o+2],q=x*m[3]+y*m[7]+z*m[11]+m[15];if(!(q>0))return false;spot[0]=(x*m[0]+y*m[4]+z*m[8]+m[12])/q*w;spot[1]=(x*m[1]+y*m[5]+z*m[9]+m[13])/q*h;return true;}
 function note({spots,stood}){
  const e=camera.globalPosition,close=near(),whole=scene.getTransformMatrix(),w=engine.getRenderWidth()/2,h=engine.getRenderHeight()/2;whole.invertToRef(back);const m=back.m;lens.x=e.x;lens.y=e.y;lens.z=e.z;
  for(let i=0;i<8;i++){
   const x=CORNERS[(i&3)*2],y=CORNERS[(i&3)*2+1],far=i<4?close:400,o=i*3,q=x*m[3]+y*m[7]+.5*m[11]+m[15],a=(x*m[0]+y*m[4]+.5*m[8]+m[12])/q-e.x,b=(x*m[1]+y*m[5]+.5*m[9]+m[13])/q-e.y,c=(x*m[2]+y*m[6]+.5*m[10]+m[14])/q-e.z,k=far/(Math.sqrt(a*a+b*b+c*c)||1);
   spots[o]=e.x+a*k;spots[o+1]=e.y+b*k;spots[o+2]=e.z+c*k;place(spots,o,whole.m,w,h);stood[i*2]=spot[0];stood[i*2+1]=spot[1];
  }
 }
 // How far, in points of the picture, the farthest of them stands from where it stood.
 function strayed({spots,stood}){
  const m=scene.getTransformMatrix().m,w=engine.getRenderWidth()/2,h=engine.getRenderHeight()/2;let most=0;
  for(let i=0;i<8;i++){if(!place(spots,i*3,m,w,h))return Infinity;const x=spot[0]-stood[i*2],y=spot[1]-stood[i*2+1],d=x*x+y*y;if(!(d<=most))most=d;}
  return Math.sqrt(most);
 }
 // While everything is drawn as ever: does the lens rest, and does nobody run? From one picture to the next nothing may move by more than three quarters of what is allowed (a talk's lens, 2 cm a second at 45 pictures: half of it).
 function resting(){
  const e=camera.globalPosition,step=Math.abs(e.x-lens.x)+Math.abs(e.y-lens.y)+Math.abs(e.z-lens.z);calm=step<.02&&!seen.strode&&strayed(last)<=S.most*.75?calm+1:0;note(last);return calm>=S.calm;
 }

 // ---- what belongs to the land
 // Whatever has no bones and no shape that is written anew, as long as it stays where it was first seen; once it has moved, only when it has stood for STILL pictures. Everything else is drawn in every picture.
 // stir: in how many pictures more its instances have moved or were sent anew than not. listed: grass, trees, stones: what is sent there is another choice of what stands, nothing that moves. since: the picture in which it became land. x, y, z: where somebody with bones stood when the land was drawn last, px.. in the last picture.
 function noteOf(mesh){let n=notes.get(mesh);if(n===undefined)notes.set(mesh,n={id:++number,seen:-1,still:S.still,moved:false,m:new Float32Array(16),many:-2,sent:0,stir:0,laid:-1,x:0,y:0,z:0,px:0,py:0,pz:0,ring:undefined,since:0,last:-9,listed:mesh.name.startsWith('look-'),never:false,up:-2,paint:-2,mark:false});return n;}
 // Is it never land? Asked when it is first seen, and again when it hangs on something else (also farther up), is painted anew or marked as a figure's.
 function ask(mesh,n){let up=0;for(let p=mesh.parent;p;p=p.parent)up=(up*31+p.uniqueId*2+(marked(p)?1:0))%1e9;const paint=mesh.material?.uniqueId??-1,mark=marked(mesh);if(n.up!==up||n.paint!==paint||n.mark!==mark){n.up=up;n.paint=paint;n.mark=mark;n.never=neverLand(mesh);}}
 // The instances of a mesh in this picture: the count of their changes where the map's board keeps it (active-mesh-board.js); of all others how many there are and when each was moved last (a number that only goes up).
 function crowd(mesh){
  const some=mesh._getInstanceDataStorage?.().visibleInstances;if(!some)return -1;if(some.version!==undefined)return some.version;
  const list=some[scene.getRenderId()]??some[some.defaultRenderId];if(!list)return 0;let sum=list.length;for(let i=0;i<list.length;i++)sum+=list[i]._worldMatrix.updateFlag;return sum;
 }
 // Looked at once a picture, whatever its number of parts.
 function visit(mesh,n){
  if(n.seen===told)return;const known=n.seen>=0,m=mesh.getWorldMatrix().m;n.seen=told;ask(mesh,n);if(mesh.skeleton)return goes(mesh,n,m,known);if(n.never)return;
  const o=n.m;let same=true;for(let i=0;i<16;i++)if(o[i]!==m[i]){same=false;o[i]=m[i];}
  const many=crowd(mesh),sent=mesh._landSent|0,flies=n.sent!==sent&&walk!==null;if(n.many!==many||n.sent!==sent){n.many=many;n.sent=sent;if(known&&n.stir<S.stir*1.5)n.stir++;}else if(n.stir>0)n.stir--;
  // (on the way a kept strip is not thrown away for it: there it is no land from the first time on)
  if(!n.listed&&(n.stir>=S.stir||flies))same=false;n.moved=known&&!same;if(known)n.still=same?n.still+1:0;
 }
 // Somebody with bones: how far has he gone since the land was drawn, in metres and in points?
 function goes(mesh,n,m,known){
  const x=m[12],y=m[13],z=m[14];if(walk!==null)walk.add(x,y,z,Math.min(2,Math.max(WALK.near,mesh.getBoundingInfo().boundingSphere.radiusWorld*.6)));if(!known){n.px=x;n.py=y;n.pz=z;}if(n.laid!==laid){n.laid=laid;n.x=n.px;n.y=n.py;n.z=n.pz;}n.px=x;n.py=y;n.pz=z;
  // (of three strips the oldest is two pictures behind him)
  const a=x-n.x,b=y-n.y,c=z-n.z,lag=tiles.length>2?2:1,d=(a*a+b*b+c*c)*lag*lag;if(!(d>S.stride*S.stride))return;const e=camera.globalPosition,p=x-e.x,q=y-e.y,r=z-e.z;if(d*scale*scale>S.steps*S.steps*(p*p+q*q+r*r))seen.strode=true;
 }
 const stands=(mesh,n)=>!n.never&&!mesh.skeleton&&n.still>=S.still;
 // How far from the map's middle nobody can be behind it: its nearest side (before the village's gate a piece of it stands farther out).
 const ringOf=mesh=>{const {minimumWorld:a,maximumWorld:b}=mesh.getBoundingInfo().boundingBox;return S.wood*Math.min(Math.abs(a.x),Math.abs(b.x),Math.abs(a.z),Math.abs(b.z));};
 // Looks through the lists of this picture and marks what is land. changed: it is not the same land as the last time. bar: this picture cannot be put together (somebody may stand behind the painted wood, a cart rolls).
 // strode: somebody has gone on so far that his shadow on the land would be seen lying behind him.
 // joined: the last picture in which something became land.
 const seen={changed:false,bar:false,strode:false,joined:0};
 function look(group){
  let n=0,out=0,ring=0;seen.changed=seen.bar=seen.strode=false;seen.joined=0;walk?.clear();
  for(let k=0;k<LISTS.length;k++){
   const list=group[LISTS[k]],data=list.data;let mark=marks[k];if(mark.length<list.length)mark=marks[k]=new Uint8Array(list.length*2);
   for(let i=0;i<list.length;i++){
    const part=data[i],mesh=drawnBy(part);if(k===CLEAR&&!behind(mesh)){mark[i]=0;continue;}
    const own=noteOf(mesh),paint=part.getMaterial();visit(mesh,own);
    if(!(mark[i]=k===CLEAR||stands(mesh,own)||!own.never&&!own.moved&&inked(paint)?1:0)){
     // (cloth that is worked out anew says that it lies in the middle of the map; who wears it is asked as well)
     const c=mesh.getBoundingInfo().boundingSphere.centerWorld,far=c.x*c.x+c.z*c.z;if(far>out)out=far;if(inked(paint))seen.bar=true;continue;
    }
    if(own.last<told-1)own.since=told;own.last=told;if(own.since>seen.joined)seen.joined=own.since;
    if(k===CLEAR&&mesh.alphaIndex===S.behind&&!mesh.infiniteDistance)ring=own.ring??=ringOf(mesh);
    const o=WORDS*n++;if(o+WORDS>rows.length){const more=new Float64Array(rows.length*2);more.set(rows);rows=more;}
    word(o,own.id+(part._id??0)*1e-3);word(o+1,paint?.uniqueId??-1);word(o+2,mesh.visibility);word(o+3,own.many);word(o+4,mesh.thinInstanceCount??0);word(o+5,own.sent);
   }
  }
  if(ring>0&&out>ring*ring)seen.bar=true;if(n!==pieces){pieces=n;seen.changed=true;}counts.parts=n;
 }
 function word(o,v){if(rows[o]!==v){rows[o]=v;seen.changed=true;}}
 // Takes what is marked out of the lists (behindToo: what stands behind everything is noted, but stays). oldest: the picture in which the oldest strip was drawn that will be carried: what has become land since then is not in it, so it stays in the lists,
 // too, and is drawn over all of it as ever until every strip has it (a cart that has come to a stand has its ink's own rules and is left out).
 function take(group,behindToo=false,oldest=Infinity){
  const late=seen.joined>oldest;
  for(let k=0;k<LISTS.length;k++){const list=group[LISTS[k]],data=list.data,mine=land[k],mark=marks[k],stays=behindToo&&k===CLEAR;let stay=0;for(let i=0;i<list.length;i++){const part=data[i];if(mark[i]===1)mine.push(part);if(mark[i]!==1||stays||late&&noteOf(drawnBy(part)).since>oldest&&!inked(part.getMaterial()))data[stay++]=part;}list.length=stay;}
 }
 function empty(){for(const mine of land){for(let i=0;i<mine.length;i++)mine.data[i]=null;mine.length=0;}}

 // ---- the pictures
 function dropPiece(p){if(!p)return;gl.deleteFramebuffer(p.many);gl.deleteRenderbuffer(p.colour);gl.deleteRenderbuffer(p.depth);}
 function free(){
  colour?.dispose();depth?.dispose();if(box)gl.deleteFramebuffer(box);own?.dispose();dropPiece(ownPiece);colour=depth=box=own=ownPiece=null;width=height=0;uncut();end();
 }
 function uncut(){for(const t of tiles){t.colour.dispose();t.depth.dispose();gl.deleteFramebuffer(t.box);t.crops?.dispose();}tiles=[];dropPiece(piece);piece=null;}
 function picture(internal,name,w,h){
  const made=engine.wrapWebGLTexture(gl.createTexture(),false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,w,h);engine._bindTextureDirectly(gl.TEXTURE_2D,made,true);gl.texStorage2D(gl.TEXTURE_2D,1,internal,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  if(internal===gl.DEPTH24_STENCIL8||internal===gl.DEPTH32F_STENCIL8)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.NONE);
  engine._bindTextureDirectly(gl.TEXTURE_2D,null);
  const t=new ThinTexture(made);t.name=name;t.wrapU=t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;t.anisotropicFilteringLevel=1;return t;
 }
 /** Colour and depth of one size, and the frame that holds both. */
 function pair(w,h,name,depthForm=way.depth){
  const colour=picture(gl.RGBA8,name+'-colour',w,h),depth=picture(depthForm,name+'-depth',w,h),box=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,box);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,raw(colour),0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,raw(depth),0);gl.bindFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer);return {colour,depth,box};
 }
 function readBox(w,h){
  const colour=picture(gl.RGBA8,'trial-out',w,h),box=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,box);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,raw(colour),0);gl.bindFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer);return {colour,box};
 }
 const sampled=(w,h,label)=>{const t=engine.createRenderTargetTexture({width:w,height:h},{generateMipMaps:false,generateDepthBuffer:true,generateStencilBuffer:true,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,format:Constants.TEXTUREFORMAT_RGBA,samplingMode:Constants.TEXTURE_NEAREST_SAMPLINGMODE,label});engine.updateRenderTargetTextureSampleCount(t,Math.min(S.samples,engine.getCaps().maxMSAASamples||1));return t;};
 const samplesOf=target=>target._MSAAFramebuffer??target._framebuffer;
 // from: the picture that lends its samples, or null (the game draws straight into the canvas): then one is made.
 function make(from,w,h){
  const lend=from!==null&&way.depth===gl.DEPTH24_STENCIL8;
  if(width===w&&height===h&&(own===null&&ownPiece===null)===lend)return;const known=pieces;free();pieces=known;width=w;height=h;
  if(!lend){if(way.depth===gl.DEPTH24_STENCIL8)own=sampled(w,h,'kept land');else ownPiece=sampledPiece(w,h,Math.min(S.samples,engine.getCaps().maxMSAASamples||1),way.depth);}
  ({colour,depth,box}=pair(w,h,'land',way.depth));
 }
 function wipe(){engine.setColorWrite(true);engine.setDepthWrite(true);engine.clear(scene.clearColor,true,true,true);}
 // Colour and depth are handed over, and the samples are let go (unless this chip needs them kept): a phone, which draws in small tiles of its own memory, never writes them out.
 function handOver(many,to,w,h,how=way){
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,many);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,to);
  if(how.split){
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   gl.blitFramebuffer(0,0,w,h,0,0,w,h,how.stencil?gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT:gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  }else gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  if(!how.keep)gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,letGo);gl.bindFramebuffer(gl.FRAMEBUFFER,many);
 }
 // Not drawn: for the choice of the next picture it is as if it had been (Mesh.render takes this mark off).
 const passed=part=>{drawnBy(part)._internalAbstractMeshDataInfo._isActive=false;};
 // These lists drawn in the place of the group's own, and nothing else of what is drawn with a group.
 function render(group,lists){
  const manager=scene._renderingManager,groups=manager._renderingGroups,[a,b,c,d]=LISTS,l0=group[a],l1=group[b],l2=group[c],l3=group[d],before=group.onBeforeTransparentRendering,edges=group._edgesRenderers;
  group[a]=lists[0];group[b]=lists[1];group[c]=lists[2];group[d]=lists[3];group.onBeforeTransparentRendering=null;group._edgesRenderers=none;manager._renderingGroups=[group];
  try{manager.render(null,null,false,false);}
  finally{group[a]=l0;group[b]=l1;group[c]=l2;group[d]=l3;group.onBeforeTransparentRendering=before;group._edgesRenderers=edges;manager._renderingGroups=groups;}
 }
 function drawLand(group,target){
  // (the engine would resolve the picture it leaves; there is nothing in it yet)
  if(own){engine._currentRenderTarget=null;engine.bindFramebuffer(own);engine.setViewport(camera.viewport);wipe();opened();}
  else if(ownPiece){gl.bindFramebuffer(gl.FRAMEBUFFER,ownPiece.many);engine.setViewport(camera.viewport);wipe();opened();}
  render(group,land);handOver(ownPiece?ownPiece.many:samplesOf(own??target),box,width,height);
  // Back to what was bound before, whatever that is.
  if(own||ownPiece){engine._currentRenderTarget=null;if(target)engine.bindFramebuffer(target);else engine._bindUnboundFramebuffer(null);engine.setViewport(camera.viewport);}
  // The main picture begins anew: nothing of what lay in it has to be fetched back.
  wipe();if(own||ownPiece)opened();
 }

 // ---- strips
 /** A target with samples of its own; the engine is not told of it: whoever asks it for size and samples of the picture (outlines, leaves) gets those of the whole one. */
 function sampledPiece(w,h,samples,depthForm=way.depth){
  const colour=gl.createRenderbuffer(),depth=gl.createRenderbuffer(),many=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,many);
  for(const [buffer,form,at] of [[colour,gl.RGBA8,gl.COLOR_ATTACHMENT0],[depth,depthForm,gl.DEPTH_STENCIL_ATTACHMENT]]){gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,form,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,buffer);}
  gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer);return {many,colour,depth,samples,depthForm};
 }
 // n strips of a picture w by h. (Their borders at every fourth point: what is thinned out in a pattern of four by four, leaves and stones, keeps it.)
 // Every strip's texture has width `most` (matching piece.many) so MSAA blitFramebuffer always covers the full attachment bounds on tile/Vulkan chips.
 function cutInto(n,w,h,samples){
  if(tiles.length===n&&width===w&&height===h&&piece.samples===samples&&piece.depthForm===way.depth)return;uncut();width=w;height=h;let from=0,most=0;const spans=[];
  for(let i=0;i<n;i++){const to=i===n-1?w:Math.round(w*(i+1)/n/4)*4,wide=to-from;spans.push([from,wide]);if(wide>most)most=wide;from=to;}
  for(const [x,wide] of spans){const t={x,w:wide,texW:most,age:0,told:0,good:false,then:new Matrix(),lists:LISTS.map(()=>new SmartArray(64)),crops:crop?new Crops(engine):null,...noteless(),...pair(most,h,'land',way.depth)};tiles.push(t);
   // Carried, a dot lies between those of the kept picture. (Put down as it is, it is fetched dot by dot, whatever stands here.)
   if(walk)engine.updateTextureSamplingMode(Constants.TEXTURE_BILINEAR_SAMPLINGMODE,t.colour.getInternalTexture());}
  piece=sampledPiece(most,h,samples,way.depth);
 }
 // Thirds, or halves when a third would grow too old for what moves (and thirds again only when that is well over: another cut makes other pictures).
 const finest=()=>touch&&strips>1?S.finer:S.most,cut=()=>{const two=tiles.length===2;return gust()>S.gust*(two?.78:1)||beat>S.slow*(two?.88:1)||drift*2>finest()*(two?.7:.9)?2:3;};
 // What of the land has something between x0 and x1, into lists. Only what says where it is can be left out: by its box, where it stands (kept-crop.js). crops: the strip's own, then of whatever stands several times only those are sent that reach into it.
 const wedge=new Wedge();
 function reaches(mesh,crops){
  if(mesh.alwaysSelectAsActiveMesh||mesh.infiniteDistance||mesh.hasThinInstances)return true;
  const some=mesh._getInstanceDataStorage?.().visibleInstances,list=some?some[scene.getRenderId()]??some[some.defaultRenderId]:null,box=boxOf(mesh);if(box===null)return true;
  if(!list||!list.length)return !wedge.beside(box,mesh.getWorldMatrix().m);const self=mesh.isVisible&&!mesh._internalAbstractMeshDataInfo._onlyForInstances;
  if(crops!==null)return crops.has(mesh,list,some.version,self);
  for(let i=0;i<list.length;i++)if(!wedge.beside(box,list[i].getWorldMatrix().m))return true;return self&&!wedge.beside(box,mesh.getWorldMatrix().m);
 }
 function pick(x0,x1,lists=chosen,crops=null){
  const {m}=scene.getTransformMatrix();wedge.aim(m,width,x0,x1);crops?.aim(m,width,x0,x1);
  for(let k=0;k<land.length;k++){const {data,length}=land[k],to=lists[k];to.length=0;for(let i=0;i<length;i++)if(reaches(drawnBy(data[i]),crops))to.push(data[i]);}
 }
 // One strip into its own picture. The whole picture's viewport is moved so that this strip of it comes to lie in the target.
 function drawTile(group,t){
  // (the picture has been wiped and nothing else: said to be worthless, else a chip that draws in tiles puts all of that away and fetches it again)
  gl.invalidateFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer?letGo:letGoCanvas);gl.bindFramebuffer(gl.FRAMEBUFFER,piece.many);engine._viewport(-t.x,0,width,height);wipe();pick(t.x,t.x+t.w,t.lists,t.crops);strip.from=t.x/width;strip.to=(t.x+t.w)/width;strip.crops=t.crops;try{render(group,t.lists);}finally{strip.from=0;strip.to=1;strip.crops=null;for(const list of t.lists)letGoOf(list);}handOver(piece.many,t.box,t.texW,height);
  gl.bindFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer);engine.setViewport(camera.viewport);wipe();note(t);t.then.copyFrom(scene.getTransformMatrix());t.age=0;t.told=told;t.good=true;counts.strip++;
 }
 function drawStrips(group,target,anew){
  cutInto(cut(),engine.getRenderWidth(),engine.getRenderHeight(),target?target.samples??1:Math.min(S.samples,engine.getCaps().maxMSAASamples||1));
  const most=finest();let next=null,old=tiles[0];for(const t of tiles){if(anew||t.good&&(strayed(t)>most||t.told<seen.joined))t.good=false;if(!t.good)next??=t;if(t.age>old.age)old=t;}
  if(!next&&gap>=S.turn)next=old;if(next){drawTile(group,next);gap=0;at=now();laid++;}
  // what is still not right, from a to b, is drawn straight into the picture
  let a=width,b=0;for(const t of tiles)if(!t.good){if(t.x<a)a=t.x;if(t.x+t.w>b)b=t.x+t.w;}
  for(const t of tiles)if(t.x>=b||t.x+t.w<=a)putDown(t.colour,t.depth,Constants.ALWAYS,t);
  if(b>a){pick(a,b);engine.enableScissor(a,0,b-a,height);try{render(group,chosen);}finally{engine.disableScissor();}counts.straight++;}
  settle();if(!next)counts.kept++;
 }
 // Whatever was not drawn counts as drawn; nothing is held on to.
 const letGoOf=list=>{for(let i=0;i<list.length;i++)list.data[i]=null;list.length=0;};
 function settle(){for(const mine of land)for(let i=0;i<mine.length;i++)passed(mine.data[i]);chosen.forEach(letGoOf);}
 // tile: where in the picture it lies, else it is as large as the picture. marked: the stencil is set already (kept-walk.js).
 function putDown(colour,depth,how=Constants.ALWAYS,tile=null,marked=false){
  const {effect}=wrapper,stencil=engine.getStencilBuffer(),rule=engine.getDepthFunction();
  renderer.applyEffectWrapper(wrapper,true,marked);engine.setAlphaMode(Constants.ALPHA_DISABLE);engine.setColorWrite(true);engine.setDepthWrite(true);engine.setDepthFunction(how);
  if(tile)engine._viewport(tile.x,0,tile.w,tile.h??height);effect.setFloat('landAt',tile?tile.x:0);effect.setTexture('landColour',colour);effect.setTexture('landDepth',depth);renderer.draw();if(tile&&!tile.h)engine.setViewport(camera.viewport);
  if(rule===null||rule===undefined)engine.setDepthFunctionToLessOrEqual();else engine.setDepthFunction(rule);engine.setStencilBuffer(stencil);
  // Other pictures lie on the chip's units now: whoever comes next has to bind his own.
  scene.resetCachedMaterial();
 }

 // ---- can this chip do it?
 // Sixteen by sixteen points, with samples, by the very same steps: a near green strip and a far red one beside it, each drawn in a target of its own, handed over and put down; then a blue at a middle distance over all of it, handed over by the
 // picture itself. Green and blue must be seen, nothing else. All handOver ways (WAYS) are packed into one PBO and checked in order so chips that reject combined MSAA depth blit or immediate invalidate still pass without waiting extra rounds.
 // Trial resources stay alive until the fence signals (avoiding ANGLE/Vulkan readback-before-delete hazards), then are freed together. Between two pictures only (update(), mapChanged()).
 const TRIAL=16,SLOT=TRIAL*TRIAL*4;
 const drainErr=()=>{let last=0;if(typeof gl.getError==='function')for(let k=0;k<8;k++){const e=gl.getError()|0;if(!e)break;last=e;}return last;};
 function dropHold(hold){
  if(!hold)return;
  for(const {colour,depth,box} of hold.pairs){colour?.dispose();depth?.dispose();if(box)gl.deleteFramebuffer(box);}
  for(const p of hold.pieces)dropPiece(p);
  for(const t of hold.targets)t.dispose();
 }
 function dropTrial(){
  if(!asked)return;const {bytes,sync,hold}=asked;asked=null;
  if(bytes)gl.deleteBuffer(bytes);if(sync)gl.deleteSync?.(sync);dropHold(hold);
 }
 function prove(){
  if(asked===null){
   if(typeof gl.fenceSync!=='function'||typeof gl.getBufferSubData!=='function'){able=false;why='no-sync';return;}if(!wrapper.effect.isReady())return;
   const n=TRIAL,half=n/2,msaa=Math.min(S.samples,engine.getCaps().maxMSAASamples||1),bytes=gl.createBuffer();
   const hold={pairs:[],pieces:[],targets:[]},errs=new Array(WAYS.length).fill(0);
   const fill=(r,g,b,z)=>{gl.clearColor(r,g,b,1);gl.clearDepth(z);gl.clearStencil?.(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);};
   const unbind=()=>{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0+1);gl.bindTexture(gl.TEXTURE_2D,null);};
   let queued=false;
   try{
    engine.wipeCaches(true);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,bytes);gl.bufferData(gl.PIXEL_PACK_BUFFER,WAYS.length*SLOT,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    for(let i=0;i<WAYS.length;i++){
     const how=WAYS[i];drainErr();
     let dst=null,dstPiece=null,many=null;
     if(how.depth===gl.DEPTH24_STENCIL8){dst=sampled(n,n,'kept land, trial');hold.targets.push(dst);many=samplesOf(dst);engine.bindFramebuffer(dst,0,n,n,true);}
     else{dstPiece=sampledPiece(n,n,msaa,how.depth);hold.pieces.push(dstPiece);many=dstPiece.many;engine._currentRenderTarget=null;engine._currentFramebuffer=many;gl.bindFramebuffer(gl.FRAMEBUFFER,many);engine._viewport(0,0,n,n);}
     const own=sampledPiece(half,n,dst?dst.samples??msaa:msaa,how.depth),near=pair(half,n,'trial',how.depth),far=pair(half,n,'trial',how.depth),over=pair(n,n,'trial',how.depth),out=readBox(n,n);
     hold.pieces.push(own);hold.pairs.push(near,far,over,out);
     engine.setColorWrite(true);engine.setDepthWrite(true);engine.applyStates();
     gl.colorMask(true,true,true,true);gl.depthMask(true);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.depthRange?.(0,1);
     gl.bindFramebuffer(gl.FRAMEBUFFER,own.many);fill(0,1,0,.2);handOver(own.many,near.box,half,n,how);fill(1,0,0,.8);handOver(own.many,far.box,half,n,how);
     gl.bindFramebuffer(gl.FRAMEBUFFER,many);fill(0,0,1,.5);handOver(many,over.box,n,n,how);fill(0,0,0,1);
     putDown(near.colour,near.depth,Constants.ALWAYS,{x:0,w:half,h:n});putDown(far.colour,far.depth,Constants.ALWAYS,{x:half,w:half,h:n});engine._viewport(0,0,n,n);putDown(over.colour,over.depth,Constants.LESS);
     unbind();
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,many);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,out.box);gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.COLOR_BUFFER_BIT,gl.NEAREST);
     gl.bindFramebuffer(gl.FRAMEBUFFER,out.box);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,bytes);gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,i*SLOT);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
     errs[i]=drainErr();
    }
    asked={bytes,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),tries:0,hold,errs};gl.flush();queued=true;
   }finally{
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);engine._currentRenderTarget=null;engine._bindUnboundFramebuffer(null);
    if(!queued){gl.deleteBuffer(bytes);dropHold(hold);}
    gl.clearDepth(1);gl.clearStencil?.(0);engine.wipeCaches(true);
   }
   return;
  }
  const {bytes,sync,errs}=asked,state=gl.clientWaitSync(sync,gl.SYNC_FLUSH_COMMANDS_BIT??1,0);if(state!==0x911A&&state!==0x911C){/* (ALREADY_SIGNALED, CONDITION_SATISFIED) */if(++asked.tries>600){dropTrial();able=false;why='timeout';}return;}
  const got=new Uint8Array(WAYS.length*SLOT);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,bytes);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,got);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);dropTrial();
  let picked=null;const notes=[];
  for(let i=0;i<WAYS.length;i++){
   const slice=got.subarray(i*SLOT,(i+1)*SLOT);
   if(!errs[i]&&proven(slice,TRIAL)){picked=WAYS[i];break;}
   const l=slice,r=slice.subarray((TRIAL/2)*4);notes.push(`${WAYS[i].name}:${errs[i]?'err0x'+errs[i].toString(16):`L(${l[0]},${l[1]},${l[2]})R(${r[0]},${r[1]},${r[2]})`}`);
  }
  if(picked){way=picked;able=true;why=picked.name;}else{able=false;why=notes.join(' ');console.warn('[MoonForest look] this graphics chip does not hand depth over: the land is drawn in every picture',why);}
 }
 function trial(){if(!wrapper||disposed||able!==null||engine._contextWasLost)return;try{prove();}catch(error){dropTrial();able=false;why='throw:'+(error?.message??error);engine.wipeCaches(true);console.warn('[MoonForest look] kept land: no trial',error);}}
 function prepare(){
  renderer??=new EffectRenderer(engine);wrapper??=new EffectWrapper({engine,name:'keptLand',vertexShader:VERTEX,fragmentShader:FRAGMENT,attributeNames:['position'],uniformNames:['landAt'],samplerNames:['landColour','landDepth']});
 }
 // ---- the lens moves: strips as well, the others carried (kept-walk.js)
 // What stands behind everything (sky, hills, wood) goes into the strip's picture, for the edges before it, and is drawn as ever over all that is open.
 const nothing=new SmartArray(1);
 function onTheWay(group){
  const target=engine._currentRenderTarget??null;cutInto(cut(),engine.getRenderWidth(),engine.getRenderHeight(),target?target.samples??1:Math.min(S.samples,engine.getCaps().maxMSAASamples||1));
  let next=null,old=tiles[0];for(const t of tiles){if(t.good&&(t.age>WALK.old||strayed(t)>width*WALK.lost))t.good=false;if(!t.good)next??=t;if(t.age>old.age)old=t;}next??=old;
  let oldest=Infinity;for(const t of tiles)if(t.good&&t!==next&&t.told<oldest)oldest=t.told;take(group,true,oldest);drawTile(group,next);
  walk.open();for(const t of tiles)if(t.good){const reach=t===next?0:strayed(t);if(reach<=S.most*.5){walk.mark();putDown(t.colour,t.depth,Constants.ALWAYS,t,true);}else walk.carry(t,{width,height,toward:toward(),near:near()});}
  engine.setViewport(camera.viewport);walk.gaps();try{render(group,[land[0],land[1],nothing,land[3]]);}finally{walk.close();}
  settle();gap=0;at=now();laid++;counts.carried++;
 }
 function end(){valid=false;calm=since=hurried=gap=drift=0;pieces=-1;if(walk===null)for(const t of tiles)t.good=false;}

 function draw(){
  if(!on||disposed||aside||scene.activeCamera!==camera)return;if(able!==true){counts.plain++;return;}
  const group=scene._renderingManager._renderingGroups[0];if(!group)return;told++;if(!valid)laid++;scale=engine.getRenderHeight()*.5*Math.abs(scene.getProjectionMatrix().m[5]);look(group);
  let far=0;const most=finest();
  if(valid){
   // It drifts no longer, it moves; or somebody runs, and every picture would have to be a new one.
   if(strips>1){far=strayed(last);note(last);drift+=(Math.min(far,most*2)-drift)*.2;}else far=strayed(all);
   const away=far>most;if(away)counts.lens++;if(seen.strode)counts.stride++;if(away||seen.strode)hurried++;else if(gap>0)hurried=0;if(hurried>(walk?0:3)||far>6*most||seen.bar)end();
  }
  if(!valid&&(!resting()||seen.bar||!wrapper.effect.isReady())){if(walk!==null&&!seen.bar&&wrapper.effect.isReady()&&walk.ready){if(strips>1){onTheWay(group);empty();return;}}counts.plain++;return;}
  const target=engine._currentRenderTarget??null,word=stamp();let anew=!valid&&walk===null||seen.strode;if(valid&&seen.changed){anew=true;counts.piece++;}if(word!==said){said=word;anew=true;}if(now()-at>S.stale&&!anew){anew=true;counts.wall++;}
  take(group);
  if(strips>1){drawStrips(group,target,anew);valid=true;}else{
   make(lends(target)?target:null,engine.getRenderWidth(),engine.getRenderHeight());
   // By the told time, but never two in a row: a phone that is slow already would only have the copy on top.
   if(since>0&&gap>=(gust()>S.gust?S.stormy:S.every)-.004){anew=true;counts.time++;}
   if(anew||!valid||far>most){drawLand(group,target);valid=true;gap=since=0;at=now();laid++;note(all);counts.drawn++;}
   else{for(const mine of land)for(let i=0;i<mine.length;i++)passed(mine.data[i]);since++;counts.kept++;}
   putDown(colour,depth);
  }
  empty();
 }
 if(on||!refused())prepare();
 const goOn=yes=>{if(yes===(walk!==null))return;if(yes){prepare();walk=createWalk({scene,engine,camera,renderer});}else{walk.dispose();walk=null;}free();};if(walking)goOn(true);
 const drawing=scene.onBeforeDrawPhaseObservable.add(draw),lost=engine.onContextLostObservable.add(()=>{free();dropTrial();if(proof&&able!==false){able=null;why='waiting';}});
 return {
  counts,
  /** 1: the whole land in every third picture; 3: a strip of it in every one. */
  get strips(){return strips;},set strips(n){n=n>1?3:1;if(n===strips)return;strips=n;free();},
  /** Whether the land is carried on while the lens moves (a trial). */
  get walking(){return walk!==null;},set walking(v){goOn(!!v);},
  /** Whether every strip has lists of its own, with only those in them that reach into it (kept-crop.js). */
  get crop(){return crop;},set crop(v){v=!!v;if(v===crop)return;crop=v;free();},
  /** Into how many strips it is cut just now. */
  get parts(){return tiles.length||1;},
  get on(){return on;},set on(v){v=!!v;if(v===on)return;on=v;if(on)prepare();else free();},
  /** Whether the land in the picture now is a kept one, and the two pictures. */
  get resting(){return valid;},get pictures(){return {colour,depth,tiles};},
  /** Whether this chip can do it: null: not known yet. */
  get able(){return able;},
  /** Which handOver way passed prove(), and why if it did not. */
  get way(){return way.name;},get why(){return why;},
  /** For a comparison: what is drawn meanwhile is drawn as ever, and nothing is let go. */
  asEver(work){aside=true;try{return work();}finally{aside=false;}},
  update(dt){if(dt>0){gap+=dt;for(let i=0;i<tiles.length;i++)tiles[i].age+=dt;beat+=(Math.min(dt,.1)-beat)*.1;}trial();},
  mapChanged(){free();trial();},
  dispose(){if(disposed)return;disposed=true;scene.onBeforeDrawPhaseObservable.remove(drawing);engine.onContextLostObservable.remove(lost);dropTrial();free();walk?.dispose();walk=null;wrapper?.dispose();renderer?.dispose();wrapper=renderer=null;},
 };
}
