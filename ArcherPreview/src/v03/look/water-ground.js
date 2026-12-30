// What the ground has to know of water (L4 for L1's ground shader, 2026-12-30): the bed of the stream, its wet bank, and the wet land and the puddles after rain.
// It is text for the ground's own shader, not a second ground: no draw, no sheet, no seam. Dry and away from the stream it is one comparison.
//   vec4 waterSite(vec3 p,float hollow)       x: metres under water (>0) or above it (<0; -9 far from any), y: wet 0..1, z: puddle 0..1, w: how deep the puddle is 0..1.   hollow 0..1: 1 in the deepest rut
//   vec2 waterBend(vec3 p,vec3 toEye,vec4 s)  add this to the x,z the bed is painted from: it seems to rise and to sway under the ripples
//   void waterAlbedo(inout vec3 albedo,vec3 p,vec4 s)                                          before the light, linear: wet is darker and fuller
//   void waterLight(inout vec3 color,vec3 p,vec3 n,vec3 toEye,vec4 s,float sunny)              after the light, linear, before the air: the web of light on the bed, the glint on wet, the sky and the rain in puddles.   sunny 0..1: is this place in the sun
// The numbers: waterGround(ctx).each(four,picture,matrix) hands every value to whatever writes them (an effect, a uniform buffer).
// Lifetime: shared by everybody who asks for the same visit of a map; the last release() disposes it. How wet the land is outlives a change of map (two plain numbers).
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {MaterialPluginBase} from '@babylonjs/core/Materials/materialPluginBase.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js';
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector.js';
import {PLAINS_STREAM} from '../../great-plains-layout-base.js';
import {skinTile,streamLine,wetRuns,calm} from './water-shape.js';

