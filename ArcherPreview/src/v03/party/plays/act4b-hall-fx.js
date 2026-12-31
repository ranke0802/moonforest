// What moves in the hall (act4b-hall.js, c2-table): his right arm and the hourglass over his open hand, the line he draws with one finger and the air that breaks along it, the shadow that is drawn out of it and becomes a small clear ball, the ball on its way down
// the stairs into her hands, and the thin gleam of his eyes. One draw each and only while they are seen; places and strengths are worked out here, the rest in the shaders.
//
// act(name): look (he looks at her), draw (the finger, the line, the crack), shade (what comes out of it), flick (the ball goes), hold (it lies in her hands), violet (the gold goes dark from the rim). Each brings to its end what the one
// before it had begun: a reader who is quick loses nothing.
import {Quaternion,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {STEPS,THRONE} from './act4b-hall-shape.js';
import {ELBOW,EYES,GLASS,TIP,facesOf} from './act4b-lord-shape.js';
import {crackShape} from './act4b-crack-shape.js';
import {CRACK_FS,CRACK_VS,GLASS_FS,GLEAM_FS,GLEAM_VS,GLOW_FS,GLOW_VS,ORB_FS,PLAIN_VS,RENT_FS,RENT_VS} from './act4b-hall-glsl.js';

const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,a,b)=>ease((t-a)/(b-a)),lerp=(a,b,k)=>a+(b-a)*k,S=THRONE.size;
// His own frame → the hall's.
const his=([x,y,z])=>[-x*S,THRONE.y+y*S,THRONE.z-z*S];
// His right arm turns about the elbow, the hand with it (a model is not bent): how far it is raised (radians, about the way he looks), how far it comes forward, how far the forearm is twisted (palm up: 0). The first finger
// stands out from the others as the hand lies open: raised and turned over it points up, alone. OPEN: under the hourglass; UP: one finger; DOWN: the end of the line it draws; HOLD: at the ball; COCK and OFF: he flicks it.
export const ARM=Object.freeze({OPEN:Object.freeze([0,0,0]),UP:Object.freeze([.70,.22,-.60]),DOWN:Object.freeze([.19,.21,-.51]),HOLD:Object.freeze([.13,.18,-.44]),COCK:Object.freeze([.38,.04,-.42]),OFF:Object.freeze([.02,.30,-.38])});
const FORE=new Vector3(-.192,.060,.117).normalize(),TWIST=new Quaternion();
export const armTurn=(lift,ahead,twist,out=new Quaternion())=>{Quaternion.RotationYawPitchRollToRef(ahead,0,-lift,out);Quaternion.RotationAxisToRef(FORE,twist,TWIST);out.multiplyInPlace(TWIST);return out;};
const Q=new Quaternion(),P0=new Vector3(),P1=new Vector3();
/** Where his fingertip is in the hall for a turn of the arm; `more`, `toward`: that much beyond it (a part of the arm's length; metres of his, toward us). */
export function fingertip([lift,ahead,twist],[more,toward]=[0,0]){armTurn(lift,ahead,twist,Q);const k=1+more;P0.set(TIP[0]*k,TIP[1]*k,TIP[2]*k);P0.rotateByQuaternionToRef(Q,P1);return his([ELBOW[0]+P1.x,ELBOW[1]+P1.y,ELBOW[2]+P1.z+toward]);}
// What his finger draws, from where it is raised to where it stops; there the air comes apart (act4b-crack-shape.js), at once, back along the line and far beyond it. to: where what comes out of it gathers.
const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k)),WAY_OF=Object.freeze(Array.from({length:25},(_,i)=>fingertip(mix(ARM.UP,ARM.DOWN,i/24),[.012,-.012]))),TORN=crackShape(WAY_OF);
/** Seconds: when the finger is raised and begins to draw, when it stops and the air breaks, how long that takes. */
export const DRAW=Object.freeze({from:1.40,till:3.10,break:.40});
export const RENT=Object.freeze({way:WAY_OF,tip:WAY_OF.at(-1),mouth:TORN.mouth,to:Object.freeze(fingertip(mix(ARM.COCK,ARM.OFF,.62),[.075,.030]).map((v,i)=>i===1?v+.022:v))});
export const ORB=Object.freeze({r:.034,fall:3.5,rest:Object.freeze([.24,.034,.78])});
const SPHERE=(()=>{const P=[],I=[],n=16,m=22;for(let i=0;i<=n;i++)for(let k=0;k<=m;k++){const a=i/n*Math.PI,b=k/m*Math.PI*2;P.push(Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b));}for(let i=0;i<n;i++)for(let k=0;k<m;k++){const q=i*(m+1)+k;I.push(q,q+m+1,q+1,q+1,q+m+1,q+m+2);}return {P,I};})();
// The ball's way down: which moment it is where (metres ahead, above the floor). It leaves his finger, comes down on the edge of the deck and jumps from step to step, every second one at first, then each.
const WAY=(()=>{const rows=[[0,RENT.to[2],RENT.to[1]]],hits=[];let i=STEPS.length-1;hits.push(i);let hop=3;while(i>0){i=Math.max(0,i-hop);hits.push(i);hop=i>20?3:i>8?2:1;}
 let t=.34;rows.push([t,STEPS[hits[0]].z+.10,STEPS[hits[0]].y+ORB.r]);for(let k=1;k<hits.length;k++){t+=.118+.014*(hits[k-1]-hits[k]);const s=STEPS[hits[k]];rows.push([t,s.z+.09,s.y+ORB.r]);}
 rows.push([t+.20,STEPS[0].z-.42,ORB.r]);rows.push([t+.40,STEPS[0].z-.95,ORB.r]);const end=t+.40,k=ORB.fall-.95;return Object.freeze(rows.map(([a,z,y])=>Object.freeze([a/end*k,z,y])));})();
