// What is in the air ("motes"): pollen in the light, petals and leaves that fall and lie under their own tree, dust where a foot strikes dry earth, rain, snow, fireflies, embers.
// ONE draw for all of it. Every mote is sixteen numbers written once; where it is now is worked out in the vertex shader from the clock, the wind and the tree it belongs to. Few, and each
// with a reason: petals only under cherries in bloom, leaves under broad-leaved trees in autumn, pollen bright only where the sun comes down and seen against it, dust only on dry bare
// ground and only from a running foot or a hoof, fireflies low over the grass at night. The game's own drifting lights and petals are not drawn while the new look is worn, whether this is on or off
// (user 2026-12-30: "끄면 꽃잎이 날아다니고 켜면 꽃잎이 안날아다님"): off means nothing in the air. Its rain is weather, not decoration: with the switch off the game's own rain falls.
// Lifetime: with the part (trees-part.js or index.js): dispose() frees one mesh and one material and gives the old ones back.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import * as options from './options.js';
import {roadGap} from './trees-place.js';
import {roofsNear} from './wet-shelter.js';

const {min,max,sqrt,sin,cos,floor,abs}=Math,clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
export const KIND=Object.freeze({pollen:0,firefly:1,fall:2,lie:3,dust:4,ember:5,rain:6,snow:7,splash:8,drift:9});
export const SLOTS=12;
// Roofs round her that the fireflies keep away from: eleven stand nearest where the village is densest.
export const ROOFED=12;
// How many of each at the most: on a phone, on a computer.
export const MOST=Object.freeze({pollen:[56,84],firefly:[40,56],fall:[70,110],drift:[300,420],lie:[15,20],dust:[30,40],ember:[20,28],rain:[430,640],snow:[340,520],splash:[34,46]});
const hash=n=>{const v=sin(n*127.1+11.7)*43758.5453;return v-floor(v);};

