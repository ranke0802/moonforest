// The land is kept while the lens rests (0.4, 2026-12-30). A trial: OFF, only ?reuse=1 turns it on, until pictures and the author's phones have proved it.
//
// In a talk, reading or standing about, the lens stands still or drifts by a centimetre or two a second, and of all that is drawn only people, sparks and petals have really changed. By his own records of
// 23 to 28 December that is a bit more than half of the time he plays. So the land (ground, grass, trees, houses, sky, the painted distance: whatever is solid and stands still) is drawn into a picture of its own, colour
// and depth, and that picture is put down first in this and the next two pictures; people and all that is clear are drawn on top of it as ever. Grass and leaves then move twenty times a second.
//
// Nothing is moved about by its depth, so nothing can smear. The land is drawn anew, in the very picture in which it is noticed, when
//  - EVERY seconds of the told time are over,   - the lens has moved so far that something in the picture may stand more than MOST of a point beside its place,
//  - a piece of it has come, gone, moved or been painted over, or a switch of the look has changed,   - the picture has another size, or the graphics chip has lost everything.
// A lens that really moves (a step, a turn, a cut) ends it at once: from that picture on everything is drawn as if this file were not there, until the lens has rested for CALM pictures.
//
// What can differ from the usual picture: behind the edge of a leaf or a blade somebody's outline is decided once a point, not four times (the kept depth has one value a point).
// What is clear (water, mist, petals, rain) is never kept: it lies over people as well. Only the three painted things behind everything (sky, hills, wood) are.
// Lifetime: with the look. Two pictures of the canvas's size, and a third with four samples a point only where the main picture has none to lend; made when the lens first rests, let go of with the map, with
// another size and with a lost context. Nothing is made in a picture.
import {EffectRenderer,EffectWrapper} from '@babylonjs/core/Materials/effectRenderer.js';
import {ThinTexture} from '@babylonjs/core/Materials/Textures/thinTexture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {SmartArray} from '@babylonjs/core/Misc/smartArray.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';

export const KEPT=Object.freeze({every:.042,most:1/2,calm:6,still:30,samples:4,
 // the three behind everything are drawn before all else that is clear (sky.js, mountain-backdrop.js: alphaIndex -1000000, -500, -480; the water comes at -400)
 behind:-480,
 // the painted wood is a ring round the map's middle (mountain-backdrop.js: 142 m on the plains, 96 in the village, 84 in the forest): who stands within this share of it stands before it. Is somebody farther out, everything is drawn as ever
 wood:.9});
const wanted=()=>{try{return new URLSearchParams(globalThis.location?.search??'').get('reuse')==='1';}catch{return false;}};
// LOOK_AS_IT_IS: whoever puts something at the end of every program (colour, noise: sky-done.js) leaves this one alone: the kept picture has it already.
const VERTEX='precision highp float;attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
const FRAGMENT='#define LOOK_AS_IT_IS\nprecision highp float;precision highp int;uniform highp sampler2D landColour;uniform highp sampler2D landDepth;void main(){ivec2 p=ivec2(gl_FragCoord.xy);gl_FragColor=texelFetch(landColour,p,0);gl_FragDepth=texelFetch(landDepth,p,0).r;}';
const LISTS=['_opaqueSubMeshes','_alphaTestSubMeshes','_transparentSubMeshes','_depthOnlySubMeshes'],CLEAR=2,CORNERS=[-1,-1,1,-1,-1,1,1,1];
// What is told of a piece of the land: who, which paint, how much of it is seen, how many instances or the count of their changes (active-mesh-board.js), how many thin ones.
const WORDS=5;
export const keptPossible=engine=>engine.webGLVersion>=2&&!engine.isWebGPU&&typeof engine._gl?.blitFramebuffer==='function'&&typeof engine.wrapWebGLTexture==='function';
const drawnBy=part=>part._renderingMesh??part._mesh;
// Houses, fences and carts mark their points (village-toon.js, bit 4), and the ink of each goes only where none of the others is marked. The marks are not handed over with colour and depth. So all of them are land,
// also one that has only just come to a stand; while one moves (a cart that rolls), everything is drawn as ever.
const INKED=4,inked=material=>{const s=material?.stencil;return !!s&&s.enabled===true&&(s.funcRef&INKED)!==0;};
// Does this picture have its samples, depth and stencil in the form that can be handed over (sky-final.js: the picture before the last pass)?
const lends=target=>!!target&&target._generateDepthBuffer===true&&target._generateStencilBuffer===true&&!target._depthStencilTexture&&!!target._framebuffer&&!target.isMulti&&!target.isCube&&target.texture?.type===Constants.TEXTURETYPE_UNSIGNED_BYTE&&target.texture.format===Constants.TEXTUREFORMAT_RGBA;