export const HITS=Object.freeze(WAY.slice(1,-1).map(row=>row[0]));
/** Where the ball is t seconds after his finger: [across, up, ahead]. */
export function rolls(t,out){
 const last=WAY.length-1;if(t>=WAY[last][0]){const k=1-(1-Math.min(1,(t-WAY[last][0])/.95))**2;out[0]=lerp(.16,ORB.rest[0],k);out[1]=ORB.r;out[2]=lerp(WAY[last][1],ORB.rest[2],k);return out;}
 let i=0;while(i<last-1&&t>=WAY[i+1][0])i++;const a=WAY[i],b=WAY[i+1],k=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))),hop=i?.055*(1-.5*i/last):.10;
 out[2]=lerp(a[1],b[1],k);out[1]=lerp(a[2],b[2],k*k*.55+k*.45)+hop*4*k*(1-k);out[0]=lerp(RENT.to[0],.16,ease(t/WAY[last][0]))+.10*Math.sin(t*3.1)*(1-t/WAY[last][0]);return out;
}

/** How far the finger has come down, 0..1, `t` seconds after it began to rise. */
export const drawing=t=>span(t,DRAW.from,DRAW.till);

export function createHallFx({mesh,paint,home,seat,lord,both,sound=()=>{}}){
 // ---- his right arm, about its elbow; the hourglass over his hand, its brass and its glass ----
 const arm=both('arm',lord.arm),brass=both('brass',lord.glass,facesOf(lord.glass,5,true)),bulb=mesh('glass',{positions:lord.glass.positions,normals:lord.glass.normals,colors:lord.glass.paint,indices:facesOf(lord.glass,5)},paint('glass',PLAIN_VS,GLASS_FS,[],{blend:Constants.ALPHA_PREMULTIPLIED}));bulb.parent=seat;bulb.alphaIndex=2;
 const turned=new Quaternion(),stands=new Quaternion(),spun=new Quaternion();for(const one of arm){one.position.set(...ELBOW);one.rotationQuaternion=new Quaternion();}for(const one of [...brass,bulb])one.rotationQuaternion=new Quaternion();
 // ---- the crack in the air; and what is drawn out of it, a band ----
 const crack=mesh('crack',TORN,paint('crack',CRACK_VS,CRACK_FS,['tear','burst'],{blend:Constants.ALPHA_PREMULTIPLIED}));crack.alphaIndex=4;crack.setEnabled(false);const tear=new Vector4(0,0,0,0),burst=new Vector4(0,0,0,0),glimA=new Vector4(0,0,0,0),glimB=new Vector4(0,0,0,0),A=TORN.mouth,B=RENT.tip;
 const strip=[],stripI=[];for(let i=0;i<=48;i++)for(const v of [-1,-.5,0,.5,1])strip.push(i/48,v,0);for(let i=0;i<48;i++)for(let k=0;k<4;k++){const q=i*5+k;stripI.push(q,q+1,q+5,q+1,q+6,q+5);}
 const rent=mesh('rent',{positions:strip,indices:stripI},paint('rent',RENT_VS,RENT_FS,['mouth','to','shade'],{blend:Constants.ALPHA_PREMULTIPLIED}));rent.alphaIndex=5;rent.setEnabled(false);
 const mouth=new Vector3(...RENT.mouth),to=new Vector3(...RENT.to),wisp=new Vector4(0,0,0,0);
 // ---- the ball ----
 const ball=mesh('orb',{positions:SPHERE.P,normals:SPHERE.P,indices:SPHERE.I},paint('orb',PLAIN_VS,ORB_FS,['orb'],{blend:Constants.ALPHA_PREMULTIPLIED}));ball.setEnabled(false);const state=new Vector4(0,0,0,0);
 // ---- his eyes: a thin gleam each ----
 const gleam=mesh('gleam',{positions:[-1,-1,0,1,-1,0,1,1,0,-1,1,0,-1,-1,1,1,-1,1,1,1,1,-1,1,1],indices:[0,1,2,0,2,3,4,5,6,4,6,7]},paint('gleam',GLEAM_VS,GLEAM_FS,['pair','slant'],{blend:Constants.ALPHA_ADD})),pair=new Array(8).fill(0),slant=new Vector4(.05,.30,0,0);gleam.alphaIndex=3;gleam.setEnabled(false);const LOOK=EYES.map(his);
 // ---- soft lights: the ball's own; each a card turned to the lens ----
 const LIGHTS=3,G=[],GI=[],spots=new Array(LIGHTS*4).fill(0),tints=new Array(LIGHTS*4).fill(0);for(let i=0;i<LIGHTS;i++){for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])G.push(u,v,i);GI.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
 const glow=mesh('glow',{positions:G,indices:GI},paint('glow',GLOW_VS,GLOW_FS,['spots','tints'],{blend:Constants.ALPHA_ADD}));
 const light=(i,x,y,z,r,a,b,c,k)=>{spots[i*4]=x;spots[i*4+1]=y;spots[i*4+2]=z;spots[i*4+3]=r;tints[i*4]=a;tints[i*4+1]=b;tints[i*4+2]=c;tints[i*4+3]=k;};

 let broken=-1,gathered=false,gaze=0,wantGaze=0,name='rest',t=0,rolling=-1,held=null,stain=-1,hits=0,clock=0,aside=0,drift=0;const at=[0,0,0],now=[0,0,0],from=[0,0,0],before=[0,0,0],speed=[0,0,0],kick=[0,0,0],go=new Vector3();
 const enter=next=>{name=next;t=0;for(let i=0;i<3;i++){from[i]=now[i];kick[i]=speed[i];}},move=(a,b,k)=>{for(let i=0;i<3;i++)now[i]=lerp(a[i],b[i],k);};
 return {
  arm:arm[0],ball,
  act(what){
   if(what==='look')wantGaze=1;else if(what==='away')wantGaze=0;
   else if(what==='draw'){enter('draw');broken=-1;rolling=-1;held=null;stain=-1;state.set(0,0,0,0);}
   else if(what==='shade'){enter('shade');rolling=-1;}
   else if(what==='flick'){enter('flick');rolling=-1;}
   else if(what==='hold'){if(name!=='rest')enter('rest');rolling=ORB.fall+9;stain=-1;}
   else if(what==='violet')stain=0;
  },
  /** Where the ball lies in her hands from now on (the world); null: on the floor. */
  carry(point){held=point;},
  get orb(){return ball.isEnabled(false)?go:null;},get rolling(){return rolling;},
  update(dt){
   clock+=dt;t+=dt;gaze+=(wantGaze-gaze)*(1-Math.exp(-dt*1.9));
   // his arm: up with the finger, a short stay, then slowly down; at the ball; a flick; open again under the hourglass
   if(name==='rest')move(from,ARM.OPEN,span(t,0,2.2));
   else if(name==='draw'){if(t<DRAW.from)move(from,ARM.UP,span(t,0,1.20));else move(ARM.UP,ARM.DOWN,drawing(t));}
   else if(name==='shade')move(from,ARM.HOLD,span(t,.6,2.4));
   else if(name==='flick'){if(t<.46)move(from,ARM.COCK,span(t,0,.42));else{const k=span(t,.46,.64);if(k<1)move(ARM.COCK,ARM.OFF,k);else move(ARM.OFF,ARM.HOLD,span(t,.74,2.0)*.6);}if(t>=.56&&rolling<0){rolling=0;hits=0;}if(t>2.8)enter('rest');}
   // whoever reads quickly calls the next move in the middle of one: the arm swings on for a moment, it does not stop dead
   {const k=t*Math.exp(-t/.11);for(let i=0;i<3;i++){now[i]+=kick[i]*k;speed[i]=dt>0?(now[i]-before[i])/dt:0;before[i]=now[i];}}
   const calm=.010*Math.sin(clock*.83);armTurn(now[0]+calm,now[1]+.006*Math.sin(clock*.59),now[2],turned);for(const one of arm)one.rotationQuaternion.copyFrom(turned);
   // the hourglass turns slowly, rises and sinks; it glides out of the way of the hand that is raised
   {const want=name==='rest'?0:1,w=name==='rest'?1.15:2.5,x=aside-want,c=drift+w*x,e=Math.exp(-w*dt);aside=want+(x+c*dt)*e;drift=(drift-w*c*dt)*e;}/* it starts and stops softly, the same at any pace of the pictures */
   const float_=.012*Math.sin(clock*.71);Quaternion.RotationYawPitchRollToRef(0,.12+.03*Math.sin(clock*.47),.21+.03*Math.sin(clock*.39),stands);Quaternion.RotationYawPitchRollToRef(clock*.22,0,0,spun);stands.multiplyInPlace(spun);
   for(const one of [...brass,bulb]){one.rotationQuaternion.copyFrom(stands);one.position.set(GLASS[0]-.36*aside,GLASS[1]+float_+.10*aside,GLASS[2]-.20*aside);}
   // the line he draws, a hair of light; where he stops the air breaks, and then it stands still. When the shadow is out of it, it closes.
   if(name==='draw'){if(broken<0&&t>=DRAW.till)broken=0;}else if(name==='shade'){if(broken<0)broken=0;}else if(broken>=0){broken=-1;}
   const drawn=name==='draw'?drawing(t):name==='shade'?1:0;if(broken>=0){if(broken===0)sound('tear');broken+=dt;}
   const run=broken<0?0:Math.min(1,broken/DRAW.break),shut=name==='shade'?span(t,3.3,4.5):0,wide=(1+.75*(name==='shade'?span(t,.2,1.2):0))*(1-shut);
   tear.set(run*(2-run),run>0?wide:0,drawn,name==='draw'||name==='shade'?1-span(broken,0,.22):0);burst.set(broken<0?0:1-Math.pow(1-Math.min(1,broken/.55),3),broken<0?0:1-span(broken,.75,2.6));crack.setEnabled(tear.w>.004||run>0&&wide>.004);
   // its light on him, most in the moment it breaks
   {const k=(run>0?(.62+.75*Math.exp(-Math.max(0,broken-DRAW.break)*3.2))*run*(1-shut):0)+.10*tear.w*(drawn>0?1:0);glimA.set(home.x+B[0],home.y+B[1],home.z+B[2],k);glimB.set(home.x+A[0],home.y+A[1]+.30,home.z+A[2],0);}
   if(name!=='shade')gathered=false;else if(!gathered&&t>1.6){gathered=true;sound('orb');}
   const head=name==='shade'?span(t,.45,1.9):0,tail=name==='shade'?span(t,1.35,2.9):0;wisp.set(tail,head,name==='shade'?span(t,.4,.9)*(1-span(t,2.6,3.0)):0,clock);rent.setEnabled(wisp.z>.004);
   // the ball
   const born=name==='shade'?span(t,1.7,3.0):name==='flick'||rolling>=0?1:0;
   if(rolling>=0)rolling+=dt;
   if(rolling>=0){rolls(rolling,at);while(hits<HITS.length&&rolling>=HITS[hits]&&rolling<ORB.fall){const k=hits/HITS.length;sound('gold_pickup',{volume:.05+.13*k,rate:2.1-.35*k+.12*(hits%3)});hits++;}/* glass on stone, nearer with every step */}else{at[0]=RENT.to[0];at[1]=RENT.to[1]+.012*Math.sin(clock*1.7);at[2]=RENT.to[2];}
   ball.setEnabled(born>.02);if(held)go.copyFrom(held);else go.set(home.x+at[0],home.y+at[1],home.z+at[2]);
   if(stain>=0)stain=Math.min(1,stain+dt/8.5);
   // x how much of it is there, y gold in it, z how far the violet has come from the rim, w turning
   const gold=name==='shade'?.10+.30*span(t,2.4,3.6):rolling>=0?.55+.45*span(rolling,0,ORB.fall+1.2):.4,size=name==='shade'?lerp(2.1,1.35,born):lerp(1.35,1,ease(rolling/1.2));
   state.set(born,gold,Math.max(0,stain),rolling>=0&&rolling<ORB.fall?rolling*7:0);ball.position.copyFrom(go).subtractInPlace(home);ball.scaling.setAll(ORB.r*size*(held?.98:1));
   // the lights
   {const s=gaze*(.90+.10*Math.sin(clock*.7));gleam.setEnabled(s>.01);LOOK.forEach(([x,y,z],i)=>{pair[i*4]=home.x+x;pair[i*4+1]=home.y+y;pair[i*4+2]=home.z+z;pair[i*4+3]=.0145*S;});slant.z=s*.85;}
   {const s=tear.w*(name==='draw'?span(t,DRAW.from-.25,DRAW.from):0),[x,y,z]=RENT.way[Math.round(drawn*(RENT.way.length-1))];light(2,home.x+x,home.y+y,home.z+z-.01,.030,.62,.40,1,s*.9);}
   const v=Math.max(0,stain),b=born*(rolling>=0||name==='shade'?1:0);light(0,go.x,go.y,go.z,ORB.r*size*(held?4.6:6.2),lerp(1,.42,v),lerp(.72,.20,v),lerp(.32,.62,v),b*gold*(held?.24:.62)*(.92+.08*Math.sin(clock*2.1)));light(1,go.x,go.y,go.z,ORB.r*size*15,lerp(1,.34,v),lerp(.62,.16,v),lerp(.24,.52,v),b*gold*(held?.11:.10));
  },
  // The materials' own numbers, once a frame.
  bind(warm){
   const m=rent.material;m.setVector3('mouth',mouth);m.setVector3('to',to);m.setVector4('shade',wisp);crack.material.setVector4('tear',tear);crack.material.setVector4('burst',burst);for(const one of arm){one.material.setVector4('glimA',glimA);one.material.setVector4('glimB',glimB);}ball.material.setVector4('orb',state);glow.material.setArray4('spots',spots);glow.material.setArray4('tints',tints);gleam.material.setArray4('pair',pair);gleam.material.setVector4('slant',slant);
   warm.set(go.x,go.y,go.z,rolling>=0&&!held?.55*state.y*(1-.8*Math.max(0,stain)):0);
  },
  inspect:()=>({name,t,rolling,gaze,born:state.x,stain,arm:[...now],drawn:tear.z,torn:tear.x,wide:tear.y,glim:glimA.w}),
 };
}
void Vector3;
