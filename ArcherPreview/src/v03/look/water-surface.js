// The skin of every open water: stream, pool, well (0.4, 2026-12-30). One shader, one draw a map.
//
// What it is made of, from below to above:
//   the bed is the ground itself, seen through (blended, never cut: no sheet through ground or objects, the bank simply comes out of it);
//   the body: clear at the edge, green and then deep with the way the light goes through it, in soft painted steps;
//   the skin: slow ripples that go with the water, slower at the bank, round the stones and quiet behind them, with still patches between;
//   what it shows: sky, painted mountains and wood out of the shader (water-sky.js), the few near things out of a small mirror (water-mirror.js), more the lower one looks;
//   the sun in it as crisp short strokes; foam as broken threads only where it meets a bank or a stone; rings of rain and of steps.
// Far away everything that is finer than a pixel goes over into its mean: nothing glitters or crawls.
import {Constants} from '@babylonjs/core/Engines/constants.js';
import {Material} from '@babylonjs/core/Materials/material.js';
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js';
import {CAVE_PAINT_LIGHT_GLSL,CAVE_PAINT_SAMPLERS,CAVE_PAINT_UNIFORMS} from '../../cave-painted-light-runtime.js';
import {WATER_SKY_GLSL,WATER_SKY_SAMPLERS,WATER_SKY_UNIFORMS} from './water-sky.js';
import {LOOK_FAR_GLSL} from './sky-far.js';
import {HEM,LEGS,STEPS,STEP_LIFE,WAKES} from './water-wade.js';
import {fastOn} from '../../fast-switch.js';

