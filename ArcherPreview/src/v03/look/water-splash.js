// What flies when somebody steps into the water (0.4, 2026-12-30): painted, not photographed - a low crown round the ankle, a sheet of water with rounded fingers, white at its rim and pale blue-green in its body, that opens,
// tears and falls; and drops that fall back and leave a small ring. ONE draw for everybody who wades, and none when nobody does.
//
// Nothing is written to the graphics chip but the sixteen last steps (water-wade.js, two rows of numbers): every crown and drop belongs to one of them and knows by formula where it is now. No particle is kept, moved or freed.
// Of each step: one crown (highest where the foot goes) and 18 drops. A small step shows a few, a run all, a fall more and higher; a foot that leaves the water pulls up half a crown behind it.
// Lifetime: with the water part of one visit of a map.
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {hash} from './water-shape.js';
import {STEPS} from './water-wade.js';

export const ROUND=20,DROPS=18;
const bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;precision highp int;
attribute vec3 position;attribute vec4 seed;
uniform mat4 viewProjection;uniform vec4 rings[${STEPS}];uniform vec4 push[${STEPS}];uniform vec4 clock;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;varying vec2 vL;
${light}
void main(){
 int k=int(position.z+.5);vec4 a=rings[k],b=push[k];float t=clock.x-a.z,s=a.w,kind=floor(b.w),girth=b.w-kind,j=seed.x;vec3 w=vec3(a.x,b.z,a.y);
 gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vDay=vec3(0.);vAir=vec4(0.);vL=vec2(0.);if(s<=0.||t<0.||kind>3.5||t>2.2)return;
 float v=length(b.xy);vec2 go=v>.05?b.xy/v:vec2(cos(seed.y*6.2832),sin(seed.y*6.2832));vec3 p;float away=length(lkEye.xyz-w);
 if(j<0.){
  // ---- the crown: thrown up as one sheet, so it rises and falls as a thrown thing does; it opens while it stands
  float share=kind>2.5?.50:kind>1.5?1.35:kind>.5?.72:1.,H=(.022+.150*s+.050*s*s)*share,up=sqrt(17.6*H),T=2.*up/8.8,age=t/T;if(age>=1.)return;
  float q=position.x*6.2832;vec2 o=vec2(cos(q),sin(q));float run=min(1.,v/2.4),ahead=dot(o,go)*run,tall=4.*age*(1.-age);
  // highest where the foot goes; behind a foot that leaves
  float h=H*tall*(kind<.5||kind>2.5?1.+.70*ahead:kind>1.5?1.+.30*ahead:max(.04,-1.35*ahead+.15));
  float r=girth+(.040+.045*s)*min(share,1.)+(.30+.80*s)*t*.62;vec3 foot=w+vec3(o.x,0.,o.y)*r;foot.xz+=b.xy*.11*t*(kind<.5?1.:.35);
  float open=.42+.55*age;p=foot+vec3(o.x*open,1.,o.y*open)*h*position.y;p.xz+=go*h*position.y*.40*run*(kind>.5&&kind<1.5?-1.:1.);if(position.y<.5)p.y-=.014;
  vQ=vec4(position.x,position.y,age,-1.-fract(s*7.3+a.z*3.1));vL=vec2(.80+.20*smoothstep(-.2,.6,dot(o,normalize(lkToward.xz+1e-4))),h);
 }else{
  // ---- a drop: thrown, it falls, and where it falls the water opens for a moment
  float f=j/${DROPS}.,many=(kind>2.5?.20:kind>1.5?1.:kind>.5?.62:1.)*clock.z*(.26+.95*s);if(f>=many)return;
  float q=seed.y*6.2832,lift=mix(.86,1.36,seed.z),fast=(.70+1.95*s)*(.46+.74*seed.w)*(kind>1.5&&kind<2.5?1.30:1.);vec3 u=vec3(cos(q)*cos(lift),sin(lift),sin(q)*cos(lift))*fast;
  // it takes along what the foot had; a foot that leaves throws it back
  u.xz+=kind<.5?b.xy*.22:kind<1.5?-go*min(v,6.)*.17:b.xy*.30;
  float g=8.8,fly=2.*u.y/g,d=t-.05*seed.z;if(d<0.||d>fly+.40)return;vec3 from=w+vec3(cos(q),0.,sin(q))*(girth+.03+.05*s);
  if(d<fly){
   p=from+vec3(u.x*d,u.y*d-.5*g*d*d,u.z*d);vec3 m=vec3(u.x,u.y-g*d,u.z);float l=length(m);vec3 ax=m/max(l,.01),side=normalize(cross(ax,lkEye.xyz-p)+vec3(1e-5));
   // never finer than the picture can show: it would flicker
   float r=max((.0062+.0125*seed.w*seed.w)*(.75+.60*s),clock.w*away*.85);p+=side*position.x*r+ax*position.y*r*(1.08+.15*l);vQ=vec4(position.xy,seed.w,2.);
  }else{
   if(fract(j*.5)>.25)return;float age=(d-fly)/.40,r=(.010+.060*age)*(.7+.6*seed.w);p=from+vec3(u.x*fly,.003,u.z*fly)+vec3(position.x*r,0.,position.y*r);vQ=vec4(position.xy,age,4.);if(clock.w*away*4.>r)return;
  }
 }
 float sunny=lkSunOnGround(w,1.);vDay=lkSun.rgb*(.24+.72*sunny)+lkSky(vec3(0.,1.,0.))*.88;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec4 vQ;varying vec3 vDay;varying vec4 vAir;varying vec2 vL;
${light}
void main(){
 float a,white,lit=1.;
 if(vQ.w<0.){
  // the sheet: its upper edge runs in rounded fingers, high ones and low ones; as it thins they part, and it tears between them
  float q=vQ.x*6.2832,v=vQ.y,sd=(-vQ.w-1.)*37.,age=vQ.z,f=.54+.24*sin(q*3.+sd)+.19*sin(q*5.-sd*1.7+1.)+.13*sin(q*8.+sd*2.3)+.05*sin(q*17.-sd),top=clamp(f,.10,1.);top=mix(top,top*top*1.08,smoothstep(.2,.9,age));
  float rib=sin(q*13.+sd*1.3+sin(v*5.+sd)*.7),d=top-v-smoothstep(.40,1.,age)*(.16+.30*v)*(.5+.5*sin(q*11.-sd+v*4.)),e=max(fwidth(d),.015);a=smoothstep(0.,e+.05,d);if(a<.01)discard;
  float rim=1.-smoothstep(.10,.10+e+.07,d),low=1.-smoothstep(.06,.20,v);white=max(max(rim,low*.75),smoothstep(.55,.95,rib)*.70*(1.-v*.5));a*=mix(.40,.95,white);lit=vL.x;
 }else if(vQ.w<3.){
  // the drop: pointed behind, round before, bright above
  vec2 q=vec2(vQ.x*(1.+.45*max(0.,-vQ.y)),vQ.y);float d=1.-length(q),e=max(fwidth(d),.05);a=smoothstep(0.,e*1.4,d)*.95;if(a<.01)discard;white=smoothstep(-.45,.25,vQ.y+.35*vQ.x)*.75+.25;
 }else{
  float l=length(vQ.xy),e=fwidth(l)*1.2+.03;a=(1.-smoothstep(.035,.035+e,abs(l-.84)))*(1.-vQ.z)*(1.-vQ.z)*.42*smoothstep(-.7,.1,sin(atan(vQ.y,vQ.x)*3.+vQ.z*4.));if(a<.01)discard;white=.8;
 }
 vec3 c=mix(vec3(.36,.56,.53),vec3(.92,.96,.95),white)*vDay*lit;c=lkShow(mix(c,vAir.rgb,vAir.w));gl_FragColor=vec4(c*a,a);
}`);
/** wading: water-wade.js. now(): the water's clock. box: [x0,x1,z0,z1] where water is. */
export function createSplash({scene,light,wading,options,now,box}){
 // For each step a band of 2 x (ROUND+1) corners for its crown, then four corners a drop.
 const engine=scene.getEngine(),each=(ROUND+1)*2+DROPS*4,count=STEPS*each,triangles=STEPS*(ROUND*2+DROPS*2),place=new Float32Array(count*3),seed=new Float32Array(count*4),index=new Uint16Array(triangles*3);let c=0,q=0;
 const corner=(x,y,slot,j,r1,r2,r3)=>{place.set([x,y,slot],c*3);seed.set([j,r1,r2,r3],c*4);return c++;};
 for(let slot=0;slot<STEPS;slot++){
  for(let i=0;i<=ROUND;i++){const low=corner(i/ROUND,0,slot,-1,hash(slot*131+7),0,0);corner(i/ROUND,1,slot,-1,hash(slot*131+7),0,0);if(i){index.set([low-2,low,low+1,low-2,low+1,low-1],q);q+=6;}}
  for(let j=0;j<DROPS;j++){const r1=hash(slot*131+j*17+1),r2=hash(slot*37+j*61+2),r3=hash(slot*83+j*29+3),first=corner(-1,-1,slot,j,r1,r2,r3);corner(1,-1,slot,j,r1,r2,r3);corner(-1,1,slot,j,r1,r2,r3);corner(1,1,slot,j,r1,r2,r3);index.set([first,first+1,first+3,first,first+3,first+2],q);q+=6;}
 }
 const mesh=new Mesh('look-water-splash',scene);mesh.setVerticesBuffer(new VertexBuffer(engine,place,'position',false,undefined,3));mesh.setVerticesBuffer(new VertexBuffer(engine,seed,'seed',false,undefined,4));mesh.setIndices(index,count);
 mesh.setBoundingInfo(new BoundingInfo(new Vector3(box[0],-2,box[2]),new Vector3(box[1],3,box[3])));mesh.doNotSyncBoundingInfo=true;mesh.isPickable=false;mesh.receiveShadows=false;mesh.freezeWorldMatrix();mesh.metadata={lookWater:true};
 const material=new ShaderMaterial('look-water-splash',scene,{vertexSource:vertex(light.glsl),fragmentSource:fragment(light.glsl)},{attributes:['position','seed'],uniforms:['viewProjection','rings','push','clock',...light.names],samplers:[...light.samplers],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;light.wear(material);
 // After the water, before hair and lashes.
 mesh.material=material;mesh.alphaIndex=-399;mesh.isVisible=false;
 const bound=material.onBindObservable.add(()=>{const e=material.getEffect(),cam=scene.activeCamera;e.setArray4('rings',wading.rings);e.setArray4('push',wading.push);e.setFloat4('clock',now(),0,1-.22*(options.pace?.('splash')??0),2*Math.tan(cam.fov/2)/Math.max(1,engine.getRenderHeight()));});
 return {mesh,material,triangles,update(){mesh.isVisible=wading.flying;},dispose(){material.onBindObservable.remove(bound);mesh.dispose();material.dispose();}};
}
