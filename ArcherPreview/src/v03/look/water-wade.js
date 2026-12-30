// Who wades, and what it does to the water (0.4, 2026-12-30; the author: "물에도 들어갈 수 있게 해줘. 자연스럽게 참방참방대도록.").
//
// Everybody with a skeleton near the water is looked at by the feet themselves: where ankle and toe were in the last picture, out of the very
// matrices the graphics chip bends the skin with (skeleton._transformMatrices), whoever has made them. No clock, no clip's name, no list of figures:
// hero, companions, wolves and horse are found among those who cast a shadow.
//   a foot goes in             kind 0   a crown of drops, as strong as it came down and ran
//   a foot comes out           kind 1   drops thrown behind it
//   a body rolls or falls in   kind 2   a burst
//   it treads on under water   kind 3   a ring at the shin, a small tongue
//   somebody stands in it      kind 4   a slow ring now and then, no drops
// What comes of it are rows of numbers, the same for the water's own shader (rings, wake, the line round the legs) and for the drops (water-splash.js):
//   rings  x, z, when (the water's clock), how strong 0..1.4        push  the way it went (m/s, x and z), height of the water there, kind
//   legs   x, z, how thick, how much 0..1 where a leg meets the water now        wakes  x, z and velocity of whoever wades
//   drag   how fast that leg goes through the water (m/s, x and z): the small wave before the shin
//   hem    x, z, how far under water 0..1, how far from their middle: the eight strips of a long skirt, round her, where they meet the water
//   waist  x, z of that middle, the farthest of the eight, and how much the cloth stirs the water: 1 while she goes, nearly nothing after two seconds of standing
// Lifetime: with the water part of one visit of a map. Nothing is made in a frame but once for a skeleton that comes near for the first time.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {SKIRT} from '../skirt-legs.js';

export const STEPS=16,LEGS=12,WAKES=4,HEM=8,STEP_LIFE=1.5;
export const KIND=Object.freeze({in:0,out:1,burst:2,tread:3,rest:4});
const NOBODY=Object.freeze([]),clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// What hangs or is carried is never a foot.
const NOT=/cloth|cape|skirt|tasset|weapon|sword|shield|blade|tail|hair|braid|rein|hand|finger|thumb|index|middle|ring|pinky|end$/i,FOOT=/foot|paw|hoof|ankle/i;

