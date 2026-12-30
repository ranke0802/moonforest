// (copied from the comparison page by sync.sh: do not change here)
// What her face does in a fight (author 2026-12-30: "공격할 때 아무 표정이 없으니 밋밋하네 어울리는 표정 반영하자"): eyes on the foe and brows drawn a little while a guard is held, a short shout in a cut (the fourth
// the strongest), teeth set when she is hit or catches a blow, effort in a thrust, a roll, a leap; afterwards slowly back to her calm face.
//  - createBattleMood(): what is going on -> which face, and how far her mouth is open. Numbers alone, no scene; nothing is made while it runs.
//  - createMouth(): a drawn mouth that really opens: the drawing comes out of the shut line, and chin, lower lip and jaw line go down with it (scripts/cast-rig/rika-new/jaw.py).
//  - createBattleFace(): both on a face sheet (face-sheet.js). A sheet without these drawings gets the nearest it has, or stays as it is; one without `jaw` opens its mouth on the spot.
import {Matrix} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';

const clamp=v=>v<0?0:v>1?1:v,smooth=v=>{const x=clamp(v);return x*x*(3-2*x);};
// Each cut of the chain (1 to 4): which drawing, how far the mouth and how far the chin go, and the seconds of the cut from when to when she shouts (the blade comes at .17 to .24 and is through at .43 to
// .45, longsword-review/tap-cuts.js TAP_BEATS).
export const CRIES=Object.freeze([
 Object.freeze({mood:'shout',open:.82,jaw:.46,from:.10,to:.45}),Object.freeze({mood:'shout',open:.90,jaw:.56,from:.10,to:.46}),Object.freeze({mood:'shout',open:1,jaw:.68,from:.09,to:.46}),Object.freeze({mood:'roar',open:1,jaw:1,from:.07,to:.58}),
]);
// Seconds. in, out: a mouth opens, shuts; eyes: one look goes over into another; strike: a blow or thrust out of a guard; blow: teeth stay set; leap, land: effort of a jump; keep: the fight stays in her
// face when nothing goes on any more; ease: half of it is gone; calm: until all of it is. Together 1.8 s.
export const BATTLE=Object.freeze({in:.075,out:.11,eyes:.075,strike:.40,blow:.36,leap:.26,land:.16,keep:.65,ease:.40,calm:.55,linger:.20,sigh:.30});
// How far the mouth goes with the faces that are no cut's.
export const MOUTHS=Object.freeze({teeth:Object.freeze({open:1,jaw:.14}),effort:Object.freeze({open:1,jaw:.12}),thrust:Object.freeze({open:.80,jaw:.40})});

