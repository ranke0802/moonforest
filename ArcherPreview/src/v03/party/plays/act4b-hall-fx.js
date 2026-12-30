// What moves in the hall (act4b-hall.js, c2-table): his hand on the arm of the throne, the air he tears with one finger, the shadow that is drawn out of it and becomes a small clear ball, the ball on its way down
// the stairs into her hands, and the two faint lights where his eyes are. Four meshes, one draw each and only while they are seen; places and strengths are worked out here, the rest in the shaders.
//
// act(name): look (he looks at her), draw (the finger, the tear), shade (what comes out of it), flick (the ball goes), hold (it lies in her hands), violet (the gold goes dark from the rim). Each brings to its end what the one
// before it had begun: a reader who is quick loses nothing.
import {Quaternion,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {STEPS,THRONE} from './act4b-hall-shape.js';
import {JOINTS} from './act4b-king-shape.js';
import {BENDS,FORE,HAND_CORNERS,handCorners,handFaces} from './act4b-hand-shape.js';
import {FIGURE_FS,GLOW_FS,GLOW_VS,ORB_FS,PLAIN_VS,RENT_FS,RENT_VS} from './act4b-hall-glsl.js';

const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v),span=(t,a,b)=>ease((t-a)/(b-a)),lerp=(a,b,k)=>a+(b-a)*k,S=THRONE.size;
// His own frame → the hall's.
const his=([x,y,z])=>[-x*S,THRONE.y+y*S,THRONE.z-z*S];
const ELBOW=Object.freeze(his([JOINTS.elbow[0],JOINTS.elbow[1]+.012,JOINTS.elbow[2]])),ASIDE=Math.atan2(JOINTS.elbow[0]-JOINTS.wrist[0],FORE);export const EYES=Object.freeze([his([.0534+.031,1.2155,.092]),his([.0534-.031,1.2155,.092])].map(Object.freeze));
// The tear: from its upper end to its lower one; where what comes out of it gathers. r: the ball. FALL: seconds it is on the stairs; REST: where it stops, before her knees.
export const RENT=Object.freeze({top:Object.freeze([ELBOW[0]+.25,ELBOW[1]+1.02,ELBOW[2]-.44]),low:Object.freeze([ELBOW[0]+.22,ELBOW[1]-.06,ELBOW[2]-.96]),to:Object.freeze([ELBOW[0]+.20,ELBOW[1]+.46,ELBOW[2]-1.04])});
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