export const RINGS=6;
const VERTEX=`precision highp float;
attribute vec3 position;attribute vec2 uv;
uniform mat4 viewProjection;uniform mat4 mirrorView;
varying vec3 vP;varying vec2 vU;varying vec4 vM;
void main(){vP=position;vU=uv;vM=mirrorView*vec4(position,1.);gl_Position=viewProjection*vec4(position,1.);}`;
// (The engine's reader of shaders cuts lines at every semicolon, also in a remark behind the code: so the remarks go.)
const bare=text=>text.replace(/\/\/[^\n]*/g,'');
// lean (?fast-water=0: not): the same picture, but no read and no sky that counts for nothing: the sky of the rain only in rain, foam only at a bank, the sun's strokes only under a sun.
export const WATER_LEAN=fastOn('water');
export const waterFragment=(light,lean=WATER_LEAN)=>bare(`precision highp float;precision highp int;
varying vec3 vP;varying vec2 vU;varying vec4 vM;
uniform sampler2D shapeMap;uniform sampler2D skinMap;uniform sampler2D mirrorMap;
uniform vec4 clock;uniform vec4 sunWay;uniform vec3 clearColor;uniform vec3 deepColor;uniform vec4 how;uniform vec4 scale;uniform vec4 lid;uniform vec4 rain;uniform vec4 rings[${STEPS}];uniform vec4 legs[${LEGS}];uniform vec4 drag[${LEGS}];uniform vec4 wakes[${WAKES}];uniform vec4 hem[${HEM}];uniform vec4 waist;uniform vec4 stir;uniform vec4 counts;
${light}
${LOOK_FAR_GLSL}
${WATER_SKY_GLSL}
float hash1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// One ring that opens and fades: how the skin leans there. d: from its middle, age 0..1.
vec2 ringLean(vec2 d,float age,float wide){float l=length(d)+1e-4,at=l-age*wide,k=at/(.028+.05*age);return d/l*sin(k*1.9)*exp(-k*k)*(1.-age)*(1.-age);}
void main(){
 vec4 shape=texture2D(shapeMap,vU);float t=clock.x;
 vec3 way=lkEye.xyz-vP;float dist=length(way);way/=dist;
 float lap=.005*sin(t*.9+vP.x*1.3+vP.z*.9),deep=shape.r*scale.x+lap*step(.004,shape.r),meet=shape.g*scale.y;
 vec2 flow=shape.ba*2.-1.;
 // ---- the skin. Two pictures of the same ripples go with the water, each for a while; big slow patches say where it is ruffled and where still.
 float px=dist*clock.w,foot=px/clamp(way.y,.10,1.),fine=1.-smoothstep(.012,.050,px),mid=1.-smoothstep(.035,.20,foot);
 vec4 patchy=texture2D(skinMap,vP.xz*.083-flow*t*.004);
 float ph=t*.36+patchy.b*.9,p0=fract(ph),p1=fract(ph+.5),w=abs(p0*2.-1.);
 vec2 at=vP.xz*.60;vec4 s=mix(texture2D(skinMap,at-flow*p0*.60),texture2D(skinMap,at+vec2(.37,.61)-flow*p1*.60),w);
 float ruffled=smoothstep(.36,.68,patchy.b+.12*clock.y);
 // rain beats the small ripples flat: what is left are its own rings and long slow swells
 float beaten=clamp(clock.y,0.,1.);vec2 lean=(s.rg*2.-1.)*mix(.10,.27,ruffled)*(.12+.88*mid)*(1.-.62*beaten)+(patchy.rg*2.-1.)*.07*(1.-.3*beaten);
 // winter (lkSnow.z): a rim of ice grows out from the bank and in a narrow collar round the stones, wide where the water stands, hardly any where it runs. It lies still: its forms stand on the land and not on the ripples
 float ice=0.,past=9.,frozen=0.;if(lkSnow.z>.01&&meet<.77){vec4 a=texture2D(skinMap,vP.xz*.17+.31),b=texture2D(skinMap,vP.xz*.93+.12);frozen=b.b;past=meet-(.08+.46*smoothstep(.36,.68,a.b)*(1.-.75*smoothstep(.25,.8,length(flow))))*lkSnow.z-(b.b-.5)*.17-(texture2D(skinMap,vP.xz*3.1).b-.5)*.035;ice=1.-smoothstep(-.004,.004+px,past);lean*=1.-ice;}
 // rain: a drop here and there, each its own ring; steps: rings that somebody makes
 float drops=0.;
 if(rain.x>.02&&fine>.01){
  for(int k=0;k<2;k++){float size=k==0?.62:.41;vec2 g=vP.xz/size+float(k)*17.3,c=floor(g);float h=hash1(c+float(k)*91.),go=t*(.85+.5*h)+h*7.,n=floor(go);vec2 o=vec2(hash1(c+n*3.1),hash1(c+n*5.7+3.))*.5-.25;
   float falls=step(hash1(c+n*1.7+9.),rain.x*.9);vec2 q=(fract(g)-.5-o)*size;lean+=ringLean(q,fract(go),.17)*falls*.75*fine;drops+=falls*(1.-smoothstep(.0,.10,fract(go)))*(1.-smoothstep(.010,.022,length(q)));}
 }
 vec4 small=texture2D(skinMap,vP.xz*1.7-flow*t*.09);float grain=small.b;
 // ---- whoever wades (water-wade.js): two or three rings run out from every step and go with the stream, a fine line and small standing rings round each leg, two arms of a wake behind the body.
 // Outside the circle round them this is one comparison.
 float crest=0.,touch=0.,close=1.,churn=0.,froth=0.,film=1.;
 if(stir.w>0.){vec2 z=vP.xz-stir.xy;if(dot(z,z)<stir.z){
  for(int k=0;k<${STEPS};k++){
   vec4 r=rings[k];float age=t-r.z;if(r.w<=0.||age<0.||age>${STEP_LIFE.toFixed(2)})continue;vec2 d=vP.xz-r.xy;float l=length(d)+1e-4,q=(l-.045-age*(.34+.40*min(r.w,1.2)))/(.034+.022*r.w+.030*age);if(l>1.5)continue;
   float fade=1.-age/${STEP_LIFE.toFixed(2)},env=smoothstep(-5.,-1.2,q)*(1.-smoothstep(.25,1.,q))*fade*sqrt(fade)*min(1.,.22+r.w);lean+=d/l*sin(3.1416*q)*env*.44*fine;crest=max(crest,smoothstep(.62,.96,cos(3.1416*q))*env*1.15);
   // where the foot went in, white flecks are left; they drift with the ring, part and dissolve
   float R=.06+.12*r.w+age*(.24+.30*r.w),e=l/R;if(e<1.4){vec2 at=d*4.4+vec2(float(k)*.37,r.z*.71);float f=texture2D(skinMap,at).b*.6+texture2D(skinMap,at*2.1+.4).b*.4,gone=1.-age/1.05;if(gone>0.)froth=max(froth,smoothstep(.18,.55,r.w)*(1.-smoothstep(.35,1.35,e+(s.b-.5)*.9))*smoothstep(.55+.20*age,.62+.20*age,f+.09*(1.-e))*gone*sqrt(gone));}
  }
  for(int k=0;k<${LEGS};k++){
   if(float(k)>=counts.x)break;vec4 g=legs[k];vec2 d=vP.xz-g.xy;float l=length(d)+1e-4;if(l>.62)continue;float x=l-g.z*(1.+.09*sin(t*2.1+float(k)*1.7))-(s.b-.5)*.016;
   touch=max(touch,(1.-smoothstep(.005,.011+px*.8,abs(x-.007)))*g.w);close=min(close,mix(1.,smoothstep(-.03,.15,x),.40*g.w));lean+=d/l*sin(x*62.-t*6.2)*exp(-max(x,0.)*7.5)*.16*g.w*fine;
   // a shin that pushes through has a small wave before it, white on its crest
   vec2 u=drag[k].xy;float go=length(u);if(go>.35){float c=dot(d/l,u/go),bow=(1.-smoothstep(.012,.024+px*.8,abs(x-.022-.05*(1.-c)-(s.b-.5)*.02)))*smoothstep(.10,.70,c)*smoothstep(.35,1.7,go);touch=max(touch,bow*g.w*smoothstep(.30,.48,small.b));lean+=u/go*smoothstep(0.,.8,c)*exp(-max(x,0.)*16.)*min(go,2.5)*.16*g.w*fine;}
  }
  for(int k=0;k<${WAKES};k++){
   if(float(k)>=counts.y)break;vec4 g=wakes[k];float v=length(g.zw);vec2 u=g.zw/max(v,.01),n=vec2(-u.y,u.x),d=vP.xz-g.xy;float a=-dot(d,u),b=dot(d,n),reach=.40+v*.46;if(a<-.30||a>reach)continue;
   // a feather: short crests, one behind the other along each arm, that stand still beside the body and lean outward and back
   float wide=.13+max(a,0.)*.36,edge=abs(b)/wide;if(edge>1.45)continue;float on=(1.-smoothstep(.15,1.,a/reach))*smoothstep(-.30,.12,a)*min(1.,v*.45),rib=(abs(b)*.60-a*.80)*(40.-9.*min(v,3.))+(s.b-.5)*1.6,arms=smoothstep(.30,.92,edge)*(1.-smoothstep(1.02,1.42,edge))*on;
   lean+=(n*sign(b)*.60+u*.80)*sin(rib)*arms*.46*fine;crest=max(crest,smoothstep(.72,.98,cos(rib))*arms*smoothstep(.8,3.2,v)*(1.-a/reach)*.75);churn=max(churn,(1.-smoothstep(.40,.95,edge))*on);
  }
  // the hem of a long skirt, where the cloth lies on the water: one soft closed curve through its eight strips, foam only here and there along it, and small waves that go out from it; both all but gone when she stands still. Her frill lies a finger under water and not on the bed, so only a film of it is over the cloth
  if(counts.z>.5){vec2 d=vP.xz-waist.xy;float l=length(d)+1e-4;if(l<waist.z+.45){
   float R=0.,on=0.,sum=1e-5;for(int k=0;k<${HEM};k++){vec4 g=hem[k];float w=exp(9.*(dot(d,g.xy-waist.xy)/(l*g.w)-1.));R+=w*g.w;on+=w*g.z;sum+=w;}R/=sum;on/=sum;
   float x=l-R+.008-(s.b-.5)*.030-.005*sin(t*1.9+(d.x+d.y*.7)*14.),wide=.0005+.0075*smoothstep(.46,.74,small.b);
   touch=max(touch,(1.-smoothstep(wide,wide+.004+px*.8,abs(x-.004)))*on*smoothstep(.40,.58,small.b)*(.06+.44*waist.w));close=min(close,mix(1.,smoothstep(-.03,.12,x),.36*on));film=1.-.80*on*(1.-smoothstep(-.02,.045,x));lean+=d/l*sin(x*44.-t*5.2)*exp(-max(x,0.)*9.)*smoothstep(-.10,.0,x)*(.05+.10*waist.w)*on*fine;
  }}
  lean+=(small.rg*2.-1.)*.55*churn*fine;
 }}
 // ---- the light here: the shade of crowns and clouds lies on the water too
 float sunny=lkSunOnGround(vP,1.);vec3 day=lkSun.rgb*(.22+.70*sunny)+lkSky(vec3(0.,1.,0.))*.86;
 // ---- the body: how far the light goes through it on its way from the bed to the eye
 float slope=clamp(way.y,.08,1.),full=(1.-exp(-deep*(1.+.75*(1.-slope))*how.y))*film;
 // painted: the tone goes over in soft steps, their edges moved by the ripples
 float tone=clamp(full+(s.b-.5)*.09*mid,0.,1.),band=smoothstep(.17,.24,tone)*.30+smoothstep(.42,.49,tone)*.34+smoothstep(.67,.74,tone)*.36;tone=mix(tone,band,.5);
 vec3 body=lkShow(mix(clearColor,deepColor,tone)*day*mix(vec3(1.),vec3(.50,.60,.68),lkSnow.z));float veil=full*.95;
 // ---- what it shows. Looked at along the water, a ripple hides the next: the picture grows calm with the distance.
 float calm=mix(.30,.75,smoothstep(.04,.50,way.y));vec3 nm=normalize(vec3(lean.x*calm,1.,lean.y*calm));float low=clamp(dot(nm,way),0.,1.),shows=clamp(how.w+.93*pow(1.-low,3.6),0.,1.)*how.x;
 vec3 r=reflect(-way,nm);r.y=abs(r.y)+.004;r=normalize(r);
 // no water shows a picture as sharp as it is: moved water a softer one, beaten water hardly more than its bands of light and dark, and those half as strong
 float soft=mix(1.6+1.8*ruffled,9.,beaten)+dist*.05;vec3 above=waterSky(r),far=waterFar(vP,r,above,soft);${lean?`
 if(beaten>0.){   // (rain: the sky a little higher up counts as well; where the look goes that high by itself it is the same)
  vec3 raised=normalize(vec3(r.x,max(r.y,.30),r.z)),sky2=above;vec2 cAt=wsCloudAt(raised),cX=dFdx(cAt)*2.,cY=dFdy(cAt)*2.;if(r.y<.30)sky2=wsSkyOf(raised,textureGrad(wsCloudMap,cAt,cX,cY).rgb);
  far=mix(far,mix(far,mix(above,sky2,.5),.5)*.92,beaten);
 }
`:`far=mix(far,mix(far,mix(above,waterSky(normalize(vec3(r.x,max(r.y,.30),r.z))),.5),.5)*.92,beaten);
`} if(how.z>.001){vec2 m=vM.xy/vM.w*.5+.5;m+=nm.xz*vec2(.34,.55)/(1.+dist*.06);vec4 near=texture2D(mirrorMap,m);vec2 rim=smoothstep(vec2(0.),vec2(.04),m)*smoothstep(vec2(0.),vec2(.04),1.-m);far=mix(far,near.rgb/max(near.a,.01),near.a*rim.x*rim.y*how.z*(1.-smoothstep(.10,.30,abs(vP.y-scale.z))));}
 // the roof over a well stands in its water (it is known: a board over the middle of the map)
 if(lid.w>0.){vec2 q=abs(vP.xz+r.xz*((lid.y-vP.y)/max(.05,r.y)));far=mix(far,lkShow(vec3(.050,.036,.024)*day),(1.-smoothstep(lid.x*.94,lid.x,q.x))*(1.-smoothstep(lid.z*.92,lid.z,q.y)));}
 far*=.94;
 // the sun: short strokes with an edge on the crests, and far off their mean
${lean?` float go=length(flow),stroke=0.;if(sunWay.w>0.){vec2 glance=lean*.80+(small.rg*2.-1.)*.20*fine;
 float hit=dot(normalize(reflect(-way,normalize(vec3(glance.x,1.,glance.y)))),sunWay.xyz),edge=max(fwidth(hit)*.8,.0005)+(1.-mid)*.03;stroke=smoothstep(.9982-edge,.9982+edge,hit)*mix(.10,.80,mid*fine);}
`:` float go=length(flow);vec2 glance=lean*.80+(small.rg*2.-1.)*.20*fine;
 float hit=dot(normalize(reflect(-way,normalize(vec3(glance.x,1.,glance.y)))),sunWay.xyz),edge=max(fwidth(hit)*.8,.0005)+(1.-mid)*.03,stroke=smoothstep(.9982-edge,.9982+edge,hit)*mix(.10,.80,mid*fine);
`} // ---- foam: threads where it meets something; most of the bank has none
${lean?``:` float where=smoothstep(.50,.66,texture2D(skinMap,vP.xz*.21+.6).b*.8+grain*.25+go*.16*step(meet,.6)-.02);
`} float wide=.004+.020*smoothstep(.45,.75,grain),blur=px*.7+.002,thread=1.-smoothstep(wide,wide+blur+.006,abs(meet-.045-.045*(s.b-.5)-lap*1.8)),second=1.-smoothstep(wide*.4,wide*.4+blur+.004,abs(meet-.135-.09*(s.b-.5)));
 float foam=(thread*smoothstep(.44,.56,grain)+second*.45${lean?`*smoothstep(.56,.66,grain))*smoothstep(.0,.015,deep)*(1.-smoothstep(.05,.22,foot));
 // (a read inside a question brings its own slopes, or the chip would guess them from dots that did not ask)
 vec2 overX=dFdx(vP.xz),overY=dFdy(vP.xz);if(foam>0.)foam*=smoothstep(.50,.66,textureGrad(skinMap,vP.xz*.21+.6,overX*.21,overY*.21).b*.8+grain*.25+go*.16*step(meet,.6)-.02);
