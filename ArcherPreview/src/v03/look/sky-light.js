// One light, one wind, one clock for every part of the new look (index.js makes it and hands it to the parts; nobody copies it, it is written anew in place every frame).
// Where it comes from: the game's own theme (remaster-theme.js keeps hour, weather and colours in scene.metadata.v03Remaster), its own sky (sky.js) and its own key light (scene-lighting.js). The key light does not
// wander with the hour: its direction is fixed on each map, so what is baked along it stays right all day.
// "skylight": the sky of the hour is looked at in 60 directions and folded into spherical harmonics (4 numbers a colour), the ground below it throws back what falls on it. Worked out only when hour or weather have moved.
// Lifetime: with the look (index.js dispose): one 256 px noise picture, one white pixel.
import {Color3} from '@babylonjs/core/Maths/math.color.js';
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector.js';
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js';
import * as options from './options.js';
import {LOOK_LIGHT_GLSL,LOOK_SAMPLERS,LOOK_UNIFORMS} from './sky-glsl.js';
import {createTile,turnTile} from './sky-tile.js';
import {skyWay} from './sky-way.js';
import {LOW_SUN_UNDER,lowSunAt,lowSunHides} from '../../low-sun.js';

const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,lin=v=>Math.pow(Math.max(0,v),2.2),smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// Directions spread evenly over the ball.
const N=60,DIRS=new Float32Array(N*3);for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.399963;DIRS[i*3]=Math.cos(a)*r;DIRS[i*3+1]=y;DIRS[i*3+2]=Math.sin(a)*r;}
// What the ground throws back: turf and earth, linear.
const GROUND=[.115,.135,.062],BRIGHT=[.70,.755,.83],PALE=[.64,.72,.80],ROSE=[1.05,.985,.99];   // what the land throws back: grass and earth, snow; the pale air of winter
// The colour of the painted sky (sky.js) in a direction, linear: the same steps as its shader, the clouds as their average.
const S=[0,0,0];
// Which frame the numbers in a program are from. One count for the page: a program outlives the look that wrote into it.
let frame=0;
function skyColour(state,horizon,x,y,z,tx,tz){
 const h=clamp(y),cloud=state.cloudIntensity??0,night=state.skyNight??0,glow=state.glow,a=smooth(0,.24,h),b=smooth(.2,.82,h),mid=[.42+.02*cloud,.68-.13*cloud,.90-.23*cloud],top=[.16+.047*cloud,.40-.094*cloud,.74-.265*cloud],bank=smooth(.04,.24,h)*smooth(.98,.32,h)*(.34+.5*cloud),white=[.86-.16*cloud,.88-.16*cloud,.91-.13*cloud],band=1-smooth(0,.5,Math.abs(y)),toward=.48+.52*clamp(x*tx+z*tz);
 const tint=[.42,.50,.82];for(let i=0;i<3;i++){let c=horizon[i]+(mid[i]-horizon[i])*a;c+=(top[i]-c)*b;c+=(white[i]-c)*bank;c+=glow[i]*band*band*toward*1.6;c+=(c*tint[i]-c)*night*.76;S[i]=c;}
 greyed(S,cloud);for(let i=0;i<3;i++)S[i]=lin(S[i]);
}
// A shut sky is grey, not blue (sky.js does the same to its picture while the look is worn). c: sRGB.
const GREY=[.985,1,1.02],greyed=(c,cloud)=>{const k=.5*smooth(.3,.75,cloud),m=.299*c[0]+.587*c[1]+.114*c[2];for(let i=0;i<3;i++)c[i]+=(m*GREY[i]-c[i])*k;};
// The sky right over the edge of the land (sky.js at .05 of its height, with the band of mist behind the mountains), linear: what everything far away ends in.
const B=[0,0,0],edge=[0,0,0],edgeGlow=[0,0,0];
function brimColour(cloud,night,horizon,glow){
 const mid=[.42+.02*cloud,.68-.13*cloud,.90-.23*cloud],a=smooth(0,.24,.05),mist=Math.pow(.91,3)*(1-.45*cloud),band=(1-smooth(0,.5,.05))**2;
 const day=[.12,.11,.08],dark=[.05,.07,.12],tint=[.42,.50,.82];for(let i=0;i<3;i++){let c=horizon[i]+(mid[i]-horizon[i])*a+(day[i]+(dark[i]-day[i])*night)*mist+glow[i]*.8*band;B[i]=c+(c*tint[i]-c)*night*.76;}
 greyed(B,cloud);for(let i=0;i<3;i++)B[i]=lin(B[i]);return B;
}
// How deep snow lies: 0..1 of the shared number in metres (.15 is a dusting, .5 six centimetres, 1 fourteen).
export const snowDepth=lie=>lie<=0?0:.14*Math.pow(lie,1.22);
export const SNOW=Object.freeze({rise:120,melt:100,dull:260,washed:110,lay:1.4,come:5,go:7,winter:.6});   // winter: so deep it lies when winter begins. The others are seconds: of thick snowfall until all of it lies, to melt in the sun, under clouds and in the rain, for "lay it at once", until it falls as thick as asked, until it has stopped
const MOON=Object.freeze({'great-plains':.85,village:.40}),LOW=.60;   // LOW: how high the winter sun stands, of its height in the other seasons (38 degrees instead of 52)
export function createSkyLight({scene,camera,map}){
 const sun={
  direction:new Vector3(-.51,-.78,.35),   // the way the light goes, normalised
  toward:new Vector3(.51,.78,-.35),       // the way to the light
  color:new Color3(.87,.59,.30),          // of the sun or the moon with its strength, linear, without the sky's share
  sky:new Color3(.31,.52,.61),ground:new Color3(.12,.15,.08),   // from straight above, from below; linear
  haze:new Color3(.6,.75,.85),hazeStart:65,hazeEnd:160,         // the scene's own fog, sRGB
  wind:new Vector4(.8,.6,0,0),            // x,z: which way and how strong, z: gust 0..1, w: a clock in seconds
  low:0,                                  // 0 at noon and in the night, 1 with the sun low (morning, evening)
  night:0,
 },time={hour:10},weather={kind:'clear',cloud:0,rain:0,fog:0,wet:0,snow:0};
 const u=Object.fromEntries(LOOK_UNIFORMS.map(name=>[name,new Vector4()])),tile=createTile(scene),white=RawTexture.CreateRGBATexture(new Uint8Array([255,255,255,0]),1,1,scene,false,false),worn=new Map(),state={glow:[0,0,0]},E=new Float32Array(12),horizon=[.6,.75,.85],seen=new Int32Array(16),sunPlace=new Vector3(),moonPlace=new Vector3(),given=new Vector3();
 // Snow: how deep it lies, how thick it falls, winter. What the story or the page asks for stands in ask and to; the numbers go there by themselves.
 // bare: which crowns have lost their leaves, 0 none, 1 the cherries (autumn: trees-draw.js), 2 all but the firs.
 const snow={lie:0,fall:0,winter:0,melting:0,ask:0,to:-1,cold:0,bare:0};
 // Winter for the rest of the game: the theme makes snow of its rain (remaster-theme.js), the key light stands lower.
 const low=on=>{if(!map)return;const cold=!!(on&&snow.cold);map.winter=cold;map.lighting?.setSunHeight?.(cold&&map.mapId!=='witch-cave'?LOW:1);};
 // The way of the light, as the game's key light has it now.
 const aim=()=>{const light=map?.lighting?.key?.direction;if(!light||given.x===light.x&&given.y===light.y&&given.z===light.z)return;given.copyFrom(light);sun.direction.copyFrom(light).normalize();sun.direction.scaleToRef(-1,sun.toward);fresh=true;};
 // the shade under the trees: twigs in winter, leaves otherwise. While one stands there it comes a moment later, so that the button answers first.
 let turning=0;const shadeOfTrees=at=>{clearTimeout(turning);const now=()=>{if(!disposed)turnTile(tile,snow.cold?Math.atan2(-sun.toward.z,-sun.toward.x):NaN);};if(at)now();else turning=setTimeout(now,120);};
 const lay=(v,at=false)=>{v=clamp(v);if(at){snow.lie=v;snow.to=-1;}else snow.to=v;};
 let clock=0,gust=0,drift=0,shade=white,fresh=true,disposed=false,stamp=-1,year=0,toYear=0;
 // How far she is on the village's road out to the plains, 0..1: there the night grows as light as it is on the other side, so that nothing jumps at the border.
 const outside=()=>map?.mapId==='village'?clamp(((map.villageVistaScale??1)-1)/.75):0;
 // Whether a number has moved by a step since the colours were last worked out. No text is put together for it: this is asked every frame.
 const moved=(i,v)=>{v|=0;if(seen[i]===v)return false;seen[i]=v;return true;};
 // A painted light of the sky on the side the real one comes from, as high as the hour has it. stays: gone down it has no way of its own any more (straight down, remaster-theme.js), but its evening is still in the sky (low-sun.js): it stays on
 // this side, just under the land, until that is over. (At 19.66 h the gold stood on the other side of the world from one picture to the next: the photographer, 2026-12-30.)
 const hang=(sky,name,from,to,stays=false)=>{if(!from)return;let y=from[1];if(y<-.5){if(!stays)return;y=LOW_SUN_UNDER;}const x=sun.toward.x,z=sun.toward.z,l=Math.sqrt(x*x+z*z)||1,flat=Math.sqrt(Math.max(0,1-y*y));skyWay(map.sky.mesh,x/l*flat,y,z/l*flat,to);sky.setVector3(name,to);};
 u.lkShadeAt.set(0,0,1,0);u.lkNear.set(0,0,17,25);
 // The colours of hour and weather. lit: what a white surface facing the light gets now in the game (theme: sunTint), shade: what is left of it in the shade.
 function colours(st){
  const s=st?.sunTint??[1.06,1.03,.94],a=st?.shadowTint??[.62,.81,.92],g=st?.groundShadowTint??[.47,.62,.78],night=st?.skyNight??0,cloud=clamp((st?.cloudIntensity??0)/.74),fc=scene.fogColor,sky=options.on('skylight');
  // Out of doors the road and its edge have to be read ten steps ahead at night (main, 2026-12-30; the forest's night was right as it is): land and wood get more of the moon there, the sky stays.
  // On snow (white > 0), albedo is already ~6x brighter than summer turf, so ease the night moon boost to keep snow/walls/canvas textured rather than blown white (FIX4 B2 approved).
  const cold=snow.winter,white=snow.lie*(options.on('snow')?1:0),
   snowEase=1-.55*white*night,
   moon=1+night*lerp(MOON[map?.mapId]??0,MOON['great-plains'],outside())*snowEase,
   snowNightDim=1-.20*white*night,
   lit=[lin(s[0])*1.06*moon*snowNightDim,lin(s[1])*1.04*moon*snowNightDim,lin(s[2])*1.04*moon*snowNightDim];
  // winter: a pale sun, rose and not orange in the evening; on white ground the summer's gold looked like sand. Gate ROSE by (1-night) so winter moonlight stays crisp silver-blue with no pink blotches.
  if(cold>0&&night<1){const m=(.2126*lit[0]+.7152*lit[1]+.0722*lit[2])*.97;for(let i=0;i<3;i++)lit[i]+=(m*ROSE[i]-lit[i])*.42*cold*(1-night);}
  const up=[0,1,2].map(i=>lit[i]*Math.max((lin(a[i])*.55+lin(g[i])*.45)*(1+.35*cloud),.10+.16*night)*(1+[-.10,.03,.20][i]*cold+.16*white));
  // under a shut sky the light comes from everywhere: the sun gives way, the sky gains
  // (while snow falls the air itself is bright: whiter light, and more of it, from all sides)
  const falls=snow.fall*(options.on('snow')?1:0);if(falls>0){const m=(.2126*up[0]+.7152*up[1]+.0722*up[2])*(1+.34*falls);for(let i=0;i<3;i++)up[i]=up[i]*(1+.34*falls)+(m*[.97,1,1.05][i]-up[i]*(1+.34*falls))*.55*falls;}
  const beam=1-.62*cloud;for(let i=0;i<3;i++)up[i]+=(lit[i]-up[i])*(1-beam)*.45;
  const light=[0,1,2].map(i=>Math.max(0,lit[i]-up[i])*beam);sun.color.copyFromFloats(light[0],light[1],light[2]);sun.sky.copyFromFloats(up[0],up[1],up[2]);
  u.lkSun.set(light[0],light[1],light[2],cloud);
  if(sky){
   state.cloudIntensity=st?.cloudIntensity??0;state.skyNight=night;const gl=st?.lookGlow??[.13,.085,.035];state.glow[0]=gl[0];state.glow[1]=gl[1];state.glow[2]=gl[2];if(fc){horizon[0]=fc.r;horizon[1]=fc.g;horizon[2]=fc.b;}
   // (the dark earth throws back more than it should, else nothing would come from below; snow only what it really does)
   const snowy=Math.min(1,white*2)*.85,l=Math.hypot(sun.toward.x,sun.toward.z)||1,tx=sun.toward.x/l,tz=sun.toward.z/l;E.fill(0);
   for(let i=0;i<N;i++){const x=DIRS[i*3],y=DIRS[i*3+1],z=DIRS[i*3+2];if(y>0)skyColour(state,horizon,x,y,z,tx,tz);else for(let k=0;k<3;k++)S[k]=(GROUND[k]*2.2*(1-snowy)+BRIGHT[k]*snowy)*(light[k]*.9*sun.toward.y+up[k]);for(let k=0;k<3;k++){E[k]+=S[k]/N;E[3+k]+=S[k]*x*2/N;E[6+k]+=S[k]*y*2/N;E[9+k]+=S[k]*z*2/N;}}
   // as bright as the theme has the shade, in the sky's own colours: the theme's hue keeps a half
   const lum=(r,g2,b)=>.2126*r+.7152*g2+.0722*b,want=lum(...up),have=lum(E[0]+E[6],E[1]+E[7],E[2]+E[8])||1,f=want/have;for(let k=0;k<3;k++){const own=(E[k]+E[6+k])*f||1e-4,to=(own*.5+up[k]*.5)/own*f;for(const o of [0,3,6,9])E[o+k]*=to;}
   // Earth and bark in the shade of a blue sky stay earth and bark: a third of the sky's colour is taken back (brown ruts turned to slate, seen 2026-12-30).
   for(let o=0;o<12;o+=3){const m=lum(E[o],E[o+1],E[o+2]);for(let k=0;k<3;k++)E[o+k]=m+(E[o+k]-m)*.66;}
   // Without a sun it is the shut sky that shows the form of things: straight above it is brightest, so tops stay light, sides are half as light, what hangs over is dark. What lies flat gets the same as before.
   for(let k=0;k<3;k++){const all=E[k]+E[6+k],t=E[6+k]/Math.max(E[k],1e-4),want=t+Math.max(0,.55-t)*cloud;E[k]=all/(1+want);E[6+k]=all-E[k];}
   u.lkSkyA.set(E[0],E[1],E[2],night);u.lkSkyX.set(E[3],E[4],E[5],0);u.lkSkyY.set(E[6],E[7],E[8],0);u.lkSkyZ.set(E[9],E[10],E[11],0);sun.ground.copyFromFloats(Math.max(0,E[0]-E[6]),Math.max(0,E[1]-E[7]),Math.max(0,E[2]-E[8]));
  }else{u.lkSkyA.set(up[0]*.9,up[1]*.9,up[2]*.9,night);u.lkSkyX.set(0,0,0,0);u.lkSkyY.set(0,0,0,0);u.lkSkyZ.set(0,0,0,0);sun.ground.copyFromFloats(up[0]*.9,up[1]*.9,up[2]*.9);}
  // The air: cool and thin away from the sun, warm towards it, thicker in the morning, in rain and mist. It ends in the colour of the sky over the land's edge, grey when that is shut, so that nothing far stands out against it.
  // (Until 2026-12-30 a rock 70 m off was a flat blue shape in rain while the painted wood behind it stood in the sun: the author's picture. Now it keeps its planes and what lies behind it is fainter, step by step: sky-far.js.)
  const fog=st?.fogIntensity??0,rain=st?.rainIntensity??0,h=time.hour,dawn=clamp(1-Math.min(1,Math.abs(h-6.6)/2.4)),far=[lin(fc?.r??.56),lin(fc?.g??.72),lin(fc?.b??.84)],warm=sun.low*(1-cloud);
  // (the painted sky's own horizon and glow of this hour: remaster-theme.js writes them into its material)
  {const own=map?.sky?.material,hz=own?._colors3?.horizon,gl=own?._vectors3?.skyGlow;edge[0]=hz?.r??fc?.r??.56;edge[1]=hz?.g??fc?.g??.72;edge[2]=hz?.b??fc?.b??.84;edgeGlow[0]=gl?.x??.13;edgeGlow[1]=gl?.y??.085;edgeGlow[2]=gl?.z??.035;
   const brim=brimColour(st?.cloudIntensity??0,night,edge,edgeGlow);for(let i=0;i<3;i++)far[i]+=(brim[i]-far[i])*.6*cloud;const m=.2126*far[0]+.7152*far[1]+.0722*far[2],k=.45*cloud*(1-night*.6);for(let i=0;i<3;i++)far[i]+=(m-far[i])*k;
   u.lkBrim.set(brim[0],brim[1],brim[2],.34*rain+.8*fog+.38*dawn*(1-rain));}
  if(cold>0||falls>0){const pale=.26*cold*(1-night)+.30*falls;for(let i=0;i<3;i++)far[i]+=(PALE[i]*(1-.93*night)-far[i])*pale;}
  u.lkFar.set(far[0]*(1-.10*warm),far[1]*(1-.04*warm),far[2]*(1+.05*warm),.0019+(.0019+.0022*cold)*dawn+.0085*fog+.0036*rain+.0006*cloud+.0052*falls);
  u.lkGlow.set(far[0]+(light[0]*.95-far[0])*.42*(1-cloud)*(1-night),far[1]+(light[1]*1.12-far[1])*.32*(1-cloud)*(1-night),far[2]+(light[2]*1.1-far[2])*.22*(1-cloud)*(1-night),.034-.014*fog-.008*rain);
  u.lkSkyX.w=rain;u.lkSkyY.w=fog;
  u.lkAirAt.z=.90+.07*fog;u.lkAirAt.y=6;u.lkAirAt.w=sun.low;
  const c=scene.imageProcessingConfiguration;u.lkOut.set(c?.exposure??1.15,(c?.contrast??1.08)-1,options.on('softshadow')?1:0,weather.wet);
  u.lkCloud.w=.42*(1-night*.8)*smooth(.95,.25,cloud)*(map?.mapId==='great-plains'?1:map?.mapId==='village'?lerp(.8,1,outside()):.5);
 }
 // Uniforms stay in a program from one drawing to the next: each program gets them once a frame, however many things are drawn with it. Pictures have to be named every time.
 function bind(effect){
  if(effect._lookFrame!==frame){effect._lookFrame=frame;for(let i=0;i<LOOK_UNIFORMS.length;i++){const name=LOOK_UNIFORMS[i];effect.setVector4(name,u[name]);}}
  effect.setTexture('lkTile',tile);effect.setTexture('lkShade',shade);
 }
 // The layers of snow go on: it falls thicker or thinner, what has fallen lies, the sun takes it away again except in winter.
 function layers(dt){
  const S=SNOW;snow.fall+=clamp(Math.max(snow.ask,scene.metadata?.v03Remaster?.snowIntensity??0)-snow.fall,-dt/S.go,dt/S.come);const w=snow.cold,winter=snow.winter;snow.winter=Math.abs(w-winter)<=dt*.8?w:winter+(w>winter?dt*.8:-dt*.8);
  const before=snow.lie;
  if(snow.to>=0){const step=dt/S.lay;snow.lie=Math.abs(snow.to-snow.lie)<=step?snow.to:snow.lie+(snow.to>snow.lie?step:-step);if(snow.lie===snow.to)snow.to=-1;}
  else if(snow.fall>.02)snow.lie=Math.min(1,snow.lie+snow.fall*dt/S.rise);
  else if(snow.lie>0){const sunny=(1-weather.cloud)*(1-sun.night);snow.lie=Math.max(0,snow.lie-dt*((snow.cold?0:sunny/S.melt+(1-sunny)/S.dull)+weather.rain/S.washed));}
  snow.melting=dt>0&&snow.to<0&&snow.lie<before?1:0;
 }
 function update(dt){
  if(disposed)return;frame++;clock=(clock+dt)%3600;layers(dt);const st=scene.metadata?.v03Remaster,eye=camera?.globalPosition;
  // (the game's own is not normalised; it turns only with the picture quality)
  aim();
  if(st){
   time.hour=st.hour??time.hour;sun.night=st.skyNight??0;weather.cloud=st.cloudIntensity??0;weather.rain=st.rainIntensity??0;weather.fog=st.fogIntensity??0;weather.wet=Math.max(weather.rain,st.afterRain??0);
   weather.snow=snow.fall*(options.on('snow')?1:0);if(snow.melting)weather.wet=Math.max(weather.wet,.55);weather.kind=weather.snow>.2?'snow':weather.rain>.4?'rain':weather.fog>.5?'fog':weather.cloud>.3?'cloud':'clear';
   const h=time.hour,rise=1-Math.min(1,Math.abs(h-7)/2.2),set=1-Math.min(1,Math.abs(h-17.4)/2);sun.low=clamp(Math.max(rise,set))*(1-weather.cloud);
  }
  if(scene.fogColor)sun.haze.copyFrom(scene.fogColor);sun.hazeStart=scene.fogStart;sun.hazeEnd=scene.fogEnd;
  const t=st?.sunTint;let turned=fresh||stamp!==options.stamp();if(t){if(moved(0,t[0]*400))turned=true;if(moved(1,t[1]*400))turned=true;if(moved(2,t[2]*400))turned=true;}
  if(moved(3,weather.cloud*50))turned=true;if(moved(4,weather.rain*50))turned=true;if(moved(5,weather.fog*50))turned=true;if(moved(6,weather.wet*20))turned=true;if(moved(7,time.hour*20))turned=true;if(moved(8,snow.winter*40))turned=true;if(moved(9,snow.fall*25))turned=true;if(moved(10,snow.lie*25))turned=true;
  // the air changes with the place, too: on the forest's last steps to the cave (remaster-theme.js updateForestCaveApproach) and on the road out of the village, which leads into the light of the plains. By less than one shade of a screen at a time.
  {const c=scene.fogColor;if(c){if(moved(11,c.r*500))turned=true;if(moved(12,c.g*500))turned=true;if(moved(13,c.b*500))turned=true;}if(moved(14,outside()*100))turned=true;}
  {const show=options.on('snow')?1:0,over=map?.sky?.lookSky;if(over){over.z=options.lookOn()?snow.winter:0;over.w=options.lookOn()?snow.fall*show:0;}u.lkSnow.set(snow.lie*show,snowDepth(snow.lie)*show,snow.winter,snow.fall*show);}
  if(turned){fresh=false;stamp=options.stamp();colours(st);}
  // the painted wood turns with the year (sky-far.js), as slowly as the trees near by do
  if(year!==toYear){const step=dt*.8;year=Math.abs(toYear-year)<=step?toYear:year+(toYear<year?-step:step);}u.lkSkyZ.w=year;
  // The painted sun and moon (sky.js) stand on the side the light and the shadows come from, as high as the hour has them: until now they were on the other side of the sky than their shadows (seen 2026-12-30).
  const sky=map?.sky?.material;if(sky&&st?.active&&map.mapId!=='witch-cave'&&options.lookOn()){hang(sky,'sunDirection',st.sunDir,sunPlace,lowSunAt(time.hour)>0);hang(sky,'moonDirection',st.moonDir,moonPlace);const night=sky._vectors4?.skyNight;if(night)night.w=lowSunHides(time.hour);}
  // one wind
  const want=clamp(.12+.10*Math.sin(clock*.31)+.10*Math.sin(clock*.113+1.7)+(st?.gust??0)*.7);gust+=(want-gust)*Math.min(1,dt*1.5);const strong=.55+1.1*gust;sun.wind.copyFromFloats(.82*strong,.57*strong,gust,clock);
  const f=map?.lighting?.focus,half=(map?.lighting?.key?.shadowFrustumSize??56)/2;if(f)u.lkNear.set(f.x,f.z,half*.62,half*.90);
  drift+=dt*(.0022+.0026*gust);u.lkCloud.x=-drift*.82;u.lkCloud.y=-drift*.57;u.lkCloud.z=1/118;
  u.lkToward.set(sun.toward.x,sun.toward.y,sun.toward.z,clock);if(eye)u.lkEye.set(eye.x,eye.y,eye.z,options.on('skylight')?1:0);
  if(map?.terrain?.heightAt&&eye)u.lkAirAt.x+=((map.terrain.heightAt(camera.target?.x??eye.x,camera.target?.z??eye.z)||0)-1.5-u.lkAirAt.x)*Math.min(1,dt*2+(dt===0?1:0));
 }
 update(0);
 return {
  sun,time,weather,update,uniforms:u,tile,glsl:LOOK_LIGHT_GLSL,names:LOOK_UNIFORMS,samplers:LOOK_SAMPLERS,
  // The eye at the moment of drawing (index.js): the game moves its camera after it has told the look of the frame, and after a cut one whole picture would stand in the air of the old place.
  see(){const e=camera?.globalPosition;if(e){u.lkEye.x=e.x;u.lkEye.y=e.y;u.lkEye.z=e.z;}},
  // A ShaderMaterial made with uniforms:[…,...light.names], samplers:[…,...light.samplers] and light.glsl in its text gets all of it at every drawing.
  wear(material){if(worn.has(material))return material;const o=material.onBindObservable.add(()=>{const effect=material.getEffect();if(effect)bind(effect);});worn.set(material,o);material.onDisposeObservable?.addOnce(()=>worn.delete(material));return material;},
  bind,
  // spring -1, summer 0, autumn 1. at once: a new map, nobody saw it before.
  // (winter stands on autumn's end, lkSnow.z beside it)
  season(name,at=false){toYear=name==='spring'?-1:name==='autumn'||name==='winter'?1:0;const was=snow.cold;snow.cold=name==='winter'?1:0;snow.bare=snow.cold?2:name==='autumn'?1:0;low(options.lookOn());aim();if(was||snow.cold)shadeOfTrees(at);if(at){year=toYear;snow.winter=snow.cold;}
   // winter comes with its snow and takes it away again; what falls in another season melts by itself
   if(snow.cold!==was){if(!snow.cold)lay(0,at);else if(snow.lie<SNOW.winter)lay(SNOW.winter,at);}},
  // The sun of the season, or the one the game has without the look.
  low,
  // Snow (winter, 2026-12-30). falls(0..1): so thick it shall fall from now on. lay(0..1, at once): so deep it shall lie, within a second and a half or at once; after that it goes on by itself.
  snow:{get bare(){return snow.bare;},get lie(){return snow.lie;},get fall(){return snow.fall;},get asked(){return snow.ask;},get winter(){return snow.winter;},get depth(){return snowDepth(snow.lie);},falls(v,at=false){snow.ask=clamp(v);if(at)snow.fall=snow.ask;},lay},
  // Snap snow fall rate to the current active weather immediately (used on initial title/map arrival and live option changes).
  snapFall(){snow.fall=clamp(Math.max(snow.ask,scene.metadata?.v03Remaster?.snowIntensity??0));fresh=true;},
  // While the look is taken off, its programs are still those of the scenery: exposure 0 leaves their new light out, and both pictures stay named. A sampler without its own picture reads whatever lies in its place,
  // and where that is a shadow map the graphics chip refuses the whole drawing (fences and carts were gone in "지금 게임", 2026-12-30).
  resting:{bind(effect){if(effect._lookFrame!==-1){effect._lookFrame=-1;effect.setFloat4('lkOut',0,0,0,0);}effect.setTexture('lkTile',tile);effect.setTexture('lkShade',white);}},
  // The baked shade of the ground (sky-shade.js): {texture,x,z,size} or null.
  setShade(map2){shade=map2?.texture??white;u.lkShadeAt.set(map2?.x??0,map2?.z??0,1/(map2?.size??1),map2?map2.alone||1:0);},
  dispose(){if(disposed)return;disposed=true;clearTimeout(turning);low(false);for(const [material,o] of worn)material.onBindObservable.remove(o);worn.clear();tile.dispose();white.dispose();},
 };
}
