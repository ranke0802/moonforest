// The footprints of the land (0.4, 2026-12-30): ties together who treads (trace-steps.js), what is kept of it (trace-map.js) and how it is shown (trace-glsl.js, read by L1's ground and meadow).
//   dry earth   a light press with a thin lip, gone after a minute and a quarter
//   wet earth   deep and dark; water stands in it; the rain wears it down within two or three minutes
//   snow        as deep as it lies; falling snow fills it within four minutes, without snowfall it stays
//   grass       no print: the blades lie down and get up again within half a minute
//   stone       only what a wet sole leaves; it dries in half a minute
// The clocks run faster or slower with the weather; a step keeps what each of them said when it was made, so nothing has to be gone through again.
// Lifetime: one visit of one map; dispose() frees the texture. How wet somebody's soles are goes with the figure (wading.of).
import {GRASS_LIES,traceGround} from './trace-glsl.js';
import {createPuff} from './trace-puff.js';
import {createSink} from './trace-sink.js';
import {createWalkers} from './trace-steps.js';
import {SOLE} from './trace-map.js';
import {landWet} from './water-ground.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
/** seconds until a step is gone: dry earth, earth in the rain, wet earth without rain; snow while it falls thickly, and lying snow */
export const LASTS=Object.freeze({dry:78,rain:150,wet:230,filled:230,snow:1500});
const NONE=Object.freeze([]);
export function createTraces(ctx){
 const {scene,map,options,camera,engine,weather}=ctx;if(map.cave||!map.terrain?.heightAt||!(engine.webGLVersion>=2))return null;
 const face=traceGround(ctx),{at,now}=face,store=face.map,height=(x,z)=>map.terrain.heightAt(x,z),known=options.LOOK_IDS?.includes('steps');let gone=false,shown=true,stamp=-1,much=1,sinking=false,puff=null;
 const listeners=new Set();
 // metres of snow that have fallen on a place: none under a roof, none on the water. And what of it is left there: a way is worn thin by whoever goes on it (ctx.trodden, L1)
 const fallenOn=(x,z)=>{const deep=ctx.snowDepth??0;if(!(deep>0))return 0;if(map.wading?.at?.(x,z)?.deep>.01)return 0;return deep*(1-smooth(.35,.8,ctx.shelter?.(x,z)??0));};
 const snowAt=(x,z)=>{const deep=fallenOn(x,z);return deep>0?deep*(1-.6*clamp(ctx.trodden?.(x,z)??0)):0;};
 // How wet the soles are: out of the stream, out of a wet place; they dry while one walks.
 function shoe(b){const w=map.wading?.of?.(b.bones);let k=w?clamp(1-w.left/26):0;const land=landWet();if(!map.cave)k=Math.max(k,smooth(.35,.9,land.film)*.75);return k;}
 function tread(b,f){
  // under water the stream keeps nothing (its own rings: water-wade.js)
  if(map.wading?.at?.(f.x,f.z)?.deep>.03)return 0;const land=landWet(),run=smooth(2.1,4.8,f.speed),heavy=b.sole.kind===SOLE.hoof?1.25:b.four?.8:clamp(b.tall/1.75,.7,1.35),bank=map.wading?.at?.(f.x,f.z);
  const lies=fallenOn(f.x,f.z),soft=Math.max(smooth(.12,.8,land.film),bank?smooth(-.30,-.04,bank.deep):0,lies>0?.75:0),   // (what thaws under a sole is mud)
   even=Math.sin(store.made*12.9898)*43758.5453,deep=clamp((.80+.22*run+.45*f.fall)*heavy*(.80+.36*(even-Math.floor(even))),0,1.6);   // no two steps come down alike
  const slot=store.put(f.x,f.z,f.fx,f.fz,b.sole.kind,b.sole.long,f.inner,deep,run,soft,shoe(b),lies,now[0],now[1],now[2]);
  const deep_=snowAt(f.x,f.z);if(puff&&deep_>.008){const body=b.body,fall=.6*f.fall;puff.kick(f.x,height(f.x,f.z),f.z,body[3],body[4],Math.min(1.2,(.16+.74*run+fall)*smooth(.004,.06,deep_)*Math.min(1.15,b.sole.long*4)));}
  for(const fn of listeners)fn(f.x,height(f.x,f.z),f.z,b,f);return slot;
 }
 const walkers=createWalkers({scene,map,height,focus:ctx.focus,tread,settle:(slot,f)=>store.move(slot,f.x,f.z,f.fx,f.fz)});
 const sink=createSink({scene,depthAt:snowAt});let middle=null;
 // Steps that lie there already when a told scene opens: along the points [[x,z],...], in the order in which somebody has gone, the last one next to where he stands now. As he would have trodden them: left and right, no two alike, the first ones the oldest.
 // Called when the snow lies (or the earth is wet): every step keeps what the ground was like. {count, clear()}: clear() takes these away and no others.
 function lay(points,{kind='shoe',long=.223,stride=.64,wide=.085,deep=.75,pace=1.2}={}){
  const slots=[];if(gone||!(points?.length>1))return {count:0,clear(){}};const run=[0];for(let i=1;i<points.length;i++)run.push(run[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));const all=run.at(-1),some=k=>{const v=Math.sin(k*12.9898+4.1)*43758.5453;return v-Math.floor(v)-.5;},rain=weather.rain??0,land=landWet(),lasts=rain>.25?LASTS.rain:LASTS.dry+(LASTS.wet-LASTS.dry)*smooth(.3,.9,land.film);
  const at_=d=>{let i=1;while(i<run.length-1&&run[i]<d)i++;const t=clamp((d-run[i-1])/Math.max(1e-6,run[i]-run[i-1])),a=points[i-1],b=points[i];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];},n=Math.floor(all/stride);
  for(let k=0;k<=n;k++){
   const d=clamp(all-(n-k)*stride+some(k)*.05,0,all),p=at_(d),q=at_(Math.min(all,d+.35)),o=at_(Math.max(0,d-.35)),l=Math.hypot(q[0]-o[0],q[1]-o[1])||1,fx=(q[0]-o[0])/l,fz=(q[1]-o[1])/l,side=k%2?1:-1,out=wide*side+some(k+90)*.024,turn=side*.085+some(k+40)*.10,c=Math.cos(turn),s=Math.sin(turn),x=p[0]+fz*out,z=p[1]-fx*out,ago=(all-d)/pace;
   slots.push(store.put(x,z,fx*c+fz*s,fz*c-fx*s,SOLE[kind]??SOLE.shoe,long,-side,deep*(1+some(k+20)*.34),0,Math.max(smooth(.12,.8,land.film),fallenOn(x,z)>0?.75:0),0,fallenOn(x,z),now[0]-ago/lasts,now[1]-ago/LASTS.snow,now[2]-ago));
  }
  return {count:slots.length,clear(){if(!gone)for(const slot of slots.splice(0))store.drop(slot);}};
 }
 return {
  ready:Promise.resolve(),store,walkers,face,sink,
  /** metres of snow somebody stands in at a place */
  snowAt,lay,
  /** The middle of the 31 metres in which steps are seen: the hero, or for a told scene whose lens looks down a road the place x,z. frame(): the hero again. */
  frame(x=null,z=0){middle=x===null?null:{x,z};},
  /** fn(x,y,z,body,foot) at every step on open ground; gives back what ends it (dust, crumbs of snow, sounds) */
  listen(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  show(on){shown=on;},
  update(dt){
   if(gone)return;if(stamp!==options.stamp()){stamp=options.stamp();much=known?options.amount('steps'):1;}
   const f=ctx.focus(),land=landWet(),rain=weather.rain??0,lasts=rain>.25?LASTS.rain:LASTS.dry+(LASTS.wet-LASTS.dry)*smooth(.3,.9,land.film);
   at[0]=middle?.x??f.x;at[1]=middle?.z??f.z;at[2]=shown?much:0;at[3]=2*Math.tan(camera.fov/2)/Math.max(1,engine.getRenderHeight());
   now[0]+=dt/lasts;now[1]+=dt/(LASTS.snow+(LASTS.filled-LASTS.snow)*smooth(.02,.5,weather.snow??0));now[2]+=dt;
   store.tidy(now[0],now[1],now[2],ctx.snow>=.02,GRASS_LIES,8,dt);
   // (who stands in the snow is a matter of the snow, not of the prints)
   if(at[2]>0||ctx.snowDepth>0||sinking){walkers.update(dt);sink.update(dt,shown?walkers.near:NONE);sinking=ctx.snowDepth>0||walkers.near.some(b=>b.sink>0);}
   // what flies up is made when the first snow lies, and lives in the seconds of the clock above
   if(!puff&&ctx.snowDepth>.004)puff=createPuff({scene,light:ctx.light,now:()=>now[2]});puff?.update();
  },
  get puff(){return puff;},
  cost(){return {draws:puff?.mesh.isVisible?1:0,triangles:puff?.mesh.isVisible?puff.triangles:0,textureMB:+(store.words.byteLength/1048576).toFixed(2),steps:store.made,near:walkers.near.length};},
  dispose(){if(gone)return;gone=true;sink.dispose();puff?.dispose();puff=null;walkers.dispose();listeners.clear();face.release();},
 };
}
