// The small mirror of the water (0.4, 2026-12-30): what stands near it, upside down, in a picture of a ninth of the pixels or less and not every frame.
// Sky, far mountains and the painted wood are not in it (the water's own shader has them, sharp, at no cost here). In it are only
//   the bank's stones and reeds (the same body that is drawn anyway, once more),
//   doubles of the trees and rocks near the water: lumps, cones and stems of a few dozen triangles, all of them in one draw - in moving water nobody sees more of a crown than its shape and its three tones,
//   the figures that stand near the water, with their own paint.
// It is not drawn at all while no water is in sight, or only far off.
// Lifetime: with the water part of one visit of a map. It keeps no list of figures: every time it asks anew who casts a shadow near the water.
import {Color4} from '@babylonjs/core/Maths/math.color.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Plane} from '@babylonjs/core/Maths/math.plane.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture.js';
import {staticShadowCasters} from '../../static-shadow-cache.js';
import {atOnce,hash} from './water-shape.js';
import {Heap,stone} from './water-grow.js';

const TAU=Math.PI*2,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
// Leaves as in summer; spring and autumn are a tint of the shader (a crown's corners say they stand twenty metres high).
const LEAF=[[.41,.48,.19],[.36,.45,.20]],FIR=[.24,.34,.20],BARK=[.36,.27,.19],BLOSSOM=[.86,.66,.70];
// A stem from a to b, five sides.
function stem(heap,a,b,r0,r1,paint){heap.room(10,10);const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1,ux=Math.abs(dy/l)>.9?1:0,uy=ux?0:1;let px=uy*dz/l,py=-ux*dz/l,pz=ux*dy/l-uy*dx/l;const m=Math.hypot(px,py,pz)||1;px/=m;py/=m;pz/=m;const qx=(dy*pz-dz*py)/l,qy=(dz*px-dx*pz)/l,qz=(dx*py-dy*px)/l,from=heap.n;
 for(const [p,r] of [[a,r0],[b,r1]])for(let k=0;k<5;k++){const c=Math.cos(k/5*TAU),s=Math.sin(k/5*TAU),nx=px*c+qx*s,ny=py*c+qy*s,nz=pz*c+qz*s;heap.corner(p[0]+nx*r,p[1]+ny*r,p[2]+nz*r,0,0,0,9,nx,ny,nz,...paint,0);}
 for(let k=0;k<5;k++){const n=(k+1)%5;heap.face(from+k,from+n,from+5+n);heap.face(from+k,from+5+n,from+5+k);}}