// Metres. One can walk through it (the author, 2026-12-30): 37 cm in the middle at the spring, 34 at the far end, under the knee everywhere; until 11:00 it stood seven centimetres higher.
export const STREAM_LEVEL=share=>-.26-.03*share;
// Where water runs over the land itself. The forest: a thin thread out of the cave's mouth, over the clearing, into the hollow in the wood (the places the old quest calls the watercourse lie on it). [x, z, half its width]
export const RILL=Object.freeze([[28,-41.9,.26],[28.25,-40.2,.20],[27.5,-38.2,.24],[27.3,-36.6,.17],[25.9,-34.4,.24],[25.4,-33.1,.16],[24.0,-31.0,.23],[22.9,-29.2,.17],[22.5,-26.6,.22],[23.4,-24.2,.34],[24.4,-22.3,1.15],[24.6,-21.3,.8]]);
// The village: round the well it never quite dries. x, z, how far, how wet.
// The shaft was measured on the model at the water's height: its middle and its inner stones.
export const WELL=Object.freeze({x:.20,z:0,y:.42,r:.97,wet:Object.freeze([.20,0,2.55,.80]),lid:Object.freeze([1.35,2.6,.95,1])});
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v;
export const WATER_GROUND_VALUES=Object.freeze(['wgBox','wgWet','wgHow','wgSunWay','wgLow','wgHigh','wgSpot']);
export const WATER_GROUND_SAMPLERS=Object.freeze(['wgLine','wgSkin','wgMirror']);
export const WATER_GROUND_MATRIX='wgMirrorView';
// The functions alone; the declarations of the uniforms are apart, for a ground that keeps them in a buffer of its own.
export const WATER_GROUND_DECLARE=WATER_GROUND_VALUES.map(n=>`uniform vec4 ${n};`).join('')+`uniform mat4 ${WATER_GROUND_MATRIX};`;
export const WATER_GROUND_PICTURES=WATER_GROUND_SAMPLERS.map(n=>`uniform sampler2D ${n};`).join('');
export const WATER_GROUND_GLSL=(`
float wgHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 waterSite(vec3 p,float hollow){
 vec4 s=vec4(-9.,0.,0.,0.);
 if(p.x>wgBox.x&&p.x<wgBox.y&&p.z>wgBox.z&&p.z<wgBox.w){
  vec4 r=texture2D(wgLine,vec2((p.z-wgBox.z)/(wgBox.w-wgBox.z),.5));float off=abs(p.x-wgLow.w-r.x);
  if(wgHow.w>.5){
   // a thread of water on the open ground: no depth, only a skin that runs
   if(off<r.z*3.2){float n=texture2D(wgSkin,p.xz*.55).b,w=r.z*(.30+1.35*n);s.z=1.-smoothstep(w*.62,w,off);s.w=mix(.45,1.,smoothstep(.45,.85,r.z))*s.z;s.y=1.-smoothstep(w*.7,r.z*(1.3+2.2*n)+.10,off);}
  }else if(off<r.z){float n=texture2D(wgSkin,p.xz*.83).b,near=1.-smoothstep(r.z-1.2,r.z,off);s.x=mix(-9.,r.y-p.y,step(.02,near));s.y=(1.-smoothstep(.0,.10+.22*n,-s.x))*near;}
 }
 if(wgSpot.w>0.){float d=length(p.xz-wgSpot.xy);if(d<wgSpot.z*1.4){float n=texture2D(wgSkin,p.xz*.42+.1).b;s.y=max(s.y,wgSpot.w*(1.-smoothstep(wgSpot.z*.45,wgSpot.z,d+(n-.5)*1.5)));}}
 if(wgWet.x+wgWet.y>.004&&s.x<0.){
  float g=texture2D(wgSkin,p.xz*.19+.23).b,f=texture2D(wgSkin,p.xz*.71).b;vec3 q=normalize(cross(dFdx(p),dFdy(p)));
  s.y=max(s.y,clamp(wgWet.x*1.9-(1.-wgWet.x)*(.55*f+.35*(1.-hollow)),0.,1.));
  float full=hollow*1.05+(g-.5)*.95-(1.-wgWet.y)*1.10-.32,pool=smoothstep(0.,.040,full)*smoothstep(.980,.993,abs(q.y));if(pool>s.z){s.z=pool;s.w=clamp(full*2.0,0.,1.);}
 }
 return s;
}
vec2 waterBend(vec3 p,vec3 toEye,vec4 s){
 if(s.x<=0.)return vec2(0.);vec2 r=texture2D(wgSkin,p.xz*.62+wgWet.w*vec2(.020,-.047)).rg*2.-1.;return (toEye.xz/max(.3,toEye.y)*.26+r*.34)*min(s.x,.6);
}
void waterAlbedo(inout vec3 c,vec3 p,vec4 s){
 float k=max(s.y,s.z);if(k<=0.)return;float l=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(l),c,1.+.25*k))*mix(1.,.56,k);c*=mix(vec3(1.),vec3(.74,.80,.70),s.w*s.z);
}
void waterLight(inout vec3 c,vec3 p,vec3 n,vec3 toEye,vec4 s,float sunny){
 if(s.x>.004){
  // under water: the light that the ripples gather, a thin moving web, brightest a hand deep
  float t=wgWet.w,k=wgHow.z*sunny*smoothstep(.01,.07,s.x)*(1.-smoothstep(.14,.44,s.x))*(.35+1.1*smoothstep(.36,.66,texture2D(wgSkin,p.xz*.11+.4).b));
  if(k>.01){float a=texture2D(wgSkin,p.xz*.47+vec2(t*.017,-t*.026)).a,b=texture2D(wgSkin,p.xz*.39+vec2(-t*.015,-t*.021)+.37).a;c*=1.+k*(1.25*smoothstep(.40,.86,min(a,b))-.10);}
  return;
 }
 float wet=s.y*(1.-s.z);
 if(wet>.01&&wgHow.x>.0){
  // wet earth, stone and leaf: one crisp glint where it is smooth, a thin sheen of the sky where one looks along it
  // (the earth's own grain breaks it up: a flat place never lights up as one patch)
  vec4 q=texture2D(wgSkin,p.xz*2.3+.17);vec3 m=normalize(n+vec3(q.r-.5,0.,q.g-.5)*1.5);float h=dot(m,normalize(toEye+wgSunWay.xyz)),e=max(fwidth(h),.006);c+=wgSunWay.w*sunny*wgHow.x*wet*wet*smoothstep(.978-e,.978+e,h)*smoothstep(.50,.66,q.b)*vec3(.30,.29,.25);
  float flat_=clamp(dot(n,toEye),0.,1.),g=1.-flat_;g*=g;
  // not where the look runs flat over it: there the blades of the meadow stand before the wet ground, and they have no such sheen
  c=mix(c,wgLow.rgb,.30*wgHow.x*wet*g*g*smoothstep(.09,.24,flat_));
 }
 if(s.z>.01){
  // a puddle: flat, so it has the sky in it; the rain draws rings, the wind only shivers
  vec2 lean=wgHow.w<.5?(texture2D(wgSkin,p.xz*.9+wgWet.w*vec2(.05,.03)).rg*2.-1.)*.035:(texture2D(wgSkin,vec2(p.x*1.5,p.z*.42-wgWet.w*.12)).rg*2.-1.)*vec2(.13,.06)+(texture2D(wgSkin,vec2(p.x*2.9,p.z*.8-wgWet.w*.30)+.4).rg*2.-1.)*vec2(.09,.05);if(wgHow.w>.5)lean*=mix(1.,.16,smoothstep(.6,.95,s.w));
  if(wgWet.z>.02){vec2 g=p.xz/.34,q=floor(g);float h=wgHash(q),go=wgWet.w*(.9+.5*h)+h*7.,m=floor(go),age=fract(go);vec2 d=(fract(g)-.5-(vec2(wgHash(q+m*3.1),wgHash(q+m*5.7+3.))*.5-.25))*.34;float l=length(d)+1e-4,k=(l-age*.15)/(.016+.03*age);lean+=step(wgHash(q+m*1.7+9.),wgWet.z)*d/l*sin(k*1.9)*exp(-k*k)*(1.-age)*(1.-age)*.9;}
  vec3 r=reflect(-toEye,normalize(vec3(lean.x,1.,lean.y)));r.y=abs(r.y);float low=clamp(toEye.y,0.,1.),shows=clamp(.05+.95*pow(1.-low,3.),0.,1.);
  // sky above, and low down the dark of the trees that stand round about (wgHigh.w: how many)
  vec3 sky=mix(wgLow.rgb,wgHigh.rgb,smoothstep(.05,.75,r.y));sky=mix(sky,sky*vec3(.10,.15,.10),wgHigh.w*(1.-smoothstep(mix(.16,.40,wgHow.w),mix(.42,.72,wgHow.w),r.y+(texture2D(wgSkin,r.xz*.7).b-.5)*.36)));vec4 m=wgMirrorView*vec4(p,1.);
  if(wgHow.y>.001&&m.w>0.){vec4 near=texture2D(wgMirror,m.xy/m.w*.5+.5+lean*.5);sky=mix(sky,pow(near.rgb/max(near.a,.01),vec3(2.2)),near.a*wgHow.y);}
  float sun=dot(normalize(r),wgSunWay.xyz);sky+=wgSunWay.w*sunny*smoothstep(.985,.990,sun)*vec3(1.4,1.3,1.1);
  c=mix(c,sky,shows*s.z*mix(.55,1.,s.w));
 }
}
`).replace(/\/\/[^\n]*/g,'');
// How wet the land is: the film on everything, and the hollows that hold water. The film goes in minutes, the hollows much later; the sun is quicker than the night.
const land={film:0,full:0,at:0};
export function rainOn(dt,rain,sunny,state=land){
 if(rain>.05){state.film=Math.min(1,state.film+dt*rain/9);state.full=Math.min(1,state.full+dt*rain/42);}
 else{const dry=.35+.65*clamp(sunny);state.film=Math.max(0,state.film-dt*dry/95);state.full=Math.max(0,state.full-dt*dry/260);}
 return state;
}
export const landWet=()=>land;
/** The stream as a line of numbers over z: x of its middle, its level, how far its bank goes; the level -9 where it runs under the ground. */
export function streamTable(run,size=512){
 const rows=run.rows,z0=rows[0].z-2,z1=rows.at(-1).z+2,out=new Float32Array(size*4);let i=0;
 for(let k=0;k<size;k++){const z=z0+(z1-z0)*(k+.5)/size;while(i<rows.length-2&&rows[i+1].z<z)i++;const a=rows[i],b=rows[i+1],t=clamp((z-a.z)/Math.max(1e-4,b.z-a.z)),slant=Math.min(2,1/Math.max(.5,Math.abs(a.tz)));out[k*4]=a.x+(b.x-a.x)*t-80;out[k*4+1]=a.y+(b.y-a.y)*t;out[k*4+2]=(Math.max(a.wide[0],a.wide[1])+1.6)*slant;out[k*4+3]=1;}
 let x0=1e9,x1=-1e9;for(const r of rows){x0=Math.min(x0,r.x);x1=Math.max(x1,r.x);}
 return {data:out,size,side:80,box:[x0-9,x1+9,z0,z1]};
}
/** The same for a thread of water over open ground: x of its middle and half its width, for every z (it always runs on in z). */
export function rillTable(points,size=256){
 const line=streamLine(points.map(p=>[p[0],p[1]]),{step:.1,level:()=>0}),z0=points[0][1],z1=points.at(-1)[1],side=25,out=new Float32Array(size*4);let i=0;
 for(let k=0;k<size;k++){const z=z0+(z1-z0)*(k+.5)/size;while(i<line.length-2&&line[i+1].z<z)i++;let j=0;while(j<points.length-2&&points[j+1][1]<z)j++;const t=clamp((z-points[j][1])/(points[j+1][1]-points[j][1])),ends=Math.min(1,(z-z0)/.5+.3,(z1-z)/.6);out[k*4]=line[i].x-side;out[k*4+1]=0;out[k*4+2]=(points[j][2]+(points[j+1][2]-points[j][2])*t)*Math.max(.02,ends)*Math.min(1.6,1/Math.max(.55,Math.abs(line[i].tz)));out[k*4+3]=1;}
 return {data:out,size,side,box:[17,33,z0,z1]};
}
const half=(()=>{const f=new Float32Array(1),i=new Int32Array(f.buffer);return v=>{f[0]=v;const x=i[0],s=(x>>16)&0x8000,e=((x>>23)&255)-112;if(e<=0)return s;if(e>=31)return s|0x7bff;return s|(e<<10)|((x>>13)&0x3ff);};})();
const shared=new WeakMap();
export function waterGround(ctx){
 let one=shared.get(ctx.map);if(one){one.users++;return one.face;}
 const {scene,map,options}=ctx,own=[],plains=map.mapId==='great-plains',pick=x=>(own.push(x),x);
 const skin=pick(new RawTexture(skinTile(128),128,128,Constants.TEXTUREFORMAT_RGBA,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE));skin.name='look-water-skin';skin.wrapU=skin.wrapV=Texture.WRAP_ADDRESSMODE;skin.anisotropicFilteringLevel=4;
 const none=pick(RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene,false,false,Texture.NEAREST_SAMPLINGMODE));none.name='look-water-empty';
 let run=null,line=none,box=[1,-1,1,-1],side=80,thread=false;const spot=map.mapId==='village'?WELL.wet:[0,0,0,0];
 const table_=table=>{const bits=new Uint16Array(table.data.length);for(let i=0;i<bits.length;i++)bits[i]=half(table.data[i]);const t=pick(new RawTexture(bits,table.size,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT));t.name='look-water-line';t.wrapU=t.wrapV=Texture.CLAMP_ADDRESSMODE;box=table.box;side=table.side;return t;};
 if(map.mapId==='monster-forest'){line=table_(rillTable(RILL));thread=true;}
 if(plains){
  const heightAt=(x,z)=>map.terrain.heightAt(x,z),runs=wetRuns(streamLine(PLAINS_STREAM,{step:.5,level:STREAM_LEVEL}),heightAt);run=calm(runs.reduce((a,b)=>b.rows.length>a.rows.length?b:a));
  line=table_(streamTable(run));
 }
 const way=new Vector3(0,1,0),face={
  run,box,thread,skin,mirror:none,mirrorView:Matrix.Identity(),mirrorOn:0,land,
  // The way to the sun of the sky (it wanders with the hour) or to the moon, a little lowered at noon, so that water finds it at every hour.
  sunWay:way,
  update(dt){
   const rm=scene.metadata?.v03Remaster,night=ctx.sun.night>.42,at=(night?rm?.moonDir:rm?.sunDir)??null,yaw=map.sky?.mesh?.rotation?.y??0;
   if(at&&at[1]>.02){const c=Math.cos(yaw),s=Math.sin(yaw);way.set(at[0]*c+at[2]*s,Math.min(.62,at[1]),-at[0]*s+at[2]*c).normalize();}else way.copyFrom(ctx.sun.toward);
   rainOn(dt,map.cave?0:ctx.weather.rain,(1-ctx.sun.night)*(1-clamp(ctx.weather.cloud/.74)));land.at=(land.at+dt)%600;
  },
  each(four,picture,matrix){
   const w=ctx.weather,shut=clamp(w.cloud/.74),night=ctx.sun.night,c=ctx.sun.color,k=ctx.light?.uniforms,A=k?.lkSkyA,Y=k?.lkSkyY,f=k?.lkFar;
   four('wgBox',box[0],box[1],box[2],box[3]);four('wgWet',land.film,land.full,w.rain,land.at);
   four('wgHow',options.on('rough')?1:0,options.on('mirror')?face.mirrorOn:0,(1-shut)*(1-night),thread?1:0);
   four('wgSunWay',way.x,way.y,way.z,(1-shut)*(night>.42?.35:Math.max(.25,(c.r+c.g+c.b)/3*1.3)));
   four('wgLow',f?f.x:.4,f?f.y:.5,f?f.z:.6,side);four('wgHigh',A?Math.max(0,A.x+Y.x):.2,A?Math.max(0,A.y+Y.y):.35,A?Math.max(0,A.z+Y.z):.6,thread?1:map.mapId==='village'?.75:.6);
   four('wgSpot',spot[0],spot[1],spot[2],spot[3]);picture('wgLine',line);picture('wgSkin',skin);picture('wgMirror',face.mirror);matrix(WATER_GROUND_MATRIX,face.mirrorView);
  },
  // For a ShaderMaterial: names for its lists, and a writer for onBindObservable.
  uniforms:[...WATER_GROUND_VALUES,WATER_GROUND_MATRIX],samplers:WATER_GROUND_SAMPLERS,glsl:WATER_GROUND_DECLARE+WATER_GROUND_PICTURES+WATER_GROUND_GLSL,
  bind(effect){face.each((n,x,y,z,w)=>effect.setFloat4(n,x,y,z,w),(n,t)=>effect.setTexture(n,t),(n,m)=>effect.setMatrix(n,m));},
  release(){if(--one.users>0)return;shared.delete(ctx.map);for(const o of own)o.dispose();own.length=0;},
 };
 one={users:1,face};shared.set(ctx.map,one);return face;
}

