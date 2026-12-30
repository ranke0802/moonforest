// What drips from whoever is wet (0.4, 2026-12-30; the author: "let the rainwater also fall LIGHTLY from the ends of the hair and from the upper body, running along the cloth"): small clear drops from the tips of locks and the end
// of a plait, the hood's rim, the cape's hem, elbows, sleeve ends, finger tips and the hem of a skirt. The places are the lowest of his own net (wet-body.js `ends`), picked once a model; where a run of water comes to its end a drop
// lets go. A few at a time, more when it rains hard and when he turns or stops short (hair and cape shake some off), fewer and fewer for twenty seconds after. None before a face: those places are not taken.
// They fall freely, with the pace he had, and leave a tiny ring on water, a dark dot on a way or on stone, nothing on grass. Who comes out of the water leaves wet footprints there for a while, each paler than the last. ONE draw
// for all of it and for everybody, none while nobody drips.
// In winter the same one draw has the breath before their mouths (a small soft cloud with every breath, stronger and quicker after a run; none in a talk, where it would stand before the face, and none right before the eye) and the
// lumps of snow that fly off who turns or stops short.
//
// A drop is twelve numbers written once, when it lets go; where it is now is worked out in the shader. No particle is kept, moved or freed.
// Somebody without a net to read (none has been met so far) drips from his joints as before.
// Lifetime: with one visit of a map (figures-index.js).
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {wetAt} from './wet.js';
import {figureAt,figures,whenRunEnds} from './wet-figures.js';

export const DROPS=36,FALL=9.8,RING=.24,DOT=3.2,FEET=20,PRINT=13,PUFFS=10,PUFF=1.9;   // how many drops, how fast they fall; seconds a ring, a dark dot, a wet footprint is to be seen; how many of those; how many clouds of breath, how long one lasts
const NEAR=12,HERO=12,OTHER=4;   // metres from the eye; how many are in the air at the most, of him the camera follows and of anybody else
// From which joints, how far below them (metres on somebody of 1.7), and how readily.
const PLACES=[[/cloth_(sk|ts)\d+B$/,.185,1.5],[/cloth_cape|cape.*(end|tip|_[3-9])$/i,.20,1],[/cloth_braid|braid.*(end|[3-9])$|hair.*(end|[3-9])$/i,.22,1.2],[/cloth_scarf2|cloth_bag/,.2,.6],[/Hand(Middle|Index)[34]$/,.012,.8],[/(chest|pelvis|^spine)$/i,.24,1.3],[/^(jaw|head)$/i,.10,.7],[/tail_?3$/i,.05,.8]];
const PERSON=[[/(^|:)(Left|Right)Hand$/,.11,1],[/(^|:)Hips$/,.18,1]];
const {min,max,sqrt,sin,floor}=Math,hash=n=>{const v=sin(n*127.1+11.7)*43758.5453;return v-floor(v);};

const bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;precision highp int;
attribute vec3 position;
uniform mat4 viewProjection;uniform vec4 drops[${DROPS}];uniform vec4 falls[${DROPS}];uniform vec4 speeds[${DROPS}];uniform vec4 feet[${FEET}];uniform vec4 turns[${FEET}];uniform vec4 puffs[${PUFFS}];uniform vec4 goes[${PUFFS}];uniform vec4 clock;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 if(position.z>800.){// breath: where and when it left him; which way and how fast, how much of it
  int i=int(position.z-800.5);vec4 a=puffs[i],b=goes[i];float t=clock.x-a.w,k=t/${PUFF.toFixed(1)};gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);if(b.w<=0.||t<0.||k>1.)return;
  // it stands still soon, spreads and rises
  vec3 p=a.xyz+b.xyz*(1.-exp(-2.8*t))/2.8+vec3(0.,.045*t*t,0.),to=normalize(lkEye.xyz-p),side=normalize(cross(vec3(0.,1.,0.),to)+vec3(1e-5)),up=cross(to,side);p+=(side*position.x+up*position.y*.86)*(.016+.088*sqrt(t));
  vQ=vec4(position.xy,b.w*smoothstep(0.,.10,k)*(1.-smoothstep(.22,1.,k)),4.+fract(a.w*.37)+.6*k);vDay=lkSun.rgb*(.22+.66*lkSunOnGround(p,1.))+lkSky(vec3(0.,1.,0.))*.92;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);return;
 }
 if(position.z>500.){// a footprint: where and when; which way it points, how wet it is, which foot
  int i=int(position.z-500.5);vec4 a=feet[i],b=turns[i];float t=(clock.x-a.w)/${PRINT.toFixed(1)};gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);if(b.z<=0.||t<0.||t>1.)return;
  vec2 q=position.xy*vec2(.052,.135);vec3 p=a.xyz+vec3(b.y*q.x+b.x*q.y,.008,-b.x*q.x+b.y*q.y);vQ=vec4(position.x*b.w,position.y,b.z*(1.-t)*smoothstep(0.,.02,t),3.);gl_Position=viewProjection*vec4(p,1.);return;
 }
 int k=int(abs(position.z)-.5);bool ring=position.z<0.;vec4 a=drops[k],b=falls[k],c=speeds[k];float t=clock.x-a.w,T=c.w,rest=b.w>1.5?${DOT.toFixed(1)}:${RING};bool lump=b.w<-.5;
 gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);if(b.y<=0.||t<0.||t>T+rest||ring!=(t>T)||ring&&b.w<.5)return;
 vec3 p=a.xyz;vec2 q=position.xy;float away=length(lkEye.xyz-p);
 if(lump){// snow that flies off him: soon as slow as snow falls
  float v=1.9,s=1.-exp(-9.8*t/v);p+=vec3(c.x,0.,c.z)*(1.-exp(-3.*t))/3.+vec3(0.,c.y*s*v/9.8-v*(t-s*v/9.8),0.);vec3 to=normalize(lkEye.xyz-p),side=normalize(cross(vec3(0.,1.,0.),to)+vec3(1e-5));p+=(side*q.x+cross(to,side)*q.y)*max(b.y,clock.y*away*.7)*smoothstep(-.02,.05,t);vQ=vec4(q,b.z,-1.);
 }else if(!ring){
  // round as it lets go, drawn out the faster it falls (as the eye sees it: a centimetre and more at the end), never finer than the picture can show
  float v=${FALL.toFixed(1)}*t-c.y,fast=length(vec3(c.x,v,c.z)),r=max(b.y,clock.y*away*.80)*smoothstep(-.02,.05,t);vec3 way=normalize(vec3(c.x,-v,c.z)+vec3(0.,-.05,0.)),side=normalize(cross(way,lkEye.xyz-p)+vec3(1e-5));
  p+=c.xyz*t-vec3(0.,.5*${FALL.toFixed(1)}*t*t,0.);p+=side*q.x*r-way*(q.y+.30)*r*(1.10+1.15*min(fast,4.5));vQ=vec4(q,b.z,0.);
 }else{
  float age=(t-T)/rest,r=b.w>1.5?(.0045+.0035*b.z)*(1.+1.1*sqrt(min(1.,age*9.))):(.008+.040*sqrt(age))*(.75+.5*b.z);p+=c.xyz*T;p.y=a.y-b.x+.006;p.xz+=q*r;vQ=vec4(q,age,b.w);if(clock.y*away*3.>r*2.)return;
 }
 float sunny=lkSunOnGround(p,1.);vDay=lkSun.rgb*(.22+.66*sunny)+lkSky(vec3(0.,1.,0.))*.92;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;