// step(dt,seen) -> state {mood, mouth, open, jaw, blend, blink, fights}
//   seen: {guard: true while one is held, tap: 1..4 while that cut is on (0: none), tapTime: seconds since it began, tapId: another number for each cut, strike: seconds since a blow or thrust out of a guard
//   (null: none), thrust: it is a thrust, struck, caught: true in the frame it happens (or seconds since), roll: true while she rolls or steps aside, leap: true from the crouch on until she is up, landed: seconds since,
//   hard: the landing was one, fight: a foe is near and awake, tired: 0..1, off: nobody fights here (a scene has her face)}
export function createBattleMood(o=BATTLE){
 const now={mood:'neutral',mouth:null,open:0,jaw:0,blend:o.eyes,blink:false,fights:false};
 let heat=99,teeth=0,effort=0,wide=0,down=0,full=1,wideWas=0,downWas=0,shape=null,goal=null,jaw=0,cry=null,was=0,leaping=false,stage=0;
 const fresh=(v,dt)=>v===true||typeof v==='number'&&v>=0&&v<Math.max(dt,.02);
 return {
  state:now,
  reset(){heat=99;teeth=effort=wide=down=jaw=was=stage=0;shape=goal=cry=null;leaping=false;Object.assign(now,{mood:'neutral',mouth:null,open:0,jaw:0,blend:o.eyes,blink:false,fights:false});},
  step(dt,s={}){
   now.blink=false;if(s.off){if(now.mood!=='neutral'||shape){this.reset();now.blend=.18;}return now;}
   const tap=s.tap|0,cutting=tap>0&&tap<=4;teeth=Math.max(0,teeth-dt);effort=Math.max(0,effort-dt);
   if(fresh(s.struck,dt)||fresh(s.caught,dt))teeth=o.blow;
   if(s.leap&&!leaping)effort=Math.max(effort,o.leap);leaping=!!s.leap;if(s.hard&&fresh(s.landed,dt))effort=Math.max(effort,o.land);
   const strikes=s.strike!=null&&s.strike>=0&&s.strike<o.strike,rolls=!!s.roll;
   // the fight goes on as long as something of it does; a leap or a roll in peace leaves no fight behind
   if(cutting||strikes||s.guard||teeth>0||s.fight)heat=0;else heat+=dt;
   let mood,mouth=null,open=0,chin=0,blend=o.eyes;
   if(teeth>0){mood='teeth';mouth='teeth';open=MOUTHS.teeth.open;chin=MOUTHS.teeth.jaw;}
   else if(cutting){const c=CRIES[tap-1],t=s.tapTime??0;mood=c.mood;if(t>=c.from&&t<c.to){mouth=c.mood;open=c.open;chin=c.jaw;}else if(t>=c.to+.12)mood='focus';}
   else if(strikes){mood='effort';const t=s.strike;if(t<.30){const m=s.thrust?MOUTHS.thrust:MOUTHS.effort;mouth=s.thrust?'shout':'effort';open=m.open;chin=m.jaw;}}
   else if(rolls||effort>0){mood='effort';mouth='effort';open=MOUTHS.effort.open;chin=MOUTHS.effort.jaw;}
   else if(heat<o.keep)mood='focus';
   else if(heat<o.keep+o.ease+o.linger){mood='ease';blend=o.ease;}
   else{mood='neutral';blend=heat<90?o.calm:o.sigh;}
   if(heat>0&&!rolls&&effort<=0&&now.mood==='effort'&&heat>o.keep)blend=.22;
   // she blinks once as the fight leaves her
   if(mood==='ease'&&now.mood==='focus')now.blink=true;
   now.mood=mood;now.blend=blend;now.fights=heat<o.keep;
   // the mouth: one drawing at a time. Another open one takes its place at once, a shut one waits until the lips meet
   if(mouth&&mouth!==shape){if(!shape)wide=down=0;shape=mouth;}
   const to=mouth?open:0,by=mouth?chin:0,pace=(a,b,t)=>a<b?Math.min(b,a+dt/t):Math.max(b,a-dt/t);
   if(mouth)full=Math.max(open,.01);
   // the chin shuts with the lips, both in the same frame: on a way of its own it was a fifth down when they met, and jumped (measured 2026-12-30)
   if(shape){wide=pace(wide,to,to>wide?o.in/Math.max(.4,to):o.out);if(mouth){down=pace(down,by,by>down?o.in/Math.max(.25,by):o.out/Math.max(.25,down));wideWas=wide;downWas=down;}else down=wideWas>0?downWas*smooth(wide/wideWas):0;if(!mouth&&wide<=0){shape=null;down=0;}}
   now.mouth=shape;now.open=shape?smooth(wide/full)*full:0;now.jaw=shape?down:0;
   return now;
  },
 };
}

