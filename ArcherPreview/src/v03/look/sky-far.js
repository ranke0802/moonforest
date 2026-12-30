// The painted distance in the air of the hour (0.4, 2026-12-30; the author: "멀리 보이는 풍경이 원화라 안개처리가 적용이 안되는거 같음. 원경도 자연스럽게 처리 해줄 수 있을까?").
// Mountains and far wood are two paintings on rings round the land (mountain-backdrop.js). Until now each got one tint and one haze for all of it: in rain the wood stood in warm sunlight behind rocks that the air had already taken.
// Now every place of a painting knows how far away it is. scripts/look/paint_far.py has read that out of the paintings themselves (how much air the painter laid over it: look/files/far-air.webp). Here
//   1. the painter's air is taken off, 2. what is left is lit by the same sun and sky as ground and trees (sky-light.js): in rain without any sun, in the evening only the tops, at night blue,
//   3. the air of this hour is laid over it for the way it really is: 84 to 142 m to the first trees, some kilometres to the peaks; more at the foot than at the top; mist on the ground and moving veils in rain.
// So contrast and colour fall from near to far in every weather. At noon under a clear sky it looks as it was painted.
// Costs: the same two drawings as before, one program instead of two, one more look into a picture (0.65 MB). No pass, nothing made in a frame.
// Lifetime: with the look (index.js). wear(false) gives the rings their own materials back; dispose() frees program and picture.
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {bare} from './sky-glsl.js';
// far-air.webp: 384 rows of mountains over 256 rows of wood, both 1024 wide and closed in a ring.
export const FAR_AIR=Object.freeze({name:'far-air.webp',width:1024,height:640});
/** For whoever shows the paintings (these two rings, and the water that mirrors them): the colour of one place of a painting, linear; lkShow() comes after it.
 *  srgb: the painting there; air: far-air.webp there (1 near .. 0 far; lkAirIn() says where to look); v: height in the painting 0..1; kind: 0 mountains, 1 wood; r: the way from the eye, of length 1; d: metres to the ring of the wood (142 on the plains, 96 in the village, 84 in the forest); n: a soft noise 0..1; at: metres, for the shadows of clouds. */