${light}
void main(){
 float a;vec3 c;
 if(vQ.w>3.5){vec2 q=vQ.xy;float s=vQ.w*7.3,l=length(q)+.15*sin(q.x*4.1+s)*sin(q.y*3.7-s*1.3)+.07*sin(q.x*8.3-s*2.1+q.y*7.1);a=1.-smoothstep(.05,1.,l);a*=a*vQ.z;c=vec3(.93,.96,1.)*vDay;}
 else if(vQ.w<-.5){float s=vQ.z*40.,l=length(vQ.xy)*(1.+.16*sin(3.*atan(vQ.y,vQ.x)+s)),e=fwidth(l)+.12;a=(1.-smoothstep(1.-e-.1,1.,l))*.95;c=mix(vec3(.80,.84,.90),vec3(.70,.76,.86),smoothstep(-.1,.8,-vQ.y))*vDay;}
 else
 // clear: one see through a drop; what is seen of it is its rim and one point of light
 if(vQ.w<.5&&vQ.w>-.5){vec2 q=vec2(vQ.x*(1.+.75*max(0.,vQ.y)),vQ.y);float l=length(q),d=1.-l,e=max(fwidth(d),.05);float shine=1.-smoothstep(.16,.42,length(q-vec2(-.26,-.12)));a=smoothstep(0.,e*1.4,d)*mix(.46+.32*smoothstep(.35,.95,l),1.,shine);c=mix(mix(vec3(.80,.88,.90),vec3(.42,.52,.55),smoothstep(-.2,.9,-q.y)*.8),vec3(1.),shine)*vDay;}
 else if(vQ.w<1.5){float l=length(vQ.xy),e=fwidth(l)*1.2+.05;a=(1.-smoothstep(.05,.05+e,abs(l-.80)))*(1.-vQ.z)*.42;c=vec3(.90,.96,.96)*vDay;}
 else if(vQ.w>2.5){// sole and heel, a little hollow on the inner side, the rim dries first
  vec2 q=vQ.xy;float sole=length((q-vec2(.04,.30))/vec2(.82+.10*q.y,.66)),heel=length((q-vec2(-.02,-.66))/vec2(.62,.32)),mid=length((q-vec2(.22,-.25))/vec2(.40,.45)),l=min(min(sole,heel),mid),e=max(fwidth(l),.08);a=(1.-smoothstep(1.-e-.25*(1.-vQ.z),1.,l))*vQ.z*.36;c=vec3(0.);}
 else{float l=length(vQ.xy);a=(1.-smoothstep(.55,1.,l))*(1.-smoothstep(.45,1.,vQ.z))*.34;c=vec3(0.);}
 if(a<.01)discard;c=lkShow(mix(c,vAir.rgb,vAir.w*step(vQ.w,1.5)+vAir.w*step(3.5,vQ.w)));gl_FragColor=vec4(c*a,a);
}`);

const inverse=new Matrix();
/** The places somebody drips from: [joint, x,y,z in the pose he was built in, how far below, how readily, way, h] each, in one row of numbers; read once. */
export function dripsOf(f,skeleton){
 const rows=[],size=f.tall/1.7,take=(list)=>{for(const bone of skeleton.bones)for(const [name,low,often] of list)if(name.test(bone.name)){
  bone.getAbsoluteInverseBindMatrix().invertToRef(inverse);const m=inverse.m,h=(m[13]-f.floor)*f.unit-low*size;rows.push(bone.getIndex?.()??skeleton.bones.indexOf(bone),m[12],m[13],m[14],low*size,often,min(1,max(0,1-h/f.tall)),h);break;}};
 take(PLACES);if(rows.length<16)take(PERSON);return Float32Array.from(rows);
}
/** cold(): 0..1 how cold it is to breathe; talks(): the feet of whom she talks to, or null. */
export function createDrops({scene,light,map,ground=null,cold=()=>0,talks=()=>null}){
 const engine=scene.getEngine(),rows=new Float32Array(DROPS*4),falls=new Float32Array(DROPS*4),speeds=new Float32Array(DROPS*4),owner=new Array(DROPS).fill(null),place=new Float32Array((DROPS*8+(FEET+PUFFS)*4)*3),index=new Uint16Array(DROPS*12+(FEET+PUFFS)*6),puffs=new Float32Array(PUFFS*4),goes=new Float32Array(PUFFS*4),feet=new Float32Array(FEET*4),turns=new Float32Array(FEET*4);
 for(let k=0;k<DROPS;k++)for(let r=0;r<2;r++){const c=(k*2+r)*4;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,y],i)=>place.set([x,y,(k+1)*(r?-1:1)],(c+i)*3));index.set([c,c+1,c+2,c,c+2,c+3],(k*2+r)*6);}
 for(let k=0;k<FEET+PUFFS;k++){const c=DROPS*8+k*4;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([x,y],i)=>place.set([x,y,k<FEET?501+k:801+k-FEET],(c+i)*3));index.set([c,c+1,c+2,c,c+2,c+3],DROPS*12+k*6);}
 const mesh=new Mesh('look-wet-drops',scene);mesh.setVerticesBuffer(new VertexBuffer(engine,place,'position',false,undefined,3));mesh.setIndices(index,DROPS*8+(FEET+PUFFS)*4);
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1e3,-1e2,-1e3),new Vector3(1e3,1e2,1e3)));mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={lookPart:'wet'};
 const material=new ShaderMaterial('look-wet-drops',scene,{vertexSource:vertex(light.glsl),fragmentSource:fragment(light.glsl)},{attributes:['position'],uniforms:['viewProjection','drops','falls','speeds','feet','turns','puffs','goes','clock',...light.names],samplers:[...light.samplers],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;light.wear(material);
 mesh.material=material;mesh.alphaIndex=-398;mesh.isVisible=false;
 let clock=0,last=-9,number=1,wanted=true,disposed=false,hero=null;const here=new Vector3();
 const bound=material.onBindObservable.add(()=>{const e=material.getEffect(),cam=scene.activeCamera;e.setArray4('drops',rows);e.setArray4('falls',falls);e.setArray4('speeds',speeds);e.setArray4('feet',feet);e.setArray4('turns',turns);e.setArray4('puffs',puffs);e.setArray4('goes',goes);e.setFloat4('clock',clock,2*Math.tan(cam.fov/2)/max(1,engine.getRenderHeight()),0,0);});
 const spot={way:0,h:0,up:0,tongue:.5,patch:.6,thread:.5,spot:0,hair:0},lot=()=>hash(number++);
 const flying=f=>{let n=0;for(let k=0;k<DROPS;k++)if(owner[k]===f){if(clock>rows[k*4+3]+speeds[k*4+3])owner[k]=null;else n++;}return n;};
 // where a place of his is now: carried by the four joints of its corner. ahead: so much farther forward in the pose he was built in
 function placeAt(f,e,o,to,ahead=0){
  const m=f.of.deref()?._transformMatrices,w=f.mesh?.worldMatrixFromCache.m;if(!m||!w)return false;let X=0,Y=0,Z=0;const x=e[o],y=e[o+1],z=e[o+2]+ahead;
  for(let i=0;i<4;i++){const g=e[o+8+i];if(g===0)continue;const b=e[o+4+i]*16;X+=g*(x*m[b]+y*m[b+4]+z*m[b+8]+m[b+12]);Y+=g*(x*m[b+1]+y*m[b+5]+z*m[b+9]+m[b+13]);Z+=g*(x*m[b+2]+y*m[b+6]+z*m[b+10]+m[b+14]);}
  to.x=X*w[0]+Y*w[4]+Z*w[8]+w[12];to.y=X*w[1]+Y*w[5]+Z*w[9]+w[13];to.z=X*w[2]+Y*w[6]+Z*w[10]+w[14];return true;
 }
 // fly: what turning and stopping gives it besides
 function letGo(f,x,y,z,onto,fly,push=0,lump=false){
  let slot=-1,oldest=Infinity;for(let k=0;k<DROPS;k++){const end=rows[k*4+3]+speeds[k*4+3]+(falls[k*4+3]>1.5?DOT:falls[k*4+3]>.5?RING:0);if(falls[k*4+1]<=0){slot=k;break;}if(end<oldest){oldest=end;slot=k;}}
  const ox=x-f.x,oz=z-f.z,away=push*(.9+.3*lot())/max(.05,sqrt(ox*ox+oz*oz)),vx=.75*(f.vx||0)+ox*away+fly*(lot()-.5)*2.2,vz=.75*(f.vz||0)+oz*away+fly*(lot()-.5)*2.2,vy=fly*(.3+.9*lot()),stone=ground?ground(x,z):0,water=f.level>-900,floor=map.terrain?.heightAt?.(x,z)??f.y,land=onto>0?f.y+onto:max(floor,f.level),fall=y-land;if(!(fall>.05&&fall<6))return false;
  const T=lump?(fall+.37)/1.9:(vy+sqrt(vy*vy+2*FALL*fall))/FALL,k=slot*4;rows[k]=x;rows[k+1]=y;rows[k+2]=z;rows[k+3]=clock;falls[k]=fall;falls[k+1]=lump?.0024+.0034*lot():.0011+.0010*lot();falls[k+2]=lot();falls[k+3]=lump?-1:onto>0?0:water&&f.level>=floor?1:stone>.35?2:0;
  speeds[k]=vx;speeds[k+1]=vy;speeds[k+2]=vz;speeds[k+3]=T;owner[slot]=f;last=max(last,clock+T+(falls[k+3]>1.5?DOT:RING));return true;
 }
 function drop(f,end=-1,fly=0,lump=false){
  if(f.body){
   const e=f.body.ends,n=e.length>>4;if(!n||flying(f)>=(f===hero?HERO:OTHER))return false;let o=end*16;
   if(end<0){// the more water comes to an end, the oftener; hair and cape shake it off; the chin seldom
    o=-1;for(let tries=0;tries<7;tries++){const i=floor(lot()*n)*16,zone=floor(e[i+14]);spot.way=min(1,max(0,1-e[i+3]/f.tall));spot.h=e[i+3];spot.e=.6;if(fly>0&&zone>1.5&&(lump||lot()<.7))continue;if(lump||lot()<min(1,.25+e[i+13]*.03)&&wetAt(f.state,spot)>.3){o=i;break;}}if(o<0)return false;}
   if(!placeAt(f,e,o,here))return false;return lump?letGo(f,here.x+(lot()-.5)*.08,here.y+.03+.10*lot(),here.z+(lot()-.5)*.08,0,fly,.35,true):letGo(f,here.x,here.y-.004,here.z,e[o+12],fly,e[o+14]%1);
  }
  const skeleton=f.of.deref(),m=skeleton?._transformMatrices,w=f.mesh?.worldMatrixFromCache.m;if(!m||!w)return false;
  const list=f.drip??=dripsOf(f,skeleton),n=list.length>>3;if(!n)return false;
  let o=-1;for(let tries=0;tries<4;tries++){const i=floor(lot()*n)*8;spot.way=list[i+6];spot.h=list[i+7];if(lot()*1.5<list[i+5]&&wetAt(f.state,spot)>.35){o=i;break;}}if(o<0)return false;
  const b=list[o]*16,x=list[o+1],y=list[o+2],z=list[o+3],X=x*m[b]+y*m[b+4]+z*m[b+8]+m[b+12],Y=x*m[b+1]+y*m[b+5]+z*m[b+9]+m[b+13],Z=x*m[b+2]+y*m[b+6]+z*m[b+10]+m[b+14];
  return letGo(f,X*w[0]+Y*w[4]+Z*w[8]+w[12]+(lot()-.5)*.10,X*w[1]+Y*w[5]+Z*w[9]+w[13]-list[o+4],X*w[2]+Y*w[6]+Z*w[10]+w[14]+(lot()-.5)*.10,0,fly);
 }
 // who comes out of the water: a print for each step on a way or on stone, as long as water runs off him
 let printed=0;
 function tread(f,dt){
  const s=f.state,v=sqrt(f.vx*f.vx+f.vz*f.vz);if(!(s.line>.02&&s.fresh>.12)||f.level>-900||v<.35||v>9){f.stride=0;return;}
  f.stride=(f.stride||0)+v*dt;const long=min(1.05,.40+.16*v);if(f.stride<long)return;f.stride-=long;f.foot=-(f.foot||1);
  const c=f.vx/v,d=f.vz/v,x=f.x+d*.075*f.foot,z=f.z-c*.075*f.foot;if(!(ground&&ground(x,z)>.35))return;const k=printed*4;printed=(printed+1)%FEET;
  feet[k]=x;feet[k+1]=map.terrain?.heightAt?.(x,z)??f.y;feet[k+2]=z;feet[k+3]=clock;turns[k]=c;turns[k+1]=d;turns[k+2]=min(1,1.15*s.fresh);turns[k+3]=f.foot;last=max(last,clock+PRINT);
 }
 // is there still breath, or snow in the air? Asked only while the rest is switched off
 const some=()=>{for(let k=0;k<PUFFS;k++)if(goes[k*4+3]>0&&clock<puffs[k*4+3]+PUFF)return true;for(let k=0;k<DROPS;k++)if(falls[k*4+1]>0&&clock<rows[k*4+3]+speeds[k*4+3])return true;return false;};let shared=0,whitened=0;
 // his breath: once a breath a small cloud at his mouth, sooner and more after a run
 let puffed=0;const ahead=new Vector3();
 function breathe(f,dt,eye,frost,other){
  const hard=f.speed>2.6?1:f.speed>1.1?.35:0;f.effort=hard>f.effort?min(hard,f.effort+dt/9):max(hard,f.effort-dt/16);f.breath+=dt/(3.9-2.2*f.effort);if(f.breath<1)return;f.breath=.12*lot();
  const mouth=f.body?.mouth;if(!mouth||frost<.05||other!==null&&(f===hero||(f.x-other.x)**2+(f.z-other.z)**2<1.2)||!placeAt(f,mouth,0,here)||!placeAt(f,mouth,0,ahead,.1/f.unit))return;
  // nobody who lies breathes a cloud (asleep, or fallen), and none stands right before the eye
  const x=eye.x-here.x,y=eye.y-here.y,z=eye.z-here.z,far=sqrt(x*x+y*y+z*z),much=frost*min(1,max(0,(far-1.9)/.7))*min(1,max(0,(10-far)/2.5));if(much<.05||here.y-f.y<(f.fur?.28:.55)*f.tall)return;
  let dx=ahead.x-here.x,dy=ahead.y-here.y,dz=ahead.z-here.z;const l=sqrt(dx*dx+dy*dy+dz*dz)||1;dx/=l;dy/=l;dz/=l;const k=puffed*4,v=(.42+.55*f.effort)*(.85+.3*lot());puffed=(puffed+1)%PUFFS;
  puffs[k]=here.x+dx*.035;puffs[k+1]=here.y+dy*.035;puffs[k+2]=here.z+dz*.035;puffs[k+3]=clock;goes[k]=dx*v+f.vx*1.1;goes[k+1]=dy*v*.7-.03;goes[k+2]=dz*v+f.vz*1.1;goes[k+3]=much*(.30+.24*f.effort);last=max(last,clock+PUFF);
 }
 const near=(f,eye)=>{const x=f.x-eye.x,z=f.z-eye.z;return x*x+z*z<NEAR*NEAR;};
 const runEnd=(f,end)=>{const eye=scene.activeCamera?.globalPosition;if(wanted&&!disposed&&eye&&near(f,eye))drop(f,end);};whenRunEnds(runEnd);
 return {
  mesh,material,triangles:DROPS*4+(FEET+PUFFS)*2,get breaths(){let n=0;for(let k=0;k<PUFFS;k++)if(goes[k*4+3]>0&&clock<puffs[k*4+3]+PUFF)n++;return n;},get visible(){return mesh.isVisible;},get flying(){let n=0;for(let k=0;k<DROPS;k++)if(falls[k*4+1]>0&&clock<rows[k*4+3]+speeds[k*4+3])n++;return n;},ready:Promise.resolve(material.forceCompilationAsync?.(mesh)).catch(()=>{}),
  show(on){wanted=on;if(!on)mesh.isVisible=false;},
  /** share: how much of what is wet is to be seen, 0..1; white: the same for snow and breath. A switch takes what is in the air with it at once. */
  update(dt,share=1,white=0){
   if(disposed||!(dt>0))return;clock+=dt;if(clock>4096){for(let i=3;i<rows.length;i+=4)rows[i]-=4096;for(let i=3;i<feet.length;i+=4)feet[i]-=4096;for(let i=3;i<puffs.length;i+=4)puffs[i]-=4096;last-=4096;clock-=4096;}
   if(shared>0&&!(share>0)){for(let k=0;k<DROPS;k++)if(falls[k*4+3]>=0)falls[k*4+1]=0;feet.fill(0);turns.fill(0);}if(whitened>0&&!(white>0)){for(let k=0;k<DROPS;k++)if(falls[k*4+3]<0)falls[k*4+1]=0;goes.fill(0);}shared=share;whitened=white;
   const eye=scene.activeCamera?.globalPosition,to=scene.activeCamera?.target,frost=white>0?cold():0,other=frost>0?talks():null;
   if(wanted&&share+white>0&&eye){
    hero=null;let least=2.5;if(to)for(let i=0;i<figures();i++){const f=figureAt(i),x=f.x-to.x,z=f.z-to.z,d=x*x+z*z;if(d<least){least=d;hero=f;}}
    for(let i=0;i<figures();i++){
     const f=figureAt(i),s=f.state,by=near(f,eye);if(frost>0&&by)breathe(f,dt,eye,frost,other);
     // turned or stopped short: what lay on him flies off in lumps, a few drops come off hair and cape
     if(f.jolt>0&&by){if(white>0&&f.lay>.12)for(let k=floor(3+7*f.lay*min(1,f.jolt));k>0;k--)drop(f,-1,.55+.5*f.jolt,true);if(share>0&&s.fresh>.25)for(let k=min(5,1+floor(f.jolt*4*s.fresh));k>0;k--)drop(f,-1,min(1,.35+f.jolt*.5));}f.jolt=0;
     if(!(share>0))continue;tread(f,dt);if(!(s.fresh>.04)||!(s.rain>.12||s.line>.05)||!by){f.dripping=0;continue;}
     // in a second, from all his ends together: in hard rain fourteen (four in the air), as many when it only runs off, and soon fewer and fewer
     const falls=f.cover<.5&&s.fresh>.5&&s.dry===0,rate=(f===hero?1:.4)*(falls?2.5+11.5*s.fresh:11*s.fresh*s.fresh);f.dripping+=dt*rate;if(f.dripping>1){f.dripping=min(1.5,f.dripping-1-.5*lot());drop(f);}
    }
   }
   mesh.isVisible=wanted&&clock<last&&(share>0||white>0&&some());
  },
  dispose(){if(disposed)return;disposed=true;whenRunEnds(null);owner.fill(null);hero=null;material.onBindObservable.remove(bound);mesh.dispose();material.dispose();},
 };
}