const inverse=new Matrix(),both=new Matrix();
// sheet: of createFaceSheet, just made and not yet hung on joints; skin: the mesh of her head; data: what the sheet was made of; along: other meshes that lie on her jaw (its line, face-line.js).
export function createMouth({sheet,skin=null,data,along=[]}){
 const net=data?.sheets?.mouth,mesh=sheet?.mesh;if(!net?.c||!mesh)return null;
 const n=net.p.length,places=Float32Array.from(mesh.getVerticesData(VertexBuffer.PositionKind)),rest=Float32Array.from(places),first=[places.length-2*n,places.length-n].filter(f=>f>=0&&[0,1,2,n-1].every(i=>Math.abs(places[f+i]-net.p[i])<1e-6)),parts=[];
 const head=mesh.parent,takes=data.jaw;
 // The places of her skin that go along, as the head joint sees them, found again in whatever order this model has them.
 if(takes&&head){
  const CELL=5e-4,near=2.5e-4,at=new Map(),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],key=(x,y,z)=>((x+4096)*8192+(y+4096))*8192+(z+4096),q=takes.p,g=takes.d;
  for(let i=0;i<q.length;i+=3){for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],q[i+k]-.001);hi[k]=Math.max(hi[k],q[i+k]+.001);}const c=key(Math.round(q[i]/CELL),Math.round(q[i+1]/CELL),Math.round(q[i+2]/CELL));if(!at.has(c))at.set(c,[]);at.get(c).push(i);}
  const inside=(x,y,z,room=0)=>x>lo[0]-room&&x<hi[0]+room&&y>lo[1]-room&&y<hi[1]+room&&z>lo[2]-room&&z<hi[2]+room;
  const find=(x,y,z)=>{const a=Math.round(x/CELL),b=Math.round(y/CELL),c=Math.round(z/CELL);let best=-1,d=near*near;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++)for(const p of at.get(key(a+i,b+j,c+k))??[]){const e=(q[p]-x)**2+(q[p+1]-y)**2+(q[p+2]-z)**2;if(e<=d){d=e;best=p;}}return best;};
  // what lies on the skin and is none of it: as the nearest places go
  const beside=(x,y,z,out)=>{let sum=0;out[0]=out[1]=out[2]=0;for(let p=0;p<q.length;p+=3){const e=(q[p]-x)**2+(q[p+1]-y)**2+(q[p+2]-z)**2;if(e>.012**2)continue;const w=1/(e+1e-6)**2*(1-e/.012**2);sum+=w;for(let k=0;k<3;k++)out[k]+=g[p+k]*w;}if(!sum)return false;for(let k=0;k<3;k++)out[k]/=sum;return true;};
  const D=[0,0,0],add=(m,toHead,own)=>{
   const base=m.getVerticesData(VertexBuffer.PositionKind);if(!base)return;toHead.invertToRef(inverse);const t=toHead.m,b=inverse.m,index=[],way=[];
   for(let i=0;i<base.length;i+=3){const u=base[i],v=base[i+1],w=base[i+2],x=u*t[0]+v*t[4]+w*t[8]+t[12],y=u*t[1]+v*t[5]+w*t[9]+t[13],z=u*t[2]+v*t[6]+w*t[10]+t[14];if(!inside(x,y,z,own?0:.012))continue;
    if(own){const p=find(x,y,z);if(p<0)continue;D[0]=g[p];D[1]=g[p+1];D[2]=g[p+2];}else if(!beside(x,y,z,D))continue;
    index.push(i);way.push(D[0]*b[0]+D[1]*b[4]+D[2]*b[8],D[0]*b[1]+D[1]*b[5]+D[2]*b[9],D[0]*b[2]+D[1]*b[6]+D[2]*b[10]);}
   if(!index.length)return;const now=Float32Array.from(base);m.setVerticesData(VertexBuffer.PositionKind,now,true);parts.push({mesh:m,base:Float32Array.from(base),now,index:Int32Array.from(index),way:Float32Array.from(way)});
  };
  const bone=skin?.skeleton?.bones.find(one=>/(^|:)Head$/.test(one.name));if(bone)add(skin,bone.getAbsoluteInverseBindMatrix(),true);
  for(const m of along)if(m){m.computeWorldMatrix(true);head.computeWorldMatrix(true);head.getWorldMatrix().invertToRef(inverse);m.getWorldMatrix().multiplyToRef(inverse,both);add(m,both.clone(),false);}
 }
 const put=(m,values)=>{const buffer=m.geometry?.getVertexBuffer(VertexBuffer.PositionKind);if(buffer?.isUpdatable?.())buffer.update(values);else m.updateVerticesData(VertexBuffer.PositionKind,values,false,false);};
 let open=1,jaw=0;
 return {
  get open(){return open;},get jaw(){return jaw;},moves:parts.map(p=>[p.mesh.name,p.index.length]),
  // open: 1 as drawn, 0 pressed to a line; jaw: 0..1 how far the chin is down
  set(o,j){
   if(Math.abs(o-open)<1e-4&&Math.abs(j-jaw)<1e-4)return false;const chin=Math.abs(j-jaw)>=1e-4;open=o;jaw=j;const shut=1-o,{c,d}=net;
   for(const f of first)for(let i=0;i<n;i++)places[f+i]=rest[f+i]+c[i]*shut+d[i]*j;put(mesh,places);
   if(chin)for(const p of parts){for(let i=0;i<p.index.length;i++){const k=p.index[i],a=i*3;p.now[k]=p.base[k]+p.way[a]*j;p.now[k+1]=p.base[k+1]+p.way[a+1]*j;p.now[k+2]=p.base[k+2]+p.way[a+2]*j;}put(p.mesh,p.now);}
   return true;
  },
 };
}

