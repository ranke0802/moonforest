// Who sets a foot down, where and how (0.4, 2026-12-30): for the footprints on land. As in the water (water-wade.js) nobody is asked for a clip or a clock: everybody with a skeleton near the hero is looked at by the feet themselves, where ankle and
// ball of the foot were in the last picture. So a walk, a run, a guard step, a stagger and a landing all leave what they leave, and what does not touch the ground leaves nothing: whoever stands on planks, on a wagon, in the saddle.
// A foot has come down when it is low and goes slower than the body; its print is laid then and follows it for the few centimetres until it stands flat (under the sole, where nobody sees it).
// Lifetime: with the traces of one visit of a map. Nothing is made in a frame but once for a skeleton that comes near for the first time.
import {feetOf} from './water-wade.js';
import {SOLE} from './trace-map.js';

const NOBODY=Object.freeze([]),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// numbers kept for each foot: ankle x, ankle z, ball x, ball z (last picture), what "low" is for it, its step (0: in the air), how flat it stood, x and z of its last step, seen (0/1), heights last picture
const OF=12;
const HOOF=/horse|pony|mare|stallion|roan|mule|donkey/i,SOFT=/elena|apprentice|child|girl|innkeeper|farmer|herbal|villag|granny|nun|sister/i;
/** What kind of sole and how long, for a figure so tall. Measured on people: a foot is .152 of one's height, a paw .115 of a wolf's height, a hoof .068 of a horse's (to the top of its head). */
export function soleOf(name,tall,four){
 if(four)return HOOF.test(name)||tall>1.55?{kind:SOLE.hoof,long:clamp(tall*.068,.10,.16)}:{kind:SOLE.paw,long:clamp(tall*.105,.030,.20)};
 return {kind:SOFT.test(name)?SOLE.shoe:SOLE.boot,long:clamp(tall*.158,.10,.42)};
}
/** height(x,z): the ground there. focus(): the hero's feet. tread(body,foot): called when a foot comes down, `foot` is an object used again: {x,z,fx,fz,inner,speed,fall,slot}; gives back the number of the step it laid (or 0).
 *  settle(slot,foot): it has come to rest a little farther on. */
