// The picture without a last pass (sky-done.js says why): what is still to be done once everything is drawn, and only while it is to be seen.
//  rays   a very small picture (1/36 of the points) of the light that comes past crowns and hills, laid over the land by one quad in the same breath. For the small one the finished picture has to be read, and for that the chip has to
//         put it away once: so it is made anew only when the view has moved (at most every other frame; in between it is shifted with the sun) or after a dozen frames, because leaves stir.
//  blur   at a sprint or a quick turn: the picture is copied and laid back smeared (one more pass, as before, but nothing of four samples ever leaves the chip).
//  own    the iPhone: Safari keeps the four samples of a canvas in memory and resolves them in a pass of its own; there the land is drawn into a picture of ours with samples and resolved straight onto the canvas: one pass less.
// way(name) is for the measuring page (look-lab/src/measure.js): 'single' one sample a pixel, 'bare' without any finishing.
// Lifetime: with sky-final.js, which makes it and gives it the numbers.
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess.js';
import {EffectRenderer,EffectWrapper} from '@babylonjs/core/Materials/effectRenderer.pure.js';
import {ShaderStore} from '@babylonjs/core/Engines/shaderStore.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {BEAMS,QUAD,RAYS,SMEAR} from './sky-last-glsl.js';
import {givePicture} from './sky-canvas.js';
import {fastSwitch} from '../../fast-switch.js';

