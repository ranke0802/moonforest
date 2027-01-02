// Light shafts, motion blur and colour (switches shafts, blur, grade). TWO WAYS (since 18:40, 2026-12-30):
//  STRAIGHT (default, sky-done.js): no pass at all. Everything is drawn on the canvas with the canvas's own smoothing, each program finishes its own colour. Only what needs the finished picture goes on here, and only while it is to
//    be seen: the shafts are laid over the picture in the same breath (one quad out of a very small picture of rays, which is made anew when the view has moved, not in every frame); the blur, at a sprint or a quick turn, copies the
//    picture once and lays it back smeared.
//  THE LAST PASS (?fast-last=0, and where the browser cannot do the other), as described from here on:
// The one pass at the end in one shader, in place of the game's old sharpening pass ("phone-sharpen", main.js). It carries the smoothing of edges (MSAA),
// so the canvas itself is made without it (look/index.js wantsFinal()): the picture is resolved once, as before. Before it runs a very small one (1/36 of the pixels) that draws the sun's rays out of the bright sky.
// With all three switches off it only hands the picture on.
// A trial (?fast-samples=1, sky-joined.js): the same last pass, but the land is drawn on the canvas's own samples and copied from there, because a browser can have those joined inside the chip's tiles and ours not.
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
import {FINAL,RAYS} from './sky-last-glsl.js';
import {givePicture} from './sky-canvas.js';
import {doneFor} from './sky-done.js';
import {createStraight} from './sky-straight.js';
import {canvasHasSamples,createJoined} from './sky-joined.js';
import {joinedWanted} from './canvas.js';
import {fastSwitch,followFast} from '../../fast-switch.js';