/** metres round the hero in which feet are looked at */
export const TREADS=16.5;
export function createWalkers({scene=null,map,height,focus,reach=27,tread,settle}){
 let X0=0,Z0=0;
 const bodies=new WeakMap(),near=[],P=new Float64Array(3),foot={x:0,z:0,fx:0,fz:1,inner:1,speed:0,fall:0};let ask=0,round=0;
 function joint(b,i,m,w){const a=b.at,o=b.palette[i]*16,x=a[i*3],y=a[i*3+1],z=a[i*3+2],X=x*m[o]+y*m[o+4]+z*m[o+8]+m[o+12],Y=x*m[o+1]+y*m[o+5]+z*m[o+9]+m[o+13],Z=x*m[o+2]+y*m[o+6]+z*m[o+10]+m[o+14];P[0]=X*w[0]+Y*w[4]+Z*w[8]+w[12];P[1]=X*w[1]+Y*w[5]+Z*w[9]+w[13]+b.drawn;P[2]=X*w[2]+Y*w[6]+Z*w[10]+w[14];}
 const nameOf=m=>{let s=m.name;for(let n=m.parent;n;n=n.parent)s+=' '+n.name;return s;};
 // Who is near: asked four times a second, among those who cast a shadow. A phone that saves its shadows has nobody in that list: then everybody in the scene is asked.
 function look(){
  round++;near.length=0;const at=focus();if(!at)return;let cast=map.shadows?.getShadowMap?.()?.renderList??NOBODY,any=false;for(let i=0;i<cast.length&&!any;i++)any=!!cast[i]?.skeleton;if(!any&&scene)cast=scene.meshes;
  for(let i=0;i<cast.length;i++){
   const m=cast[i],s=m?.skeleton;if(!s||m.isDisposed()||!m.isEnabled()||m.metadata?.moonforestOutline||m.metadata?.wornUnder)continue;const w=m.worldMatrixFromCache.m,dx=w[12]-at.x,dz=w[14]-at.z;if(dx*dx+dz*dz>reach*reach)continue;
   let b=bodies.get(s);if(b===undefined){b=s._transformMatrices?feetOf(s,m.worldMatrixFromCache):undefined;if(b===undefined)continue;if(b){b.own=new Float64Array(b.feet.length*OF);b.sole=soleOf(nameOf(m),b.tall,b.four);b.fx=0;b.fz=1;b.high=0;b.drawn=0;b.sink=0;b.harnessed=/wagon/i.test(nameOf(m));b.ground=false;b.mount=null;b.upright=1;b.hx=b.hz=0;const w=m.worldMatrixFromCache.m,a=b.at,h=b.hips*3;b.hipRest=Math.max(.05,a[h]*w[1]+a[h+1]*w[5]+a[h+2]*w[9]);inward(b);}bodies.set(s,b);}
   if(!b||b.seen===round)continue;b.seen=round;b.mesh=m;b.bones=s;near.push(b);
  }
 }
 // On which side of each foot the other one is, in the rest pose (1: to the right of it, seen from above along the foot).
 function inward(b){
  for(let i=0;i<b.feet.length;i++){const f=b.feet[i],o=b.feet[i^1]??f,a=b.at;f.rest=[a[f.toe*3]-a[f.ankle*3],a[f.toe*3+1]-a[f.ankle*3+1],a[f.toe*3+2]-a[f.ankle*3+2],a[o.ankle*3]-a[f.ankle*3],a[o.ankle*3+1]-a[f.ankle*3+1],a[o.ankle*3+2]-a[f.ankle*3+2]];}
 }
 const side=(f,w)=>{const r=f.rest,ax=r[0]*w[0]+r[1]*w[4]+r[2]*w[8],az=r[0]*w[2]+r[1]*w[6]+r[2]*w[10],ox=r[3]*w[0]+r[4]*w[4]+r[5]*w[8],oz=r[3]*w[2]+r[4]*w[6]+r[5]*w[10];return ox*az-oz*ax>=0?1:-1;};
 function walk(b,dt){
  const m=b.bones._transformMatrices,w=b.mesh.worldMatrixFromCache.m;if(!m||b.mesh.isDisposed())return;
  joint(b,b.hips,m,w);const body=b.body,hx=P[0],hy=P[1],hz=P[2],s=b.own,fresh=body[7]!==1||Math.abs(hx-body[0])+Math.abs(hz-body[2])>1.5;
  if(fresh){body[3]=body[4]=body[5]=0;body[7]=1;for(let i=9;i<s.length;i+=OF)s[i]=0;}else{const k=1-Math.exp(-dt*12);body[3]+=((hx-body[0])/dt-body[3])*k;body[4]+=((hz-body[2])/dt-body[4])*k;body[5]+=((hy-body[1])/dt-body[5])*(1-Math.exp(-dt*20));}
  body[0]=hx;body[1]=hy;body[2]=hz;const speed=Math.sqrt(body[3]*body[3]+body[4]*body[4]),long=b.sole.long;if(speed>.25){b.fx=body[3]/speed;b.fz=body[4]/speed;}
  // on the ground itself, or on something that stands on it (planks, a cart, a saddle)? drawn: how far he was let down into the snow for the last picture (trace-sink.js), which is where these matrices come from
  const stands=w[13]+b.drawn,up=stands-height(w[12],w[14]),land=up<.075&&up>-.30;b.ground=land;b.hx=w[12];b.hz=w[14];b.upright=(hy-stands)/b.hipRest;if(!land)b.high=.25;else if(b.high>0)b.high-=dt;
  b.mount=null;if(up>.35&&!b.four)for(let i=0;i<near.length;i++){const o=near[i];if(o.four&&o!==b&&(o.hx-b.hx)*(o.hx-b.hx)+(o.hz-b.hz)*(o.hz-b.hz)<1){b.mount=o;break;}}
  if((w[12]-X0)*(w[12]-X0)+(w[14]-Z0)*(w[14]-Z0)>TREADS*TREADS){for(let i=9;i<s.length;i+=OF)s[i]=0;return;}   // too far off for a print to be seen; that he stands in the snow is seen
  for(let i=0;i<b.feet.length;i++){
   const f=b.feet[i],o=i*OF;joint(b,f.ankle,m,w);const ax=P[0],ay=P[1],az=P[2];joint(b,f.toe,m,w);const tx=P[0],ty=P[1],tz=P[2],heel=ay-f.sole,ball=ty-f.tip,low=heel<ball?heel:ball,x=heel<ball?ax:tx,z=heel<ball?az:tz;
   if(s[o+9]!==1){s[o]=ax;s[o+1]=az;s[o+2]=tx;s[o+3]=tz;s[o+4]=0;s[o+5]=0;s[o+6]=9;s[o+7]=ax;s[o+8]=az;s[o+9]=1;s[o+10]=0;continue;}
   const va=Math.sqrt((ax-s[o])*(ax-s[o])+(az-s[o+1])*(az-s[o+1]))/dt,vt=Math.sqrt((tx-s[o+2])*(tx-s[o+2])+(tz-s[o+3])*(tz-s[o+3]))/dt,v=va<vt?va:vt;s[o]=ax;s[o+1]=az;s[o+2]=tx;s[o+3]=tz;
   if(!land){s[o+5]=0;s[o+10]=1;continue;}
   // how high it is over the ground; on a slope one foot always hangs a little and the other sinks in: each has its own "low", which it finds within two steps
   const over=low-height(x,z);s[o+4]+=over<s[o+4]?(over-s[o+4])*.5:dt*.10;s[o+4]=clamp(s[o+4],-.14,.075);const lift=over-s[o+4];
   const gone=(ax-s[o+7])*(ax-s[o+7])+(az-s[o+8])*(az-s[o+8]);
   if(lift>.050||v>speed*.75+.7){s[o+10]=1;s[o+5]=0;continue;}
   if(lift>.032||v>speed*.45+.32)continue;
   let dx=tx-ax,dz=tz-az,l=Math.sqrt(dx*dx+dz*dz);if(l<.01){dx=b.fx;dz=b.fz;l=1;}   // a leg without a toe points where the body goes
   if(s[o+5]>0){// it stands: the print goes with it until it is flat
    const flat=Math.abs(heel-ball)+lift;if(flat<s[o+6]-.004){s[o+6]=flat;aim(b,f,ax,az,dx/l,dz/l,long,w);settle(s[o+5],foot);s[o+7]=ax;s[o+8]=az;}continue;
   }
   if(s[o+10]!==1&&gone<long*long*.55)continue;
   aim(b,f,ax,az,dx/l,dz/l,long,w);foot.speed=speed;foot.fall=b.high>0?1:clamp((-body[5]-.6)*.6);s[o+5]=tread(b,foot)||-1;s[o+6]=Math.abs(heel-ball)+lift;s[o+7]=ax;s[o+8]=az;s[o+10]=0;
  }
 }
 // the ankle stands over the last third of the sole
 function aim(b,f,ax,az,fx,fz,long,w){const far=b.four?0:.27*long;foot.x=ax+fx*far;foot.z=az+fz*far;foot.fx=fx;foot.fz=fz;foot.inner=side(f,w);}
 return {near,update(dt){if(!(dt>0))return;if((ask-=dt)<=0){ask=.25;look();}const at=focus();if(at){X0=at.x;Z0=at.z;}for(let i=0;i<near.length;i++)walk(near[i],dt);},of:skeleton=>bodies.get(skeleton)??null,dispose(){near.length=0;}};
}
