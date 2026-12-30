// What still water shows of the far world, worked out in the shader (0.4, 2026-12-30): the game's own sky (sky.js), its painted mountains and its
// painted wood (mountain-backdrop.js), from the very same pictures and colours, so that above and below belong together at every hour and in every weather.
// Nothing is copied: each frame the numbers are read out of those materials. Two pictures more a pixel where the look runs low over the water, one where it does not.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {LOW_SUN_COLOURS,lowSunGlsl} from '../../low-sun.js';

export const WATER_SKY_UNIFORMS=Object.freeze(['wsHorizon','wsNight','wsGlow','wsMoon','wsSun','wsDrift','wsImage','wsTurn','wsCloud','wsHillTint','wsHillHaze','wsHillGlow','wsHillImage','wsWoodTint','wsWoodHaze','wsWoodGlow','wsWoodGround','wsWoodImage','wsRing','wsHave','wsAir','wsLow']);
export const WATER_SKY_SAMPLERS=Object.freeze(['wsCloudMap','wsHillMap','wsWoodMap','wsRingMap','wsAirMap']);
export const WATER_SKY_GLSL=`
uniform vec3 wsHorizon;uniform vec4 wsNight;uniform vec3 wsGlow;uniform vec3 wsMoon;uniform vec3 wsSun;uniform vec2 wsDrift;uniform vec2 wsImage;uniform vec4 wsTurn;uniform float wsCloud;
uniform vec3 wsHillTint;uniform vec4 wsHillHaze;uniform vec3 wsHillGlow;uniform vec2 wsHillImage;uniform vec3 wsWoodTint;uniform vec4 wsWoodHaze;uniform vec3 wsWoodGlow;uniform vec3 wsWoodGround;uniform vec2 wsWoodImage;uniform vec4 wsRing;uniform float wsHave;
uniform sampler2D wsCloudMap;uniform sampler2D wsHillMap;uniform sampler2D wsWoodMap;uniform sampler2D wsRingMap;uniform sampler2D wsAirMap;uniform float wsAir;uniform vec4 wsLow[${LOW_SUN_COLOURS}];
vec3 wsPicture(vec3 c,vec2 how){c=clamp(c*how.x,0.,1.);return mix(c,c*c*(3.-2.*c),how.y);}
vec2 wsSpin(vec2 v,vec2 cs){return vec2(cs.x*v.x-cs.y*v.y,cs.y*v.x+cs.x*v.y);}
// sky.js in fewer words: one layer of cloud, no stars. In two steps, so that whoever asks for it only here and there can say himself how the place in the clouds' picture runs: where it is, and what is seen there with this cloud.
// (laid side by side as in the sky; its joint wanders here by arithmetic, not by a look at the noise)
vec2 wsCloudAt(vec3 d){d.xz=wsSpin(d.xz,wsTurn.xy);vec2 at=d.xz/(clamp(d.y,0.,1.)+.35)*.28+wsDrift,joint=abs(fract(at+.5)-.5);return at+(1.-smoothstep(.015,.07,min(joint.x,joint.y)))*.01*sin(at.yx*vec2(113.,89.)+at*31.);}
vec3 wsSkyOf(vec3 d,vec3 cl){
 d.xz=wsSpin(d.xz,wsTurn.xy);float h=clamp(d.y,0.,1.);
 vec3 mid=mix(vec3(.42,.68,.90),vec3(.44,.50,.58),wsCloud*.72),zenith=mix(vec3(.16,.40,.74),vec3(.22,.28,.40),wsCloud*.78),c=mix(wsHorizon,mid,smoothstep(0.,.24,h));c=mix(c,zenith,smoothstep(.20,.82,h));
 float gray=dot(cl,vec3(.299,.587,.114));cl=mix(cl,vec3(gray*.76),wsCloud);
 float body=clamp(mix(smoothstep(-.34,-.04,cl.r-cl.b),.86,wsCloud*.45),0.,1.),lift=clamp(smoothstep(-.26,.04,cl.r-cl.b)*.85+h*.22,0.,1.);
 vec3 cool=mix(vec3(.66,.76,.90),vec3(.42,.47,.55),wsCloud*.75),warm=mix(vec3(1.,.98,.92),vec3(.76,.80,.85),wsCloud*.78);
 ${lowSunGlsl({row:'wsLow',way:'d',sun:'wsSun',h:'h',edge:'wsHorizon',sky:'c',warm:'warm',cool:'cool'})}
 vec3 bank=mix(cool,warm,lift);
 c=mix(c,bank,smoothstep(.04,.24,h)*smoothstep(.98,.32,h)*body*mix(.82,.92,wsCloud));
 float low=1.-smoothstep(0.,.5,h);c+=wsGlow*low*low*(.48+.52*clamp(dot(normalize(d.xz+1e-4),vec2(-.78,.62)),0.,1.));
 c=mix(c,c*vec3(.42,.50,.82),wsNight.x*.76);
 float m=dot(d,wsMoon);c+=(vec3(.98,.95,.84)*smoothstep(.9966,.9984,m)*(1.-wsCloud*.8)+vec3(.15,.18,.26)*smoothstep(.93,1.,m))*(wsNight.x*(1.-wsNight.w));
 return wsPicture(c,wsImage);
}
vec3 waterSky(vec3 d){return wsSkyOf(d,texture2D(wsCloudMap,wsCloudAt(d),1.).rgb);}
// The ring of the wood in one direction. The line has 256 posts and cannot be read smoothly by the chip (whole floats), so it is done here, between the two nearest: read post by post every 1.4 degrees of the wood showed one and the same column of
// the painting, a mosaic of blocks as wide as a horse's head in still water (seen on the author's PC, 2026-12-30, 21:25). Where the painting begins anew its place jumps by whole pictures: that is no way to go.
vec4 wsPost(vec2 at){float x=(atan(at.y,at.x)*.15915494+.5)*256.-.5,i=floor(x);vec4 a=texture2D(wsRingMap,vec2((i+.5)/256.,.5)),b=texture2D(wsRingMap,vec2((i+1.5)/256.,.5));b.z+=floor(a.z-b.z+.5);return mix(a,b,x-i);}
// The painted rings, where the way of the light runs low. p: the place on the water, d: the way it goes on, soft: how much the water blurs what it shows (1 a mirror, 8 beaten by rain: then no leaf of the painting is left to break into dots).
vec3 waterFar(vec3 p,vec3 d,vec3 sky,float soft){
 if(wsHave<.5||d.y>.22)return sky;
 vec2 w=normalize(d.xz+1e-5);float up=d.y/max(1e-4,length(d.xz));
 // the wood stands on the land: its ring has a place and a height for every direction (wsRingMap: distance, top, how far along the picture, how solid)
 float b=dot(p.xz,w),q=dot(p.xz,p.xz),r=wsRing.y,far=-b+sqrt(max(0.,b*b-q+r*r));vec2 at=p.xz+w*far;vec4 ring=wsPost(at);
 r=ring.x;far=-b+sqrt(max(0.,b*b-q+r*r));at=p.xz+w*far;ring=wsPost(at);
 float v=(p.y+up*far-wsRing.z)/max(1.,ring.y-wsRing.z),solid=0.;vec3 wood=vec3(0.);
 if(v<1.&&v>0.){
  vec2 uv=vec2(ring.z,v);vec4 tree=textureGrad(wsWoodMap,uv,vec2(.0012*soft,0.),vec2(0.,.0030*soft));solid=smoothstep(.03,.10,tree.a)*ring.w;
  if(solid>.01){
   // lit and veiled as the ring itself is (sky-far.js); until its mask has come, as the game had it
   if(wsAir>.5)wood=lkShow(lkPainted(tree.rgb,texture2D(wsAirMap,lkAirIn(uv,1.)).r,v,1.,d,wsRing.y,texture2D(lkTile,vec2(uv.x*.31,uv.y*.22)).r,at));
   else{vec3 c=mix(tree.rgb,max(tree.rgb,vec3(.12,.16,.10)),.22)*wsWoodTint+wsWoodGlow*smoothstep(.45,.95,v)*.24;c=mix(c,wsWoodGround,smoothstep(.18,0.,v)*.62);wood=wsPicture(mix(c,wsWoodHaze.rgb,clamp(wsWoodHaze.a,0.,.82)),wsWoodImage);}
  }
 }
 // the mountains stand as far off as the sky; behind the wood nobody asks for them
 if(solid<.98){
  vec2 t=wsSpin(w,wsTurn.zw);float a=atan(t.y,t.x)*.15915494;vec2 hv=vec2(a*6.,(up*140./wsRing.x+10.)/31.);
  vec4 hill=textureGrad(wsHillMap,hv,vec2(.0016*soft,0.),vec2(0.,.0024*soft));float on=smoothstep(.015,.06,hill.a)*step(hv.y,1.);
  if(on>.01){
   vec3 c;if(wsAir>.5)c=lkShow(lkPainted(hill.rgb,texture2D(wsAirMap,lkAirIn(hv,0.)).r,clamp(hv.y,0.,1.),0.,d,1.,texture2D(lkTile,vec2(hv.x*.31,hv.y*.22)).r,d.xz*500.));
   else{c=hill.rgb*wsHillTint+wsHillGlow*smoothstep(.32,.94,hv.y)*.36;c=wsPicture(mix(c,wsHillHaze.rgb,clamp(wsHillHaze.a+smoothstep(.42,.04,hv.y)*.30,0.,.9)),wsHillImage);}
   sky=mix(sky,c,on);
  }
 }
 return mix(sky,wood,solid);
}
`;
// The wood's ring as a line of numbers, one for each direction seen from the middle of the map.
export const RING_POSTS=256;
export function ringLine(mesh){
 const p=mesh.getVerticesData('position'),uv=mesh.getVerticesData('uv'),uv2=mesh.getVerticesData('uv2'),n=65,size=RING_POSTS,out=new Float32Array(size*4),post=[];
 for(let i=0;i<n;i++){const o=i*6;post.push({a:Math.atan2(p[o+2],p[o]),r:Math.hypot(p[o],p[o+2]),bottom:p[o+1],top:p[o+4],u:uv[i*4],fade:uv2?uv2[i*4]:1});}
 for(let k=0;k<size;k++){
  const a=((k+.5)/size-.5)*Math.PI*2,f=((a<0?a+Math.PI*2:a)/(Math.PI*2))*(n-1),i=Math.min(n-2,Math.floor(f)),t=f-i,A=post[i],B=post[i+1],m=(u,v)=>u+(v-u)*t;
  out[k*4]=m(A.r,B.r);out[k*4+1]=m(A.top,B.top);out[k*4+2]=m(A.u,B.u);out[k*4+3]=m(A.fade,B.fade);
 }
 return {data:out,size,bottom:post[0].bottom,base:Math.min(...post.map(q=>q.r))};
}
// One reader for all water shaders of a map. write(effect) puts everything into a shader that is bound.
// far(): the painted distance in the air of the hour (ctx.far, sky-far.js), or null.
export function createWaterSky({scene,map,far:distance=()=>null}){
 const none=RawTexture.CreateRGBATexture(new Uint8Array([140,179,207,0]),1,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE);none.name='look-water-none';
 const zero=new Color3(0,0,0),one=new Vector2(1,0),down=new Vector3(0,-1,0),night=new Vector4(0,0,0,0),white=new Color3(1,1,1),noon=new Float32Array(LOW_SUN_COLOURS*4);
 let ring=null,ringOf=null,ringMode=null,far=null;
 const sky=()=>map.sky?.material??null,hills=()=>map.mountains?.metadata?.paintedPanorama?map.mountains:null;
 function ready(){
  const h=hills(),mid=h?.metadata.midgroundRing;far=null;if(!mid||mid.isDisposed?.())return;
  const mode=mid.metadata?.mode;if(ringOf!==mid||ringMode!==mode){ring?.dispose();const line=ringLine(mid);ring=new RawTexture(line.data,line.size,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT);ring.name='look-water-ring';ring.wrapU=Texture.WRAP_ADDRESSMODE;ring.wrapV=Texture.CLAMP_ADDRESSMODE;ringOf=mid;ringMode=mode;ring.look=line;}
  far=h;
 }
 ready();
 const tex=(m,name)=>{const t=m?._textures?.[name];return t&&t.isReady?.()?t:none;};
 return {
  textures:()=>[none,ring],ready,
  write(e){
   const s=sky(),open=!map.cave&&s,c=s?._colors3,v3=s?._vectors3,v2=s?._vectors2;
   e.setColor3('wsHorizon',open?c.horizon:zero);const n=open?s._vectors4.skyNight:night;e.setFloat4('wsNight',n.x,n.y,n.z,n.w);const g=open?v3.skyGlow:down;e.setFloat3('wsGlow',open?g.x:0,open?g.y:0,open?g.z:0);
   e.setVector3('wsMoon',open?v3.moonDirection:down);e.setVector3('wsSun',open?v3.sunDirection:down);e.setVector2('wsDrift',open?v2.drift:one);e.setVector2('wsImage',open?v2.imageProcessing:one);e.setFloat('wsCloud',open?s._floats.weatherCloud:0);e.setArray4('wsLow',open&&s._vectors4Arrays?.lowSun||noon);
   const a=map.sky?.mesh?.rotation?.y??0,b=far?.rotation?.y??0;
   // From the world into the picture: turned back by what the dome and the mountains are turned.
   e.setFloat4('wsTurn',Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b));
   e.setTexture('wsCloudMap',open?tex(s,'cloudMap'):none);const veil=open?distance()?.air:null,has=!!veil?.isReady?.();e.setFloat('wsAir',has?1:0);e.setTexture('wsAirMap',has?veil:none);
   const h=open&&far&&far.isEnabled()?far.material:null,w=h?far.metadata.midgroundMaterial:null;e.setFloat('wsHave',h&&w&&ring?1:0);
   if(h&&w&&ring){
    const hc=h._colors3,wc=w._colors3;e.setColor3('wsHillTint',hc.uTint);e.setFloat4('wsHillHaze',hc.uHaze.r,hc.uHaze.g,hc.uHaze.b,h._floats.uHazeStrength);e.setColor3('wsHillGlow',hc.uSunGlow);e.setVector2('wsHillImage',h._vectors2.uImageProc);
    e.setColor3('wsWoodTint',wc.uTint);e.setFloat4('wsWoodHaze',wc.uHaze.r,wc.uHaze.g,wc.uHaze.b,w._floats.uHazeStrength);e.setColor3('wsWoodGlow',wc.uSunGlow);e.setColor3('wsWoodGround',wc.uGroundBlend);e.setVector2('wsWoodImage',w._vectors2.uImageProc);
    e.setFloat4('wsRing',far.scaling.y,ring.look.base,ring.look.bottom,0);e.setTexture('wsHillMap',tex(h,'uTex'));e.setTexture('wsWoodMap',tex(w,'uTex'));e.setTexture('wsRingMap',ring);
   }else{e.setColor3('wsHillTint',white);e.setTexture('wsHillMap',none);e.setTexture('wsWoodMap',none);e.setTexture('wsRingMap',none);}
  },
  dispose(){none.dispose();ring?.dispose();ring=null;ringOf=null;far=null;},
 };
}
