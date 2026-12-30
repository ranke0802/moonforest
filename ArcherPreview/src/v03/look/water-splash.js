// What flies when somebody steps into the water (0.4, 2026-12-30; the author: "자연스럽게 참방참방대도록"). Painted, not photographed: flat light tones in two steps, milky where the water is torn, clear below, no outline, no shine of glass.
// As in a slowed film of children running through a brook:
//   a foot goes in    a low uneven collar of white water, a few ragged sheets thrown ahead and to both sides, threads with a round head that stretch, bead up and fall apart, drops of every size on their arcs. A third of a second, no more.
//   it comes out      water runs off it in a sheet, then in drops
//   it walks on under water, or a body rolls or falls in: the same smaller, or much larger and slower
// (Before this there was a crown of glass, and before that needles: a foot is no drop of milk. The shapes were found with scripts/look-water/splash.py, which draws the same triangles on the processor.)
// ONE draw for everybody who wades, and none when nobody does. Nothing is written to the graphics chip but the sixteen last steps (water-wade.js): every piece belongs to one of them and knows by formula where it is now. Nothing is kept, moved or freed.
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

// Of each step: broad bands, thin bands (each of SEGMENTS pieces), lumps of the collar, drops.
export const SHEETS=5,THREADS=9,LUMPS=12,DROPS=24,SEGMENTS=6;
const BANDS=SHEETS+THREADS,f1=n=>n.toFixed(1);
const bare=text=>text.replace(/\/\/[^\n]*/g,'');
const vertex=light=>bare(`precision highp float;precision highp int;
attribute vec3 position;attribute vec4 seed;
uniform mat4 viewProjection;uniform vec4 rings[${STEPS}];uniform vec4 push[${STEPS}];uniform vec4 clock;
varying vec4 vQ;varying vec3 vR;varying vec3 vDay;varying vec4 vAir;
${light}
// Where a band is at a (0 its tail, the water thrown last; 1 its head): thrown for a moment, so all of it lies on one arc. It sways a little: no water flies as straight as an arrow.
vec3 arc(float a,vec3 from,vec3 u,float d,float te,vec2 across,float r1,float r3){
 float age=max(0.,d-te*(1.-a));vec3 w=u*(.70+.30*a);float gone=length(w)*age;
 vec3 p=from+vec3(w.x*age,max(-.02,w.y*age-4.4*age*age),w.z*age);p.xz+=across*sin(a*3.4+r1*20.)*.085*gone;p.y+=sin(a*4.6+r3*20.)*.05*gone;return p;
}
void main(){
 int k=int(position.z+.5);vec4 a=rings[k],b=push[k];float t=clock.x-a.z,s=a.w,kind=floor(b.w),girth=b.w-kind,j=seed.x;
 gl_Position=vec4(0.,0.,2.,1.);vQ=vec4(0.);vR=vec3(0.);vDay=vec3(0.);vAir=vec4(0.);if(s<=0.||t<0.||kind>3.5||t>1.6)return;
 // no two steps look alike, though they use the same pieces
 float turn=fract(a.z*7.31+a.x*3.17);vec3 r=fract(seed.yzw+vec3(turn,turn*1.7,turn*2.3));float r4=fract(r.x*7.13+r.y*3.71);
 float burst=kind>1.5&&kind<2.5?1.:0.,leave=kind>.5&&kind<1.5?1.:0.,tread=kind>2.5?1.:0.,into=1.-burst-leave;
 float v=length(b.xy);vec2 go=v>.05?b.xy/v:vec2(1.,0.),beside=vec2(-go.y,go.x),carry=go*min(v,5.)*mix(.30,.44,smoothstep(1.8,3.2,v));float run=min(1.,v/2.6),big=mix(1.,2.4,burst),slow=mix(1.,1.75,burst);
 vec3 w=vec3(a.x,b.z,a.y),p;float px=clock.w*length(lkEye.xyz-w);
 if(j<${f1(BANDS)}){
  bool sheet=j<${f1(SHEETS)};float i=sheet?j:j-${f1(SHEETS)},n=sheet?${f1(SHEETS)}:${f1(THREADS)};
  if(tread>.5&&i>(sheet?1.5:2.5)||leave>.5&&i>(sheet?2.5:3.5)||kind<.5&&(i+.5)/n>.35+.80*s)return;
  // which way: running throws it ahead and to both sides, hardly back
  float q=((i+.15+.7*r.x)/n*2.-1.)*3.1416*mix(1.,.70,run*into),e=sheet?mix(.55,1.05,r.y):mix(.62,1.38,r.y),fast=(.46+1.55*s)*(sheet?.70+.40*r.z:.55+.70*r.z)*(1.+.50*burst)*(1.-.38*tread)*(1.+.22*cos(q)*run),te=sheet?mix(.050,.080,r4)*slow:mix(.030,.062,r4)*(1.+.2*burst);
  if(leave>.5){q=(r.x-.5)*1.6;e=mix(.82,1.36,r.y);fast=(.60+.95*s)*(.6+.6*r.z);te=.085;}
  float d=t-.040*r.y*slow,life=sheet?(.24+.10*r.z)*slow:(.32+.12*r.z)*(1.+.35*burst);if(d<=0.||d>life)return;
  vec2 o=go*cos(q)+beside*sin(q);vec3 u=vec3(o.x*cos(e),sin(e),o.y*cos(e))*fast;u.xz+=carry*(1.+.3*leave);
  vec3 from=w+vec3(o.x,0.,o.y)*(girth+.020+.018*s)*big;from.xz+=go*(r4-.5)*.11*min(1.,v*.5);
  float half_=sheet?(.017+.016*r.z+.010*s)*big:(.0052+.0070*r.z*r.z+.0030*s)*(1.+.7*burst);if(!sheet)half_=max(half_,px*1.1);
  vec2 across=vec2(-o.y,o.x);p=arc(position.y,from,u,d,te,across,r.x,r.z);vec3 line=arc(position.y+.05,from,u,d,te,across,r.x,r.z)-arc(position.y-.05,from,u,d,te,across,r.x,r.z);
  float above=p.y-w.y;p+=normalize(cross(line+vec3(0.,1e-5,0.),lkEye.xyz-p))*position.x*half_;
  vQ=vec4(position.x,position.y,above,sheet?0.:1.);vR=vec3(r.x*7.3+r.y*3.1,d/life,max(length(u)*.85*min(te,d),.004)/half_);
 }else if(j<${f1(BANDS+LUMPS)}){
  // ---- the collar: low white water pushed up round the foot. It rises a hand's breadth at most, sinks at once and spreads out flat
  float i=j-${f1(BANDS)};if(leave>.5||tread>.5&&mod(i,2.)>.5)return;
  float q=(i+.9*r.x)/${f1(LUMPS)}*6.2832,ahead=cos(q)*run,life=mix(.15,.25,r.y)*slow,age=(t-.02*r.z)/life;if(age<0.||age>=1.)return;vec2 o=go*cos(q)+beside*sin(q);
  float tall=(.010+.072*s*(.25+r.z))*(1.+.8*ahead)*big*(1.-.4*tread),out_=(girth+(.024+.030*s)*(.75+.6*r.y)+(.10+.28*s)*t/slow)*big,R=(.013+.016*r.x+.010*s)*big*(1.-age*age*age)*(1.-.25*tread);
  p=w+vec3(o.x*out_,tall*pow(4.*age*(1.-age)+.001,.8)+R*.10,o.y*out_);p.xz+=carry*.45*t;vec3 to=normalize(lkEye.xyz-p),right=normalize(cross(vec3(0.,1.,0.),to)),up=cross(to,right);
  p+=right*position.x*R*1.25*(1.+.5*age)+up*position.y*R*.82*(1.-.60*age);vQ=vec4(position.xy,1.,2.);vR=vec3(r.x*5.1+r.z,age,0.);
 }else{
  // ---- a drop: thrown, it falls, and where some of them fall the water opens for a moment
  float i=j-${f1(BANDS+LUMPS)},many=(burst>.5?1.:leave>.5?.05+.45*s:tread>.5?.05+.40*s:.12+.95*s)*clock.z;if((i+.5)/${f1(DROPS)}>many)return;
  float q=(r.x*2.-1.)*3.1416*mix(1.,.72,run*into),e=mix(.45,1.40,r.y),fast=(.52+1.95*s)*(.40+.85*r.z)*(1.+.4*burst);if(leave>.5){q=(r.x-.5)*2.;fast=.5+s*r.z;}
  vec2 o=go*cos(q)+beside*sin(q);vec3 u=vec3(o.x*cos(e),sin(e),o.y*cos(e))*fast;u.xz+=carry*.9;float lift=leave*.05*r.z,fly=(u.y+sqrt(u.y*u.y+17.6*lift))/8.8,d=t-.05*r.y-leave*.08*r.z;if(d<0.||d>fly+.36)return;
  vec3 from=w+vec3(o.x*(girth+.03)*big,lift,o.y*(girth+.03)*big);from.xz+=go*(r.y-.5)*.09;float R=(.0036+.0110*r.x*r.x*r.x*r.x+.0027*s*r.y)*(1.+.6*burst);
  if(d<fly){
   p=from+vec3(u.x*d,u.y*d-4.4*d*d,u.z*d);vec3 m=vec3(u.x,u.y-8.8*d,u.z),ax=normalize(m);R=max(R,px*.80);p+=normalize(cross(ax,lkEye.xyz-p)+vec3(1e-5))*position.x*R+ax*position.y*R*(1.06+.10*length(m));vQ=vec4(position.xy,1.,3.);
  }else{
   float age=(d-fly)/.36,o2=(.010+.055*age)*(.7+.6*r.x);if(fract(i*.25)>.1||px*4.>o2)return;p=vec3(from.x+u.x*fly,w.y+.003,from.z+u.z*fly)+vec3(position.x*o2,0.,position.y*o2);vQ=vec4(position.xy,1.,4.);vR=vec3(r.x,age,0.);
  }
 }
 float sunny=lkSunOnGround(w,1.);vDay=lkSun.rgb*(.24+.72*sunny)+lkSky(vec3(0.,1.,0.))*.88;vAir=lkAirOf(p);gl_Position=viewProjection*vec4(p,1.);
}`);
const fragment=light=>bare(`precision highp float;
varying vec4 vQ;varying vec3 vR;varying vec3 vDay;varying vec4 vAir;
${light}
float rough(float u,float v){return texture2D(lkTile,vec2(u,v)).r;}
void main(){
 float a,lit,u=vQ.x,v=vQ.y,sd=vR.x,brk=vR.y,far=vR.z;
 if(vQ.w<.5){
  // a sheet: clear and broad below, milky above; its upper edge ragged and round; it tears into rags as it thins
  float n1=rough(u*.16+sd,v*far*.055+sd*.7),n2=rough(u*.34+sd*1.7,v*far*.13+sd*.3),top=clamp((v-.45)/.55,0.,1.),w=smoothstep(0.,.22,v+.12)*sqrt(max(0.,1.-top*top)),d=w-abs(u)*1.05-(n1-.38)*(.5+.9*v)-max(0.,brk-.30)*(.55+1.9*(n2-.25));
  a=smoothstep(0.,.10+fwidth(d),d)*mix(.30,.90,smoothstep(-.05,.55,v+(n2-.5)*.7))*smoothstep(0.,.012,vQ.z);lit=smoothstep(-.05,.05,v-.40+(n1-.5)*.9-u*.30);
 }else if(vQ.w<1.5){
  // a thread: a round head, a thin tail; later only what the noise leaves of it, two or three drops of different size
  float n1=rough(sd,v*min(far,60.)*.030+sd*.7),end=far>1.?clamp((v-(1.-1./far))*far,0.,1.):abs(2.*v-1.),w=mix(.30,1.,pow(v+.001,1.8))*sqrt(max(0.,1.-end*end))*(.80+.45*n1)-smoothstep(.35,1.,brk)*(1.-.55*smoothstep(.80,.95,v))*(1.45-1.75*n1),d=w-abs(u);
  a=smoothstep(0.,.12+fwidth(d),d)*.95*smoothstep(0.,.008,vQ.z);lit=smoothstep(-.12,.12,.12-u*.8+(v-.6)*.5);
 }else if(vQ.w<2.5){
  float n1=rough(u*.13+sd,v*.13+sd*.6),d=.92-length(vQ.xy)-(n1-.5)*.75-.5*smoothstep(.55,1.,brk)*n1;a=smoothstep(0.,.12+fwidth(d),d)*.93;lit=smoothstep(-.06,.06,v*.55+.10+(n1-.5)*.8);
 }else if(vQ.w<3.5){float d=1.-length(vQ.xy);a=smoothstep(0.,.10+fwidth(d),d)*.96;lit=smoothstep(-.15,.15,v*.7-u*.45+.2);}
 else{float l=length(vQ.xy);a=(1.-smoothstep(.04,.07+fwidth(l)*1.2,abs(l-.84)))*(1.-brk)*(1.-brk)*.40*smoothstep(-.7,.1,sin(atan(v,u)*3.+sd*20.));lit=.8;}
 if(a<.01)discard;vec3 c=mix(vec3(.43,.69,.66),vec3(.89,.955,.935),lit)*vDay;c=lkShow(mix(c,vAir.rgb,vAir.w));gl_FragColor=vec4(c*a,a);
}`);
/** wading: water-wade.js. now(): the water's clock. box: [x0,x1,z0,z1] where water is. */
export function createSplash({scene,light,wading,options,now,box}){
 const engine=scene.getEngine(),each=BANDS*(SEGMENTS+1)*2+(LUMPS+DROPS)*4,count=STEPS*each,triangles=STEPS*(BANDS*SEGMENTS*2+(LUMPS+DROPS)*2),place=new Float32Array(count*3),seed=new Float32Array(count*4),index=new Uint16Array(triangles*3);let c=0,q=0;
 for(let slot=0;slot<STEPS;slot++)for(let j=0;j<BANDS+LUMPS+DROPS;j++){
  const r1=hash(slot*131+j*17+1),r2=hash(slot*37+j*61+2),r3=hash(slot*83+j*29+3),corner=(x,y)=>{place.set([x,y,slot],c*3);seed.set([j,r1,r2,r3],c*4);return c++;};
  if(j<BANDS)for(let i=0;i<=SEGMENTS;i++){const a=corner(-1,i/SEGMENTS);corner(1,i/SEGMENTS);if(i){index.set([a-2,a-1,a+1,a-2,a+1,a],q);q+=6;}}
  else{const a=corner(-1,-1);corner(1,-1);corner(-1,1);corner(1,1);index.set([a,a+1,a+3,a,a+3,a+2],q);q+=6;}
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