export const AGE=Object.freeze({most:12,least:2,sun:.012,way:.25});   // of the small picture of the rays: frames it may live, frames it has to; how far the sun may move in the picture, how far the eye in metres
const HANDS=['share','pixel','turn','going','hero','rays','slip'];
let straightFix=fastSwitch('straightfix',value=>{straightFix=value;});
let rayWay=fastSwitch('rayway',value=>{rayWay=value;});
export function createStraight({scene,engine,camera,options,done,n0,samples=4,own=false,curve}){
 const gl=engine._gl,DEEP=[gl?.DEPTH??0x1801,gl?.STENCIL??0x1802],quads=new EffectRenderer(engine),make=(name,text,uniforms,samplers=[])=>new EffectWrapper({engine,name,vertexShader:QUAD,fragmentShader:text,uniformNames:uniforms,samplerNames:['textureSampler',...samplers]});
 const letDeep=()=>{if(straightFix&&typeof gl?.invalidateFramebuffer==='function')gl.invalidateFramebuffer(gl.FRAMEBUFFER,DEEP);};
 const clearCanvas=()=>{if(!straightFix)return;engine.setColorWrite(true);engine.setDepthWrite(true);engine.clear(scene.clearColor,true,true,true);engine.setDepthWrite(false);};
 const rays=make('look-rays',RAYS,['sunAt','reads','bright']),beams=make('look-beams',BEAMS,['share','rays','slip']),smear=own?null:make('look-smear',SMEAR,HANDS,['scene']);
 const count={frames:0,whole:0,copies:0,rays:0,beams:0,smears:0},was={x:0,y:0,ex:0,ey:0,ez:0,age:0,good:false},slip=[0,0];
 let picture=null,small=null,way=null,disposed=false,due=false,inside=false;
 const flat=(w,h,format)=>engine.createRenderTargetTexture({width:w,height:h},{generateDepthBuffer:false,generateStencilBuffer:false,generateMipMaps:false,samplingMode:Texture.BILINEAR_SAMPLINGMODE,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,format,label:'look-straight'});
 const fit=(target,w,h,format)=>{if(target&&target.width===w&&target.height===h)return target;target?.dispose();return flat(w,h,format);};
 // Rays are light on a finished picture now, no longer before its tone: as much stronger as the tone would have made them.
 const gain=()=>was.good&&n0.share[1]>0?n0.sunAt[2]*curve.gain:0;
 const hands=effect=>{const {share,turn,going,hero,rays:r}=n0,w=engine.getRenderWidth(),h=engine.getRenderHeight();effect.setFloat4('share',0,small?gain():0,share[2],0);effect.setFloat4('pixel',1/w,1/h,Math.tan(camera.fov/2),w/h);effect.setFloat4('turn',turn[0],turn[1],turn[2],turn[3]);
  effect.setFloat4('going',going[0],going[1],going[2],going[3]);effect.setFloat4('hero',hero[0],hero[1],hero[2],hero[3]);effect.setFloat4('rays',r[0],r[1],r[2],8-2*Math.min(2,options.pace('blur')));effect.setFloat4('slip',slip[0],slip[1],0,0);if(small)effect._bindTexture('textureSampler',small.texture);};
 const quad=(wrapper,bind,mode=0)=>{quads.setViewport();quads.applyEffectWrapper(wrapper);bind(wrapper.effect);if(mode)engine.setAlphaMode(mode);quads.draw();if(mode)engine.setAlphaMode(0);};
 const back=()=>{engine.setDepthBuffer(true);engine.setDepthWrite(true);engine.setAlphaMode(0);};
 // Once a frame: how far the sun has moved in the picture since the small one was made, and whether that has to be made anew.
 function ask(){
  due=false;if(!(n0.share[1]>0)){was.good=false;return;}
  const s=n0.sunAt,e=camera.globalPosition,dx=s[0]-was.x,dy=s[1]-was.y;slip[0]=dx;slip[1]=dy;was.age++;
  const wayLimit=rayWay?1.8:AGE.way;
  due=!was.good||was.age>=AGE.least&&(was.age>=AGE.most||dx*dx+dy*dy>AGE.sun*AGE.sun||Math.abs(e.x-was.ex)+Math.abs(e.y-was.ey)+Math.abs(e.z-was.ez)>wayLimit);
 }
 function shine(source){
  if(!rays.isReady())return;const s=n0.sunAt,e=camera.globalPosition;small=fit(small,Math.max(1,engine.getRenderWidth()/6|0),Math.max(1,engine.getRenderHeight()/6|0),Constants.TEXTUREFORMAT_RGBA);
  engine.bindFramebuffer(small);quad(rays,effect=>{effect._bindTexture('textureSampler',source);effect.setFloat4('sunAt',s[0],s[1],1,s[3]);effect.setFloat('reads',14-4*options.pace('shafts'));effect.setFloat2('bright',curve.low,curve.high);});engine.unBindFramebuffer(small,true);
  was.x=s[0];was.y=s[1];was.ex=e.x;was.ey=e.y;was.ez=e.z;was.age=0;was.good=true;slip[0]=slip[1]=0;count.rays++;
 }
 // The finished picture out of the canvas, as it lies there (three colours: a canvas without opacity has no fourth to give).
 function copy(){
  const w=engine.getRenderWidth(),h=engine.getRenderHeight();picture=fit(picture,w,h,Constants.TEXTUREFORMAT_RGB);letDeep();engine._bindTextureDirectly(gl.TEXTURE_2D,picture.texture,true);gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);engine._bindTextureDirectly(gl.TEXTURE_2D,null);count.copies++;return picture.texture;
 }
 function lay(){
  if(!(gain()>.002)||!small||!beams.isReady())return;
  quad(beams,effect=>{effect._bindTexture('textureSampler',small.texture);effect.setFloat4('share',0,gain(),0,0);effect.setFloat4('rays',n0.rays[0],n0.rays[1],n0.rays[2],0);effect.setFloat4('slip',slip[0],slip[1],0,0);},Constants.ALPHA_SCREENMODE);count.beams++;
 }

 // ---- the iPhone: a picture of ours with samples, resolved onto the canvas
 // A browser resolves samples only into a picture of the same kind, and whether an opaque canvas has a fourth colour is its own affair (the game's canvas is opaque): so the first picture asks with four colours, and if that is refused
 // the next one with three. One that refuses both gets its picture through ours, as before.
 let keep=null,plain=true,fits=true,asked=false,again=false;const lean=[],FORMATS=[Constants.TEXTUREFORMAT_RGBA,Constants.TEXTUREFORMAT_RGB];let format=0;
 function carrier(){
  const post=new PostProcess('look-rays','lookSmear',HANDS,['scene'],1,way===null?camera:null,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE,undefined,undefined,false,FORMATS[format]);post.samples=Math.min(samples,engine.getCaps().maxMSAASamples||1);post.autoClear=false;
  post.onApply=effect=>{effect._bindTexture('scene',post.inputTexture.texture);hands(effect);};
  const apply=post.apply.bind(post);post.apply=()=>{if(plain)return null;if(due){shine(post.inputTexture.texture);engine.restoreDefaultFramebuffer();}count.smears++;return apply();};return post;
 }
 if(own){
  ShaderStore.ShadersStore.lookSmearFragmentShader=SMEAR;keep=carrier();
  const before=Object.getOwnPropertyDescriptor(engine,'resolveFramebuffer'),whole=engine.resolveFramebuffer,depth=[],colour=[gl.COLOR_ATTACHMENT0];
  const resolve=function(texture){
   if(!keep||texture!==keep.inputTexture)return whole.call(engine,texture);const many=texture._MSAAFramebuffer;
   if(texture._generateDepthBuffer){depth[0]=texture._generateStencilBuffer?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT;gl.invalidateFramebuffer(gl.FRAMEBUFFER,depth);}
   if(plain&&many&&inside){
    const w=texture.width,h=texture.height;if(!asked)for(let i=0;i<8&&gl.getError()!==gl.NO_ERROR;i++);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,many);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    if(!asked){asked=true;if(gl.getError()!==gl.NO_ERROR){again=format+1<FORMATS.length;fits=again;plain=false;whole.call(engine,texture);}}
   }else whole.call(engine,texture);
   if(many)gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,colour);
  };
  engine.resolveFramebuffer=resolve;lean.push(givePicture(engine,()=>disposed||way?null:keep.inputTexture),()=>{if(engine.resolveFramebuffer!==resolve)return;if(before)Object.defineProperty(engine,'resolveFramebuffer',before);else delete engine.resolveFramebuffer;});
 }

 // ---- for the measuring page: the land beside the canvas, one sample a pixel
 let aside=null;
 const besides=()=>{if(!aside){ShaderStore.ShadersStore.lookSmearFragmentShader=SMEAR;aside=new PostProcess('look-aside','lookSmear',HANDS,['scene'],1,null,Texture.BILINEAR_SAMPLINGMODE,engine,false,null,Constants.TEXTURETYPE_UNSIGNED_BYTE);aside.samples=1;aside.autoClear=false;aside.apply=()=>null;}return aside;};

 const opened=scene.onBeforeDrawPhaseObservable.add(()=>{if(disposed||scene.activeCamera!==camera)return;inside=true;if(way!=='bare'&&way!=='before')done.open();});
 // The land is drawn. In the picture of ours the rays go over it now, before it is resolved.
 const drawn=scene.onAfterDrawPhaseObservable.add(()=>{
  if(disposed||scene.activeCamera!==camera)return;done.close();if(way||!keep)return;ask();const smearing=n0.share[2]>0,shining=n0.share[1]>0;
  plain=fits&&!smearing&&!due;if(plain&&shining){lay();back();}
 });
 const ended=scene.onAfterCameraRenderObservable.add(at=>{
  if(disposed||at!==camera)return;inside=false;count.frames++;if(way)return;
  if(keep){if(plain)count.whole++;if(again){again=asked=false;format++;const old=keep;samples=old.samples;camera.detachPostProcess(old);keep=null;old.dispose(camera);keep=carrier();}return;}
  ask();const smearing=n0.share[2]>0&&smear.isReady();
  if(smearing){const source=copy();if(due)shine(source);engine.restoreDefaultFramebuffer();clearCanvas();quad(smear,effect=>{effect._bindTexture('scene',source);hands(effect);});letDeep();count.smears++;back();return;}
  if(!(n0.share[1]>0)){count.whole++;return;}
  if(due){
   const source=copy();shine(source);engine.restoreDefaultFramebuffer();
   // After a mid-frame copy on a 4x MSAA default canvas, clear + opaque composite (share.z = 0, exact same screen-mode beam math as BEAMS) avoids a full 4x MSAA tile LOAD_OP_LOAD on mobile tile GPUs.
   if(straightFix&&small&&smear.isReady()){clearCanvas();quad(smear,effect=>{effect._bindTexture('scene',source);hands(effect);});letDeep();if(gain()>.002)count.beams++;back();return;}
  }else count.whole++;
  lay();back();
 });
 return {
  straight:true,count,own,
  // how the picture gets onto the canvas: 'canvas' it lies there already, 'resolved' straight out of its samples, 'copied' the browser would not
  get onto(){return !own?'canvas':fits?'resolved':'copied';},
  get samples(){return keep?keep.samples:samples;},set samples(v){if(keep){const m=Math.max(1,Math.min(v,engine.getCaps().maxMSAASamples||1));if(keep.samples!==m)keep.samples=m;}},
  get textures(){return [picture,small,keep?.inputTexture].filter(Boolean);},
  // Another way of drawing the same picture, only for measuring: null, 'single', 'bare', 'before' (sky-final.js lends the old passes for it).
  way(name=null){
   if(name===way)return;const beside=n=>n==='single'||n==='bare';
   if(beside(way)&&!beside(name))camera.detachPostProcess(aside);if(way===null&&keep)camera.detachPostProcess(keep);if(beside(name)&&!beside(way))camera.attachPostProcess(besides(),0);if(name===null&&keep)camera.attachPostProcess(keep,0);
   way=name;was.good=false;
  },
  dispose(){if(disposed)return;disposed=true;done.close();scene.onBeforeDrawPhaseObservable.remove(opened);scene.onAfterDrawPhaseObservable.remove(drawn);scene.onAfterCameraRenderObservable.remove(ended);for(const end of lean)end();
   for(const post of [keep,aside])if(post){camera.detachPostProcess(post);post.dispose(camera);}keep=aside=null;picture?.dispose();small?.dispose();picture=small=null;quads.dispose();for(const w of [rays,beams,smear])w?.dispose?.();},
 };
}