/** The feet of a skeleton, found in its rest pose: the lowest joints, with the toe before them and the shin and thigh above. Heights in metres of the world (world: its mesh's matrix). null: it has none. */
export function feetOf(skeleton,world){
 const bones=skeleton.bones,n=bones.length,at=new Float64Array(n*3),high=new Float64Array(n),inverse=new Matrix(),w=world.m,index=new Map(bones.map((b,i)=>[b,i]));let lo=Infinity,hi=-Infinity;
 for(let i=0;i<n;i++){bones[i].getAbsoluteInverseBindMatrix().invertToRef(inverse);const m=inverse.m;at[i*3]=m[12];at[i*3+1]=m[13];at[i*3+2]=m[14];high[i]=m[12]*w[1]+m[13]*w[5]+m[14]*w[9];if(!NOT.test(bones[i].name)){lo=Math.min(lo,high[i]);hi=Math.max(hi,high[i]);}}
 const tall=hi-lo;if(!(tall>.1))return null;
 const low=i=>i>=0&&high[i]-lo<tall*.16&&!/cloth|cape|skirt|weapon|sword|shield|tail|hair|hand/i.test(bones[i].name),parent=i=>{const p=bones[i].getParent();return p?index.get(p)??-1:-1;};
 let feet=[];
 for(let i=0;i<n;i++){
  if(!low(i)||low(parent(i))||NOT.test(bones[i].name)&&!FOOT.test(bones[i].name))continue;
  // the toe: the joint farthest ahead among what hangs on this one
  let toe=i,far=0;for(let k=0;k<n;k++){let up=k;while(up>=0&&up!==i)up=parent(up);if(up!==i||k===i)continue;const d=Math.hypot(at[k*3]-at[i*3],at[k*3+1]-at[i*3+1],at[k*3+2]-at[i*3+2]);if(d>far&&!/end$/i.test(bones[k].name)){far=d;toe=k;}}
  const knee=parent(i),hip=knee>=0?parent(knee):-1;if(knee<0)continue;
  feet.push({ankle:i,toe,knee,hip:hip<0?knee:hip,sole:Math.max(0,high[i]),tip:Math.max(0,high[toe]),named:FOOT.test(bones[i].name)});
 }
 if(feet.some(f=>f.named))feet=feet.filter(f=>f.named);
 if(!feet.length)return null;feet.sort((a,b)=>a.sole-b.sole);feet.length=Math.min(4,feet.length);
 let hips=bones.findIndex(b=>/hips$|pelvis|spine.?0?1?$/i.test(b.name));if(hips<0)hips=feet[0].hip;
 const palette=bones.map((b,i)=>b.getIndex?.()??i);
 // The strips of a long skirt (skirt-legs.js): the joint at the knee, and where its hem hangs below that in the rest pose.
 let hem=null;const strip=(i,half)=>bones.findIndex(b=>b.name===SKIRT.name+i+half||b.name.endsWith(':'+SKIRT.name+i+half)),B=Array.from({length:HEM},(_,i)=>strip(i,'B')),A=Array.from({length:HEM},(_,i)=>strip(i,'A'));
 if(B.every(i=>i>=0)&&A.every(i=>i>=0)){
  const mean=l=>[0,1,2].map(c=>l.reduce((sum,i)=>sum+at[i*3+c],0)/HEM),ma=mean(A),mb=mean(B),rise=ma.map((v,c)=>v-mb[c]),long=Math.hypot(...rise),unit=long/(SKIRT.heights[0]-SKIRT.heights[1]),up=rise.map(v=>v/long);hem={joints:B,at:new Float64Array(HEM*3)};
  B.forEach((joint,i)=>{const d=[0,1,2].map(c=>at[joint*3+c]-mb[c]),l=d[0]*up[0]+d[1]*up[1]+d[2]*up[2],flat=d.map((v,c)=>v-up[c]*l),far=Math.hypot(...flat)||1;for(let c=0;c<3;c++)hem.at[i*3+c]=at[joint*3+c]+flat[c]/far*(SKIRT.hem[i]-SKIRT.knee[i])*unit-up[c]*(SKIRT.heights[1]-SKIRT.heights[2])*unit;});
 }
 return {at,feet,hips,palette,tall,four:feet.length>2,
  // state of each foot: x, z and height of its sole, the highest since it stood, when it last splashed, in the water (0/1), seen (0/1)
  state:new Float64Array(feet.length*7),shin:new Float64Array(feet.length*5),body:new Float64Array(8),depth:0,level:-1e3,spray:0,leftAt:-Infinity,seen:0,mesh:null,hem,skirt:!!hem,stirs:0};
}