let straightFix=true;followFast('straightfix',value=>{straightFix=value;});
let blurCut=fastSwitch('blurcut',value=>{blurCut=value;});

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// Crispness inside a program sees one neighbour an axis where the pass saw two: as much more of it.
const CRISP=1.6,tell={grade:0,crisp:0,noise:1,grounds:null};
// What the land throws back, linear: dark earth and deep grass; thin grass and road; dry road, blossom and pale cloth; snow.
const DARK=[.10,.15,.09],MID=[.30,.33,.16],BRIGHT=[.60,.50,.44],SNOWY=[.80,.85,.92];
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
// Of the maker of the iPhone: its browsers keep the samples of a canvas in memory, whoever asks (sky-straight.js); canvas.js makes the canvas without them there.
export function createFinal({scene,engine,camera,map,options,light,touch,season=()=>'summer',focus,samples=4}){
 if(!finalPossible(engine))return null;
 const done=doneFor(engine),n=GRADE_SIZE,data=new Uint8Array(n*n*n*4),g={},want={};let slice=0,due=0,table=null,disposed=false;
 fillGrade(gradeFor({},g),data);table=new RawTexture3D(data,n,n,n,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);table.name='look-grade';table.wrapU=table.wrapV=table.wrapR=Texture.CLAMP_ADDRESSMODE;
 const n0={share:[0,0,0,0],turn:[0,0,1,0],going:[0,0,0,1],hero:[.5,.5,8,3],sunAt:[0,0,0,1],rays:[1,.93,.78]},was={x:0,y:0,z:0,fx:0,fy:0,fz:1,seen:false,at:0,far:0,turned:0,dt:0},live={blur:0,rays:0,speed:0,leap:true};let span=0,shown=true,idle=0,steady=false;
 // For whoever comes after the colour. curve: from which light on a place counts as sky once the table has been over it, and how much a little light on a middle grey gains by it (sky-straight.js).
 // grounds: how dark, middling and bright the picture usually is under the light of this hour, before the table and after it, for what is clear (sky-done.js): earth and grass, thin grass and road, dry road and blossom; snow makes the
 // last two white. Compared with a fifth, the middle and four fifths of the picture by day, in the evening, at night and in the rain, 2026-12-30: at most .1 beside it.
 const curve={low:.62,high:.88,gain:1},grounds={dark:[0,0,0],mid:[0,0,0],bright:[1,1,1],darkDone:[0,0,0],midDone:[0,0,0],brightDone:[1,1,1]},out=[0,0,0];
 // the table as the chip reads it, between its points
 function read(c,to){
  const o=[0,0,0],f=[0,0,0];for(let k=0;k<3;k++){const v=clamp(c[k])*(n-1);o[k]=Math.min(n-2,v|0);f[k]=v-o[k];}to[0]=to[1]=to[2]=0;
  for(let i=0;i<8;i++){const r=i&1,gr=i>>1&1,bl=i>>2,w=(r?f[0]:1-f[0])*(gr?f[1]:1-f[1])*(bl?f[2]:1-f[2]),at=(((o[2]+bl)*n+o[1]+gr)*n+o[0]+r)*4;for(let k=0;k<3;k++)to[k]+=data[at+k]/255*w;}return to;
 }
 function bend(){
  const on=n0.share[0]>0,grey=v=>{if(!on)return v;out[0]=out[1]=out[2]=v;const c=[v,v,v];read(c,out);return .25*out[0]+.45*out[1]+.30*out[2];};curve.low=grey(.62);curve.high=grey(.88);const mid=grey(.55);curve.gain=(grey(.55+.45*.12)-mid)/(.12*Math.max(.05,1-mid));
  const {color,sky}=light.sun,sun=[color.r,color.g,color.b],up=[sky.r,sky.g,sky.b],set=scene.imageProcessingConfiguration,white=clamp(light.snow?.lie??0),show=v=>{v=Math.min(1,Math.pow(Math.max(0,v*(set?.exposure??1.15)),1/2.2));return v+(v*v*(3-2*v)-v)*((set?.contrast??1.08)-1);};
  for(let k=0;k<3;k++){const l=sun[k]*.6+up[k];grounds.dark[k]=show(DARK[k]*l);grounds.mid[k]=show((MID[k]+(SNOWY[k]*.7-MID[k])*white)*l);grounds.bright[k]=show((BRIGHT[k]+(SNOWY[k]-BRIGHT[k])*white)*l);}
  for(const name of ['dark','mid','bright']){const to=grounds[name+'Done'];if(on)read(grounds[name],to);else for(let k=0;k<3;k++)to[k]=grounds[name][k];}
 }
 // The two passes of the way before: one that carries the picture with its samples and draws the rays, one that finishes it.
 function passes(){
  ShaderStore.ShadersStore.lookRaysFragmentShader=RAYS;ShaderStore.ShadersStore.lookFinalFragmentShader=FINAL;
  const first=new PostProcess('look-rays','lookRays',['sunAt','reads','bright'],null,1,camera,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE),last=new PostProcess('look-final','lookFinal',['share','pixel','turn','going','hero','rays'],['scene','table'],1/6,camera,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE);
  first.samples=Math.min(samples,engine.getCaps().maxMSAASamples||1);last.coversCanvas=true;   // every dot of the canvas is its own: whoever wipes the canvas may do that right before it (late-clear.js)
  let gone=false;const remember=forgetSamples(engine,()=>first.inputTexture),takeBack=done?()=>{}:givePicture(engine,()=>gone||joined?.on||engine._currentFramebuffer===undefined?null:first.inputTexture);
  first.onApply=effect=>{const s=n0.sunAt;effect.setFloat4('sunAt',s[0],s[1],s[2],s[3]);effect.setFloat('reads',14-4*options.pace('shafts'));effect.setFloat2('bright',.62,.88);};
  last.onApply=effect=>{const {share,turn,going,hero,rays}=n0,from=joined?.copy??first,w=from.width||1,h=from.height||1;effect.setTextureFromPostProcess('scene',first);effect.setTexture('table',table);effect.setFloat4('share',share[0],share[1],share[2],share[3]);effect.setFloat4('pixel',1/w,1/h,Math.tan(camera.fov/2),w/h);
   effect.setFloat4('turn',turn[0],turn[1],turn[2],turn[3]);effect.setFloat4('going',going[0],going[1],going[2],going[3]);effect.setFloat4('hero',hero[0],hero[1],hero[2],hero[3]);effect.setFloat4('rays',rays[0],rays[1],rays[2],8-2*Math.min(2,options.pace('blur')));};
  return {first,last,wear(on){for(const p of [first,last])if(on)camera.attachPostProcess(p);else camera.detachPostProcess(p);},dispose(){gone=true;remember();takeBack();for(const p of [first,last]){camera.detachPostProcess(p);p.dispose(camera);}}};
 }
 let joined=null,old=done?null:passes();const straight=done?createStraight({scene,engine,camera,options,done,n0,samples,own:!engine.getCreationOptions?.().antialias,curve}):null;if(done)done.table=table;let bent=0,tune=null,worn=!!old,flat=null,finish=null,held=false;
 if(old&&joinedWanted()&&canvasHasSamples(engine)){joined=createJoined({scene,engine,camera,first:old.first,last:old.last,shines:()=>n0.share[1]>0});old.wear(false);worn=false;joined.on=true;}
 function aside(on){
  const manager=scene.postProcessManager;if(!on){if(finish){if(held)manager._finalizeFrame=finish;else delete manager._finalizeFrame;finish=null;}return;}if(finish)return;const w=engine.getRenderWidth(),h=engine.getRenderHeight();if(!flat||flat.width!==w||flat.height!==h){flat?.dispose();flat=engine.createRenderTargetTexture({width:w,height:h},{generateDepthBuffer:false,generateStencilBuffer:false,generateMipMaps:false,samplingMode:Texture.BILINEAR_SAMPLINGMODE,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,label:'look-before'});}
  held=Object.hasOwn(manager,'_finalizeFrame');finish=manager._finalizeFrame;manager._finalizeFrame=function(late,_target,...more){return finish.call(this,late,flat,...more);};
 }
 // The table follows hour and weather: a new one is worked out four slices a frame and then sent as a whole.
 function colour(dt){
  if(slice>0){fillGrade(want,data,slice-1,Math.min(n,slice+3));slice+=4;if(slice>n){slice=0;table.update(data);bent=0;}return;}
  if((due-=dt)>0)return;due=1.5;const w=light.weather;gradeFor({hour:light.time.hour,mapId:map.mapId,season:season(),cloud:w.cloud,rain:w.rain,fog:w.fog,snow:w.snow},want);let moved=0;for(const k in want)moved=Math.max(moved,Math.abs(want[k]-(g[k]??0))/(k==='turn'?40:1));if(moved>.0012){Object.assign(g,want);slice=1;}
 }
 function motion(dt){
  const eye=camera.globalPosition,at=camera.target,wm=camera.getWorldMatrix().m,fov=Math.tan(camera.fov/2),aspect=engine.getAspectRatio(camera);
  // right-handed scene: the camera looks along -z of its own matrix
  const sign=scene.useRightHandedSystem?-1:1;F.set(sign*wm[8],sign*wm[9],sign*wm[10]).normalize();R.set(wm[0],wm[1],wm[2]).normalize();U.set(wm[4],wm[5],wm[6]).normalize();
  const now=straightFix?performance.now():0,realDt=straightFix&&was.at>0?(now-was.at)/1000:dt;if(straightFix)was.at=now;
  // Use the real wall interval ONLY when a long stall frame hit the engine dt clamp (>= 49ms), so synthetic 1/60 loops or brief scheduler jitter never distort motion speed.
  const effDt=straightFix&&dt>=.049&&realDt>dt*1.25&&realDt<1?realDt:dt;
  let leap=!was.seen||!(effDt>0&&effDt<.2);
  if(!leap){
   D.set(eye.x-was.x,eye.y-was.y,eye.z-was.z);const far=D.length(),v1=far/effDt;
   // how far a thing far off has moved in the picture since the last frame
   const px=was.fx*R.x+was.fy*R.y+was.fz*R.z,py=was.fx*U.x+was.fy*U.y+was.fz*U.z,pz=was.fx*F.x+was.fy*F.y+was.fz*F.z,turned=Math.acos(clamp(pz,-1,1)),rate1=turned/effDt,open=(1/64)/effDt;   // the shutter stands open a 64th of a second
   // a cut of a told scene, a door, an arrival: nothing has moved there, the new picture stands clear at once
   leap=v1>60||far>2.5||rate1>14||turned>.6;
   // 2-frame window absorbs 1-frame phase jitter (e.g. camera moved in onAfterRender during a 34ms frame, divided by next 16ms frame) without weakening steady sprint, gallop, dodge or fast-turn blur.
   const v=straightFix&&was.dt>0?Math.min(v1,(far+was.far)/(effDt+was.dt)):v1;
   const rate=straightFix&&was.dt>0?Math.min(rate1,(turned+was.turned)/(effDt+was.dt)):rate1;
   // Speed 9A (?fast-blurcut=0): default walk multiplier 1.4x pushes ordinary running to ~5.5-5.9 m/s, which tripped the
   // legacy 5.0 m/s threshold into full-screen copyTexSubImage2D + 8-tap lookSmear on 90% of normal running frames even
   // though the shader blur vector stayed below its 0.0012 cutoff (0 px blur). Keep real sprint (>=7.1 m/s), gallop, dodge and fast turns intact.
   const need=options.on('blur')?Math.max(smooth(blurCut?6.2:5.0,blurCut?8.2:7.6,v),.85*smooth(1.7,3.6,rate)):0;live.speed=v;live.blur+=(need-live.blur)*Math.min(1,effDt*(need>live.blur?12:7));if(live.blur<.01&&need===0)live.blur=0;
   n0.turn[0]=pz>.2?-px/pz/(2*fov*aspect)*open:0;n0.turn[1]=pz>.2?-py/pz/(2*fov)*open:0;
   n0.going[0]=Vector3.Dot(D,R)*open;n0.going[1]=Vector3.Dot(D,U)*open;n0.going[2]=Vector3.Dot(D,F)*open;
   was.far=far;was.turned=turned;was.dt=effDt;
  }
  live.leap=leap;if(leap){live.blur=live.speed=0;was.far=was.turned=was.dt=0;n0.turn[0]=n0.turn[1]=n0.going[0]=n0.going[1]=n0.going[2]=0;}
  was.x=eye.x;was.y=eye.y;was.z=eye.z;was.fx=F.x;was.fy=F.y;was.fz=F.z;was.seen=true;
  n0.turn[2]=Math.max(.4,eye.y-(map.terrain?.heightAt?.(eye.x,eye.z)??0));n0.turn[3]=F.y;n0.going[3]=Math.sqrt(Math.max(0,1-F.y*F.y));
  const who=focus?.()??at,dx=who.x-eye.x,dy=who.y+.9-eye.y,dz=who.z-eye.z,ahead=Math.max(.3,dx*F.x+dy*F.y+dz*F.z);n0.hero[0]=.5+(dx*R.x+dy*R.y+dz*R.z)/ahead/(2*fov*aspect);n0.hero[1]=.5+(dx*U.x+dy*U.y+dz*U.z)/ahead/(2*fov);n0.hero[2]=2*fov*aspect*ahead/.62;n0.hero[3]=2*fov*ahead/1.12;
 }
 function sun(dt){
  const t=light.sun.toward,ahead=t.x*F.x+t.y*F.y+t.z*F.z,fov=Math.tan(camera.fov/2),aspect=engine.getAspectRatio(camera),w=light.weather;let s=0;
  if(options.on('shafts')&&map.mapId!=='witch-cave'&&ahead>.12){const x=(t.x*R.x+t.y*R.y+t.z*R.z)/ahead/(2*fov*aspect),y=(t.x*U.x+t.y*U.y+t.z*U.z)/ahead/(2*fov);n0.sunAt[0]=.5+x;n0.sunAt[1]=.5+y;s=smooth(.12,.55,ahead)*(.22+.78*light.sun.low)*(1-w.cloud)*(1-light.sun.night*.7);}
  live.rays=live.leap?s:live.rays+(s-live.rays)*Math.min(1,dt*4);steady=Math.abs(s-live.rays)<.004;n0.sunAt[2]=live.rays;n0.sunAt[3]=aspect;const c=light.sun.color,m=Math.max(c.r,c.g,c.b,.01);n0.rays[0]=.55+.45*c.r/m;n0.rays[1]=.50+.45*c.g/m;n0.rays[2]=.42+.45*c.b/m;
 }
 // What hangs on the eye is worked out when the picture is drawn (index.js calls this then): the game moves its camera after it has told the look of the frame, and after a cut the first picture was smeared with the way from the
 // old place to the new one (L1, 2026-12-30). A picture drawn without a frame told (a menu lies over the game, a blow stands still) has no motion in it.
 // rests: lens and people stand where they stood (index.js).
 function see(rests=false){
  if(disposed)return;const dt=span;span=0;if(dt<=0){n0.share[2]*=.6;return;}
  if(rests&&steady&&live.blur===0&&(idle+=dt)<.25){n0.turn[0]=n0.turn[1]=n0.going[0]=n0.going[1]=n0.going[2]=0;n0.share[2]=0;return;}idle=0;
  motion(dt);sun(dt);n0.share[1]=shown?.38*(live.rays>.004?1:0):0;if(!shown)n0.sunAt[2]=0;n0.share[2]=shown?live.blur:0;
 }
 return {
  name:'final',get rays(){return worn?old.first:null;},get pass(){return worn?old.last:null;},straight,get programs(){return done?.inspect()??null;},table,numbers:n0,state:live,curve,grounds,see,
  mapChanged(next){if(next)map=next;due=0;was.seen=false;was.at=was.far=was.turned=was.dt=0;},
  get samples(){return worn?old.first.samples:joined?4:straight?.samples??1;},
  // The trial of sky-joined.js, where the canvas has samples: on and off at once, to look at one and the same instant.
  get joined(){return joined?.on===true;},set joined(v){if(!joined||!!v===joined.on)return;joined.on=!!v;old.wear(!v);worn=!v;},get joining(){return joined;},
  set samples(v){if(straight&&!worn){straight.samples=v;return;}const m=Math.min(v,engine.getCaps().maxMSAASamples||1);if(old&&old.first.samples!==m)old.first.samples=m;},
  // Only for measuring (look-lab/src/measure.js): the same picture in another way. 'single' one sample a pixel, 'bare' without any finishing, 'before' the last pass as it was; null: as it is. The old passes are made once and then only
  // taken off the camera and put on it again. beside: the old way ends in a picture without samples of the canvas's size instead of the canvas, which was without samples then and has them now: so it pays what it paid.
  way(name=null,beside=false){
   if(!straight)return;if(old&&worn){old.wear(false);worn=false;}aside(false);straight.way(name);if(name!=='before')return;
   if(!old)old=passes();else old.wear(true);worn=true;aside(beside);
  },
  // Whether what way('before') draws with has been built.
  get ready(){return !old||!worn||[old.first,old.last].every(pass=>pass.getEffect?.()?.isReady());},
  /** For a comparison: how much crispness a program gives, as a share of the pass's; null: its own. */
  set crisp(v){tune=v;},
  update(dt,on=true){
   if(disposed)return;if(span>0)see();span=dt;shown=on;if(shown&&options.on('grade'))colour(dt);
   n0.share[0]=shown&&options.on('grade')?1:0;
   // a phone's browser stretches the picture to its finer screen: a little crispness back
   n0.share[3]=touch&&(globalThis.devicePixelRatio||1)*engine.getHardwareScalingLevel()>1.2?.10:0;
   if(done){if((bent-=dt)<=0){bent=.5;bend();}tell.grounds=grounds;tell.grade=n0.share[0];tell.crisp=n0.share[3]*(tune??CRISP);done.set(tell);}
  },
  cost(){
   if(joined?.on){const {copy}=joined;return {draws:1+(n0.share[1]>0?1:0),triangles:2,textureMB:+(((copy?copy.width*copy.height*4*(1+1/36):0)+data.length)/1048576).toFixed(2)};}
   if(!worn){let mb=data.length/1048576;for(const t of straight.textures)mb+=t.width*t.height*4*(t===straight.textures.at(-1)&&straight.own?1+2*straight.samples:1)/1048576;const on=n0.share[1]>0?1:0;return {draws:on,triangles:on*2,textureMB:+mb.toFixed(2)};}
   const {first}=old;return {draws:2,triangles:4,textureMB:+((first.width*first.height*4+(first.width/6)*(first.height/6)*4+data.length)/1048576).toFixed(2)};
  },
  dispose(){if(disposed)return;disposed=true;aside(false);flat?.dispose();flat=null;straight?.dispose();joined?.dispose();joined=null;old?.dispose();old=null;worn=false;if(done){done.table=null;done.set({});}table.dispose();},
 };
}