// ---- today's ground wears it as a plugin (until the new ground is there, and with "표면 질감" off). Two of them: the paint before the light, the glints after it.
const lin='pow(max(color.rgb,vec3(0.)),vec3(2.2))';
class WetPaint extends MaterialPluginBase{
 constructor(material,face){super(material,'LookWaterPaint',307,{LOOK_WATER:true},true,true);this.doNotSerialize=true;this.face=face;}
 getClassName(){return 'LookWaterPaint';}
 getUniforms(){return {ubo:[...WATER_GROUND_VALUES.map(name=>({name,size:4,type:'vec4'})),{name:WATER_GROUND_MATRIX,size:16,type:'mat4'}],fragment:WATER_GROUND_DECLARE};}
 getSamplers(list){list.push(...WATER_GROUND_SAMPLERS);}
 getActiveTextures(list){list.push(this.face.skin);}
 bindForSubMesh(buffer){this.face.each((n,x,y,z,w)=>buffer.updateFloat4(n,x,y,z,w),(n,t)=>buffer.setTexture(n,t),(n,m)=>buffer.updateMatrix(n,m));}
 getCustomCode(type){return type!=='fragment'?null:{CUSTOM_FRAGMENT_DEFINITIONS:WATER_GROUND_PICTURES+WATER_GROUND_GLSL,CUSTOM_FRAGMENT_BEFORE_FOG:`
  vec4 lookWater=waterSite(vPositionW,clamp((baseColor.a*255.-64.)/191.,0.,1.)*.62);
  {// the bed and the bank in place of the stain that is painted there today
   if(lookWater.x>-1.&&wgHow.w<.5){vec2 b=waterBend(vPositionW,normalize(vEyePosition.xyz-vPositionW),lookWater);vec2 q=vPositionW.xz+b;float n=texture2D(wgSkin,q*.23).b,m=texture2D(wgSkin,q*1.7).b,k=texture2D(wgSkin,q*.9+.4).a;
    vec3 sand=mix(vec3(.50,.45,.33),vec3(.63,.57,.42),n),stone=mix(vec3(.38,.39,.36),vec3(.66,.63,.55),m);vec3 bed=mix(sand,stone,smoothstep(.62,.30,k));float up=smoothstep(.10,.42,-lookWater.x+(n-.5)*.22);color.rgb=mix(bed,mix(color.rgb,vec3(.44,.50,.27),.75*(1.-smoothstep(.42,.60,-lookWater.x))),up);}
   vec3 c=${lin};waterAlbedo(c,vPositionW,lookWater);color.rgb=pow(c,vec3(1./2.2));}`};}
}
class WetShine extends MaterialPluginBase{
 constructor(material){super(material,'LookWaterShine',318,{LOOK_WATER_SHINE:true},true,true);this.doNotSerialize=true;}
 getClassName(){return 'LookWaterShine';}
 getCustomCode(type){return type!=='fragment'?null:{CUSTOM_FRAGMENT_BEFORE_FOG:`
  {vec3 c=${lin};float sunny=1.;
   #ifdef MOONFOREST_VILLAGE_TOON
   sunny=villageGroundShadow;
   #endif
   waterLight(c,vPositionW,normalize(normalW),normalize(vEyePosition.xyz-vPositionW),lookWater,sunny);color.rgb=pow(max(c,vec3(0.)),vec3(1./2.2));}`};}
}
export function wetOldGround(material,face){
 let paint=material.pluginManager?.getPlugin('LookWaterPaint'),shine=material.pluginManager?.getPlugin('LookWaterShine');
 if(paint){paint.face=face;paint._enable(true);shine._enable(true);}else{paint=new WetPaint(material,face);shine=new WetShine(material);}
 // Off: the ground's text is again what it was (its old program is still in the engine's store).
 return {on(){paint.face=face;paint._enable(true);shine._enable(true);},off(){paint._enable(false);shine._enable(false);}};
}
