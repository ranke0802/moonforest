// The one pass at the end: light shafts, motion blur and colour (switches shafts, blur, grade) in one shader, in place of the game's old sharpening pass ("phone-sharpen", main.js). It carries the smoothing of edges (MSAA),
// so the canvas itself is made without it (look/index.js wantsFinal()): the picture is resolved once, as before. Before it runs a very small one (1/36 of the pixels) that draws the sun's rays out of the bright sky.
// With all three switches off it only hands the picture on.
//  blur   without a depth picture: turning moves everything alike; going moves the ground by its distance (a plane under the camera) and what stands above it as if it were 20 m off. The edges first; whom the
//         camera follows is left out and never bleeds into her surroundings. Only at speed: a sprint, a gallop, a dodge, a quick turn. Not at all with "움직임 줄이기" (options.js).
//  grade  one read from the table of sky-grade.js, and half a step of noise against bands in the sky.
// Lifetime: with the look; its two passes, one table (16 KB) and nothing per frame.
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess.js';
import '@babylonjs/core/PostProcesses/postProcessManager.js';
import {ShaderStore} from '@babylonjs/core/Engines/shaderStore.js';
import {RawTexture3D} from '@babylonjs/core/Materials/Textures/rawTexture3D.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {GRADE_SIZE,fillGrade,gradeFor} from './sky-grade.js';
import {bare} from './sky-glsl.js';
import {givePicture} from './sky-canvas.js';