/** find(x,z): the water there {y, deep} or null (one object, used again), find.close(x,z): is there any within a few metres. now(): the water's clock in seconds. */
export function createWading({scene=null,map,find,now,options}){
 const rings=new Float32Array(STEPS*4).fill(-1e3),push=new Float32Array(STEPS*4),legs=new Float32Array(LEGS*4),drag=new Float32Array(LEGS*4),wakes=new Float32Array(WAKES*4),hem=new Float32Array(HEM*4),waist=new Float32Array(4),stir=new Float32Array(4),bodies=new WeakMap(),near=[],listeners=new Set();
 let ask=0,round=0,legCount=0,wakeCount=0,hemOn=0,newest=-1e3,age=0;const answer={deep:0,spray:0,left:Infinity,level:0};for(let i=0;i<STEPS;i++)rings[i*4+3]=0;
 const P=new Float64Array(3);
 // Where a joint is in the world: its place in the rest pose, bent by its matrix, carried by the mesh.
 function joint(b,i,m,w){bend(b.at,i,b.palette[i]*16,m,w);}
 function bend(a,i,o,m,w){const x=a[i*3],y=a[i*3+1],z=a[i*3+2],X=x*m[o]+y*m[o+4]+z*m[o+8]+m[o+12],Y=x*m[o+1]+y*m[o+5]+z*m[o+9]+m[o+13],Z=x*m[o+2]+y*m[o+6]+z*m[o+10]+m[o+14];P[0]=X*w[0]+Y*w[4]+Z*w[8]+w[12];P[1]=X*w[1]+Y*w[5]+Z*w[9]+w[13];P[2]=X*w[2]+Y*w[6]+Z*w[10]+w[14];}
 function splash(kind,x,y,z,vx,vz,strong,b){
  if(!(strong>.02))return;const t=now();let slot=0,oldest=Infinity;for(let i=0;i<STEPS;i++){const left=rings[i*4+2]+(rings[i*4+3]>0?STEP_LIFE*(.6+.4*rings[i*4+3]):-1e3);if(left<oldest){oldest=left;slot=i;}}
  const o=slot*4;rings[o]=x;rings[o+1]=z;rings[o+2]=t;rings[o+3]=strong;push[o]=vx;push[o+1]=vz;push[o+2]=y;push[o+3]=kind+(b.hem&&kind!==KIND.burst?.13:0);if(kind<4)newest=t;
  for(const f of listeners)f(kind,x,y,z,strong,b);
 }
 // Who is near the water: asked four times a second. A shadow is cast by the figure's own skinned meshes (or a lighter one on the same skeleton).
 function look(){
  round++;near.length=0;let cast=map.shadows?.getShadowMap?.()?.renderList??NOBODY,any=false;for(let i=0;i<cast.length&&!any;i++)any=!!cast[i]?.skeleton;
  // A phone that saves its shadows has nobody in that list: then everybody in the scene is asked.
  if(!any&&scene)cast=scene.meshes;
  for(let i=0;i<cast.length;i++){
   const m=cast[i],s=m?.skeleton;if(!s||m.isDisposed()||!m.isEnabled()||m.metadata?.moonforestOutline||m.metadata?.wornUnder)continue;const w=m.worldMatrixFromCache.m;if(!find.close(w[12],w[14]))continue;
   let b=bodies.get(s);if(b===undefined){b=s._transformMatrices?feetOf(s,m.worldMatrixFromCache):undefined;if(b===undefined)continue;bodies.set(s,b);}
   if(!b||b.seen===round)continue;b.seen=round;b.mesh=m;b.bones=s;near.push(b);
  }
 }
 function walk(b,dt){
  const m=b.bones._transformMatrices,w=b.mesh.worldMatrixFromCache.m,t=now(),body=b.body;if(!m||b.mesh.isDisposed())return;
  // the body: hips, and how fast it goes
  joint(b,b.hips,m,w);const hx=P[0],hy=P[1],hz=P[2],fresh=body[7]!==1||Math.abs(hx-body[0])+Math.abs(hz-body[2])>1.5;
  if(fresh){body[0]=hx;body[1]=hy;body[2]=hz;body[3]=body[4]=0;body[7]=1;for(let i=6;i<b.state.length;i+=7)b.state[i]=0;}
  const k=1-Math.exp(-dt*14),down=(hy-body[1])/dt;body[3]+=((hx-body[0])/dt-body[3])*k;body[4]+=((hz-body[2])/dt-body[4])*k;body[0]=hx;body[1]=hy;body[2]=hz;const speed=Math.sqrt(body[3]*body[3]+body[4]*body[4]);
  const weight=b.four?clamp(b.tall*.85,.55,1.5):1;let wet=0,deepest=0,top=0;
  for(let i=0;i<b.feet.length;i++){
   const f=b.feet[i],o=i*7,s=b.state;joint(b,f.ankle,m,w);const ax=P[0],ay=P[1],az=P[2];joint(b,f.toe,m,w);const tx=P[0],ty=P[1],tz=P[2],heel=ay-f.sole<ty-f.tip,sole=heel?ay-f.sole:ty-f.tip,x=heel?ax:tx,z=heel?az:tz;
   if(s[o+6]!==1){s[o]=ax;s[o+1]=az;s[o+2]=sole;s[o+3]=0;s[o+4]=-9;s[o+5]=0;s[o+6]=1;const q=find(ax,az);s[o+5]=q&&sole<q.y-.004?1:0;continue;}
   const vx=(ax-s[o])/dt,vz=(az-s[o+1])/dt,vy=(sole-s[o+2])/dt,along=Math.sqrt(vx*vx+vz*vz);s[o]=ax;s[o+1]=az;s[o+2]=sole;
   const q=find(x,z);if(!q){s[o+5]=0;s[o+3]=1;continue;}
   const level=q.y,deep=q.deep,bed=level-deep,over=sole-bed,isIn=sole<level-.004,was=s[o+5]===1,since=t-s[o+4],wild=along>16||Math.abs(vy)>14;s[o+5]=isIn?1:0;s[o+3]=Math.max(s[o+3],over);
   if(!wild){
    // how much water there is to be thrown: a film gives little, a hand's depth all of it
    const share=.16+.84*smooth(0,.13,deep);
    if(isIn&&!was&&since>.10){s[o+4]=t;s[o+3]=0;if(vy<-3.4)b.spray=Math.max(b.spray,clamp((-vy-2.4)*.35)*share);splash(KIND.in,x,level,z,vx,vz,clamp(.10+.15*Math.max(0,-vy)+.075*along+.03*speed,.12,1.15)*share*weight,b);}
    else if(!isIn&&was&&(along>1.2||vy>.5)){const strong=clamp(.05*along+.10*Math.max(0,vy)+.05*speed,0,.9)*share*weight;if(strong>.12)splash(KIND.out,tx,level,tz,vx,vz,strong,b);}
    // It was lifted and stands again, all of it under water. It stands when it no longer goes with the body: in the middle of its swing a foot also comes down close to the bed (Elena's run), but there it is faster than she is.
    else if(isIn&&over<.05&&s[o+3]>.075&&along<speed*.6+.4){if(since>.18){s[o+4]=t;/* who runs knee-deep ploughs through it: that throws as much as stepping in */const fast=smooth(1.9,3.4,speed);splash(fast>.5?KIND.in:KIND.tread,x,level,z,body[3],body[4],clamp(.12+.11*speed+.26*fast,.12,1)*weight,b);}s[o+3]=over;}
   }
   if(!isIn)continue;wet++;deepest=Math.max(deepest,deep);top=level;
   // where the leg meets the water: on the line from the ankle to the knee, or from the knee to the hip
   joint(b,f.knee,m,w);let ux=P[0],uy=P[1],uz=P[2],lx=ax,ly=ay,lz=az;if(uy<level){lx=ux;ly=uy;lz=uz;joint(b,f.hip,m,w);ux=P[0];uy=P[1];uz=P[2];}
   if(legCount<LEGS&&deep>.03){const a=clamp((level-ly)/Math.max(.02,uy-ly)),l=legCount++*4;legs[l]=ay>level?tx*.6+ax*.4:lx+(ux-lx)*a;legs[l+1]=ay>level?tz*.6+az*.4:lz+(uz-lz)*a;legs[l+2]=b.four?.030*Math.max(.8,b.tall):.036*b.tall;legs[l+3]=clamp(deep/.10);
    // its speed there, a little smoothed; new to it: none
    const g=i*5,z=b.shin,fresh=t-z[g+4]>.2||t<z[g+4],soft=1-Math.exp(-dt*22);if(fresh){z[g+2]=z[g+3]=0;}else{z[g+2]+=((legs[l]-z[g])/dt-z[g+2])*soft;z[g+3]+=((legs[l+1]-z[g+1])/dt-z[g+3])*soft;}z[g]=legs[l];z[g+1]=legs[l+1];z[g+4]=t;drag[l]=z[g+2];drag[l+1]=z[g+3];}
  }
  b.depth=wet?deepest:0;b.level=wet?top:-1e3;b.spray=Math.max(0,b.spray-dt*2);if(wet)b.leftAt=age;
  if(wet){
   if(speed>.35&&wakeCount<WAKES){const l=wakeCount++*4;wakes[l]=hx;wakes[l+1]=hz;wakes[l+2]=body[3];wakes[l+3]=body[4];}
   // a body that rolls, falls or is thrown: its hips come down to the water
   const low=hy-top<b.tall*.17;if(low&&body[5]!==1&&(speed>1.4||down<-1.2)&&t-body[6]>.35){body[6]=t;b.spray=1;splash(KIND.burst,hx,top,hz,body[3],body[4],clamp(.55+.10*speed+.12*Math.max(0,-down),.6,1.4)*weight,b);}body[5]=low?1:0;
   // whoever stands still: the water breathes round the legs
   if(speed<.22&&t-body[6]>1.15&&legCount){body[6]=t;const l=(legCount-1-((round>>2)&1)*Math.min(1,wet-1))*4;splash(KIND.rest,legs[l],top,legs[l+1],0,0,.16*weight,b);}
  }else body[5]=0;
  // her skirt: where each strip of it goes into the water
  if(wet&&b.hem&&!hemOn){let any=0,cx=0,cz=0,far=0;const goes=smooth(.06,.70,speed);b.stirs+=(goes-b.stirs)*(1-Math.exp(-dt*(goes>b.stirs?9:1.6)));for(let i=0;i<HEM;i++){const j=b.hem.joints[i],o=b.palette[j]*16;joint(b,j,m,w);const ux=P[0],uy=P[1],uz=P[2];bend(b.hem.at,i,o,m,w);const under=top-P[1],a=clamp((top-P[1])/Math.max(.02,uy-P[1])),l=i*4;hem[l]=P[0]+(ux-P[0])*a;hem[l+1]=P[2]+(uz-P[2])*a;hem[l+2]=clamp(under/.025+.3);any=Math.max(any,hem[l+2]);cx+=hem[l]/HEM;cz+=hem[l+1]/HEM;}
   for(let l=0;l<HEM*4;l+=4){const dx=hem[l]-cx,dz=hem[l+1]-cz;hem[l+3]=Math.max(.02,Math.sqrt(dx*dx+dz*dz));far=Math.max(far,hem[l+3]);}waist[0]=cx;waist[1]=cz;waist[2]=far;waist[3]=b.stirs;hemOn=any>.02?1:0;}
 }
 const part={
  rings,push,legs,drag,wakes,hem,waist,stir,near,get legCount(){return legCount;},get wakeCount(){return wakeCount;},get hemOn(){return hemOn;},
  /** Whether any drop can still be in the air. */
  get flying(){return now()-newest<STEP_LIFE+.45;},
  /** fn(kind,x,y,z,strong,body) at every step in water; gives back what ends it. */
  listen(fn){listeners.add(fn);return ()=>listeners.delete(fn);},
  /** For whoever paints figures wet (wet.js, L1): how it is with this skeleton in this frame. null: it has not been near this water. deep: metres of water over the ground it stands on, 0 on land; level: that water's height in the world;
   *  spray: 0..1, it has just rolled, fallen or landed in it (gone after half a second: wet it higher than it stands); left: seconds since it was last in water, 0 while it is. One object, used again at the next question. */
  of(skeleton){const b=bodies.get(skeleton);if(!b)return null;const here=b.seen===round;answer.deep=here?b.depth:0;answer.level=here?b.level:-1e3;answer.spray=here?b.spray:0;answer.left=here&&b.depth>0?0:age-b.leftAt;return answer;},
  /** The water at a place: {y, deep} or null. The object is used again at the next question. */
  at:(x,z)=>find.close(x,z)?find(x,z):null,
  /** How much of one's pace is left there: 1 on land, .85 walking and .75 running knee-deep. speed: metres a second; left out, that of whoever is seen to go there. */
  pace(x,z,speed=-1){const q=part.at(x,z);if(!q)return 1;if(speed<0){speed=0;let far=.8;for(let i=0;i<near.length;i++){const b=near[i].body,d=Math.abs(b[0]-x)+Math.abs(b[2]-z);if(d<far){far=d;speed=Math.sqrt(b[3]*b[3]+b[4]*b[4]);}}}return 1-smooth(.03,.28,q.deep)*(.15+.10*smooth(1.8,3.4,speed));},
  /** After the clock was set back by so many seconds. */
  back(seconds){for(let i=0;i<STEPS;i++)rings[i*4+2]-=seconds;newest-=seconds;for(const b of near){b.body[6]-=seconds;for(let i=4;i<b.state.length;i+=7)b.state[i]-=seconds;for(let i=4;i<b.shin.length;i+=5)b.shin[i]-=seconds;}},
  /** drift: how fast the stream runs (m/s): the rings go with it. */
  update(dt,drift=null){
   if(!(dt>0))return;age+=dt;if((ask-=dt)<=0){ask=.25;look();}
   legCount=wakeCount=hemOn=0;if(options&&!options.on('splash')){stir[3]=0;for(let i=0;i<STEPS;i++)rings[i*4+3]=0;newest=-1e3;return;}
   for(let i=0;i<near.length;i++)walk(near[i],dt);
   // the circle in which anything of this is to be drawn: the shader asks nothing outside it
   const t=now();let n=0,x=0,z=0,far=0;for(let i=0;i<STEPS;i++){const o=i*4;if(rings[o+3]<=0)continue;if(t-rings[o+2]>STEP_LIFE){rings[o+3]=0;continue;}if(drift){const d=drift(rings[o],rings[o+1]);if(d){rings[o]+=d.x*dt;rings[o+1]+=d.z*dt;}}x+=rings[o];z+=rings[o+1];n++;}
   for(let i=0;i<legCount;i++){x+=legs[i*4];z+=legs[i*4+1];n++;}if(!n){stir[3]=0;return;}x/=n;z/=n;
   for(let i=0;i<STEPS;i++)if(rings[i*4+3]>0){const dx=rings[i*4]-x,dz=rings[i*4+1]-z;far=Math.max(far,Math.sqrt(dx*dx+dz*dz)+1.15);}
   for(let i=0;i<legCount;i++){const dx=legs[i*4]-x,dz=legs[i*4+1]-z;far=Math.max(far,Math.sqrt(dx*dx+dz*dz)+.6);}
   for(let i=0;i<wakeCount;i++){const o=i*4,dx=wakes[o]-x,dz=wakes[o+1]-z,v=Math.sqrt(wakes[o+2]*wakes[o+2]+wakes[o+3]*wakes[o+3]);far=Math.max(far,Math.sqrt(dx*dx+dz*dz)+.6+v*.8);}
   stir[0]=x;stir[1]=z;stir[2]=far*far;stir[3]=1;
  },
  dispose(){near.length=0;listeners.clear();},
 };
 return part;
}