export function createHallFx({mesh,paint,home,sound=()=>{}}){
 // ---- the hand ----
 const P=new Float32Array(HAND_CORNERS*3),N=new Float32Array(P.length),faces=handFaces(),tip=[0,0,0],bends=[...BENDS.rest],C=new Float32Array(HAND_CORNERS*4);handCorners(P,bends,tip);for(let i=0;i<HAND_CORNERS;i++)C.set([.022,.018,.032,.9],i*4);
 const hand=mesh('hand',{positions:P,normals:N,colors:C,indices:faces},paint('hand',PLAIN_VS,FIGURE_FS),{updatable:true});hand.position.set(...ELBOW);hand.scaling.setAll(S);hand.rotationQuaternion=new Quaternion();
 let wrist=0,was=0;function shape(){handCorners(P,bends,tip,wrist);was=wrist;N.fill(0);for(let i=0;i<faces.length;i+=3){const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;N[a]+=x;N[a+1]+=y;N[a+2]+=z;N[b]+=x;N[b+1]+=y;N[b+2]+=z;N[c]+=x;N[c+1]+=y;N[c+2]+=z;}
  hand.updateVerticesData(VertexBuffer.PositionKind,P);hand.updateVerticesData(VertexBuffer.NormalKind,N);}
 shape();
 // ---- the tear, and what is drawn out of it: two bands of one mesh (z: which) ----
 const strip=[],stripI=[];for(let kind=0;kind<2;kind++){const base=strip.length/3,n=48;for(let i=0;i<=n;i++)for(const v of [-1,-.5,0,.5,1])strip.push(i/n,v,kind);for(let i=0;i<n;i++)for(let k=0;k<4;k++){const q=base+i*5+k;stripI.push(q,q+1,q+5,q+1,q+6,q+5);}}
 const rent=mesh('rent',{positions:strip,indices:stripI},paint('rent',RENT_VS,RENT_FS,['top','low','to','rent','shade'],{blend:Constants.ALPHA_PREMULTIPLIED}));rent.setEnabled(false);
 const top=new Vector3(...RENT.top),low=new Vector3(...RENT.low),to=new Vector3(...RENT.to),slit=new Vector4(0,0,0,0),wisp=new Vector4(0,0,0,0);
 // ---- the ball ----
 const ball=mesh('orb',{positions:SPHERE.P,normals:SPHERE.P,indices:SPHERE.I},paint('orb',PLAIN_VS,ORB_FS,['orb'],{blend:Constants.ALPHA_PREMULTIPLIED}));ball.setEnabled(false);const state=new Vector4(0,0,0,0);
 // ---- soft lights: his eyes, the ball's own; each a card turned to the lens ----
 const LIGHTS=4,G=[],GI=[],spots=new Array(LIGHTS*4).fill(0),tints=new Array(LIGHTS*4).fill(0);for(let i=0;i<LIGHTS;i++){for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]])G.push(u,v,i);GI.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
 const glow=mesh('glow',{positions:G,indices:GI},paint('glow',GLOW_VS,GLOW_FS,['spots','tints'],{blend:Constants.ALPHA_ADD}));
 const light=(i,x,y,z,r,a,b,c,k)=>{spots[i*4]=x;spots[i*4+1]=y;spots[i*4+2]=z;spots[i*4+3]=r;tints[i*4]=a;tints[i*4+1]=b;tints[i*4+2]=c;tints[i*4+3]=k;};

 let torn=false,gathered=false,gaze=0,wantGaze=0,name='rest',t=0,pitch=0,rolling=-1,held=null,stain=-1,hits=0,clock=0;const at=[0,0,0],bent=[...BENDS.rest],from=[...BENDS.rest],go=new Vector3();
 const bend=(to_,k)=>{for(let i=0;i<15;i++)bends[i]=lerp(from[i],to_[i],k);};
 const enter=next=>{name=next;t=0;for(let i=0;i<15;i++)from[i]=bends[i];};
 return {
  hand,ball,
  act(what){
   if(what==='look')wantGaze=1;else if(what==='away')wantGaze=0;
   else if(what==='draw'){enter('draw');rolling=-1;held=null;stain=-1;state.set(0,0,0,0);}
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
   // the hand: up with the finger, then slowly down; open while it comes; the finger behind the thumb, and let go
   const near=k=>1-Math.exp(-dt*k);
   if(name==='rest'){bend(BENDS.rest,ease(t/1.1));pitch=lerp(pitch,.02,near(2.6));wrist=lerp(wrist,-.10+.02*Math.sin(clock*.8),near(3));}
   else if(name==='draw'){const up=span(t,0,1.15),down=span(t,1.35,4.0);bend(BENDS.draw,span(t,0,.9));pitch=lerp(.02,1.10,up)-.86*down;wrist=lerp(-.10,.06,up)-.22*down;}
   else if(name==='shade'){bend(BENDS.flick,span(t,.2,1.5)*.6);pitch=lerp(pitch,.52,near(1.6));wrist=lerp(wrist,-.20,near(2));}
   else if(name==='flick'){const off=span(t,.50,.60);if(off<=0)bend(BENDS.cock,span(t,0,.42));else for(let i=0;i<15;i++)bends[i]=lerp(BENDS.cock[i],BENDS.flick[i],off);pitch=lerp(pitch,.46,near(6));wrist=lerp(wrist,-.16+.14*off,near(9));if(t>=.52&&rolling<0){rolling=0;hits=0;}if(t>2.6)enter('rest');}
   let moved=Math.abs(wrist-was)>.0015;for(let i=0;i<15;i++)if(Math.abs(bends[i]-bent[i])>.0008){moved=true;bent[i]=bends[i];}if(moved)shape();
   Quaternion.RotationYawPitchRollToRef(Math.PI-ASIDE-.42*Math.max(0,pitch),-pitch,0,hand.rotationQuaternion);/* raised, it is also a little farther out from his shoulder */
   // the tear: as long as the finger has come down; it opens, and heals when the shadow is out
   const drawn=name==='draw'?span(t,1.35,4.0):name==='shade'?1:0,wide=name==='draw'?.030+.022*drawn:name==='shade'?lerp(.052,.135,span(t,0,.9))*(1-span(t,3.2,4.6)):0;
   if(name!=='draw')torn=false;else if(!torn&&drawn>.01){torn=true;sound('tear');}
   if(name!=='shade')gathered=false;else if(!gathered&&t>1.6){gathered=true;sound('orb');}
   slit.set(drawn,wide,clock,name==='shade'?1-span(t,3.3,4.6):span(drawn,0,.05));
   const head=name==='shade'?span(t,.45,1.9):0,tail=name==='shade'?span(t,1.35,2.9):0;wisp.set(tail,head,name==='shade'?span(t,.4,.9)*(1-span(t,2.6,3.0)):0,clock);
   rent.setEnabled(drawn>0&&slit.w>.004);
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
   const blink=.86+.14*Math.sin(clock*.9),s=gaze*blink;for(let i=0;i<2;i++)light(i,home.x+EYES[i][0],home.y+EYES[i][1],home.z+EYES[i][2]-.02,.055,1,.86,.62,s*.85);
   const v=Math.max(0,stain),b=born*(rolling>=0||name==='shade'?1:0);light(2,go.x,go.y,go.z,ORB.r*size*(held?4.6:6.2),lerp(1,.42,v),lerp(.72,.20,v),lerp(.32,.62,v),b*gold*(held?.24:.62)*(.92+.08*Math.sin(clock*2.1)));light(3,go.x,go.y,go.z,ORB.r*size*15,lerp(1,.34,v),lerp(.62,.16,v),lerp(.24,.52,v),b*gold*(held?.11:.10));
  },
  // The materials' own numbers, once a frame.
  bind(warm){
   const m=rent.material;m.setVector3('top',top);m.setVector3('low',low);m.setVector3('to',to);m.setVector4('rent',slit);m.setVector4('shade',wisp);ball.material.setVector4('orb',state);glow.material.setArray4('spots',spots);glow.material.setArray4('tints',tints);
   warm.set(go.x,go.y,go.z,rolling>=0&&!held?.55*state.y*(1-.8*Math.max(0,stain)):0);
  },
  inspect:()=>({name,t,rolling,gaze,born:state.x,stain}),
 };
}
void Vector3;