`:`*smoothstep(.56,.66,grain))*where*smoothstep(.0,.015,deep)*(1.-smoothstep(.05,.22,foot));
`} foam*=1.-ice;
 // the crest of a ring is a thin light line, broken where the ripples cross it; a leg has a whiter one
 float torn=smoothstep(.36,.54,grain+.10*(s.b-.5));foam=clamp(foam*.85+drops*.6*fine+max(max(crest*(.30+.70*torn)*.66,froth*.86),touch*(.45+.55*torn))*fine,0.,1.);
 // ---- together, with the bed behind it
 float cover=1.-(1.-veil)*(1.-shows);vec3 c=body*veil*(1.-shows)+far*shows;
 c*=close*(1.-.30*(1.-ice)*smoothstep(.05,.0,past)*step(past,.9));c+=vec3(1.,.97,.88)*stroke*(1.-.85*ice)*sunWay.w*(.25+.75*sunny)*smoothstep(.01,.05,deep);
 if(ice>.001){
  // thin and grey-green at its border, where the dark water looks through, milky towards the bank; snow lies on it as on the land; its edge is a hand's breadth of light
  float thick=smoothstep(.0,.34,-past),milk=mix(.34,.80,thick)+(frozen-.5)*.30,rimLight=smoothstep(.030+px,.0,-past),snowed=smoothstep(.22,.55,lkSnow.x)*smoothstep(.02,.16,-past+(frozen-.5)*.14);
  vec3 pane=mix(vec3(.40,.52,.55),vec3(.66,.75,.79),milk),lit_=mix(lkShow(pane*day),above,.24*(1.-snowed)*how.x);lit_=mix(lit_,lkShow(vec3(.735,.745,.765)*day),snowed*.92);lit_+=lkShow(vec3(.80,.88,.92)*day)*rimLight*.22;
  float firm=mix(mix(.52,.90,clamp(milk,0.,1.)),1.,max(snowed,rimLight*.8))*ice;c=mix(c,lit_,firm);cover=mix(cover,1.,firm);
 }
 c=mix(c,lkShow(vec3(.70,.77,.74)*day),foam*.78);cover=mix(cover,1.,foam*.78);
 float skirt=smoothstep(0.,.028,deep);c*=skirt;cover*=skirt;
 vec4 air=lkAirOf(vP);c=mix(c,lkShow(air.rgb)*cover,air.w);
 gl_FragColor=vec4(c,cover);
}`);
export function createWaterSurface({scene,light,name='look-water',skin}){
 const material=new ShaderMaterial(name,scene,{vertexSource:VERTEX,fragmentSource:waterFragment(light.glsl)},{attributes:['position','uv'],
  uniforms:['viewProjection','mirrorView','clock','sunWay','clearColor','deepColor','how','scale','lid','rain','rings','legs','drag','wakes','hem','waist','stir','counts',...light.names,...WATER_SKY_UNIFORMS],
  samplers:['shapeMap','skinMap','mirrorMap',...light.samplers,...WATER_SKY_SAMPLERS],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;
 material.setTexture('skinMap',skin);light.wear(material);
 return {material,dispose(){material.dispose();}};
}

// ---- the water under the earth: black and still. No sky of its own: what it shows is the hall itself out of the small mirror, and where that has nothing, the night in the hole of its roof and the glimmer of the lights that stand there.
const cave=()=>bare(`#define MOONFOREST_CAVE_OPEN_VISTA
precision highp float;precision highp int;
varying vec3 vP;varying vec2 vU;varying vec4 vM;
uniform sampler2D shapeMap;uniform sampler2D skinMap;uniform sampler2D mirrorMap;
uniform vec4 clock;uniform vec3 eye;uniform vec3 clearColor;uniform vec3 deepColor;uniform vec4 how;uniform vec4 scale;uniform vec4 rings[${RINGS}];uniform float ringCount;uniform vec4 feet[2];
${CAVE_PAINT_LIGHT_GLSL}
float hash1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 ringLean(vec2 d,float age,float wide){float l=length(d)+1e-4,at=l-age*wide,k=at/(.030+.06*age);return d/l*sin(k*1.9)*exp(-k*k)*(1.-age)*(1.-age);}
vec3 show(vec3 c){return pow(max(c,vec3(0.)),vec3(.4545));}
void main(){
 float t=clock.x;vec3 way=eye-vP;float dist=length(way);way/=dist;float haze=smoothstep(34.,126.,dist);vec3 air=vec3(.032,.056,.145);
 vec3 light=cavePaintFactor(vP);
 if(vU.x>5.){
  // ---- a fall: threads that run faster the steeper it goes, white where they tear, clear where they lie
  float u=vU.x-10.,v=vU.y;vec3 f=normalize(cross(dFdx(vP),dFdy(vP)));float steep=smoothstep(.25,.85,1.-abs(f.y));
  float a=texture2D(skinMap,vec2(u*.55,v*.16-t*(.16+.34*steep))).b,b=texture2D(skinMap,vec2(u*1.35+.3,v*.24-t*(.24+.62*steep))).b,c=texture2D(skinMap,vec2(u*2.6+.7,v*.10-t*.95)).r,thread=a*.5+b*.4+c*.3;
  float torn=smoothstep(.56-.10*steep,.70,thread)*mix(.35,1.,steep),side=smoothstep(.0,.16+.10*b,u)*smoothstep(1.,.84-.10*a,u),veil=mix(.45,.72,steep)+.28*torn;
  vec3 c1=mix(deepColor*2.4+vec3(.004,.010,.016),vec3(.42,.52,.58),torn)*(light*1.35+vec3(.020,.032,.050));
  gl_FragColor=vec4(mix(show(c1),air,haze)*veil*side,veil*side);return;
 }
 vec4 shape=texture2D(shapeMap,vU);float deep=shape.r*scale.x,meet=shape.g*scale.y;vec2 flow=shape.ba*2.-1.;
 float px=dist*clock.w,fine=1.-smoothstep(.012,.06,px);
 vec4 slow=texture2D(skinMap,vP.xz*.045+vec2(t*.0021,-t*.0016)),s=texture2D(skinMap,vP.xz*.21-flow*t*.05+vec2(-t*.004,t*.006));
 float stir=.010+.09*clamp(length(flow),0.,1.);vec2 lean=(slow.rg*2.-1.)*.026+(s.rg*2.-1.)*stir,calm=lean;
 // from the roof a drop falls now here, now there: a wide slow ring
 if(fine>.01)for(int k=0;k<2;k++){float size=k==0?3.1:4.7;vec2 g=vP.xz/size+float(k)*11.3,c=floor(g);float h=hash1(c+float(k)*57.),go=t*(.17+.10*h)+h*9.,n=floor(go);vec2 o=(vec2(hash1(c+n*3.1),hash1(c+n*5.7+3.))-.5)*.44;float falls=step(hash1(c+n*1.7+9.),.42);vec2 q=(fract(g)-.5-o)*size;lean+=(ringLean(q,fract(go),1.05)+.6*ringLean(q,clamp(fract(go)*1.15-.15,0.,1.),1.05))*falls*.42*fine;}
 for(int k=0;k<2;k++){vec2 d=vP.xz-feet[k].xz;float l=length(d);if(l<5.5&&abs(vP.y-feet[k].y)<.5)lean+=d/max(l,.1)*sin(l*9.-t*7.)*.10*exp(-l*.75)*fine;}
 for(int k=0;k<${RINGS};k++){if(float(k)>=ringCount)break;vec4 r=rings[k];vec2 d=vP.xz-r.xy;float age=(t-r.z)/2.4;if(age>0.&&age<1.&&dot(d,d)<5.)lean+=(ringLean(d,age,1.7)+ringLean(d,clamp(age*1.18-.18,0.,1.),1.7)*.6)*r.w*.8;}
 vec2 wave=lean-calm;float skirt0=smoothstep(0.,.05,deep);
 float slope=clamp(way.y,.08,1.),full=1.-exp(-deep*(1.+.75*(1.-slope))*how.y),veil=full*.97;
 vec3 body=mix(clearColor,deepColor,smoothstep(.10,.80,full))*(light*2.1+vec3(.045,.060,.085));
 vec3 n=normalize(vec3(lean.x,1.,lean.y));float low=clamp(dot(n,way),0.,1.),shows=clamp(.20+.78*pow(1.-low,2.2),0.,1.)*mix(.5,1.,how.x);
 vec3 r=reflect(-way,n);r.y=abs(r.y)+.01;r=normalize(r);
 // the hall as a guess: its walls a shade lighter than nothing, the sky in the hole of the roof
 vec3 far=mix(vec3(.0065,.0110,.0210),vec3(.0120,.0210,.0440),r.y);vec3 up=vP+r*((30.-vP.y)/max(.08,r.y));float hole=1.-smoothstep(.90,1.04,length((up.xz-vec2(-10.,7.))/vec2(23.,17.)));far=mix(far,vec3(.052,.108,.215),hole);far=show(far);
 vec2 m=vM.xy/vM.w*.5+.5+n.xz*vec2(.40,.62)/(1.+dist*.05);vec4 near=texture2D(mirrorMap,m);vec2 rim=smoothstep(vec2(0.),vec2(.05),m)*smoothstep(vec2(0.),vec2(.05),1.-m);
 float is=near.a*rim.x*rim.y*how.z*(1.-smoothstep(.10,.30,abs(vP.y-scale.z)));far=mix(far,near.rgb/max(near.a,.01)*1.22,is);
 float cover=1.-(1.-veil)*(1.-shows);vec3 c=show(body)*veil*(1.-shows)+far*shows;
 // a ring catches what light there is on the side that leans to it
 c+=show(light*1.6+.02)*(clamp(dot(wave,vec2(.55,-.83)),0.,1.)*1.5+dot(wave,wave)*1.2)*fine*skirt0;
 // where a fall comes down it boils
 float boil=0.;for(int k=0;k<2;k++){float l=length(vP.xz-feet[k].xz);if(abs(vP.y-feet[k].y)<.5)boil=max(boil,(1.-smoothstep(.25,1.5+.7*s.b,l))*smoothstep(.40,.62,texture2D(skinMap,vP.xz*.9-normalize(vP.xz-feet[k].xz+1e-3)*t*.35).b+.12*(1.-l)));}
 c=mix(c,show(vec3(.30,.38,.42)*(light*1.3+.03)),boil*.7);cover=mix(cover,1.,boil*.7);
 float skirt=smoothstep(0.,.05,deep);c*=skirt;cover*=skirt;
 gl_FragColor=vec4(mix(c,air*cover,haze),cover);
}`);
export function createCaveSurface({scene,name='look-water-cave',skin}){
 const material=new ShaderMaterial(name,scene,{vertexSource:VERTEX,fragmentSource:cave()},{attributes:['position','uv'],
  uniforms:['viewProjection','mirrorView','clock','eye','clearColor','deepColor','how','scale','rings','ringCount','feet',...CAVE_PAINT_UNIFORMS],samplers:['shapeMap','skinMap','mirrorMap',...CAVE_PAINT_SAMPLERS],needAlphaBlending:true,needAlphaTesting:false});
 material.backFaceCulling=false;material.alphaMode=Constants.ALPHA_PREMULTIPLIED;material.disableDepthWrite=true;material.transparencyMode=Material.MATERIAL_ALPHABLEND;material.setTexture('skinMap',skin);
 return {material,dispose(){material.dispose();}};
}