// Another drawing for a sheet that has none of the fight's own (Joachim's, face-sheet.js): his anger, his set teeth.
const INSTEAD=Object.freeze({focus:['worried','angry'],shout:['angry'],roar:['angry'],teeth:['pain','angry'],effort:['angry'],ease:['neutral']}),SAID=Object.freeze({shout:['A','E'],roar:['A'],teeth:['pain','I'],effort:['pain','I','e']});
export function createBattleFace({living,sheet=living?.lids,skin=null,data=null,along=[],mood=createBattleMood()}){
 if(!sheet?.set)return null;
 const cells=data?.cells,own=!!cells?.eyes?.focus,mouth=data?createMouth({sheet,skin,data,along}):null,look=name=>own||name==='neutral'?name:(INSTEAD[name]??[]).find(n=>cells?.eyes?.[n])??'neutral',lips=name=>!name||cells?.mouth?.[name]?name:(SAID[name]??[]).find(n=>cells?.mouth?.[n])??null;
 let face='neutral',said=null,mine=false,awake=false;const show=sheet.show;
 // no blink over open eyes in the middle of a blow
 sheet.show=shut=>show.call(sheet,awake&&shut<1.01&&!(living?.state?.wanted>.5)?0:shut);
 return {mood,mouth,get face(){return face;},
  // before living.update(dt): the sheet goes on there
  update(dt,seen){
   // somebody speaks, or a scene has asked for a face: the mouth is theirs, and so is the face
   const talks=!!living?.speaking,s=mood.step(dt,talks?{...seen,off:true}:seen);
   if(s.mood!==face){const was=face;face=s.mood;if(face!=='neutral'||mine&&sheet.face===look(was)){sheet.set(look(face),{blend:s.blend});mine=face!=='neutral';}if(face==='neutral'&&was!=='neutral')mine=false;}
   awake=face==='shout'||face==='roar'||face==='teeth';if(s.blink)living?.blink?.();
   if(!talks){const name=lips(s.mouth);if(name!==said){said=name;sheet.say(name,{blend:0});}mouth?.set(said?s.open:1,said?s.jaw:0);}else if(said){said=null;mouth?.set(1,0);}
   return s;
  },
  rest(){mood.reset();face='neutral';said=null;mine=false;awake=false;mouth?.set(1,0);},
  dispose(){sheet.show=show;},
 };
}
