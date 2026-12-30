// "snow": what falls. Flakes of three sizes in ONE drawing: small ones as far as sixteen metres, middle ones that turn and flash about her, and a few right before the lens, large and out of focus.
// They live in boxes that go along with the eye; a flake that leaves its box on one side comes in on the other, so nothing is ever made or sent anew: eighteen thousand corners once, a few numbers a frame.
// They drift with the one wind of the look and thicken in its gusts; none falls under a roof (the open sky of sky-shade.js), none before the face one looks at in a talk. What of them lies is ground-snow-glsl.js.
// Lifetime: one visit of one map: one mesh, one material.
import {Mesh} from '@babylonjs/core/Meshes/mesh.js';
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {bare} from './sky-glsl.js';

// how many (phone, desk), half the side of their box (it lies before the eye, where they are seen: round the eye it took five times as many), size from..to (metres, half across), metres a second down
export const FLAKES=Object.freeze([Object.freeze({many:[3400,4400],half:10,size:[.015,.029],fall:[1.0,1.5]}),Object.freeze({many:[1150,1500],half:4.5,size:[.011,.024],fall:[.8,1.3]}),Object.freeze({many:[22,30],half:1.4,size:[.016,.036],fall:[.7,1.1]})]);
const VERTEX=light=>bare(`precision highp float;
attribute vec3 position;attribute vec4 seed;attribute vec4 kind;
uniform mat4 viewProjection;uniform mat4 view;uniform vec4 fly;uniform vec4 how;uniform vec4 face;
${light.glsl}
varying vec4 vC;varying vec3 vQ;
void main(){
 // kind: which of the three, half the box, size, metres a second. fly: how far the wind has carried everything, w: how thick now
 float half_=kind.y,side=half_*2.,t=lkToward.w,own=seed.w*6.2832;vec3 p;
 p.x=seed.x*side+fly.x+sin(t*(.7+seed.y)+own)*(.10+.22*seed.z);p.z=seed.z*side+fly.z+cos(t*(.6+seed.x)+own*1.7)*(.10+.22*seed.y);p.y=seed.y*side-t*kind.w;
 vec3 ahead=vec3(viewProjection[0][3],viewProjection[1][3],viewProjection[2][3]),mid=lkEye.xyz+ahead*half_*.84;p=mod(p-mid,side)-half_;vec3 off=abs(p)/half_;float a=smoothstep(1.,.80,max(off.x,max(off.y,off.z)));p+=mid;
 float d=length(p-lkEye.xyz);
 a*=kind.x<1.5?smoothstep(.8,1.9,d)*(kind.x<.5?.88:.95):.20+.14*seed.x;if(kind.x>1.5)a*=smoothstep(.45,.85,d);
 // thinner and thicker: a flake is there only while it falls thick enough for it. Nothing falls under a roof, half as many under a crown.
 float thick=fly.w;
 vec2 u=(p.xz-lkShadeAt.xy)*lkShadeAt.z;if(lkShadeAt.w>0.&&p.y<lkAirAt.x+4.5&&u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){float open=texture2D(lkShade,u).b;thick*=smoothstep(.03,.12,open)*(.55+.45*smoothstep(.14,.6,open));}
 a*=smoothstep(0.,.08,thick-fract(seed.w*7.31+seed.x*3.7)*.96);
 vec4 at=viewProjection*vec4(p,1.);
 // before the face one looks at there is none
 if(face.w>0.&&at.w<face.z){vec2 q=(at.xy/max(at.w,.01)-face.xy)*vec2(how.y,1.);a*=smoothstep(face.w*.75,face.w*1.25,length(q));}
 vQ=vec3(position.xy,kind.x);
 if(a<=.004){gl_Position=vec4(2.,2.,2.,1.);vC=vec4(0.);return;}
 // it turns as it falls, broad side and edge, never smaller than a pixel and a half
 float turn=own+t*(kind.x<1.5?1.7:.5)*(seed.x-.5)*2.,flat_=kind.x<1.5?.62+.38*abs(cos(t*(1.3+seed.y*1.9)+own)):1.,size=max(kind.z,d*how.x*.75);a*=min(1.,kind.z*1.35/size);
 vec2 c=position.xy*vec2(1.,flat_),s=vec2(sin(turn),cos(turn));c=vec2(c.x*s.y-c.y*s.x,c.x*s.x+c.y*s.y)*size;
 vec3 right=vec3(view[0][0],view[1][0],view[2][0]),up=vec3(view[0][1],view[1][1],view[2][1]);
 vec3 light=vec3(1.18,1.22,1.28)*(lkSky(vec3(0.,1.,0.))*.80+lkSky(vec3(0.,-.4,0.))*.25+lkSun.rgb*.34*lkClouds(p.xz)*(.7+.6*abs(cos(t*(1.3+seed.y*1.9)+own))));
 // (white, not as blue as the sky that lights it)
 light=mix(light,vec3(dot(light,vec3(.2126,.7152,.0722)))*1.06,.68);vC=vec4(lkShow(lkAir(light,p)),a);gl_Position=viewProjection*vec4(p+right*c.x+up*c.y,1.);
}`);
const FRAGMENT=bare(`precision highp float;
varying vec4 vC;varying vec3 vQ;
void main(){
 float r=length(vQ.xy);if(r>1.||vC.a<=0.)discard;
 // small ones are soft specks, middle ones have six blunt arms, the near ones are what a lens makes of a light it does not see sharp
 float a=vQ.z<.5?smoothstep(1.,.20,r):vQ.z<1.5?smoothstep(1.,.45,r*(1.+.20*cos(atan(vQ.y,vQ.x)*6.))):smoothstep(1.,.78,r)*(.72+.28*smoothstep(.30,.95,r));
 gl_FragColor=vec4(vC.rgb,vC.a*a);
}`);
const clamp=v=>v<0?0:v>1?1:v;
export function createFlakes(ctx){
 const {scene,engine,camera,light,touch,map}=ctx,count=FLAKES.map(f=>f.many[touch?0:1]),n=count.reduce((a,b)=>a+b,0),place=new Float32Array(n*12),seed=new Float32Array(n*16),kind=new Float32Array(n*16),index=new Uint16Array(n*6);
 // the same flakes on every visit: a row of numbers that looks like chance
 let h=20261230;const chance=()=>{h=Math.imul(h^h>>>15,2246822519)+0x6d2b79f5|0;return ((h^h>>>13)>>>0)/4294967296;};let k=0;
 FLAKES.forEach((f,which)=>{for(let i=0;i<count[which];i++,k++){
  const s=[chance(),chance(),chance(),chance()],q=[which,f.half,f.size[0]+(f.size[1]-f.size[0])*chance()**2,f.fall[0]+(f.fall[1]-f.fall[0])*chance()];
  for(let c=0;c<4;c++){place.set([c===0||c===3?-1:1,c<2?-1:1,0],(k*4+c)*3);seed.set(s,(k*4+c)*4);kind.set(q,(k*4+c)*4);}index.set([0,1,2,0,2,3].map(v=>v+k*4),k*6);}});
 const mesh=new Mesh('look-snow',scene);mesh.setVerticesBuffer(new VertexBuffer(engine,place,'position',false,undefined,3));mesh.setVerticesBuffer(new VertexBuffer(engine,seed,'seed',false,undefined,4));mesh.setVerticesBuffer(new VertexBuffer(engine,kind,'kind',false,undefined,4));mesh.setIndices(index);
 mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true;mesh.alphaIndex=9000;mesh.metadata={moonforestEffect:true,villageNoOutline:true};
 const material=new ShaderMaterial('look-snow',scene,{vertexSource:VERTEX(light),fragmentSource:FRAGMENT},{attributes:['position','seed','kind'],uniforms:['viewProjection','view','fly','how','face',...light.names],samplers:[...light.samplers],needAlphaBlending:true});
 light.wear(material);material.backFaceCulling=false;material.disableDepthWrite=true;material.alphaMode=Constants.ALPHA_COMBINE;mesh.material=material;
 const fly=new Vector4(0,0,0,0),how=new Vector4(0,1,0,0),face=new Vector4(0,0,0,0);material.setVector4('fly',fly);material.setVector4('how',how);material.setVector4('face',face);
 let shown=true,falling=false;mesh.setEnabled(false);ctx.flakes=true;
 // The face that has to stay free: of whom she talks to, or her own when the eye is close. In the picture: middle, depth, half its height.
 function spare(){
  face.w=0;const who=ctx.partner?.()??null,me=ctx.focus(),near=Math.hypot(camera.globalPosition.x-me.x,camera.globalPosition.z-me.z)<3;if(!who&&!near)return;
  const x=who?who.x:me.x,z=who?who.z:me.z,y=(who?map.terrain?.heightAt?.(x,z)??me.y:me.y)+(who?1.55:(ctx.tall?.()??1.65)-.12),m=scene.getTransformMatrix().m,w=x*m[3]+y*m[7]+z*m[11]+m[15];if(w<.3)return;
  face.x=(x*m[0]+y*m[4]+z*m[8]+m[12])/w;face.y=(x*m[1]+y*m[5]+z*m[9]+m[13])/w;face.z=w;face.w=.19/(w*Math.tan(camera.fov/2));
 }
 const seen=scene.onBeforeDrawPhaseObservable.add(()=>{if(falling)spare();});
 return {
  name:'sky-snow',mesh,ready:material.forceCompilationAsync(mesh).catch(()=>{}),
  update(dt){
   const fall=shown?light.uniforms.lkSnow.w:0,on=fall>.01;if(on!==falling){falling=on;mesh.setEnabled(on);}if(!on)return;
   const wind=light.sun.wind;fly.x=(fly.x+wind.x*dt*1.5)%32;fly.z=(fly.z+wind.y*dt*1.5)%32;fly.w=clamp(fall*(.80+.60*wind.z));
   how.x=2*Math.tan(camera.fov/2)/Math.max(1,engine.getRenderHeight());how.y=engine.getAspectRatio(camera);
  },
  show(on){shown=on;if(!on){falling=false;mesh.setEnabled(false);}},season(){},
  cost:()=>({draws:falling?1:0,triangles:falling?n*2:0,textureMB:0}),
  dispose(){scene.onBeforeDrawPhaseObservable.remove(seen);ctx.flakes=false;mesh.dispose();material.dispose();},
 };
}
