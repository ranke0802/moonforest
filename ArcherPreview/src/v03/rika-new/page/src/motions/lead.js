// (copied from the comparison page by sync.sh: do not change here)
// lead.js : see index.js for what comes in, kit.js for the tools. Runs before guard.js.
// Where her feet stand in the ring of guards. The borrowed stance put that foot ahead which lay on the side the blow went to: after a cut to the right the right foot stood ahead under a hilt held at her
// right side. Chest and hips look to the hilt's side in a guard, so seen from her own hips the front leg stood across the back one (author's phone, 12-30: nobody stands or fights like that).
// A body stands the other way: the hilt at the right, the left foot ahead; the hilt at the left, the right foot ahead; before her, whichever is there. Here each foot stands on the meadow, flat, and stays
// where it stands; when the guard, the ground she has made or her heading asks for another place, one foot after the other steps there: it leaves with the heel and comes down.
// While she walks in a guard the borrowed legs go; her steps end in her stand again.
import {D,X,Y,Z,Vector3,Quaternion,clamp,smooth,mix,glide} from './kit.js';
export const LEAD=Object.freeze({
 // which foot is ahead: 1 the left one, -1 the right one, 0 (left out): as she comes
 foot:Object.freeze({vom_tag:1,ochs_right:1,pflug_right:1,zwerch_right:1,ochs_left:-1,pflug_left:-1,zwerch_left:-1}),
 wide:.27,ahead:.31,back:.32,   // ankles, metres of her own size: between the two seen from the front; the front one before her middle, the rear one behind it
 out:[5*D,42*D],                 // toes outwards: front foot, rear foot
 most:.09,turn:24*D,             // so far a foot may stand beside its place (m), so far turned from it, before it steps
 step:[.15,.17,.30],             // how long a step takes: this much, and so much for each .7 m, at most
 lift:[.02,.075],toe:20*D,strike:7*D, // how high (a small one, one of .7 m), heel up as it leaves, toes up as it comes down
 ankle:30*D,                     // so far an ankle bends towards the shin (rika-game's law asks for less than 35); beyond it the heel comes up: the rear one two centimetres in every guard, as a fencer stands
 second:.6,wait:.02,leap:.06,draws:.5,
 fly:[3.6,.24,1.3,.10,.35],      // faster than the first (m/s; her body, or her hips themselves so long after a guard is called: the last, s) no foot keeps up with her: she leaps, both feet go with her and come over into her next stand within the second (s); slower than the third they come down, in the fourth (s)
 lunge:[.20,.40],                // in a thrust the front foot steps out by so much (m) and comes back after so long (s)

 // how high her hips stand in a guard (m, her own size) where the borrowed ones sink for a leg that could not reach across (vom Tag after a blow: 8 cm); so fast they rise (1/s)
 tall:Object.freeze({vom_tag:.776}),rise:9,
 // while a guard changes and while she leaps her hips go no lower than so far under where they stood (m); landed, they give way so fast (m/s), and never more than this is made up for (m); how high both feet leap in it
 // (off: how soon they are up there: at 144 pictures a second the ground went by under a foot four millimetres high)
 dip:.02,give:.45,made:.27,hop:.035,off:4.4,
 // both feet leave the ground because she herself goes up: so far (m), so quickly (1/s)
 crest:.06,springs:22,
 // how high her hips stand in a guard (m, her own size; vom Tag: tall): there they go meanwhile (1/s), and so long after the change (s) the borrowed ones may take to come back
 sits:.762,eases:9,holds:.42});
