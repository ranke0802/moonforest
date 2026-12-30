// What is about to happen, seen a moment before it does (0.4, user 2026-12-23: "사전 공격 방향을 붉은색으로 표기해주는게 나을 거 같음. 미래시 같이
// 잔상을. 공격하는 라인을 미리"; "경로를 보여주는거라 실제 잔상보다 좀 더 크게"). The soot, the furrows and the marks on the foe went for it.
//
//  - a cut, a bite, a smash: a red stroke in the air along the way the weapon, the claws or the jaw will go (foresight-path.js:
//    read from the attack's own clip), nearly twice as broad as the real trail and a little longer. It is drawn from its
//    beginning to its point, waits, brightens as the blow comes, and the real blow wipes it away as it passes.
//  - a charge: the beast's own red shape runs the way first and stands where it will strike; a stroke along the ground under it.
//    When the real body enters the shape, the blow lands. Without a graphics chip and on a phone: the stroke alone.
//  - an arrow, a spell: the line it will fly.
//  - anyone but wolves, goblins and the hobgoblin (`foreseen`): a red stroke on the ground across the reach, from the side it comes.
// One red, from dried blood to bright: it always means "it comes from here". What no guard stops is told by more strokes, not by
// another colour. Where the blow hurts and when is attack-telegraph-fx.js as before; nothing here decides anything.
//
// Cost: one mesh of STRIPS ribbons, one draw call while a blow is coming, none otherwise; one more for the shapes of charging beasts.
// Pools made once, no allocation per frame. Scene-scoped (boot.js): prepared behind the cover, reset() on map leave.
import {writeVertices} from '../vertex-write.js';
import {BoundingInfo,Mesh,Vector3,VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {hitMarkMaterial} from './hit-marks.js';
import {GROUND_WARNING_GLSL,RED} from './ground-warning.js';
import {tellState} from './attack-tells.js';
import {SHAPE_CIRCLE,SHAPE_RECT,syncFoeTelegraphZone} from './attack-telegraph-fx.js';
import {classifyGpuTier,readRendererInfo} from '../renderer-diagnostics.js';
import {PATH,attackPath,leapNow,leapOf,pathNow,readAhead} from './foresight-path.js';
import {createForesightShapes} from './foresight-shape.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// trail: metres of the real trail (attack-cue-fx.js WIDTH) for a foe of 1.6 m; wider: how much broader the picture is. seconds: drawn, wiped, faded.
export const FORESIGHT=Object.freeze({slots:8,strips:32,trail:.34,wider:2.05,heavier:1.12,draw:.26,wipe:.13,fade:.12,bright:.24,lane:.56,flight:.26,shape:1.13});
// Painted without a graphics chip, or by the weakest: the strokes alone, no red body.
// So is a phone or a tablet: a body drawn once more is what it can spare least in a fight.
const touched=()=>{try{return globalThis.matchMedia?.('(pointer:coarse)')?.matches===true;}catch{return false;}};
export const plainSight=(engine,touch=touched())=>touch||/^(software|integrated-low)$/.test(classifyGpuTier(readRendererInfo(engine),engine?.getCaps?.()));
// Whose blows are seen beforehand, until the user has said yes to the look: wolves, goblins, the hobgoblin. Every other foe says where
// and from which side with a red stroke on the ground, no more.
const SEEN=/^(wolf|gray-wolf|stylized-wolf|wolf-3|goblin|hobgoblin)/;
export const foreseen=foe=>SEEN.test(foe?.regularWolfId??foe?.kind??'');
export {RED};
// What lies on the ground is not a stroke but the place the blow hurts, from under the foe's own body, filled as the blow comes (ground-warning.js):
// a lane (strokes = GROUND; look: half its width in metres, wiped to, its length, how far it is filled) or a fan or disc (strokes = FAN + how far it is
// filled, + 1 more as it flashes; look: metres aside and ahead of the foe, its reach, half its angle). BANDS: rings of a fan, so that it follows the ground.
export const GROUND=8,FAN=16;
const BANDS=3;
const N=PATH.points,VERTS=FORESIGHT.strips*N*2,LIFT=.06;

const vertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 cue;
 attribute vec4 look;
 uniform mat4 viewProjection;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 void main(){vCue=cue;vLook=look;vPoint=position;gl_Position=viewProjection*vec4(position,1.);}`;
// cue: along 0..1, across -1..1 (1: the outer side of a cut), strength, strokes (0: a straight line, 1: a cut, 2: a cut no guard
// stops: a second edge outside the first; GROUND and FAN: above). look: drawn to, wiped to, near 0..1, seed.
const fragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 uniform float uTime;
 varying vec4 vCue;
 varying vec4 vLook;
 varying vec3 vPoint;
 ${CAVE_FOG_GLSL}
 ${GROUND_WARNING_GLSL}
 void main(){
  float u=vCue.x,v=vCue.y,strokes=vCue.w,cutting=step(.5,strokes);
  if(vCue.z<=.004||(strokes<4.&&u>vLook.x))discard;
  // On the ground: the place itself.
  if(strokes>4.){
   if(caveFogHidesInk(vPoint))discard;
   float hem,ahead,filled,flash=0.;
   if(strokes>15.){
    float told=strokes-16.,d=length(vLook.xy),rest=vLook.w-abs(atan(vLook.x,vLook.y));
    filled=min(1.,told);flash=max(0.,told-1.);hem=vLook.z-d;ahead=d-filled*vLook.z;if(vLook.w<3.1)hem=min(hem,rest<1.57?d*sin(rest):d);
   }else{
    if(u<vLook.y)discard;
    filled=vLook.w;hem=min(vLook.x*(1.-abs(v)),vLook.z*min(u,1.-u));ahead=(u-filled)*vLook.z;
   }
   if(hem<-.02)discard;
   gl_FragColor=groundWarning(hem,ahead,filled,flash)*vCue.z;return;
  }
  // Thin where it begins, broad toward its end, a point at the end: the way it goes is in its shape.
  float full=u<.78?.06+.94*pow(u*1.282,.80):sqrt(max(0.,(1.-u)*4.546)),d=v/max(.01,full);
  if(abs(d)>1.||caveFogHidesInk(vPoint))discard;
  vec4 hair=texture2D(uAtlas,vec2(u*.38+vLook.w,v*.42+.55)),fine=texture2D(uAtlas,vec2(u*.17-vLook.w,v*.95+.31));
  float strand=hair.r*.62+fine.r*.50;
  // What the real blow has passed goes strand by strand.
  if(u<vLook.y+(strand-.5)*.12)discard;
  // A cut is sharp on its outer side and comes apart in strands toward the inner one, a line is sharp in its middle.
  float depth=mix(1.-abs(d),(d+1.)*.5,cutting),away=1.-depth,second=step(1.5,strokes);
  float blade=mix(smoothstep(.05,.42,depth),smoothstep(.02,.80,depth),cutting),torn=smoothstep(away*.78-.10,away*.78+.16,strand)*blade;
  float edge=mix(smoothstep(.62,.80,depth),smoothstep(.86-.10*u,.94,depth),cutting);
  // The second edge of a blow that no guard stops: a dark gap, then another bright line outside.
  float gap=second*smoothstep(.80,.83,depth)*(1.-smoothstep(.88,.91,depth));
  float near=vLook.z,whole=step(.999,vLook.x),front=clamp(1.-(vLook.x-u)*10.,0.,1.)*(1.-whole);
  // The weapon seen at a few moments of its way, one after another, over and over: it goes there.
  float beat=u*5.-uTime*6.5,ghost=smoothstep(.80,.97,fract(beat))*step(fract(beat),.985)*(.30+.70*u)*cutting,run=clamp(1.-abs(fract(u-uTime*1.7)-.5)*7.,0.,1.)*(1.-cutting);
  vec3 told=vec3(${RED.told.map(x=>x.toFixed(3)).join(',')}),bright=vec3(${RED.near.map(x=>x.toFixed(3)).join(',')}),deep=vec3(.300,.018,.034);
  float light=clamp(edge*.80+front+near*.45*depth+max(ghost,run)*.45,0.,1.);
  vec3 col=mix(mix(deep,told,smoothstep(.10,.75,depth*.7+strand*.45)),bright,light);col=mix(col,vec3(1.,.50,.42),edge*near*.45);
  float tail=smoothstep(0.,.42,u),a=clamp(torn*(.34+.26*depth+.16*near)+edge*.55+ghost*.20*blade+front*.3,0.,.94)*(.22+.78*tail)*(1.-gap*.85)*vCue.z;
  gl_FragColor=vec4(col*a,a);
 }`;

function geometry(){
 const data=new VertexData(),index=new Uint16Array(FORESIGHT.strips*(N-1)*6);let k=0;
 for(let s=0;s<FORESIGHT.strips;s++)for(let i=0;i<N-1;i++){const a=(s*N+i)*2,b=a+2;index[k++]=a;index[k++]=a+1;index[k++]=b;index[k++]=a+1;index[k++]=b+1;index[k++]=b;}
 data.positions=new Float32Array(VERTS*3);data.indices=index;return data;
}
const ease=k=>{k=Math.max(0,Math.min(1,k));return 1-(1-k)*(1-k);},smooth=k=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);};