const RAYS=bare(`precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;
uniform vec4 sunAt;      // xy: where the light stands in the picture (may lie outside), z: strength, w: width/height
uniform float reads;
void main(){
 if(sunAt.z<=.001){gl_FragColor=vec4(0.);return;}
 vec2 to=sunAt.xy-vUV;float far=length(to*vec2(sunAt.w,1.));vec2 stride=to*min(1.,.62/max(far,.001))/reads;
 float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),sum=0.,all=0.,w=1.;
 for(int i=0;i<14;i++){if(float(i)>=reads)break;vec2 p=vUV+stride*(float(i)+j);vec2 o=abs(p-.5);if(max(o.x,o.y)>.5)p=clamp(p,.002,.998);vec3 c=texture2D(textureSampler,p).rgb;float l=dot(c,vec3(.25,.45,.30));sum+=smoothstep(.62,.88,l)*w;all+=w;w*=1.-1./reads;}
 float s=sum/all;s*=smoothstep(1.5,.15,far);gl_FragColor=vec4(s*sunAt.z,0.,0.,1.);
}`);
const FINAL=bare(`precision highp float;
#ifdef WEBGL2
precision highp sampler3D;
#endif
varying vec2 vUV;uniform sampler2D textureSampler;uniform sampler2D scene;uniform sampler3D table;
uniform vec4 share;      // x: grade, y: rays, z: blur, w: sharpening
uniform vec4 pixel;      // xy: one pixel, z: tan of half the height of view, w: width/height
uniform vec4 turn;       // xy: how far the picture moves by turning, z: height of the eye over the land, w: sine of its pitch
uniform vec4 going;      // the camera's way while the shutter is open, m: right, up, ahead; w: cosine of its pitch
uniform vec4 hero;       // xy: her middle in the picture, zw: 1/half width, 1/half height
uniform vec4 rays;       // colour of the shafts, w: how many reads the blur has
void main(){
 vec3 c=texture2D(scene,vUV).rgb;
 if(share.w>0.){vec3 a=texture2D(scene,vUV+vec2(pixel.x,0.)).rgb,b=texture2D(scene,vUV-vec2(pixel.x,0.)).rgb,d=texture2D(scene,vUV+vec2(0.,pixel.y)).rgb,e=texture2D(scene,vUV-vec2(0.,pixel.y)).rgb;
  c=clamp(c+(c*4.-a-b-d-e)*share.w,min(c,min(min(a,b),min(d,e))),max(c,max(max(a,b),max(d,e))));}
 if(share.z>0.){
  vec2 q=vUV*2.-1.,view=q*vec2(pixel.w,1.)*pixel.z;float down=turn.w+view.y*going.w,off=down<-.004?min(turn.z/-down,20.):20.;
  vec2 way=turn.xy+(-going.xy+view*going.z)/off/(2.*pixel.z*vec2(pixel.w,1.));
  float edge=smoothstep(.10,.85,dot(q*vec2(.92,.80),q*vec2(.92,.80))),mine=smoothstep(.75,1.35,length((vUV-hero.xy)*hero.zw));way*=share.z*mix(.18,1.,edge)*mine;
  float l=length(way);way*=min(1.,.034/max(l,1e-5));
  if(l>.0012){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 sum=c;float all=1.;
   for(int i=0;i<8;i++){if(float(i)>=rays.w)break;vec2 p=vUV+way*((float(i)+.5+j*.7)/rays.w-.5);float w=smoothstep(.85,1.25,length((p-hero.xy)*hero.zw));sum+=texture2D(scene,p).rgb*w;all+=w;}c=sum/all;}
 }
 if(share.y>0.){float s=texture2D(textureSampler,vUV).r;c+=rays.rgb*s*(1.-c);}
 if(share.x>0.)c=mix(c,texture(table,c*${((GRADE_SIZE-1)/GRADE_SIZE).toFixed(6)}+${(.5/GRADE_SIZE).toFixed(6)}).rgb,share.x);
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
 gl_FragColor=vec4(c,1.);
}`);
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const F=new Vector3(),R=new Vector3(),U=new Vector3(),D=new Vector3();
export const finalPossible=engine=>engine.webGLVersion>=2&&!engine.isWebGPU;
// The picture with its four samples a pixel, and its depth, are only needed until the one with a single sample is made of them. Said so to the graphics chip, a phone (which draws in small tiles of its own memory)
// never writes them out: at 1,170 x 540 that is some 20 MB of memory traffic a frame that would be for nothing. Babylon does not say it. Gives back the function that ends it.
export function forgetSamples(engine,target){
 const gl=engine._gl;if(typeof gl?.invalidateFramebuffer!=='function')return ()=>{};
 const before=Object.getOwnPropertyDescriptor(engine,'resolveFramebuffer'),whole=engine.resolveFramebuffer,depth=[],colour=[gl.COLOR_ATTACHMENT0];
 const lean=function(texture){
  if(texture!==target())return whole.call(engine,texture);
  const many=texture._MSAAFramebuffer,here=many??texture._framebuffer;
  if(engine._currentFramebuffer===here&&texture._generateDepthBuffer){depth[0]=texture._generateStencilBuffer?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT;gl.invalidateFramebuffer(gl.FRAMEBUFFER,depth);}
  whole.call(engine,texture);
  if(many&&!texture.isMulti)gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,colour);
 };
 engine.resolveFramebuffer=lean;
 return ()=>{if(engine.resolveFramebuffer!==lean)return;if(before)Object.defineProperty(engine,'resolveFramebuffer',before);else delete engine.resolveFramebuffer;};
}
export function createFinal({scene,engine,camera,map,options,light,touch,season=()=>'summer',focus,samples=4}){
 if(!finalPossible(engine))return null;
 ShaderStore.ShadersStore.lookRaysFragmentShader=RAYS;ShaderStore.ShadersStore.lookFinalFragmentShader=FINAL;
 const first=new PostProcess('look-rays','lookRays',['sunAt','reads'],null,1,camera,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE),last=new PostProcess('look-final','lookFinal',['share','pixel','turn','going','hero','rays'],['scene','table'],1/6,camera,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE);
 first.samples=Math.min(samples,engine.getCaps().maxMSAASamples||1);last.autoClear=false;
 const remember=forgetSamples(engine,()=>first.inputTexture),takeBack=givePicture(engine,()=>disposed||engine._currentFramebuffer===undefined?null:first.inputTexture);
 const n=GRADE_SIZE,data=new Uint8Array(n*n*n*4),g={},want={};let slice=0,due=0,table=null,disposed=false;
 fillGrade(gradeFor({},g),data);table=new RawTexture3D(data,n,n,n,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);table.name='look-grade';table.wrapU=table.wrapV=table.wrapR=Texture.CLAMP_ADDRESSMODE;
 const n0={share:[0,0,0,0],turn:[0,0,1,0],going:[0,0,0,1],hero:[.5,.5,8,3],sunAt:[0,0,0,1],rays:[1,.93,.78]},was={x:0,y:0,z:0,fx:0,fy:0,fz:1,seen:false},live={blur:0,rays:0,speed:0,leap:true};let span=0,shown=true;
 first.onApply=effect=>{const s=n0.sunAt;effect.setFloat4('sunAt',s[0],s[1],s[2],s[3]);effect.setFloat('reads',14-4*options.pace('shafts'));};
 last.onApply=effect=>{const {share,turn,going,hero,rays}=n0,w=first.width||1,h=first.height||1;effect.setTextureFromPostProcess('scene',first);effect.setTexture('table',table);effect.setFloat4('share',share[0],share[1],share[2],share[3]);effect.setFloat4('pixel',1/w,1/h,Math.tan(camera.fov/2),w/h);
  effect.setFloat4('turn',turn[0],turn[1],turn[2],turn[3]);effect.setFloat4('going',going[0],going[1],going[2],going[3]);effect.setFloat4('hero',hero[0],hero[1],hero[2],hero[3]);effect.setFloat4('rays',rays[0],rays[1],rays[2],8-2*Math.min(2,options.pace('blur')));};
 // The table follows hour and weather: a new one is worked out four slices a frame and then sent as a whole.
 function colour(dt){
  if(slice>0){fillGrade(want,data,slice-1,Math.min(n,slice+3));slice+=4;if(slice>n){slice=0;table.update(data);}return;}
  if((due-=dt)>0)return;due=1.5;const w=light.weather;gradeFor({hour:light.time.hour,mapId:map.mapId,season:season(),cloud:w.cloud,rain:w.rain,fog:w.fog,snow:w.snow},want);let moved=0;for(const k in want)moved=Math.max(moved,Math.abs(want[k]-(g[k]??0))/(k==='turn'?40:1));if(moved>.0012){Object.assign(g,want);slice=1;}
 }
 function motion(dt){
  const eye=camera.globalPosition,at=camera.target,wm=camera.getWorldMatrix().m,fov=Math.tan(camera.fov/2),aspect=engine.getAspectRatio(camera);
  // right-handed scene: the camera looks along -z of its own matrix
  const sign=scene.useRightHandedSystem?-1:1;F.set(sign*wm[8],sign*wm[9],sign*wm[10]).normalize();R.set(wm[0],wm[1],wm[2]).normalize();U.set(wm[4],wm[5],wm[6]).normalize();
  let leap=!was.seen||!(dt>0&&dt<.2);
  if(!leap){
   D.set(eye.x-was.x,eye.y-was.y,eye.z-was.z);const far=D.length(),v=far/dt;
   // how far a thing far off has moved in the picture since the last frame
   const px=was.fx*R.x+was.fy*R.y+was.fz*R.z,py=was.fx*U.x+was.fy*U.y+was.fz*U.z,pz=was.fx*F.x+was.fy*F.y+was.fz*F.z,turned=Math.acos(clamp(pz,-1,1)),rate=turned/dt,open=(1/64)/dt;   // the shutter stands open a 64th of a second
   // a cut of a told scene, a door, an arrival: nothing has moved there, the new picture stands clear at once
   leap=v>60||far>2.5||rate>14||turned>.6;
   const need=options.on('blur')?Math.max(smooth(5.0,7.6,v),.85*smooth(1.7,3.6,rate)):0;live.speed=v;live.blur+=(need-live.blur)*Math.min(1,dt*(need>live.blur?12:7));if(live.blur<.01&&need===0)live.blur=0;
   n0.turn[0]=pz>.2?-px/pz/(2*fov*aspect)*open:0;n0.turn[1]=pz>.2?-py/pz/(2*fov)*open:0;
   n0.going[0]=Vector3.Dot(D,R)*open;n0.going[1]=Vector3.Dot(D,U)*open;n0.going[2]=Vector3.Dot(D,F)*open;
  }
  live.leap=leap;if(leap){live.blur=live.speed=0;n0.turn[0]=n0.turn[1]=n0.going[0]=n0.going[1]=n0.going[2]=0;}
  was.x=eye.x;was.y=eye.y;was.z=eye.z;was.fx=F.x;was.fy=F.y;was.fz=F.z;was.seen=true;
  n0.turn[2]=Math.max(.4,eye.y-(map.terrain?.heightAt?.(eye.x,eye.z)??0));n0.turn[3]=F.y;n0.going[3]=Math.sqrt(Math.max(0,1-F.y*F.y));
  const who=focus?.()??at,dx=who.x-eye.x,dy=who.y+.9-eye.y,dz=who.z-eye.z,ahead=Math.max(.3,dx*F.x+dy*F.y+dz*F.z);n0.hero[0]=.5+(dx*R.x+dy*R.y+dz*R.z)/ahead/(2*fov*aspect);n0.hero[1]=.5+(dx*U.x+dy*U.y+dz*U.z)/ahead/(2*fov);n0.hero[2]=2*fov*aspect*ahead/.62;n0.hero[3]=2*fov*ahead/1.12;
 }
 function sun(dt){
  const t=light.sun.toward,ahead=t.x*F.x+t.y*F.y+t.z*F.z,fov=Math.tan(camera.fov/2),aspect=engine.getAspectRatio(camera),w=light.weather;let s=0;
  if(options.on('shafts')&&map.mapId!=='witch-cave'&&ahead>.12){const x=(t.x*R.x+t.y*R.y+t.z*R.z)/ahead/(2*fov*aspect),y=(t.x*U.x+t.y*U.y+t.z*U.z)/ahead/(2*fov);n0.sunAt[0]=.5+x;n0.sunAt[1]=.5+y;s=smooth(.12,.55,ahead)*(.22+.78*light.sun.low)*(1-w.cloud)*(1-light.sun.night*.7);}
  live.rays=live.leap?s:live.rays+(s-live.rays)*Math.min(1,dt*4);n0.sunAt[2]=live.rays;n0.sunAt[3]=aspect;const c=light.sun.color,m=Math.max(c.r,c.g,c.b,.01);n0.rays[0]=.55+.45*c.r/m;n0.rays[1]=.50+.45*c.g/m;n0.rays[2]=.42+.45*c.b/m;
 }
 // What hangs on the eye is worked out when the picture is drawn (index.js calls this then): the game moves its camera after it has told the look of the frame, and after a cut the first picture was smeared with the way from the
 // old place to the new one (L1, 2026-12-30). A picture drawn without a frame told (a menu lies over the game, a blow stands still) has no motion in it.
 function see(){
  if(disposed)return;const dt=span;span=0;if(dt<=0){n0.share[2]*=.6;return;}
  motion(dt);sun(dt);n0.share[1]=shown?.38*(live.rays>.004?1:0):0;if(!shown)n0.sunAt[2]=0;n0.share[2]=shown?live.blur:0;
 }
 return {
  name:'final',rays:first,pass:last,table,numbers:n0,state:live,see,
  mapChanged(next){if(next)map=next;due=0;was.seen=false;},
  set samples(v){const m=Math.min(v,engine.getCaps().maxMSAASamples||1);if(first.samples!==m)first.samples=m;},
  update(dt,on=true){
   if(disposed)return;if(span>0)see();span=dt;shown=on;if(shown&&options.on('grade'))colour(dt);
   n0.share[0]=shown&&options.on('grade')?1:0;
   // a phone's browser stretches the picture to its finer screen: a little crispness back
   n0.share[3]=touch&&(globalThis.devicePixelRatio||1)*engine.getHardwareScalingLevel()>1.2?.10:0;
  },
  cost(){return {draws:2,triangles:4,textureMB:+((first.width*first.height*4+(first.width/6)*(first.height/6)*4+data.length)/1048576).toFixed(2)};},
  dispose(){if(disposed)return;disposed=true;remember();takeBack();for(const p of [first,last]){camera.detachPostProcess(p);p.dispose(camera);}table.dispose();},
 };
}