function lump(heap,x,y,z,r,tall,paint,seed,leaf=true){const from=heap.n;stone(heap,{x,y,z,r,tall,seed,level:y-(leaf?40:12),fine:1});for(let i=from;i<heap.n;i++){const o=i*36,k=.78+.30*clamp((heap.f[i*9+1]-y)/(r*tall)*.5+.5);heap.b[o+32]=clamp(paint[0]*k)*255;heap.b[o+33]=clamp(paint[1]*k)*255;heap.b[o+34]=clamp(paint[2]*k)*255;heap.b[o+35]=0;heap.f[i*9+5]=0;}}
function tiers(heap,x,y,z,r,high,paint,seed){const n=9;for(let t=0;t<5;t++){const y0=y+high*(.14+t*.155),y1=y0+high*(.30-t*.012),R=r*(1-t*.17),from=heap.n;heap.room(n+2,n);heap.corner(x,y1,z,x,z,0,9,0,1,0,...paint,0);for(let k=0;k<=n;k++){const a=k/n*TAU+t*.6+seed,q=R*(k%2?1:.80);heap.corner(x+Math.cos(a)*q,y0-(k%2?.03:-.05)*high,z+Math.sin(a)*q,x,z,0,9,Math.cos(a),.45,Math.sin(a),paint[0]*.86,paint[1]*.86,paint[2]*.86,0);}for(let k=0;k<n;k++)heap.face(from,from+1+k,from+2+k);}}
/** Doubles of what stands near the water. list: {kind:'broad'|'fir'|'dead'|'cherry'|'bush'|'rock', x,y,z, crown (radius), foot (height of the crown's foot), top, trunk, seed} */
export const growDoubles=list=>atOnce(doubleSteps(list));
export function* doubleSteps(list){
 const heap=new Heap(1<<12,1<<13);
 for(const p of list){
  yield;const s=p.seed??Math.round(p.x*13+p.z*7),h=k=>hash(s*53+k);
  if(p.kind==='rock'){lump(heap,p.x,p.y,p.z,p.crown,p.top/p.crown,[.50,.46,.42],s,false);continue;}
  if(p.kind==='bush'){lump(heap,p.x,p.y+p.top*.42,p.z,p.crown,p.top*.5/p.crown,LEAF[1],s);continue;}
  const high=p.top;
  if(p.kind==='fir'){stem(heap,[p.x,p.y-.2,p.z],[p.x,p.y+high*.4,p.z],p.trunk,p.trunk*.6,BARK);tiers(heap,p.x,p.y,p.z,p.crown,high,FIR,s%7);continue;}
  const lean=[(h(1)-.5)*.5,(h(2)-.5)*.5];stem(heap,[p.x,p.y-.2,p.z],[p.x+lean[0],p.y+p.foot+(high-p.foot)*.35,p.z+lean[1]],p.trunk,p.trunk*.55,BARK);
  if(p.kind==='dead'){for(let k=0;k<5;k++){const a=h(10+k)*TAU,y=p.y+high*(.42+.1*k);stem(heap,[p.x+lean[0]*.7,y,p.z+lean[1]*.7],[p.x+Math.cos(a)*p.crown*(.5+.4*h(20+k)),y+high*(.10+.14*h(30+k)),p.z+Math.sin(a)*p.crown*(.5+.4*h(20+k))],p.trunk*.35,.02,BARK);}continue;}
  const paint=p.kind==='cherry'?BLOSSOM:LEAF[Math.floor(h(3)*2)],n=6,R=p.crown,H=high-p.foot;
  lump(heap,p.x+lean[0],p.y+p.foot+H*.62,p.z+lean[1],R*.66,H*.40/(R*.66),paint,s+90);
  for(let k=0;k<n;k++){const a=k/n*TAU+h(4)*3,q=R*(.52+.16*h(40+k)),r=R*(.40+.16*h(50+k));lump(heap,p.x+lean[0]+Math.cos(a)*q,p.y+p.foot+H*(.30+.24*h(60+k)),p.z+lean[1]+Math.sin(a)*q,r,(.62+.2*h(70+k)),paint.map(v=>v*(.90+.18*h(80+k))),s+k);}
 }
 return {corners:heap.f.slice(0,heap.n*9),count:heap.n,indices:heap.i.slice(0,heap.t*3),triangles:heap.t};
}
// How the map's own trees and rocks stand today (metres at scale 1).
const TODAY={'tree-01-round-oak':['broad',4.4,3.2,9,.42],'tree-02-slender-pine':['fir',2.6,1.4,12,.24],'forest-01-sickly-oak':['broad',2.4,2.2,6,.26],'forest-02-dead-tree':['dead',2.3,2.4,6,.24],bush:['bush',.85,0,1.25,0],'rock-01-mossy-boulder':['rock',1.70,0,2.0,0],'rock-02-jagged-outcrop':['rock',1.9,0,4.0,0]};
export function doublesOf(placements,nearWater,heightAt,{reach=34,most=190}={}){
 const out=[];for(const p of placements){const t=TODAY[p.asset];if(!t||p.background)continue;const k=p.scale??1,big=t[3]*k;if(big<.55)continue;const d=nearWater(p.x,p.z);if(d>Math.min(reach,6+big*3.4))continue;out.push({d:d/big,kind:t[0],x:p.x,y:(p.elevation??heightAt(p.x,p.z))+(p.yOffset??0),z:p.z,crown:t[1]*k,foot:t[2]*k,top:big,trunk:t[4]*k});}
 out.sort((a,b)=>a.d-b.d);out.length=Math.min(most,out.length);return out;
}