export function createForesight({scene,encounters=()=>null,ground=()=>NaN,camera=()=>scene.activeCamera,now=()=>performance.now(),plain=plainSight(scene.getEngine())}={}){
 const mesh=new Mesh('v03-foresight',scene);geometry().applyToMesh(mesh,true);
 const positions=new Float32Array(VERTS*3),cues=new Float32Array(VERTS*4),looks=new Float32Array(VERTS*4);
 for(let v=0;v<VERTS;v++){cues[v*4]=((v>>1)%N)/(N-1);cues[v*4+1]=v&1?1:-1;}
 mesh.setVerticesData('position',positions,true,3);mesh.setVerticesData('cue',cues,true,4);mesh.setVerticesData('look',looks,true,4);
 const atlas=acquireVfxAtlas(scene);mesh.material=hitMarkMaterial(scene,'v03-foresight',vertex,fragment,['position','cue','look'],['uTime'],['uAtlas']);if(atlas)mesh.material.setTexture('uAtlas',atlas);mesh.material.setFloat('uTime',0);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.receiveShadows=false;mesh.doNotSyncBoundingInfo=true;mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e4,-1e4,-1e4),new Vector3(1e4,1e4,1e4)));mesh.subMeshes[0].setBoundingInfo(mesh.getBoundingInfo());mesh.setEnabled(false);
 const shapes=plain?null:createForesightShapes({scene});
 const slots=Array.from({length:FORESIGHT.slots},()=>({on:false,seen:false,foe:null,key:null,kind:0,path:null,leap:null,age:0,after:-1,heavy:false,seed:0,size:1,wipe:0,near:0,strength:1,x:0,y:0,z:0,yaw:0,length:0,start:0,tx:0,ty:0,tz:0,arrive:0,shape:null,gone:0,room:1e9,radius:0,wide:0,draw:FORESIGHT.draw,struck:false,wipeFrom:0,drawn:0,run:0,fixed:false,flat:false,side:null,sx:0,sy:0,sz:0,told:false,whole:0,fill:0,zone:0,zx:0,zy:0,zz:0,zyaw:0,reach:1,angle:1,wideOf:1,from:0,far:1,own:new Float32Array(N*3),pts:new Float32Array(BANDS*N*2*5),at:new Float64Array(7).fill(NaN)}));
 const line=new Float32Array(N*3),eye=new Vector3(),along=new Vector3(),side=new Vector3(),look=new Vector3();
 let ready=false,disposed=false,live=0,used=0,serial=.23,last=now()/1000;
 const preparation=Promise.all([prepareModelShaders({meshes:[mesh]},{includeInstanceVariants:false,keepPrograms:false}),shapes?.preparation]).then(()=>{ready=!disposed;}).catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] foresight preparation',error);});
 const release=slot=>{slot.on=false;slot.foe=null;slot.path=null;slot.leap=null;slot.shape=null;slot.key=null;};
 // The points in `line` as one ribbon. flat: lying on the ground; else turned to the eye. half: half its width in metres.
 // cx, cy, cz: the body it goes round: the outer side of a cut is the one away from it.
 function strip(half,flat,strength,strokes,drawn,wiped,near,seed,cx=0,cy=0,cz=0){
  if(used>=FORESIGHT.strips)return;const base=used++*N;let turned=0;
  for(let pass=strokes>0?0:1;pass<2;pass++)for(let i=0;i<N;i++){
   const a=Math.max(0,i-1)*3,b=Math.min(N-1,i+1)*3,o=i*3;along.set(line[b]-line[a],line[b+1]-line[a+1],line[b+2]-line[a+2]);
   if(flat)look.set(0,1,0);else look.set(eye.x-line[o],eye.y-line[o+1],eye.z-line[o+2]);
   Vector3.CrossToRef(along,look,side);const l=side.length();if(l>1e-6)side.scaleInPlace(half/l);else side.set(0,half,0);
   if(!pass){turned+=side.x*(line[o]-cx)+side.y*(line[o+1]-cy)+side.z*(line[o+2]-cz);continue;}
   // Never a red curtain before the eye (first person).
   const clear=flat?1:smooth((look.length()-.55)/.9);if(turned<0)side.scaleInPlace(-1);
   for(let e=0;e<2;e++){
    // A cut lies mostly outside the way of the weapon's point: it must not fold up in the middle of a tight turn.
    const v=(base+i)*2+e,g=strokes>0?(e?1.15:-.85):e?1:-1,p=v*3,c=v*4;positions[p]=line[o]+side.x*g;positions[p+1]=line[o+1]+side.y*g;positions[p+2]=line[o+2]+side.z*g;
    if(flat){const h=ground(positions[p],positions[p+2]);if(Number.isFinite(h))positions[p+1]=h+LIFT;}
    cues[c+2]=strength*clear;cues[c+3]=strokes+(flat?GROUND:0);looks[c]=drawn;looks[c+1]=wiped;looks[c+2]=near;looks[c+3]=seed;
   }
  }
 }
 // Where a place lies is worked out once: the same place in the next frame takes the points it already has (the ground under
 // 84 points of eight blows, asked for 60 times a second, was most of what this file left to be collected).
 function laid(slot,a,b,c,d,e,f,g){
  const m=slot.at;if(m[0]===a&&m[1]===b&&m[2]===c&&m[3]===d&&m[4]===e&&m[5]===f&&m[6]===g)return true;
  m[0]=a;m[1]=b;m[2]=c;m[3]=d;m[4]=e;m[5]=f;m[6]=g;return false;
 }
 // The meadow of the new look (look/ground-clear.js) keeps its blades low where a blow is told on the ground.
 const low=(x,z,r)=>{scene.metadata?.lookClear?.(x,z,r,.25);};
 // The place in front of (or all round) a foe: rings of N points, a little over its border, which the picture itself draws.
 function fan(slot,flash){
  const half=slot.zone===SHAPE_CIRCLE?Math.PI:Math.min(Math.PI,Math.max(.2,slot.angle)),R=slot.reach,wide=half>=Math.PI?Math.PI:Math.min(Math.PI,half+.12),code=FAN+Math.min(.999,slot.fill)+(flash>0?.001+flash*.99:0),pts=slot.pts;low(slot.zx,slot.zz,R*1.03);
  if(!laid(slot,1,slot.zx,slot.zz,slot.zyaw,R,half,slot.zy)){
   const sin=Math.sin(slot.zyaw),cos=Math.cos(slot.zyaw);
   for(let band=0,q=0;band<BANDS;band++)for(let i=0;i<N;i++)for(let e=0;e<2;e++,q+=5){
    const a=(i/(N-1)*2-1)*wide,d=(band+e)/BANDS*R*(band+e===BANDS?1.03:1),x=Math.sin(a)*d,z=Math.cos(a)*d,wx=slot.zx+x*cos+z*sin,wz=slot.zz+z*cos-x*sin,h=ground(wx,wz);
    pts[q]=wx;pts[q+1]=(Number.isFinite(h)?h:slot.zy)+LIFT;pts[q+2]=wz;pts[q+3]=x;pts[q+4]=z;
   }
  }
  for(let band=0,q=0;band<BANDS&&used<FORESIGHT.strips;band++){
   const base=used++*N;
   for(let i=0;i<N*2;i++,q+=5){
    const v=base*2+i,p=v*3,c=v*4;positions[p]=pts[q];positions[p+1]=pts[q+1];positions[p+2]=pts[q+2];
    cues[c+2]=slot.strength;cues[c+3]=code;looks[c]=pts[q+3];looks[c+1]=pts[q+4];looks[c+2]=R;looks[c+3]=half;
   }
  }
 }
 // A lane of the ground from `from` to `to` metres ahead of where the blow starts.
 function lane(slot,x,y,z,yaw,from,to,half,wiped){
  if(used>=FORESIGHT.strips)return;const pts=slot.pts,base=used++*N,span=(to-from),n=Math.min(4,Math.max(1,Math.ceil(span/Math.max(1.4,half*2))));
  for(let i=0;i<n;i++){const d=from+span*(i+.5)/n;low(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,Math.max(half,span/n*.55));}
  if(!laid(slot,2,x,z,yaw,from,to,half)){
   const sin=Math.sin(yaw),cos=Math.cos(yaw);
   for(let i=0,q=0;i<N;i++)for(let e=0;e<2;e++,q+=5){const d=from+(to-from)*i/(N-1),w=e?half:-half,wx=x+sin*d+cos*w,wz=z+cos*d-sin*w,h=ground(wx,wz);pts[q]=wx;pts[q+1]=(Number.isFinite(h)?h:y)+LIFT;pts[q+2]=wz;}
  }
  for(let i=0,q=0;i<N*2;i++,q+=5){
   const v=base*2+i,p=v*3,c=v*4;positions[p]=pts[q];positions[p+1]=pts[q+1];positions[p+2]=pts[q+2];
   cues[c+2]=slot.strength;cues[c+3]=GROUND;looks[c]=half;looks[c+1]=wiped;looks[c+2]=to-from;looks[c+3]=slot.fill;
  }
 }
 // A wolf's body turns with its clip; its path is laid along the way it set out.
 function place(slot,foe){const p=foe.actor.position;slot.x=p.x;slot.y=p.y;slot.z=p.z;slot.yaw=foe.v02ContactParts&&foe.brain?.action&&Number.isFinite(foe.motionYaw)?foe.motionYaw:foe.actor.rotation?.y??0;}
 // What the foe is about to do, once per attack. kind 1: a way in the air, 2: a charge, 3: a flight.
 function begin(slot,foe,zone,key){
  slot.on=true;slot.foe=foe;slot.key=key;slot.age=0;slot.after=-1;slot.wipe=0;slot.near=0;slot.whole=0;slot.fill=0;slot.strength=1;slot.path=null;slot.shape=null;slot.leap=null;slot.side=null;slot.told=!!foe.storyTell;slot.flat=!foreseen(foe);slot.fixed=slot.struck=false;slot.seed=(serial=(serial+.381966)%1);
  const b=foe.brain,missile=foe.profile?.missile,charge=zone.shape===SHAPE_RECT&&(!!b.chargeWindup?.pending||!!b.boarPreparation||!!b.action?.momentumRam||!!foe.storyTell);
  slot.zone=zone.shape;slot.zx=zone.cx;slot.zy=zone.cy;slot.zz=zone.cz;slot.zyaw=zone.yaw;slot.reach=Math.max(.3,zone.radius);slot.angle=zone.halfAngle;slot.wideOf=zone.width;slot.from=Math.min(0,zone.startOffset);slot.far=zone.startOffset+zone.length;
  slot.draw=FORESIGHT.draw;slot.size=Math.max(.8,Math.min(1.75,(foe.attackBodyHeight??foe.model?.height??foe.height??1.6)/1.6));
  slot.heavy=zone.danger===1;
  if(missile){slot.kind=3;return;}
  if(charge){
   slot.kind=2;slot.shape=slot.flat?null:shapes?.of(foe)??null;
   // Its shape stands where the beast itself will be when it strikes: its head at whoever it charges, its body no nearer than
   // bodies come. The stroke on the ground goes as far as the blow does.
   slot.length=zone.length+zone.startOffset;const to=foe.player?.position,far=to?Math.hypot(to.x-zone.cx,to.z-zone.cz):slot.length-1.2;
   slot.arrive=Math.max(.5,Math.min(slot.length,far)-Math.max((foe.radius??.5)+PATH.body,slot.told?0:(b.ramReach??0)-.15));return;
  }
  // The leap that pins goes the same way: its body first, in red, where it will come down.
  slot.leap=slot.told?null:leapOf(foe);
  if(slot.leap){slot.kind=2;slot.shape=slot.flat?null:shapes?.of(foe)??null;slot.arrive=slot.leap.far;slot.length=slot.leap.far+(slot.shape?.reach??.9);return;}
  // A lesson's wolf is posed by the story and its bite is met straight on (attack-lines.js): so it is shown.
  slot.kind=1;slot.gone=0;slot.room=1e9;
  slot.path=slot.flat||slot.told||foe.storyHold?null:attackPath(foe);
  if(!slot.path){slot.radius=zone.radius;slot.wide=zone.shape===SHAPE_CIRCLE?2.6:Math.min(1.1,zone.halfAngle||.7);across(slot,foe);}
  // The second blow of a pair comes soon: its way is drawn quicker, whole before the weapon sets out.
  else if(foe.tellState?.remaining>0)slot.draw=Math.max(.09,Math.min(FORESIGHT.draw,(foe.tellState.remaining-(slot.path.contact-slot.path.when[0]))*.6));
  // A blow with a step in it stops at whoever it is meant for: the stroke stands before her, not behind.
  if(slot.path?.moved&&foe.aim){const p=foe.actor.position,m=slot.path.moved;slot.room=Math.min(m[m.length-1],Math.max(0,Math.hypot(foe.aim.x-p.x,foe.aim.z-p.z)-(foe.separationRadius??.4)-PATH.body));}
 }
 // No clip to read it from, or on the ground: across the reach from the side the blow is said to come from.
 function across(slot,foe){
  const line=slot.side=foe.attackLine?.line??'center',from=line.endsWith('left')?-1:1,high=line.startsWith('low')?.32:.62,body=slot.size*1.6,wide=slot.wide,far=Math.min(slot.flat?4:2.4,(slot.radius||1.6)*.72);
  for(let i=0;i<N;i++){const k=i/(N-1),a=line==='center'?0:from*wide*(1-2*k),r=line==='center'?.35+far*k:far;slot.own[i*3]=Math.sin(a)*r;slot.own[i*3+1]=body*(high+.10-.20*k);slot.own[i*3+2]=Math.cos(a)*r;}
 }
 function drawPath(slot,foe){
  if(slot.flat){drawPlace(slot);return;}
  // The side was settled only now: the stroke goes with the guard that is lit.
  if(!slot.path&&slot.after<0&&(foe.attackLine?.line??'center')!==slot.side)across(slot,foe);
  const path=slot.path,cos=Math.cos(slot.yaw),sin=Math.sin(slot.yaw),p=path?.points??slot.own,m=path?.moved,back=m?Math.max(0,m[m.length-1]-slot.room)+Math.min(slot.gone,slot.room):0;
  for(let i=0;i<N;i++){const x=p[i*3],z=p[i*3+2]-back;line[i*3]=slot.x+x*cos+z*sin;line[i*3+1]=slot.y+p[i*3+1];line[i*3+2]=slot.z+z*cos-x*sin;}
  const half=FORESIGHT.trail*FORESIGHT.wider*.5*Math.min(1.38,slot.size)*(slot.heavy?FORESIGHT.heavier:1);
  strip(half,false,slot.strength,slot.heavy?2:1,slot.drawn,slot.wipe,slot.near,slot.seed,slot.x,slot.y+.95*slot.size,slot.z);
  // And the place on the ground, for every foe and every blow alike (user 2026-12-28: "보스몬스터 포함 모든 몬스터 … 통일").
  drawPlace(slot);
 }
 // Where the blow hurts: the same place the hit test reads (attack-telegraph-fx.js), so that what is shown is what hurts.
 function drawPlace(slot){
  if(slot.zone===SHAPE_RECT)lane(slot,slot.zx,slot.zy,slot.zz,slot.zyaw,slot.from,slot.far,slot.wideOf*.5,0);
  else fan(slot,slot.after>=0&&slot.struck?1-slot.after/FORESIGHT.wipe:0);
 }
 function drawCharge(slot){
  const charge=slot.zone===SHAPE_RECT&&!slot.leap;lane(slot,slot.x,slot.y,slot.z,slot.yaw,charge?slot.from:0,slot.length,charge?slot.wideOf*.5:FORESIGHT.lane*Math.max(1,slot.size),slot.wipe);
  if(slot.shape)shapes.show(slot.shape,slot,slot.run,ground);
 }
 function drawFlight(slot,foe){
  const from=(foe.weaponTipNode&&!foe.weaponTipNode.isDisposed?.()?foe.weaponTipNode:foe.nodes?.['Hand.L']??foe.nodes?.['Hand.R'])?.getAbsolutePosition?.(),bolt=foe.flying&&foe.bolt?.position;
  const sx=slot.sx=slot.fixed?slot.sx:from?.x??slot.x,sy=slot.sy=slot.fixed?slot.sy:Math.max(slot.y+.7,from?.y??slot.y+1.2),sz=slot.sz=slot.fixed?slot.sz:from?.z??slot.z;if(foe.flying)slot.fixed=true;
  const dx=slot.tx-sx,dz=slot.tz-sz,far=Math.hypot(dx,dz)||1,arc=foe.profile?.missile==='arrow'?.10:.9;
  for(let i=0;i<N;i++){const k=i/(N-1)*1.05;line[i*3]=sx+dx*k;line[i*3+1]=sy+(slot.ty-sy)*k+Math.sin(Math.PI*Math.min(1,k))*arc*far*.12;line[i*3+2]=sz+dz*k;}
  if(bolt)slot.wipe=Math.max(slot.wipe,Math.min(1,Math.hypot(bolt.x-sx,bolt.z-sz)/(far*1.05)));
  strip(FORESIGHT.flight*.5,false,slot.strength,0,slot.drawn,slot.wipe,slot.near,slot.seed);
 }
 function reset(){for(const slot of slots)release(slot);live=0;shapes?.reset();if(!mesh.isDisposed())mesh.setEnabled(false);}
 return {
  scene,mesh,plain,preparation,get live(){return live;},get ready(){return ready;},
  update(){
   if(disposed||scene.isDisposed)return;const clock=now()/1000,dt=Math.max(0,Math.min(.1,clock-last));last=clock;
   for(const slot of slots)slot.seen=false;
   const list=encounters();
   if(list)for(let i=0;i<list.length;i++){
    const foe=list[i];if(foe?.ring?.isVisible)foe.ring.isVisible=false;
    const zone=syncFoeTelegraphZone(foe);if(!zone)continue;
    const key=zone.lockKey??zone.serial;let slot=null;
    for(const one of slots)if(one.on&&one.foe===foe&&one.key===key&&one.after<0){slot=one;break;}
    if(!slot){for(const one of slots)if(!one.on){slot=one;break;}if(!slot)continue;begin(slot,foe,zone,key);}
    slot.seen=true;const s=tellState(foe),remaining=s.windup&&s.remaining>=0?s.remaining:slot.kind===3?(1-zone.progress)*.8:0;
    slot.near=Math.max(slot.near,smooth(1-remaining/FORESIGHT.bright));
    // Filled from where it starts, evenly, and full as the blow comes.
    // On the first frame of an attack the foe's clock (attack-tells.js) may still be that of the last one: then it is not begun.
    if(s.windup&&s.remaining>=0){if(!slot.whole)slot.whole=Math.max(.05,s.remaining);slot.fill=Math.max(slot.fill,Math.min(1,1-s.remaining/slot.whole));}
    else if(slot.whole||slot.age>.12)slot.fill=1;
    if(slot.leap){place(slot,foe);const gone=leapNow(slot.leap,foe.brain.time??0);slot.x-=Math.sin(slot.yaw)*gone;slot.z-=Math.cos(slot.yaw)*gone;slot.wipe=Math.max(slot.wipe,Math.min(1,gone/slot.length));}
    else if(slot.kind===2){if(!slot.age){slot.x=zone.cx;slot.y=zone.cy;slot.z=zone.cz;slot.yaw=zone.yaw;}
     // It is on its way: the ground behind it is no longer to be feared.
     if(foe.brain.action?.momentumRam){const p=foe.actor.position;slot.wipe=Math.max(slot.wipe,Math.min(1,((p.x-slot.x)*Math.sin(slot.yaw)+(p.z-slot.z)*Math.cos(slot.yaw))/Math.max(.5,slot.length)));slot.near=1;}}
    else if(slot.kind===3){slot.tx=foe.aim?.x??zone.cx;slot.ty=(foe.aim?.y??zone.cy);slot.tz=foe.aim?.z??zone.cz;place(slot,foe);if(foe.profile.missile==='arrow'&&slot.ty<slot.y+.6)slot.ty=slot.y+1.05;}
    else{place(slot,foe);if(slot.path)slot.wipe=Math.max(slot.wipe,pathNow(foe,slot.path,slot));}
   }
   eye.copyFrom(camera()?.globalPosition??Vector3.ZeroReadOnly);used=0;live=0;shapes?.begin(clock,eye);
   for(const slot of slots){
    if(!slot.on)continue;slot.age+=dt;const foe=slot.foe,b=foe?.brain;
    if(!slot.seen&&slot.after<0){
     // Struck, or broken off: a blow that has landed takes the rest of the picture along; one that will not come lets it go.
     slot.after=0;slot.struck=!!foe?.active&&b?.hp>0&&!(b.stagger>0)&&slot.near>.5;slot.wipeFrom=slot.wipe;
    }
    if(slot.after>=0){
     slot.after+=dt;const span=slot.struck?FORESIGHT.wipe:FORESIGHT.fade,k=slot.after/span;if(k>=1){release(slot);continue;}
     if(slot.struck)slot.wipe=slot.wipeFrom+(1.05-slot.wipeFrom)*k;if(!slot.struck||slot.flat&&slot.kind===1)slot.strength=1-k;
    }
    slot.drawn=ease(slot.age/slot.draw);slot.run=slot.age/.35;
    if(slot.kind===1)drawPath(slot,foe);else if(slot.kind===2)drawCharge(slot);else drawFlight(slot,foe);
    live++;
   }
   shapes?.end(ready);
   // A quiet frame: the next foe's next attack is read and its red body made, so that none of it is left for the moment it begins.
   if(!live&&ready&&list)for(let i=0;i<list.length;i++)if(list[i]?.active&&foreseen(list[i])&&(readAhead(list[i])||shapes?.make(list[i])))break;
   if(!used||!ready){if(mesh.isEnabled(false))mesh.setEnabled(false);return;}
   // Ribbons without an owner this frame keep no strength.
   for(let v=used*N*2;v<VERTS;v++)cues[v*4+2]=0;
   mesh.subMeshes[0].indexCount=used*(N-1)*6;mesh.material.setFloat('uTime',clock%600);
   writeVertices(mesh,'position',positions);writeVertices(mesh,'cue',cues);writeVertices(mesh,'look',looks);
   if(!mesh.isEnabled(false))mesh.setEnabled(true);
  },
  reset,
  inspect:()=>({ready,live,plain,strips:used,shapes:shapes?.inspect()??null,slots:slots.filter(slot=>slot.on).map(slot=>({kind:slot.kind,drawn:slot.drawn,wipe:slot.wipe,near:slot.near,heavy:slot.heavy,flashing:slot.after>=0&&slot.struck===true,shape:!!slot.shape}))}),
  dispose(){if(disposed)return;disposed=true;reset();shapes?.dispose();mesh.material?.dispose();mesh.dispose();releaseVfxAtlas(scene);},
 };
}