/** stamp(): a number that changes with every switch of the look. ground(x,z): the height of the land there. opened(): told after another picture has been bound (sky-done.js keeps a note of it). update(dt): the told time, before the picture. */
export function createKept({scene,engine,camera,stamp=()=>0,ground=null,opened=()=>{},on=wanted(),settings=KEPT}){
 if(!keptPossible(engine))return null;
 const S=settings,gl=engine._gl,notes=new WeakMap(),land=LISTS.map(()=>new SmartArray(64)),marks=LISTS.map(()=>new Uint8Array(256)),none=new SmartArray(1),raw=t=>t.getInternalTexture()._hardwareTexture.underlyingResource;
 const counts={plain:0,drawn:0,kept:0,lens:0,piece:0,time:0,parts:0};
 let disposed=false,valid=false,calm=0,age=0,told=0,hurried=0,number=0,said=-1,rows=new Float64Array(WORDS*160),pieces=-1;
 let width=0,height=0,colour=null,depth=null,box=null,own=null,renderer=null,wrapper=null;
 const letGo=[gl.COLOR_ATTACHMENT0,gl.DEPTH_STENCIL_ATTACHMENT];

 // ---- the lens
 // Eight places that lie in the corners of the picture, four near and four far, and where in the picture they were (in points) when they were noted.
 const back=new Matrix(),spots=new Float64Array(24),stood=new Float64Array(16),lens={x:NaN,y:0,z:0},at=[0,0];
 // How near the nearest of the land can be: the ground at the lower edge of the picture, and what stands on it.
 function near(){
  const e=camera.globalPosition,h=ground?e.y-(ground(e.x,e.z)??0):2,down=Math.min(1,Math.abs(camera.getWorldMatrix().m[9])),low=Math.sin(Math.min(1.5,Math.asin(down)+camera.fov/2));
  return Math.max(.5,Math.min(3,.6*Math.max(.3,h)/Math.max(.2,low)));
 }
 function place(o,m,w,h){const x=spots[o],y=spots[o+1],z=spots[o+2],q=x*m[3]+y*m[7]+z*m[11]+m[15];if(!(q>0))return false;at[0]=(x*m[0]+y*m[4]+z*m[8]+m[12])/q*w;at[1]=(x*m[1]+y*m[5]+z*m[9]+m[13])/q*h;return true;}
 function note(){
  const e=camera.globalPosition,close=near(),whole=scene.getTransformMatrix(),w=engine.getRenderWidth()/2,h=engine.getRenderHeight()/2;whole.invertToRef(back);const m=back.m;lens.x=e.x;lens.y=e.y;lens.z=e.z;
  for(let i=0;i<8;i++){
   const x=CORNERS[(i&3)*2],y=CORNERS[(i&3)*2+1],far=i<4?close:400,o=i*3,q=x*m[3]+y*m[7]+.5*m[11]+m[15],a=(x*m[0]+y*m[4]+.5*m[8]+m[12])/q-e.x,b=(x*m[1]+y*m[5]+.5*m[9]+m[13])/q-e.y,c=(x*m[2]+y*m[6]+.5*m[10]+m[14])/q-e.z,k=far/(Math.sqrt(a*a+b*b+c*c)||1);
   spots[o]=e.x+a*k;spots[o+1]=e.y+b*k;spots[o+2]=e.z+c*k;place(o,whole.m,w,h);stood[i*2]=at[0];stood[i*2+1]=at[1];
  }
 }
 // How far, in points of the picture, the farthest of them stands from where it stood.
 function strayed(){
  const m=scene.getTransformMatrix().m,w=engine.getRenderWidth()/2,h=engine.getRenderHeight()/2;let most=0;
  for(let i=0;i<8;i++){if(!place(i*3,m,w,h))return Infinity;const x=at[0]-stood[i*2],y=at[1]-stood[i*2+1],d=x*x+y*y;if(!(d<=most))most=d;}
  return Math.sqrt(most);
 }
 // While everything is drawn as ever: does the lens rest? From one picture to the next nothing may move by more than three quarters of what is allowed (a talk's lens, 2 cm a second at 45 pictures: half of it).
 function resting(){
  const e=camera.globalPosition,step=Math.abs(e.x-lens.x)+Math.abs(e.y-lens.y)+Math.abs(e.z-lens.z);calm=step<.02&&strayed()<=S.most*.75?calm+1:0;note();return calm>=S.calm;
 }

 // ---- what belongs to the land
 // Whatever has no bones and no shape that is written anew, as long as it stays where it was first seen; once it has moved, only when it has stood for STILL pictures. Everything else is drawn in every picture.
 function noteOf(mesh){let n=notes.get(mesh);if(n===undefined)notes.set(mesh,n={id:++number,seen:-1,still:S.still,moved:false,m:new Float32Array(16),never:!!(mesh.skeleton||mesh.morphTargetManager||mesh.billboardMode||mesh.metadata?.moonforestEffect||mesh.getVertexBuffer?.(VertexBuffer.PositionKind)?.isUpdatable?.())});return n;}
 function stands(mesh,n){
  if(n.never||mesh.skeleton)return false;if(n.seen!==told){const m=mesh.getWorldMatrix().m,o=n.m,known=n.seen>=0;let same=true;for(let i=0;i<16;i++)if(o[i]!==m[i]){same=false;o[i]=m[i];}n.moved=known&&!same;if(known)n.still=same?n.still+1:0;n.seen=told;}
  return n.still>=S.still;
 }
 const behind=mesh=>mesh.alphaIndex<=S.behind&&mesh.material?.disableDepthWrite===true;
 // How far from the map's middle nobody can be behind it: its nearest side (before the village's gate a piece of it stands farther out).
 const ringOf=mesh=>{const {minimumWorld:a,maximumWorld:b}=mesh.getBoundingInfo().boundingBox;return S.wood*Math.min(Math.abs(a.x),Math.abs(b.x),Math.abs(a.z),Math.abs(b.z));};
 // Looks through the lists of this picture and marks what is land. changed: it is not the same land as the last time. bar: this picture cannot be put together (somebody may stand behind the painted wood, a cart rolls).
 const seen={changed:false,bar:false};
 function look(group){
  let n=0,out=0,ring=0;seen.changed=seen.bar=false;
  for(let k=0;k<LISTS.length;k++){
   const list=group[LISTS[k]],data=list.data;let mark=marks[k];if(mark.length<list.length)mark=marks[k]=new Uint8Array(list.length*2);
   for(let i=0;i<list.length;i++){
    const part=data[i],mesh=drawnBy(part),own=noteOf(mesh),paint=part.getMaterial();
    if(!(mark[i]=(k===CLEAR?behind(mesh):stands(mesh,own)||!own.never&&!own.moved&&inked(paint))?1:0)){
     // (cloth that is worked out anew says that it lies in the middle of the map; who wears it is asked as well)
     if(k!==CLEAR){const c=mesh.getBoundingInfo().boundingSphere.centerWorld,far=c.x*c.x+c.z*c.z;if(far>out)out=far;if(inked(paint))seen.bar=true;}continue;
    }
    if(k===CLEAR&&mesh.alphaIndex===S.behind&&!mesh.infiniteDistance)ring=own.ring??=ringOf(mesh);
    const o=WORDS*n++;if(o+WORDS>rows.length){const more=new Float64Array(rows.length*2);more.set(rows);rows=more;}
    const some=mesh._getInstanceDataStorage?.().visibleInstances;
    word(o,own.id+(part._id??0)*1e-3);word(o+1,paint?.uniqueId??-1);word(o+2,mesh.visibility);word(o+3,some?some.version??some[scene.getRenderId()]?.length??0:-1);word(o+4,mesh.thinInstanceCount??0);
   }
  }
  if(ring>0&&out>ring*ring)seen.bar=true;if(n!==pieces){pieces=n;seen.changed=true;}counts.parts=n;
 }
 function word(o,v){if(rows[o]!==v){rows[o]=v;seen.changed=true;}}
 // Takes what is marked out of the lists.
 function take(group){
  for(let k=0;k<LISTS.length;k++){const list=group[LISTS[k]],data=list.data,mine=land[k],mark=marks[k];let stay=0;for(let i=0;i<list.length;i++)if(mark[i]===1)mine.push(data[i]);else data[stay++]=data[i];list.length=stay;}
 }
 function empty(){for(const mine of land){for(let i=0;i<mine.length;i++)mine.data[i]=null;mine.length=0;}}

 // ---- the pictures
 function free(){
  colour?.dispose();depth?.dispose();if(box)gl.deleteFramebuffer(box);own?.dispose();colour=depth=box=own=null;width=height=0;end();
 }
 function picture(internal,name,w,h){
  const made=engine.wrapWebGLTexture(gl.createTexture(),false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,w,h);engine._bindTextureDirectly(gl.TEXTURE_2D,made,true);gl.texStorage2D(gl.TEXTURE_2D,1,internal,w,h);engine._bindTextureDirectly(gl.TEXTURE_2D,null);
  const t=new ThinTexture(made);t.name=name;t.wrapU=t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;return t;
 }
 // from: the picture that lends its samples, or null (the game draws straight into the canvas): then one is made.
 function make(from,w,h){
  if(width===w&&height===h&&(own===null)===(from!==null))return;free();width=w;height=h;
  if(from===null){
   own=engine.createRenderTargetTexture({width:w,height:h},{generateMipMaps:false,generateDepthBuffer:true,generateStencilBuffer:true,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,format:Constants.TEXTUREFORMAT_RGBA,samplingMode:Constants.TEXTURE_NEAREST_SAMPLINGMODE,label:'kept land'});
   engine.updateRenderTargetTextureSampleCount(own,Math.min(S.samples,engine.getCaps().maxMSAASamples||1));
  }
  colour=picture(gl.RGBA8,'land-colour',w,h);depth=picture(gl.DEPTH24_STENCIL8,'land-depth',w,h);box=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,box);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,raw(colour),0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,raw(depth),0);gl.bindFramebuffer(gl.FRAMEBUFFER,engine._currentFramebuffer);
 }
 function wipe(){engine.setColorWrite(true);engine.setDepthWrite(true);engine.clear(scene.clearColor,true,true,true);}
 function drawLand(group,target){
  const manager=scene._renderingManager,groups=manager._renderingGroups,[a,b,c,d]=LISTS,l0=group[a],l1=group[b],l2=group[c],l3=group[d],before=group.onBeforeTransparentRendering,edges=group._edgesRenderers;
  // (the engine would resolve the picture it leaves; there is nothing in it yet)
  if(own){engine._currentRenderTarget=null;engine.bindFramebuffer(own);engine.setViewport(camera.viewport);wipe();opened();}
  group[a]=land[0];group[b]=land[1];group[c]=land[2];group[d]=land[3];group.onBeforeTransparentRendering=null;group._edgesRenderers=none;manager._renderingGroups=[group];
  try{manager.render(null,null,false,false);}
  finally{group[a]=l0;group[b]=l1;group[c]=l2;group[d]=l3;group.onBeforeTransparentRendering=before;group._edgesRenderers=edges;manager._renderingGroups=groups;}
  // Colour and depth are handed over in one step, and the samples are let go: a phone, which draws in small tiles of its own memory, never writes them out.
  const from=own??target,many=from._MSAAFramebuffer??from._framebuffer;
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,many);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,box);gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,letGo);
  gl.bindFramebuffer(gl.FRAMEBUFFER,many);
  // Back to what was bound before, whatever that is.
  if(own){engine._currentRenderTarget=null;if(target)engine.bindFramebuffer(target);else engine._bindUnboundFramebuffer(null);engine.setViewport(camera.viewport);}
  // The main picture begins anew: nothing of what lay in it has to be fetched back.
  wipe();if(own)opened();
 }
 function putDown(){
  const {effect}=wrapper,stencil=engine.getStencilBuffer(),rule=engine.getDepthFunction();
  renderer.applyEffectWrapper(wrapper,true,false);engine.setAlphaMode(Constants.ALPHA_DISABLE);engine.setColorWrite(true);engine.setDepthWrite(true);engine.setDepthFunction(Constants.ALWAYS);
  effect.setTexture('landColour',colour);effect.setTexture('landDepth',depth);renderer.draw();
  if(rule===null||rule===undefined)engine.setDepthFunctionToLessOrEqual();else engine.setDepthFunction(rule);engine.setStencilBuffer(stencil);
  // Other pictures lie on the chip's units now: whoever comes next has to bind his own.
  scene.resetCachedMaterial();
 }
 function prepare(){
  renderer??=new EffectRenderer(engine);wrapper??=new EffectWrapper({engine,name:'keptLand',vertexShader:VERTEX,fragmentShader:FRAGMENT,attributeNames:['position'],uniformNames:[],samplerNames:['landColour','landDepth']});
 }
 function end(){valid=false;calm=0;age=0;hurried=0;pieces=-1;}

 function draw(){
  if(!on||disposed||scene.activeCamera!==camera)return;
  const group=scene._renderingManager._renderingGroups[0];if(!group)return;told++;look(group);
  let far=0;
  if(valid){
   far=strayed();if(far>S.most){counts.lens++;hurried++;}else if(age>0)hurried=0;
   // It drifts no longer, it moves.
   if(hurried>3||far>6*S.most||seen.bar)end();
  }
  if(!valid&&(!resting()||seen.bar||!wrapper.effect.isReady())){counts.plain++;return;}
  const target=engine._currentRenderTarget??null,from=lends(target)?target:null,fresh=valid,word=stamp();make(from,engine.getRenderWidth(),engine.getRenderHeight());
  let due=!valid||far>S.most;if(fresh&&seen.changed){due=true;counts.piece++;}if(age>=S.every-.004){due=true;counts.time++;}if(word!==said){said=word;due=true;}
  take(group);
  if(due){drawLand(group,target);valid=true;age=0;note();counts.drawn++;}
  else{
   // Not drawn: for the choice of the next picture it is as if it had been (Mesh.render takes this mark off).
   for(const mine of land)for(let i=0;i<mine.length;i++)drawnBy(mine.data[i])._internalAbstractMeshDataInfo._isActive=false;
   counts.kept++;
  }
  empty();putDown();
 }
 if(on)prepare();
 const drawing=scene.onBeforeDrawPhaseObservable.add(draw),lost=engine.onContextLostObservable.add(free);
 return {
  counts,get on(){return on;},set on(v){v=!!v;if(v===on)return;on=v;if(on)prepare();else free();},
  /** Whether the land in the picture now is a kept one, and the two pictures. */
  get resting(){return valid;},get pictures(){return {colour,depth};},
  update(dt){if(dt>0)age+=dt;},
  mapChanged(){free();},
  dispose(){if(disposed)return;disposed=true;scene.onBeforeDrawPhaseObservable.remove(drawing);engine.onContextLostObservable.remove(lost);free();wrapper?.dispose();renderer?.dispose();wrapper=renderer=null;},
 };
}