export const LOOK_FAR_GLSL=bare(`
vec2 lkAirIn(vec2 uv,float kind){return vec2(uv.x,mix(.4+.6*clamp(uv.y,.004,.996),.4*clamp(uv.y,.006,.994),kind));}
vec3 lkPainted(vec3 srgb,float air,float v,float kind,vec3 r,float d,float n,vec2 at){
 float rain=lkSkyX.w,night=lkSkyA.w,low=lkAirAt.w,t=max(1.-(1.-air)*mix(.88,.50,kind),.05);vec3 L=vec3(.2126,.7152,.0722);
 // what stands there without the painter's own air, a little fresher than he had it
 vec3 A=mix(vec3(.493,.612,.664),vec3(.362,.485,.388),kind),J=clamp((lkLinear(srgb)-A*(1.-t))/max(t,.12),0.,1.2)*mix(vec3(.98,1.12,1.30),vec3(1.10,1.13,.98),kind);
 // leaves turn with the year: greener in spring, ochre in autumn
 if(kind>.5)J*=lkSkyZ.w>0.?mix(vec3(1.),vec3(1.26,.94,.62),lkSkyZ.w):mix(vec3(1.),vec3(.96,1.05,.90),-lkSkyZ.w);
 // which of it the painter saw in the sun; now as much of it as the sun of this hour reaches: low, it leaves the foot of the wood in the shade
 float l=dot(J,L),s0=mix(smoothstep(.12,.55,l)*.45,smoothstep(.05,.26,l),kind),s=s0*(1.-low*(1.-smoothstep(.30,.62,v)))*lkClouds(at);
 // winter: the broad leaves are gone, grey-brown twigs stand there with the dark of the firs between them
 if(kind>.5&&lkSnow.z>0.)J=mix(J,vec3(.255,.232,.222)*(.45+2.3*l),lkSnow.z*.74*smoothstep(.02,.10,l));
 vec3 sky=lkSkyA.rgb+lkSkyY.rgb*.45,c=J*(lkSun.rgb*s+sky)/(vec3(.870,.551,.256)*s0+vec3(.419,.545,.630));
 c=mix(c,dot(c,L)*vec3(.62,.95,1.75),.55*night)*(1.-.5*night);
 if(kind>.5)c=mix(c,vec3(.10,.165,.045)*(lkSun.rgb*.7+sky),smoothstep(.40,.24,v)*.55);
 // snow lies on whatever looks up, that is where the painter had his lights, and on the fields at the foot of wood and mountains
 if(lkSnow.x>0.){float top=kind>.5?max(smoothstep(.07,.26,l)*.78,smoothstep(.36,.22,v)*.94):smoothstep(.10,.36,l+(n-.5)*.10)*.93;c=mix(c,vec3(.80,.845,.90)*(lkSun.rgb*(.12+.88*s)+lkSky(vec3(0.,1.,0.)))*(1.-.35*night),smoothstep(0.,.40,lkSnow.x)*top);}
 // the way to it, and the air of this hour on that way beyond what noon has (that is in the painting)
 float D=mix(320.*exp(3.2*(1.-air)),d+160.*(1.-air),kind),k=D-lkAirAt.y,q=r.y*lkGlow.w*k,p=r.y*.034*k;
 float x=clamp(lkFar.w*k*(abs(q)<.002?1.:(1.-exp(-q))/q)-mix(.45,.35,kind)*.0019*k*(abs(p)<.002?1.:(1.-exp(-p))/p),-.4,1.5)+.5*night*kind;
 x+=lkBrim.w*(kind>.5?exp(-max(v*27.-7.,0.)*.24)*(.5+n):.8*smoothstep(.55,.10,v)*(.6+.8*n))+rain*.30*smoothstep(.48,.72,n);
 float w=max(dot(r,lkToward.xyz),0.);w*=w;vec3 a=mix(mix(lkFar.rgb,lkGlow.rgb,w*w),lkBrim.rgb,(1.-exp(-D*.0004))*.5);
 // with the sun low, the air away from it is cool
 a=mix(a,dot(a,L)*vec3(.98,.92,1.32),.55*low*(1.-w)*(1.-night));
 return mix(a,c,t*exp(-x));
}`);
/** The same count as in lkPainted(), for the tests: how much of the contrast of a place of a painting is still seen. u: the numbers of sky-light.js (light.uniforms); up: how steeply one looks up to it (y of the way). */
export function stillSeen(u,{air,kind,v=.6,up=.04,n=.5,d=142}){
 const mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},rain=u.lkSkyX.w,night=u.lkSkyA.w,t=Math.max(1-(1-air)*mix(.88,.5,kind),.05),D=mix(320*Math.exp(3.2*(1-air)),d+160*(1-air),kind),k=D-u.lkAirAt.y,q=up*u.lkGlow.w*k,p=up*.034*k,e=w=>Math.abs(w)<.002?1:(1-Math.exp(-w))/w;
 let x=Math.max(-.4,Math.min(1.5,u.lkFar.w*k*e(q)-mix(.45,.35,kind)*.0019*k*e(p)))+.5*night*kind;x+=u.lkBrim.w*(kind>.5?Math.exp(-Math.max(v*27-7,0)*.24)*(.5+n):.8*(1-step(.10,.55,v))*(.6+.8*n))+rain*.3*step(.48,.72,n);return t*Math.exp(-x);
}
const VERTEX=light=>bare(`precision highp float;
attribute vec3 position;attribute vec2 uv;attribute vec2 uv2;
uniform mat4 world;uniform mat4 viewProjection;uniform float lkKind;varying vec2 vUv;varying vec3 vRay;varying vec2 vAt;varying float vFade;
${light.glsl}
void main(){
 vec4 w=world*vec4(position,1.);vUv=uv;vFade=mix(1.,uv2.x,lkKind);vRay=w.xyz-lkEye.xyz;vAt=mix(vRay.xz*3.6,w.xz,lkKind);gl_Position=viewProjection*w;
 // the mountains stand behind all there is, just before the sky (as in mountain-backdrop.js)
 if(lkKind<.5)gl_Position.z=gl_Position.w*.999985;
}`);
const FRAGMENT=light=>bare(`precision highp float;
varying vec2 vUv;varying vec3 vRay;varying vec2 vAt;varying float vFade;uniform sampler2D uTex;uniform sampler2D lkAirMap;uniform float lkKind;
${light.glsl}${LOOK_FAR_GLSL}
void main(){
 float d=length(vRay);vec4 q=texture2D(uTex,vUv);float alpha=smoothstep(mix(.015,.03,lkKind),mix(.06,.10,lkKind),q.a)*vFade,n=texture2D(lkTile,vec2(vUv.x*.31-lkToward.w*.0016,vUv.y*.22+lkToward.w*.0009)).r;
 vec3 c=lkPainted(q.rgb,texture2D(lkAirMap,lkAirIn(vUv,lkKind)).r,vUv.y,lkKind,vRay/max(d,.01),d,n,vAt);
 gl_FragColor=vec4(lkShow(c),alpha);
}`);
// The grey picture as one byte a point, the lowest row first.
async function greyOf(url){
 const image=new Image();image.decoding='async';image.src=url;await image.decode();const {width:w,height:h}=FAR_AIR;if(image.naturalWidth!==w||image.naturalHeight!==h)throw new Error('far-air.webp is not what it should be');
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0);const px=c.getImageData(0,0,w,h).data,out=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0,from=(h-1-y)*w*4,to=y*w;x<w;x++,from+=4)out[to++]=px[from];canvas.width=canvas.height=0;return out;
}
export function createFar({scene,map,light,asset,grey=greyOf}){
 let air=null,on=false,disposed=false,put=[],made=null;
 const rings=()=>{const hills=map?.mountains,wood=hills?.metadata?.midgroundRing;return hills?.metadata?.paintedPanorama&&wood?[[hills,0],[wood,1]]:[];};
 const make=(old,kind)=>{
  const m=new ShaderMaterial('look-far-'+(kind?'wood':'hills'),scene,{vertexSource:VERTEX(light),fragmentSource:FRAGMENT(light)},{attributes:['position','uv','uv2'],uniforms:['world','viewProjection','lkKind',...light.names],samplers:['uTex','lkAirMap',...light.samplers],needAlphaBlending:true});
  m.backFaceCulling=old.backFaceCulling;m.disableDepthWrite=true;m.sideOrientation=old.sideOrientation;
  // The theme goes on writing its tints of the hour into whatever the ring wears, and the water reads them there: both materials keep them in the same place, so that either is right when it is put on.
  for(const list of ['_colors3','_floats','_vectors2'])if(old[list])m[list]=old[list];
  light.wear(m);m.onBindObservable.add(()=>{const e=m.getEffect();if(!e)return;e.setFloat('lkKind',kind);const own=old._textures?.uTex;if(own)e.setTexture('uTex',own);e.setTexture('lkAirMap',air);});
  return m;
 };
 // Put on only when painting, picture and program are there: until then the ring stays as it was.
 function dress(){
  if(disposed||!on||!air||put.length)return;const list=rings();if(!list.length||!list.every(([mesh])=>mesh.material?._textures?.uTex?.isReady?.()))return;
  made??=list.map(([mesh,kind])=>({mesh,old:mesh.material,own:make(mesh.material,kind)}));
  if(!made.every(r=>r.own.isReady(r.mesh,false)))return;put=made;for(const r of put)r.mesh.material=r.own;
 }
 function undress(){for(const r of put)if(!r.mesh.isDisposed?.()&&r.mesh.material===r.own)r.mesh.material=r.old;put=[];}
 const ready=Promise.resolve().then(()=>grey(asset(FAR_AIR.name))).then(data=>{
  if(disposed||scene.isDisposed)return;air=new RawTexture(data,FAR_AIR.width,FAR_AIR.height,Constants.TEXTUREFORMAT_R,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);air.name='look-far-air';air.wrapU=Texture.WRAP_ADDRESSMODE;air.wrapV=Texture.CLAMP_ADDRESSMODE;dress();
 }).catch(error=>console.warn('[MoonForest look] the distance stays as it was',error));
 return {
  ready,glsl:LOOK_FAR_GLSL,get air(){return air;},get worn(){return put.length>0;},
  wear(want){if(want===on)return;on=want;if(on)dress();else undress();},
  // Looks once a frame whether painting and program are there, until it is on.
  update(){if(on&&!put.length&&air)dress();},
  dispose(){if(disposed)return;disposed=true;undress();for(const r of made??[]){r.own._colors3={};r.own._floats={};r.own._vectors2={};r.own.dispose();}made=null;air?.dispose();air=null;},
 };
}