export function create({kit,rig}){
 const J=kit.J,top=(()=>{let n=rig.joints[0].node;while(n.parent)n=n.parent;return n;})(),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),inv=q=>Quaternion.Inverse(q);
 const feet=['Left','Right'].map((s,i)=>{const f=J(s+'Foot'),t=J(s+'ToeBase'),d=t.restP.subtract(f.restP);return {i,s,limb:s+'UpLeg',out:i?-1:1,hip:J(s+'UpLeg'),knee:J(s+'Leg'),f,t,yaw0:Math.atan2(d.x,d.z),tilt:Math.atan2(-d.y,Math.hypot(d.x,d.z)),long:d.length(),high:f.restP.y,ball:t.restP.y,la:J(s+'Leg').restP.subtract(J(s+'UpLeg').restP).length(),lb:f.restP.subtract(J(s+'Leg').restP).length(),lean:(()=>{const k=J(s+'Leg').restP.subtract(f.restP),y=Math.atan2(d.x,d.z);return Math.atan2(k.x*Math.sin(y)+k.z*Math.cos(y),k.y);})(),
  // on the meadow: where the ball of the foot stands (x, z), where it looks; the step it is in
  x:0,z:0,vx:0,vz:0,yaw:0,pitch:0,up:0,u:1,time:.2,from:null,far:0,side:new Vector3(),knows:false};});
 const flat=o=>o.long*Math.cos(o.tilt),ground=()=>rig.body?.ground??0;/* (in the game the land under her; the page's meadow lies at 0) */
 const lift=glide(LEAD.rise),hips=J('Hips');const held={on:false,h:0},crest=glide(LEAD.springs);let stood=null,seat=null,rush=0,on=false,lead=1,was=null,place=null,pace=0,paceEma=0,most=0,walks=false,w=0,still=0,vx=0,vz=0,strides=0;const q=new Quaternion(),r=new Quaternion(),info={lead:0,steps:0};
 const world=v=>v.scale(top.scaling.y).applyRotationQuaternionInPlace(top.rotationQuaternion).addInPlace(top.position),home=v=>v.subtract(top.position).applyRotationQuaternionInPlace(inv(top.rotationQuaternion)).scaleInPlace(1/top.scaling.y);
 const heading=()=>{const t=top.rotationQuaternion;return Math.atan2(2*(t.w*t.y+t.x*t.z),1-2*(t.y*t.y+t.x*t.x));};
 // how they stood in the picture before, on the meadow: told by the joints themselves as the next frame begins, so that all that came after this file is in it (and nothing the others have read is touched)
 const line=n=>{const l=[];for(let x=n;x?.computeWorldMatrix;x=x.parent)l.unshift(x);return l;},lines=feet.map(o=>line(o.t.node));
 // belt and sheath hang on the borrowed hips: they are lifted with hers (for one frame, leave() puts them back)
 let things=null;const kept=[];
 function takes(up){const scene=hips.node.getScene();things??=[rig.body.anchor,rig.body.harness];
  for(const n of things){const P=n?.parent;if(!P||!n.isEnabled())continue;for(const x of line(P))x.computeWorldMatrix(true);if(!kept.some(o=>o.n===n))kept.push({n,up:P,p:n.position.clone()});n.position.addInPlace(new Vector3(0,up*top.scaling.y/(P.absoluteScaling.y||1),0).applyRotationQuaternionInPlace(inv(P.absoluteRotationQuaternion)));n.markAsDirty();n.computeWorldMatrix(true);}}
 function back(){for(const o of kept)if(o.n.parent===o.up){o.n.position.copyFrom(o.p);o.n.markAsDirty();}kept.length=0;}
 function note(){feet.forEach((o,i)=>{for(const x of lines[i])x.computeWorldMatrix(true);const b=o.t.node.getAbsolutePosition(),a=o.f.node.getAbsolutePosition(),dx=b.x-a.x,dz=b.z-a.z;o.last={x:b.x,z:b.z,y:(b.y-ground())/(top.scaling.y||1),yaw:Math.atan2(dx,dz),pitch:Math.atan2(a.y-b.y,Math.hypot(dx,dz))-o.tilt};o.knows=true;});}
 // the place this foot is asked to, for the body as it is now (and goes on): ball of the foot, on the meadow
 function asked(o,s,ahead){const k=top.scaling.y,y=heading(),first=(o.out===lead)?1:0,L=LEAD,yaw=o.out*(first?L.out[0]:L.out[1]),ax=o.out*L.wide/2,az=first?L.ahead+ahead:-L.back,x=(ax+Math.sin(yaw)*flat(o))*k,z=(az+Math.cos(yaw)*flat(o))*k,c=Math.cos(y),n=Math.sin(y);return {x:top.position.x+x*c+z*n,z:top.position.z-x*n+z*c,yaw:y+yaw,ax,az};}
 function begin(){for(const o of feet){const l=o.last;o.x=l.x;o.z=l.z;o.yaw=l.yaw;o.pitch=l.pitch;o.up=Math.max(0,l.y-o.ball);o.u=1;o.gone=0;o.ax=null;if(o.up>.02||Math.abs(o.pitch)>.05)o.settles=true;}was=null;still=0;}
 function plan(dt,s,ahead){
  const want=feet.map(o=>asked(o,s,ahead)),err=feet.map((o,i)=>Math.hypot(want[i].x-o.x,want[i].z-o.z)),turned=feet.map((o,i)=>Math.abs(wrap(want[i].yaw-o.yaw)));
  still-=dt;const y=heading(),ex=(want[0].x-feet[0].x+want[1].x-feet[1].x)/2,ez=(want[0].z-feet[0].z+want[1].z-feet[1].z)/2,aside=ex*Math.cos(y)-ez*Math.sin(y),forth=ex*Math.sin(y)+ez*Math.cos(y);
  const busy=feet.findIndex(o=>o.u<1);let go=-1;const asks=i=>feet[i].u>=1&&(err[i]>LEAD.most*(strides?.6:1)||turned[i]>LEAD.turn||feet[i].settles);
  if(still<=0){if(busy<0){const a=[0,1].filter(asks);if(a.length===2){
     // both: to the side the body goes to, that side's foot first; else the one that is to stand ahead, or behind when she goes back
     const front=feet.findIndex(o=>o.out===lead),ahead0=i=>(feet[i].x-top.position.x)*Math.sin(y)+(feet[i].z-top.position.z)*Math.cos(y);go=Math.abs(aside)>.16?(aside>0?0:1):ahead0(front)>ahead0(1-front)&&forth<-.1?1-front:front;}else if(a.length)go=a[0];}
   else{const i=1-busy;if(feet[busy].u>LEAD.second&&asks(i)&&err[i]>.16)go=i;}}
  // the place it is asked to is suddenly another one (another guard, the end of a lunge) while a foot is under way: from where it is, with the speed it has, to the new one
  feet.forEach((o,i)=>{const w=want[i],jump=o.ax!=null&&Math.hypot(w.ax-o.ax,w.az-o.az)>.03;o.ax=w.ax;o.az=w.az;if(!jump||o.u>=1)return;o.from={x:o.x,z:o.z,yaw:o.yaw,pitch:o.pitch,up:o.up,vx:o.vx,vz:o.vz};o.u=0;o.far=err[i]/top.scaling.y;const [a,b,c]=LEAD.step;o.time=clamp(a+b*o.far/.7,a,c);});
  if(go>=0){const o=feet[go];o.u=0;o.settles=false;o.from={x:o.x,z:o.z,yaw:o.yaw,pitch:o.pitch,up:o.up,vx:0,vz:0};o.far=err[go]/top.scaling.y;const [a,b,c]=LEAD.step;o.time=clamp(a+b*o.far/.7,a,c);strides++;info.steps++;}
  if(busy<0&&go<0)strides=0;
  feet.forEach((o,i)=>{if(o.u>=1){o.vx=o.vz=0;if(o.gone<1){o.gone=Math.min(1,(o.gone??1)+dt*9);}o.up*=Math.exp(-dt*22);o.pitch*=Math.exp(-dt*22);return;}
   o.u=Math.min(1,o.u+dt/o.time);const u=o.u,far_=Math.min(1,u/(o.lands?.68:.92)),e=far_*far_*(3-2*far_)/* (over its place a moment before it is down: nothing slides as it lands) */,left=(1-u)*o.time,F=o.from,t=want[i];const g=u*(1-u)*(1-u)*o.time,x0=o.x,z0=o.z;o.x=F.x+(t.x+vx*left*.85-F.x)*e+F.vx*g;o.z=F.z+(t.z+vz*left*.85-F.z)*e+F.vz*g;if(dt>0){o.vx=(o.x-x0)/dt;o.vz=(o.z-z0)/dt;}o.yaw=F.yaw+wrap(t.yaw-F.yaw)*e;const big=clamp(o.far/.7,0,1),arc=Math.sin(Math.PI*Math.pow(u,.85));o.up=F.up*(o.lands?1-smooth(.30,1,u):(1-u)*(1-u))+(o.lands?0:(LEAD.lift[0]+LEAD.lift[1]*big)*arc*arc**.2);if(u>=1)o.lands=false;
   o.pitch=F.pitch*(1-e)*(1-e)+LEAD.toe*(.35+.65*big)*Math.sin(Math.PI*clamp(u/.62,0,1))*(u<.62?1:0)-LEAD.strike*big*Math.sin(Math.PI*clamp((u-.62)/.38,0,1))*(u>.62?1:0);});}
 // The dash (the feints from vom Tag cross four metres in a third of a second, a change to the side half a metre in a fifth): no steps, a leap. Seen from her the feet go over from how they stood to how they are to stand
 const leap={on:false,t:0,rel:[],up:[],pitch:[]};
 function flies(dt,s){const L=LEAD.fly,y=heading(),K=top.scaling.y,c=Math.cos(y),n=Math.sin(y);if(!leap.on){leap.on=true;leap.t=0;leap.hx=seat?.x??hips.p.x;leap.hz=seat?.z??hips.p.z;leap.rel=feet.map(o=>o.rel??seen(o.x,o.z,o.yaw));leap.up=feet.map(o=>o.up);leap.pitch=feet.map(o=>o.pitch);}
  leap.t+=dt;const k=clamp(leap.t/L[1],0,1),e=k*k*(3-2*k),high=LEAD.hop*Math.sin(Math.PI/2*Math.min(1,k*LEAD.off)),hx=(hips.p.x-leap.hx)*(1-e),hz=(hips.p.z-leap.hz)*(1-e);/* (they go with her hips, which are ahead of her root by up to 17 cm in the leap: the rear leg was stretched from 55 degrees to 4 in one picture) */
  feet.forEach((o,i)=>{const w=asked(o,s,0),b=seen(w.x,w.z,w.yaw),a=leap.rel[i],x=(mix(a.x,b.x,e)+hx)*K,z=(mix(a.z,b.z,e)+hz)*K;o.x=top.position.x+x*c+z*n;o.z=top.position.z-x*n+z*c;o.yaw=y+a.yaw+wrap(b.yaw-a.yaw)*e;o.up=leap.up[i]*(1-k)*(1-k)+high;o.pitch=leap.pitch[i]*(1-k)*(1-k)+16*D*Math.sin(Math.PI/2*Math.min(1,k*2.4));o.u=1;o.gone=0;o.settles=false;o.vx=o.vz=0;});
  if(pace<L[2]&&leap.t>.07){leap.on=false;feet.forEach(o=>{o.from={x:o.x,z:o.z,yaw:o.yaw,pitch:o.pitch,up:o.up,vx:0,vz:0};o.u=0;o.far=0;o.time=L[3];o.ax=null;o.lands=true;});}}
 // The whirl from one side to the other (Zwerch to Zwerch): the whole of her goes round once in a tenth of a second. No foot stays on the ground under that: she leaps, both feet go round with her hips and come down
 // where she is to stand
 const whirl={on:false,tried:false,th:0,a:0,all:1,rel:[null,null]},hipYaw=()=>{const f=Z.clone().applyRotationQuaternionInPlace(inv(hips.restQ)).applyRotationQuaternionInPlace(hips.q);return Math.atan2(f.x,f.z);};
 const seen=(x,z,yaw)=>{const y=heading(),k=top.scaling.y,dx=(x-top.position.x)/k,dz=(z-top.position.z)/k,c=Math.cos(y),n=Math.sin(y);return {x:dx*c-dz*n,z:dx*n+dz*c,yaw:wrap(yaw-y)};};
 function spins(s){if(!whirl.on){whirl.on=true;whirl.th=hipYaw();whirl.a=0;whirl.rel=feet.map(o=>seen(o.x,o.z,o.yaw));whirl.up=feet.map(o=>o.up);whirl.all=2*Math.PI-2*Math.abs(whirl.th);}
  const th=hipYaw();let dth=wrap(th-whirl.th);if(Math.abs(whirl.a)>.35&&Math.abs(dth)>2.1&&Math.sign(dth)!==Math.sign(whirl.a))dth+=Math.sign(whirl.a)*2*Math.PI;whirl.a+=dth;whirl.th=th;const k=clamp(Math.abs(whirl.a)/whirl.all,0,1),e=k*k*(3-2*k),by=Math.sign(whirl.a)*2*Math.PI*k,y=heading(),K=top.scaling.y;
  feet.forEach((o,i)=>{const w=asked(o,s,0),b=seen(w.x,w.z,w.yaw),a=whirl.rel[i],r=mix(Math.hypot(a.x,a.z),Math.hypot(b.x,b.z),e),t=Math.atan2(a.x,a.z)+wrap(Math.atan2(b.x,b.z)-Math.atan2(a.x,a.z))*e+by+y;o.x=top.position.x+Math.sin(t)*r*K;o.z=top.position.z+Math.cos(t)*r*K;o.yaw=a.yaw+wrap(b.yaw-a.yaw)*e+by+y;o.up=whirl.up[i]*(1-k)+LEAD.leap*Math.pow(Math.sin(Math.PI*k),.4);o.pitch=14*D*Math.sin(Math.PI*k);o.u=1;o.gone=0;o.settles=false;o.vx=o.vz=0;});
  if(k>=1)whirl.on=false;return k<1;}
 // the lowest point of the boot is on the ground (heel up: the ball or the toes; toes up: the heel)
 const spot=new Vector3(),dir=new Vector3(),fore=new Vector3();
 // where the ankle is when the foot lies like this (heel up by `pitch`, over the ball of the foot): model space
 function ankle(o,yaw,pitch,b,floor,out){const bend=clamp(pitch,0,32*D),toe=Math.max(0,pitch-bend),a=o.tilt+pitch,rise=Math.max(o.long*Math.sin(a)+o.ball*Math.cos(toe)+.073*Math.sin(toe),o.high*Math.cos(pitch)-.051*Math.sin(pitch)),long=o.long*Math.cos(a);return out.copyFromFloats(b.x-Math.sin(yaw)*long,floor+o.up+rise,b.z-Math.cos(yaw)*long);}
 // how far the shin leans over the foot then, the knee over the toes (two bones to that place, reckoned without moving any)
 function leans(o,yaw,to){to.subtractToRef(o.hip.p,dir);let far=dir.length()||1;dir.scaleInPlace(1/far);far=clamp(far,Math.abs(o.la-o.lb)*1.02+1e-3,(o.la+o.lb)*.9995);const c=clamp((o.la*o.la+far*far-o.lb*o.lb)/(2*o.la*far),-1,1),n=Math.sqrt(1-c*c);fore.copyFromFloats(Math.sin(yaw),0,Math.cos(yaw));fore.subtractInPlace(dir.scaleToRef(Vector3.Dot(fore,dir),spot2)).normalize();
  const x=o.hip.p.x+(dir.x*c+fore.x*n)*o.la-to.x,y=o.hip.p.y+(dir.y*c+fore.y*n)*o.la-to.y,z=o.hip.p.z+(dir.z*c+fore.z*n)*o.la-to.z;return Math.atan2(x*Math.sin(yaw)+z*Math.cos(yaw),y)-o.lean;}
 const spot2=new Vector3();
 function lay(o){const y=heading(),yaw=wrap(o.yaw-y),k=top.scaling.y,floor=(ground()-top.position.y)/(k||1),b=home(new Vector3(o.x,0,o.z));let pitch=o.pitch;
  for(let n=0;n<4;n++){const over=leans(o,yaw,ankle(o,yaw,pitch,b,floor,spot))-pitch-LEAD.ankle;if(over<=.002)break;pitch=Math.min(pitch+over*.85,48*D);}
  const bend=clamp(pitch,0,32*D),toe=pitch-bend;Quaternion.RotationAxisToRef(Y,yaw-o.yaw0,q);Quaternion.RotationAxisToRef(X,pitch,r);const fq=q.multiply(r).multiply(o.f.restQ).normalize();Quaternion.RotationAxisToRef(X,toe,r);const tq=q.multiply(r).multiply(o.t.restQ).normalize();
  const to=ankle(o,yaw,pitch,b,floor,new Vector3()),d=to.subtract(o.hip.p).normalize(),side=new Vector3(Math.sin(yaw),0,Math.cos(yaw));side.subtractInPlace(d.scale(Vector3.Dot(side,d))).normalize();
  kit.reach(o.limb,to,{pole:side,keep:false});kit.set(o.f,fq);kit.set(o.t,tq);kit.read();}
 return {info,feet,rest(){back();on=held.on=false;stood=seat=null;crest.set(0);w=0;lift.set(0);whirl.on=whirl.done=whirl.tried=leap.on=false;was=place=null;most=pace=paceEma=0;walks=false;for(const o of feet){o.knows=false;o.u=1;}},leave(){if(rig.joints.length)note();back();},
  update(dt,s){
   s.planted=false;const p=top.position;if(place&&dt>0){const x=(p.x-place.x)/dt,z=(p.z-place.z)/dt;pace=Math.hypot(x,z);vx=x;vz=z;}else pace=vx=vz=0;if(pace*dt>1.5){/* put somewhere else */on=false;pace=paceEma=vx=vz=0;walks=false;for(const o of feet)o.knows=false;}paceEma+=(pace-paceEma)*(dt>0?1-Math.exp(-dt*14):1);most=Math.max(paceEma,most*Math.exp(-3*dt));(place??=new Vector3()).copyFrom(p);
   const cut=s.ring&&(s.guardT<(s.tap?.82:.68)||s.strikeT!=null&&s.strikeT<.78);walks=!cut&&!s.tap&&(walks?paceEma>Math.max(.14,most*.62):paceEma>Math.max(.24,most*.88)&&pace>.18);
   // (called with the sword still in its sheath: she draws on the borrowed legs, and steps into her stand as soon as the sword is up)
   const draws=!s.wasGuard&&!s.tap&&(s.tube||s.inSheath||(s.guardT??9)<LEAD.draws);
   if(!s.ring||s.airborne||s.rollT!=null||s.state==='dodge'||walks||draws||!feet[0].knows){on=false;leap.on=whirl.on=false;for(const o of feet)o.rel=null;lift.set(0);held.on=false;stood=seat=null;crest.set(0);info.on=false;return;}
   if(!on){on=true;begin();{const y=heading(),z=o=>(o.x-p.x)*Math.sin(y)+(o.z-p.z)*Math.cos(y);lead=LEAD.foot[s.guard]??(z(feet[0])>=z(feet[1])?1:-1);}was=s.guard;}
   if(s.guard!==was){was=s.guard;if(stood!=null){held.on=true;held.h=stood-LEAD.dip;}whirl.done=whirl.tried=false;lead=LEAD.foot[s.guard]??lead;still=LEAD.wait;}
   info.on=true;info.lead=lead;kit.read();{const w=world(hips.p.clone());rush=seat&&dt>0&&(s.guardT??9)<LEAD.fly[4]&&!(/zwerch_[lr]/.test(s.guard)&&/zwerch_[lr]/.test(s.wasGuard??''))?Math.hypot(w.x-seat.wx,w.z-seat.wz)/dt:0;}const fast=Math.max(pace,rush);{const h=LEAD.tall[s.guard],flying=leap.on||fast>LEAD.fly[0];let up=lift.to(h&&(s.guardT??9)>.12?clamp(h-hips.p.y,0,.12):0,dt);if(flying&&!held.on&&stood!=null){held.on=true;held.h=stood-LEAD.dip;}
    if(held.on){const sits=LEAD.tall[s.guard]??LEAD.sits;if(held.h>sits)held.h+=(sits-held.h)*(1-Math.exp(-dt*LEAD.eases));if(!flying&&(s.guardT??9)>LEAD.holds)held.h-=LEAD.give*dt;const to=held.h+crest.to(flying?LEAD.crest:0,dt)-hips.p.y;if(to>up)up=Math.min(to,LEAD.made);else if(!flying&&(s.guardT??9)>.3)held.on=false;}if(up>1e-4){kit.shift(new Vector3(0,up,0));kit.read();takes(up);}}const z=/zwerch_(left|right)/;if(leap.on||fast>LEAD.fly[0]&&!whirl.on)flies(dt,s);else if(z.test(s.guard)&&z.test(s.wasGuard??'')&&s.guard!==s.wasGuard&&(whirl.on||!whirl.tried&&(s.guardT??9)<.16)&&(s.guardT??9)<.6&&!whirl.done){whirl.tried=true;if(!spins(s))whirl.done=true;}else{if((s.guardT??9)>=.16)whirl.done=whirl.on=false;plan(dt,s,s.strikeT!=null&&s.strikeT<=(s.guardT??9)&&s.strikeT<LEAD.lunge[1]?LEAD.lunge[0]:0);}for(const o of feet){lay(o);o.rel=seen(o.x,o.z,o.yaw);}stood=hips.p.y;{const w=world(hips.p.clone());seat={x:hips.p.x,z:hips.p.z,wx:w.x,wz:w.z};}s.planted=true;}};
}