export function createWaterMirror({scene,engine,map,options,touch,face,still:quiet=false}){
 const size=()=>{const w=engine.getRenderWidth(),h=engine.getRenderHeight(),pace=options.pace('mirror'),k=[.33,.27,.22,.17][pace]*(quiet?1.25:1),W=Math.max(96,Math.min(touch?560:760,Math.round(w*k/16)*16));return {width:W,height:Math.max(64,Math.round(W*h/Math.max(1,w)/8)*8)};};
 const first=size(),target=new RenderTargetTexture('look-water-mirror',first,scene,{generateMipMaps:false,doNotChangeAspectRatio:true,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,samplingMode:Constants.TEXTURE_BILINEAR_SAMPLINGMODE,generateDepthBuffer:true,generateStencilBuffer:false});
 target.samples=touch?1:4;target.clearColor=new Color4(0,0,0,0);target.renderParticles=false;target.renderSprites=false;target.ignoreCameraViewport=true;target.refreshRate=0;target.renderList=[];target.wrapU=target.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;
 // Drawn once when it is asked for (refreshRate 0 is "once"), at the right place in the engine's frame.
 let made=false,turn=0,level=0,on=0,asked=false,figures=0;const still=[],plane=new Plane(0,1,0,0),flip=new Matrix(),view=new Matrix(),lens=new Matrix(),back=new Matrix(),shown=Matrix.Identity(),eye=new Vector3(),ubo=engine.supportsUniformBuffers?scene.createSceneUniformBuffer('look-water-mirror',{forceMono:true}):null;let mine=null;
 // The near wall of the lens is laid into the water, so that nothing below it gets into the picture (no clip plane: no new programs for anybody's paint).
 function cut(v,p,out){
  v.invertToRef(back);const b=back.m,c0=b[1]-(level-.02)*b[3],c1=b[5]-(level-.02)*b[7],c2=b[9]-(level-.02)*b[11],c3=b[13]-(level-.02)*b[15];
  p.invertToRef(back);const q=back.m,s=Math.sign(c0)||1,t=Math.sign(c1)||1,far=engine.isNDCHalfZRange?1:1,x=s*q[0]+t*q[4]+far*q[8]+q[12],y=s*q[1]+t*q[5]+far*q[9]+q[13],z=s*q[2]+t*q[6]+far*q[10]+q[14],w=s*q[3]+t*q[7]+far*q[11]+q[15],k=(engine.isNDCHalfZRange?1:2)/(c0*x+c1*y+c2*z+c3*w||1);
  const o=out.copyFrom(p).asArray(),h=engine.isNDCHalfZRange?0:1;Matrix.FromValuesToRef(o[0],o[1],c0*k-h*o[3],o[3],o[4],o[5],c1*k-h*o[7],o[7],o[8],o[9],c2*k-h*o[11],o[11],o[12],o[13],c3*k-h*o[15],o[15],out);
 }
 const before=target.onBeforeRenderObservable.add(()=>{
  const cam=scene.activeCamera,p=cam.getProjectionMatrix();plane.d=-level;Matrix.ReflectionToRef(plane,flip);flip.multiplyToRef(cam.getViewMatrix(),view);cut(view,p,lens);
  if(ubo){mine=scene.getSceneUniformBuffer();scene.setSceneUniformBuffer(ubo);ubo.unbindEffect();}
  scene.setTransformMatrix(view,lens);Vector3.TransformCoordinatesToRef(cam.globalPosition,flip,eye);scene._mirroredCameraPosition=eye;scene._forcedViewPosition=eye;
  // Where a place on the water stood in the picture when the mirror was drawn: this is what it is looked up with until the next time.
  cam.getViewMatrix().multiplyToRef(p,shown);face.mirrorView=shown;
 }),after=target.onAfterRenderObservable.add(()=>{if(ubo)scene.setSceneUniformBuffer(mine);scene.updateTransformMatrix(true);scene._mirroredCameraPosition=null;scene._forcedViewPosition=null;made=true;asked=false;});
 scene.customRenderTargets.push(target);
 // Whoever casts a shadow and moves is a figure: hero, companions, horse, foes. Only near the water.
 function gather(x,z,near){
  const list=target.renderList;let n=0;for(let i=0;i<still.length;i++)list[n++]=still[i];const fixed=n,cast=map.shadows?.getShadowMap?.()?.renderList;
  if(cast)for(let i=0;i<cast.length&&n<fixed+26;i++){const m=cast[i];if(!m||m.isDisposed()||!m.isEnabled()||!m.isVisible||m.hasThinInstances||m.metadata?.moonforestOutline||staticShadowCasters.has(m))continue;if(!m.skeleton&&!m.parent)continue;const c=m.getBoundingInfo().boundingSphere;if(c.radiusWorld>4)continue;const p=c.centerWorld,dx=p.x-x,dz=p.z-z;if(dx*dx+dz*dz>200||!near(p.x,p.z))continue;list[n++]=m;}
  figures=n-fixed;list.length=n;
 }
 return {
  target,still,get figures(){return figures;},get on(){return on;},
  // Nothing of it is asked for or shown until the next update that wants it.
  rest(){on=0;asked=false;face.mirrorOn=0;turn=1e3;target.renderList.length=0;},
  /** seen: metres to the nearest water in sight (Infinity: none), at: its height; near(x,z): does a figure there stand close enough to be seen in it */
  update(dt,{seen,at,x,z,near}){
   const pace=options.pace('mirror'),want=options.on('mirror')&&seen<46?clamp((46-seen)/8):0;on=made?on+(want-on)*Math.min(1,dt*6):0;if(want===0&&on<.02)on=0;face.mirrorOn=on;face.mirror=made?target:face.mirror;
   if(want===0){asked=false;return;}
   const w=size(),s=target.getSize();if(Math.abs(s.width-w.width)>24){target.resize(w);made=false;}
   const every=(touch?(quiet?3:2):1)+pace+(seen>22?1:0);if(++turn<every&&made)return;turn=0;level=at;gather(x,z,near);target.resetRefreshCounter();asked=true;
  },
  draws:()=>on>0||asked?target.renderList.length:0,
  dispose(){const i=scene.customRenderTargets.indexOf(target);if(i>=0)scene.customRenderTargets.splice(i,1);target.onBeforeRenderObservable.remove(before);target.onAfterRenderObservable.remove(after);target.renderList.length=0;still.length=0;target.dispose();ubo?.dispose();mine=null;face.mirrorOn=0;},
 };
}