const VERTEX=light=>`
precision highp float;precision highp int;
attribute vec3 position;
attribute vec4 world0;  // place or three chances, a chance of its own
attribute vec4 world1;  // kind, begun at, size, slot or life
attribute vec4 world2;  // speed 3, turn
attribute vec4 world3;  // colour 3, how solid
uniform highp mat4 viewProjection;uniform highp mat4 view;
uniform highp vec4 lkWind;
uniform highp vec4 moAt;     // whom the camera follows: x, y, z; how much it rains or snows
uniform highp vec4 moSlots[${SLOTS*3}]; // a tree that sheds: x,y,z,reach | foot and top of its crown, how much, how solid its colour | slope of the ground x,z, colour number, begun at
uniform highp vec4 moTone[4]; // the first one's fourth number: how much of what falls is in the air round her
uniform highp vec4 moRoofs[${ROOFED*2}]; // a roof: its middle x,z, half its width, half its depth | cos and sin of its turn
uniform highp vec4 moPath;    // how far the wind has gone since the beginning, metres (x, z)
`+light+`
varying highp vec2 vUv;
varying mediump vec4 vColour;
varying mediump vec4 vHow;   // kind, soft, a chance, light through it
varying highp vec4 vAir;
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(void){
 int kind=int(world1.x+.5);float t=lkWind.w,own=world0.w,size=world1.z,fade=1.;
 vec3 right=vec3(view[0][0],view[1][0],view[2][0]),up=vec3(view[0][1],view[1][1],view[2][1]),p=vec3(0.),c=world3.rgb;vec2 q=position.xy;
 vUv=q;vColour=vec4(0.);vHow=vec4(world1.x,0.,own,0.);
 if(kind==${KIND.pollen}||kind==${KIND.firefly}){
  bool fly=kind==${KIND.firefly};vec3 box=fly?vec3(24.,2.3,24.):vec3(20.,5.2,20.),raw=world0.xyz*box;
  raw.xz+=moPath.xy*(fly?.03:.16);raw+=vec3(sin(t*.42+own*6.28)+.5*sin(t*1.1+own*17.),.32*sin(t*.63+own*11.3),cos(t*.36+own*9.2)+.5*cos(t*.9+own*23.))*(fly?.85:.42);
  vec3 mid=moAt.xyz+vec3(0.,fly?1.2:2.2,0.),rel=mod(raw-mid,box)-box*.5;p=mid+rel;
  vec3 e=1.-abs(rel)/(box*.5);fade=smoothstep(0.,.25,min(e.x,min(e.y,e.z)));vec3 v=p-lkEye.xyz;float d=length(v);fade*=smoothstep(.7,2.4,d);
  if(fly){
   // none in a house (in the ward at night they hung before the two who talked there), none in the rain, and none like a lamp right before the lens
   for(int i=0;i<${ROOFED};i++){vec4 R=moRoofs[i*2],T=moRoofs[i*2+1];vec2 o=p.xz-R.xy,a=abs(vec2(o.x*T.x-o.y*T.y,o.x*T.y+o.y*T.x))-R.zw;fade*=smoothstep(-.05,.35,max(a.x,a.y));}
   fade*=1.-smoothstep(.02,.15,moAt.w);size*=min(1.,d*.2);
   // a short glow, a long dark, each in its own time, rising a little while it glows
   float beat=fract(t*(.16+.10*own)+own*7.),glow=smoothstep(0.,.06,beat)*smoothstep(.34,.10,beat);p.y+=glow*.16;size*=.7+.6*glow;c*=glow*1.6;vColour=vec4(c*fade,0.);
  }else{
   // seen against the light, and only where the sun comes down
   float toward=max(dot(v/max(d,.01),lkToward.xyz),0.),lit=lkSunOnGround(p-lkToward.xyz*((p.y-moAt.y)/max(lkToward.y,.2)),1.);
   vColour=vec4(lkSun.rgb*c*(.10+1.5*toward*toward*toward)*(.12+.88*lit)*fade*(.55+.45*sin(t*1.7+own*31.)),0.);
  }
  p+=(right*q.x+up*q.y)*size;
 }else if(kind==${KIND.fall}||kind==${KIND.lie}){
  int s=int(world1.w+.5)*3;vec4 A=moSlots[s],B=moSlots[s+1],C=moSlots[s+2];vec3 n=normalize(vec3(-C.x,1.,-C.y));
  if(B.z<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 tone=moTone[int(C.z+.5)].rgb*(.86+.28*world3.x);
  if(kind==${KIND.fall}){
   float T=7.+5.*world0.x,run=t/T+own,turn=floor(run),age=fract(run),r1=h1(turn+own*91.),r2=h1(turn*1.7+own*37.),r3=h1(turn*2.3+own*53.);
   if(r3>B.z){gl_Position=vec4(2.,2.,2.,1.);return;}
   float a=r1*6.283,w=sqrt(.12+.88*r2)*A.w,high=mix(B.x,mix(B.x,B.y,.55),h1(own*71.+turn));vec2 at=vec2(cos(a),sin(a))*w,wind=lkWind.xy*(.55+.7*lkWind.z);
   float drop=high/(1.0*(.52+.30*world0.y)),live=min(T*.86,drop),g=min(age*T,live);
   vec2 swing=vec2(sin(g*(1.7+world0.z)+own*20.),cos(g*(1.3+world0.y)+own*13.))*.26;
   at+=wind*g*(.80+.55*lkWind.z)+swing*smoothstep(0.,1.,g)*(1.-.6*step(live,age*T));
   p=vec3(A.x+at.x,0.,A.z+at.y);float land=A.y+C.x*at.x+C.y*at.y+.02,y=A.y+high*(1.-g/live);p.y=max(land,y);
   bool down=age*T>=live;fade=smoothstep(0.,.05,age)*smoothstep(1.,.90,age);
   float spin=g*(2.6+2.*world0.x)+own*40.,tip=down?.12:1.1*sin(g*2.1+own*9.);
   vec3 e1=down?normalize(cross(n,vec3(cos(spin),0.,sin(spin)))):normalize(vec3(cos(spin),.45*sin(spin*.7),sin(spin))),e2=down?cross(n,e1):normalize(cross(e1,normalize(vec3(.3*sin(tip),1.,cos(tip)*.8))));
   p+=(e1*q.x+e2*q.y)*size;vec3 nn=normalize(cross(e1,e2));float l=abs(dot(nn,lkToward.xyz)),through=max(dot(normalize(p-lkEye.xyz),lkToward.xyz),0.);
   float sun=lkClouds(p.xz);vColour=vec4(tone*(lkSun.rgb*(.30+.62*l+.5*through)*sun+lkSkyA.rgb),1.)*fade;vHow.y=B.w;
  }else{
   // a handful of them on the ground, thinner towards the rim of the crown
   float a=world0.x*6.283,w=sqrt(world0.y)*A.w*1.08;vec2 at=vec2(cos(a),sin(a))*w;p=vec3(A.x+at.x,A.y+C.x*at.x+C.y*at.y+.018,A.z+at.y)+vec3(0.,world2.y,0.);
   float z=world2.w;vec3 e1=normalize(cross(n,vec3(cos(z),0.,sin(z)))),e2=cross(n,e1);p+=(e1*q.x+e2*q.y)*size;
   float sun=lkSunOnGround(p,-1.);vColour=vec4(tone*(lkSun.rgb*.86*sun+lkSkyA.rgb),1.);vHow.y=B.w;vHow.w=B.z*(1.-.55*world0.y);
   fade=smoothstep(26.,19.,distance(p.xz,lkEye.xz));vHow.w*=fade;
  }
 }else if(kind==${KIND.drift}){
  // What the wind has taken along from the trees near by: petals in spring, leaves in autumn, through the air before the lens. (Under each tree alone they were in the picture by chance: of 204 some ten, far off, and nobody saw one.)
  if(own>moTone[0].w){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 box=vec3(10.5,5.4,10.5),raw=world0.xyz*box,fwd=-vec3(view[0][2],0.,view[2][2]);raw.y-=t*(.42+.30*world3.x);raw.xz+=moPath.xy*(.70+.45*own)+vec2(sin(t*(.9+own)+own*20.),cos(t*(.7+own)+own*31.))*.42;
  vec3 mid=lkEye.xyz+normalize(fwd+vec3(.0001,0.,0.))*5.7;mid.y=moAt.y+2.4;vec3 rel=mod(raw-mid,box)-box*.5;p=mid+rel;vec3 e=1.-abs(rel)/(box*.5);
  fade=smoothstep(0.,.16,min(e.x,min(e.y,e.z)))*smoothstep(1.4,3.2,distance(p,lkEye.xyz));float spin=t*(2.2+2.*world3.x)+own*40.,tip=1.1*sin(t*1.9+own*9.);
  vec3 e1=normalize(vec3(cos(spin),.45*sin(spin*.7),sin(spin))),e2=normalize(cross(e1,normalize(vec3(.3*sin(tip),1.,cos(tip)*.8))));p+=(e1*q.x+e2*q.y)*size;
  vec3 nn=normalize(cross(e1,e2));float l=abs(dot(nn,lkToward.xyz)),through=max(dot(normalize(p-lkEye.xyz),lkToward.xyz),0.);
  vColour=vec4(moTone[int(world1.w+.5)].rgb*(.86+.28*world3.x)*(lkSun.rgb*(.30+.62*l+.5*through)*lkClouds(p.xz)+lkSkyA.rgb),1.)*fade;vHow.x=${KIND.fall}.;vHow.y=world2.w;
 }else if(kind==${KIND.dust}||kind==${KIND.ember}){
  float age=(t-world1.y)/world1.w;if(age<0.||age>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(kind==${KIND.dust}){
   float g=age*world1.w,slow=(1.-exp(-g*3.2))/3.2;p=world0.xyz+world2.xyz*slow+vec3(lkWind.x*.25*g,.10*g,lkWind.y*.25*g)+vec3(lkWind.x*.35,-1.,lkWind.y*.35)*(world2.w*(g-(1.-exp(-2.2*g))/2.2));
   // (world2.w: what comes down, metres a second: snow from a bough. Dust grows as it goes)
   if(world2.w<=0.)size*=.45+1.35*sqrt(age);
   float a=age*7.+own*6.28;q=vec2(q.x*cos(a*.12)-q.y*sin(a*.12),q.x*sin(a*.12)+q.y*cos(a*.12));p+=(right*q.x+up*q.y*.72)*size;p.y+=size*.42;
   fade=smoothstep(0.,.10,age)*(1.-age)*(1.-age)*world3.w;float sun=lkSunOnGround(p,-1.);vColour=vec4(c*(lkSun.rgb*.85*sun+lkSkyA.rgb),1.)*fade;
  }else{
   float g=age*world1.w;p=world0.xyz+vec3(sin(g*2.3+own*9.)*.10+lkWind.x*.3*g,g*(.55+.35*own),cos(g*1.9+own*17.)*.10+lkWind.y*.3*g);fade=smoothstep(0.,.08,age)*(1.-age)*(.6+.4*sin(t*17.+own*40.));p+=(right*q.x+up*q.y)*size;vColour=vec4(c*fade,0.);
  }
 }else if(kind==${KIND.splash}){
  float age=(t-world1.y)/world1.w;if(age<0.||age>1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  p=world0.xyz;size*=.5+age;p+=right*q.x*size+vec3(0.,1.,0.)*(q.y*.5+.5)*size*.9;fade=(1.-age);vColour=vec4(lkSkyA.rgb*1.5+lkSun.rgb*.2,1.)*fade*.34;vHow.y=age;
 }else{
  bool rain=kind==${KIND.rain};float deep=step(.62,own);vec3 box=rain?mix(vec3(9.,6.,9.),vec3(26.,11.,26.),deep):vec3(18.,8.,18.),raw=world0.xyz*box,v=rain?vec3(lkWind.x*1.9,-13.5-4.*own,lkWind.y*1.9):vec3(lkWind.x*.7,-.85-.5*own,lkWind.y*.7);
  raw.y+=v.y*t;raw.xz+=moPath.xy*(rain?1.9:.7);if(!rain)raw.xz+=vec2(sin(t*.9+own*20.),cos(t*.7+own*31.))*.35;
  vec3 fwd=-vec3(view[0][2],view[1][2],view[2][2]),mid=lkEye.xyz+fwd*vec3(1.,0.,1.)*(rain?mix(4.,11.,deep):7.);mid.y=max(moAt.y+box.y*.42,mid.y-1.);vec3 rel=mod(raw-mid,box)-box*.5;p=mid+rel;vec3 e=1.-abs(rel)/(box*.5);
  fade=smoothstep(0.,.2,min(e.x,min(e.y,e.z)))*smoothstep(.6,2.,distance(p,lkEye.xyz));if(world1.y>moAt.w)fade=0.;
  if(rain){vec3 d=normalize(v),s=normalize(cross(d,p-lkEye.xyz));p+=s*q.x*size*(1.+deep*.9)+d*q.y*mix(.26,.62,deep);vColour=vec4(lkSkyA.rgb*1.25+lkSun.rgb*.25,1.)*fade*mix(.34,.20,deep);}
  else{p+=(right*q.x+up*q.y)*size;vColour=vec4(lkSkyA.rgb*1.5+lkSun.rgb*.7,1.)*fade;}
 }
 vAir=lkAirOf(p);if(kind==${KIND.pollen}||kind==${KIND.firefly}||kind==${KIND.ember})vAir.w*=.5;
 gl_Position=viewProjection*vec4(p,1.);
}
`;
const FRAGMENT=light=>`
precision highp float;precision highp int;
varying highp vec2 vUv;varying mediump vec4 vColour;varying mediump vec4 vHow;varying highp vec4 vAir;
`+light+`
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
// A petal with its notch, or a leaf with its rib: 0 outside, else how light it is there.
float shape(vec2 u,float leaf){
 if(leaf>.5){float w=.46*sqrt(max(0.,1.-u.y*u.y))*(1.-.25*u.y);if(abs(u.x)>w)return 0.;return .86+.12*sign(u.x)+.16*(1.-smoothstep(.0,.07,abs(u.x)));}
 float w=.70*sqrt(max(0.,1.-pow(abs(u.y+.05),2.4)))*(.72+.30*u.y);if(abs(u.x)>w||u.y>.80-.34*exp(-u.x*u.x*60.))return 0.;return .90+.12*u.y;
}
void main(void){
 int kind=int(vHow.x+.5);vec4 c=vColour;float r=dot(vUv,vUv);
 if(kind==${KIND.fall}){float s=shape(vUv,vHow.y);if(s<=0.)discard;c.rgb*=s;}
 else if(kind==${KIND.lie}){
  // a handful: a grid of places, one petal in each if chance has it
  vec2 g=vUv*2.6,i=floor(g),f=g-i-.5;float n=dot(i,vec2(7.,57.))+vHow.z*91.,a=h1(n)*6.283,k=h1(n+3.1);if(k>vHow.w*(1.1-.55*r)||r>1.)discard;
  vec2 o=f-(vec2(h1(n+1.3),h1(n+2.7))-.5)*.42;o=vec2(o.x*cos(a)-o.y*sin(a),o.x*sin(a)+o.y*cos(a))*(3.1+1.4*h1(n+5.));float s=shape(o,vHow.y);if(s<=0.)discard;c.rgb*=s*(.84+.3*h1(n+9.));
 }
 else if(kind==${KIND.rain}){c*=(1.-abs(vUv.x))*smoothstep(1.,.2,vUv.y)*smoothstep(-1.,-.1,vUv.y);}
 else if(kind==${KIND.splash}){float y=vUv.y*.5+.5,x=abs(vUv.x),rim=.25+.65*vHow.y,k=smoothstep(.16,.0,abs(x-rim*(.35+.65*y)))*(1.-y);c*=k;}
 else if(kind==${KIND.dust}){float n=texture2D(lkTile,vUv*.11+vHow.z*3.7).r*.65+texture2D(lkTile,vUv*.27+vHow.z*7.1).b*.35;c*=smoothstep(1.,.05,r+(n-.5)*.9);}
 else if(kind==${KIND.snow}){c*=smoothstep(1.,.25,r);}
 else{if(r>1.)discard;float core=exp(-r*9.),halo=exp(-r*2.8)*(1.-r);c.rgb*=kind==${KIND.pollen}?core+halo*.25:core*1.5+halo*.42;}
 if(c.a<.004&&dot(c.rgb,c.rgb)<.00001)discard;
 // light that is added stays light; what covers is hazed and shown as the ground is
 if(c.a>.004){vec3 own=c.rgb/c.a;own=lkShow(mix(own,vAir.rgb,vAir.w));gl_FragColor=vec4(own*c.a,c.a);}
 else gl_FragColor=vec4(pow(max(c.rgb,vec3(0.))*lkOut.x*(1.-vAir.w),vec3(1./2.2))*min(1.,dot(c.rgb,vec3(4.))),0.);
}
`;
const OLD_AIR=/^(v03-weather-glow|v04-cherry-(petals|fallen)|plains-drifting-leaves)$/,OLD_RAIN=/^v03-weather-(rain|ripples)$/;
export function createMotes(ctx,{trees=()=>null}={}){
 const {scene,light,map,touch}=ctx,most=k=>MOST[k][touch?0:1],veiled=new Map(),mesh=new Mesh('look-motes',scene),data=new VertexData();
 data.positions=[-1,-1,0,1,-1,0,1,1,0,-1,1,0];data.indices=[0,1,2,0,2,3];data.applyToMesh(mesh);
 const bare=text=>text.replace(/\/\/[^\n]*/g,''),material=new ShaderMaterial('look-motes',scene,{vertexSource:bare(VERTEX(light.glsl)),fragmentSource:bare(FRAGMENT(light.glsl))},{attributes:['position'],uniforms:['viewProjection','view','lkWind','moAt','moSlots','moTone','moRoofs','moPath',...light.names],samplers:[...light.samplers],needAlphaBlending:true});
 material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;light.wear(material);
 const at=new Vector4(0,0,0,0),path=new Vector4(0,0,0,0),slots=new Float32Array(SLOTS*12),tones=new Float32Array(16),roofs=new Float32Array(ROOFED*8);material.setVector4('moAt',at);material.setVector4('moPath',path);material.setVector4('lkWind',light.sun.wind);material.setArray4('moSlots',slots);material.setArray4('moTone',tones);material.setArray4('moRoofs',roofs);roofsNear(null,0,0,roofs);
 const lie=most('lie'),total=most('pollen')+most('firefly')+most('fall')+most('drift')+lie*SLOTS+most('dust')+most('ember')+max(most('rain')+most('splash'),most('snow')),rows=new Float32Array(total*16);
 mesh.material=material;mesh.isPickable=false;mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.alphaIndex=40;mesh.metadata={lookPart:'motes'};mesh.thinInstanceSetBuffer('matrix',rows,16,false);mesh.thinInstanceCount=0;mesh.setEnabled(false);
 let wanted=true,count=0,mode='',dustAt=0,dustFrom=0,emberFrom=0,emberAt=0,splashFrom=0,clock=0,stride=0,side=1,lastX=NaN,lastZ=NaN,speed=0,disposed=false,dirty=false,shown=false,wait=0,number=0,fires=[],emberDue=0,splashDue=0,owed=0,quiet=false,known=-1,newest=null,sought='';
 let airy=0;const place=[],aim=new Float32Array(SLOTS);   // the tree each slot belongs to, how much it is to shed
 const put=(o,a)=>{rows.set(a,o*16);};
 // The list of what there is to draw now: written when night falls, rain begins, the season turns.
 function gather(want){
  let n=0;const add=(k,m,make)=>{for(let i=0;i<m;i++)put(n++,make(i));};number=7;const r=()=>hash(number++);
  if(want.includes('p'))add('pollen',most('pollen'),()=>[r(),r(),r(),r(),KIND.pollen,0,.011+.012*r(),0,0,0,0,0,1,.93,.66,1]);
  if(want.includes('f'))add('firefly',most('firefly'),()=>[r(),r(),r(),r(),KIND.firefly,0,.085+.05*r(),0,0,0,0,0,.62,1,.22,1]);
  if(want.includes('l')){
   const per=most('fall');add('fall',per,i=>[r(),r(),r(),r(),KIND.fall,0,.024+.012*r(),i%SLOTS,0,0,0,0,r(),0,0,1]);
   for(let s=0;s<SLOTS;s++)add('lie',lie,()=>[r(),r(),0,r(),KIND.lie,0,.34+.24*r(),s,0,.004*r(),0,r()*6.283,r(),0,0,1]);
  }
  // (petals in spring, leaves in autumn: shedding() says how many of them are to be seen here)
  if(want.includes('b')||want.includes('a')){const leaf=want.includes('a');add('drift',most('drift'),i=>[r(),r(),r(),(i+.5)/most('drift'),KIND.drift,0,(leaf?.034:.030)+.018*r(),leaf?1+i%2:0,0,0,0,leaf?1:0,r(),0,0,1]);}
  dustFrom=n;add('dust',most('dust'),()=>[0,-99,0,0,KIND.dust,-99,.1,1,0,0,0,0,0,0,0,0]);
  emberFrom=n;if(fires.length)add('ember',most('ember'),()=>[0,-99,0,0,KIND.ember,-99,.02,1,0,0,0,0,0,0,0,0]);
  splashFrom=n;if(want.includes('r')){add('splash',most('splash'),()=>[0,-99,0,0,KIND.splash,-99,.05,1,0,0,0,0,0,0,0,0]);const m=most('rain');add('rain',m,i=>[r(),r(),r(),r(),KIND.rain,i/m,.0042+.002*r(),0,0,0,0,0,1,1,1,1]);}
  if(want.includes('s')){const m=most('snow');add('snow',m,i=>[r(),r(),r(),r(),KIND.snow,i/m,.012+.012*r(),0,0,0,0,0,1,1,1,1]);}
  count=n;mesh.thinInstanceCount=n;dirty=true;dustAt=emberAt=0;
 }
 // Trees near her that shed something. A slot keeps its tree while it is near, so nothing in the air jumps.
 function shedding(){
  const field=trees(),list=field?.rows??[],shapes=field?.field?.library?.shapes,season=ctx.season,bloom=field?.bloom?.()??false,near=[];
  if(shapes)for(const t of list){const cherry=t.kind==='cherry',broad=!cherry&&t.kind!=='fir'&&t.kind!=='bush'&&t.kind!=='dead'&&t.kind!=='fern';let much=0,tone=0;
   if(cherry&&bloom){much=1;tone=0;}else if((broad||cherry)&&season==='autumn'){much=cherry?.10:.85;tone=hash(t.x*3.1+t.z)<.5?1:2;}else if(season==='winter'){if(t.kind==='oak'||t.kind==='beech'){much=.035;tone=2;}}else if(broad&&t.kind!=='young'&&hash(t.x+t.z*1.7)<.4){much=.10;tone=3;}
   if(!much||t.none||t.cut)continue;const d=(t.x-at.x)**2+(t.z-at.z)**2;if(d<26*26)near.push({t,much,tone,d});}
  airy=0;for(const n of near)if(n.much>.5)airy+=Math.max(0,1-sqrt(n.d)/24);airy=min(1,airy*.55);
  near.sort((a,b)=>a.d-b.d);near.length=min(near.length,SLOTS);aim.fill(0);
  for(const n of near){
   let s=place.indexOf(n.t);if(s<0){s=0;while(s<SLOTS&&(place[s]||slots[s*12+6]>0))s++;if(s>=SLOTS)continue;place[s]=n.t;}
   const t=n.t,o=s*12;if(slots[o+6]>0&&slots[o+10]!==n.tone)continue;   // first the petals run out, then the leaves begin
   const shape=shapes[t.shape],R=shape.reach*t.size*t.wide*.92,h=(x,z)=>map.terrain?.heightAt?.(x,z)??t.y;aim[s]=n.much;
   slots[o]=t.x;slots[o+1]=h(t.x,t.z);slots[o+2]=t.z;slots[o+3]=R;slots[o+4]=max(1,shape.low*t.size+t.lift);slots[o+5]=shape.top*t.size+t.lift;slots[o+7]=n.tone===0?0:1;slots[o+8]=(h(t.x+R,t.z)-h(t.x-R,t.z))/(2*R);slots[o+9]=(h(t.x,t.z+R)-h(t.x,t.z-R))/(2*R);slots[o+10]=n.tone;}
 }
 // What falls begins and ends one by one, never all at once.
 function ripen(dt){tones[3]+=max(-dt*.4,min(dt*.4,airy-tones[3]));for(let s=0;s<SLOTS;s++){const o=s*12+6,v=slots[o],a=aim[s];if(v<a)slots[o]=min(a,v+dt*.6);else if(v>a)slots[o]=max(a,v-dt*.4);else if(!a)place[s]=null;}}
 const linear=hex=>[1,3,5].map(i=>((parseInt(hex.slice(i,i+2),16)/255)**2.2)*.86);
 function colours(){const row=['#f3bfca','#d99a3e','#b9652e','#a7b45a'];for(let i=0;i<4;i++)tones.set([...linear(row[i]),i?1:0],i*4);}
 colours();
 // air: the old drifting things are put away; rain: the old rain too.
 function veil(air,rain=air){
  for(const [m,mask] of veiled)if(m.isDisposed?.())veiled.delete(m);else if(!(OLD_RAIN.test(m.name)?rain:air)){m.layerMask=mask;veiled.delete(m);}
  // (looked through only when there are others than last time: two thousand names, two and a half times a second)
  const list=scene.meshes,now=(air?'a':'')+(rain?'r':'');if(list.length===known&&list[known-1]===newest&&now===sought)return;known=list.length;newest=list[known-1];sought=now;
  if(air||rain)for(const m of list)if((air&&OLD_AIR.test(m.name)||rain&&OLD_RAIN.test(m.name))&&!veiled.has(m)){veiled.set(m,m.layerMask);m.layerMask=0;}
 }
 // One puff. earth: colour of the ground there, linear.
 function puff(x,y,z,vx,vy,vz,size,life,solid,earth=[.36,.27,.16],falls=0){
  const i=dustFrom+dustAt;dustAt=(dustAt+1)%most('dust');put(i,[x,y,z,hash(clock+i),KIND.dust,light.sun.wind.w,size,life,vx,vy,vz,falls,earth[0],earth[1],earth[2],solid]);dirty=true;
 }
 // Bare dry earth under a foot: on a road or a trodden place, running out within half a metre of its edge.
 const dry=(x,z)=>clamp(.75-roadGap(map?.mapId,x,z)*1.5);
 // Snow that has become too heavy for its bough: now and then, near by and before the lens, one tier of a fir (more seldom a limb of another tree) lets some of it go; it comes down as a thin veil that the wind takes along. In a gust, more often.
 const WHITE=[.80,.84,.90];let sifting=3;
 function sift(dt){
  const lies=ctx.snow??0;if(lies<.35||(sifting-=dt*(.5+2*light.sun.wind.z))>0)return;sifting=2.6+5*hash(clock*1.7);
  const field=trees(),shapes=field?.field?.library?.shapes,cam=scene.activeCamera,m=cam?.getViewMatrix?.().m,e=cam?.globalPosition;if(!shapes||!m)return;let best=null,most_=0;
  for(const t of field.rows){const fir=t.kind==='fir';if(t.none||t.cut||!fir&&t.kind!=='oak'&&t.kind!=='beech'&&t.kind!=='lime')continue;const x=t.x-e.x,z=t.z-e.z,d=sqrt(x*x+z*z);if(d<5||d>26)continue;
   // (how far before the lens: the third row of the view)
   const ahead=abs(x*m[2]+z*m[10])/d;if((x*m[2]+z*m[10])*(scene.useRightHandedSystem?-1:1)<0||ahead<.80)continue;const v=(fir?1:.35)*(.4+hash(clock+t.x*.37+t.z*.71));if(v>most_){most_=v;best=t;}}
  if(!best)return;const t=best,s=shapes[t.shape],fir=t.kind==='fir',a=Math.atan2(e.z-t.z,e.x-t.x)+(hash(clock*2.3)-.5)*2.2,h=fir?.28+.34*hash(clock*3.1):.62+.2*hash(clock*3.1),reach=s.reach*t.size*t.wide*(fir?.86*(1-h):.55),y=t.y+t.lift+s.top*t.size*h;
  for(let i=0;i<8;i++){const b=a+(hash(clock*5+i)-.5)*.55,r=reach*(.62+.38*hash(clock*7+i));puff(t.x+cos(b)*r,y-.05*i*hash(clock+i),t.z+sin(b)*r,cos(b)*.5,.1,sin(b)*.5,.20+.18*hash(clock*11+i),1.9+1.3*hash(clock*13+i),.30+.16*hash(clock*17+i),WHITE,.75+.8*hash(clock*19+i));}
 }
 // The fires that burn now: the torches of the night watch (party/watch-torches.js) when they are lit; a caller may name others with setFires().
 let named=null,fireWait=0;
 function burning(dt){
  if((fireWait-=dt)>0)return;fireWait=1;const list=named?[...named]:[],m=scene.getMeshByName?.('v04-watch-flames')?._thinInstanceDataStorage?.matrixData;
  if(m)for(let o=0;o+16<=m.length;o+=32)if(m[o]*m[o]+m[o+2]*m[o+2]>.01)list.push({x:m[o+12],y:m[o+13]-.12,z:m[o+14]});
  if(list.length!==fires.length||list.some((f,i)=>f.x!==fires[i].x||f.z!==fires[i].z)){fires=list;mode='';}
 }
 function steps(dt,p){
  if(Number.isFinite(lastX)){const dx=p.x-lastX,dz=p.z-lastZ,d=sqrt(dx*dx+dz*dz),v=d/max(dt,.001);speed+=(min(v,16)-speed)*min(1,dt*8);
   if(d>2)stride=0;else if(speed>2.6&&ctx.weather.wet<.25){stride+=d;const horse=speed>7.6,far=horse?1.5:1.02;
    if(stride>far){stride-=far;side=-side;const bareness=dry(p.x,p.z);if(bareness>.1){const l=d||1,fx=dx/l,fz=dz/l,strong=clamp((speed-2.4)/4)*bareness,y=(map.terrain?.heightAt?.(p.x,p.z)??p.y)+.02,ox=-fz*side*(horse?.22:.10),oz=fx*side*(horse?.22:.10);
     const n=horse?4:2;for(let i=0;i<n;i++){const a=hash(clock*3+i)-.5,b=hash(clock*5+i);puff(p.x+ox-fx*.12+a*.1,y,p.z+oz-fz*.12+a*.1,-fx*(.5+b*.7)+ox*1.2+a*.5,.35+b*.5,-fz*(.5+b*.7)+oz*1.2-a*.5,(horse?.17:.095)*(.8+b*.5),(horse?1.15:.75)*(.8+b*.4),(horse?.42:.34)*strong);}}}}
  }
  lastX=p.x;lastZ=p.z;
 }
 return {
  mesh,get count(){return count;},puff,
  show(on){wanted=on;if(!on){shown=false;veil(false);mesh.setEnabled(false);wait=0;}},season(){wait=0;},
  setFires(list){named=list??null;fireWait=0;},
  update(dt){
   if(disposed)return;owed+=dt;
   // Lens and people stand (index.js): petals, pollen and flakes go on with the wind in every picture, what looks after them comes in every fourth.
   if(ctx.rests===true&&quiet&&shown&&owed<.06){const v=light.sun.wind;path.x+=v.x*dt;path.y+=v.y*dt;return;}
   const now=dt;dt=owed;owed=0;clock+=dt;const on=wanted&&options.on('motes'),w=ctx.weather,p=ctx.focus?.()??scene.activeCamera?.target;
   if(!on||!p||map?.cave){
    if(shown){shown=false;mesh.setEnabled(false);wait=0;}if((wait-=dt)<=0){wait=.4;veil(wanted&&!map?.cave,false);}return;
   }
   if(!shown){shown=true;mode='';wait=0;mesh.setEnabled(true);}
   at.x=p.x;at.y=map.terrain?.heightAt?.(p.x,p.z)??p.y;at.z=p.z;at.w=max(w.rain,w.snow);
   {const v=light.sun.wind;path.x+=v.x*now;path.y+=v.y*now;}burning(dt);const night=light.sun.night>.5,want=(night?(ctx.winter>.5||w.rain>.15?'':'f'):w.rain<.3&&!(ctx.winter>.5)&&!(w.snow>.02)?'p':'')+'l'+(ctx.season==='autumn'?'a':trees()?.bloom?.()?'b':'')+(w.rain>.02?'r':'')+(w.snow>.02&&!ctx.flakes?'s':'')+(fires.length?'e'+fires.length:'');
   if(want!==mode){mode=want;gather(want);}
   if((wait-=dt)<=0){wait=.4;shedding();veil(true);if(night)roofsNear(map.placements,p.x,p.z,roofs);}ripen(dt);
   steps(dt,p);sift(dt);
   if(fires.length&&(emberDue-=dt)<=0){emberDue=.16;const f=fires[floor(hash(clock)*fires.length)];if((f.x-p.x)**2+(f.z-p.z)**2<400){const i=emberFrom+emberAt;emberAt=(emberAt+1)%most('ember');put(i,[f.x+(hash(clock+1)-.5)*.3,f.y+.1,f.z+(hash(clock+2)-.5)*.3,hash(clock+3),KIND.ember,light.sun.wind.w,.012+.012*hash(clock+4),1.1+1.3*hash(clock+5),0,0,0,0,1,.36,.07,1]);dirty=true;}}
   if(w.rain>.15&&(splashDue-=dt)<=0){splashDue=.055/max(.3,w.rain);const k=floor(clock*18)%most('splash'),a=hash(clock*1.3)*6.283,d=.8+sqrt(hash(clock*2.1))*7.5,x=p.x+cos(a)*d,z=p.z+sin(a)*d;put(splashFrom+k,[x,(map.terrain?.heightAt?.(x,z)??at.y)+.01,z,hash(clock),KIND.splash,light.sun.wind.w,.035+.035*hash(clock+7),.26+.10*hash(clock+8),0,0,0,0,1,1,1,1]);dirty=true;}
   if(dirty){dirty=false;mesh.thinInstanceBufferUpdated('matrix');}quiet=!fires.length&&w.rain<=.15;
  },
  cost:()=>({draws:shown?1:0,motes:count,triangles:count*2,bytes:rows.byteLength}),
  dispose(){if(disposed)return;disposed=true;veil(false);newest=null;mesh.dispose();material.dispose();place.length=0;},
 };
}
