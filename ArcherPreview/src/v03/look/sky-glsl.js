// The light of the land in one piece of GLSL, so that ground, grass, trees and water are lit and hazed alike (sky-light.js gives the numbers, once a frame, to every material that wears it).
// Everything is counted in LINEAR light; lkShow() at the very end turns it into what the game's other materials put on the screen (same exposure, contrast and gamma as Babylon's image processing).
//   vec3 c = albedo * (lkSun.rgb * lkBand(dot(n,lkToward.xyz)) * visible + lkSky(n) * open);   // visible: 0..1 sun, open: 0..1 ambient occlusion
//   c = lkAir(c, worldPos);  gl_FragColor = vec4(lkShow(c), 1.);
import {fastOn} from '../../fast-switch.js';
const WN_FAST=fastOn('winternight');
export const LOOK_UNIFORMS=Object.freeze(['lkEye','lkToward','lkSun','lkSkyA','lkSkyX','lkSkyY','lkSkyZ','lkFar','lkGlow','lkAirAt','lkBrim','lkCloud','lkOut','lkShadeAt','lkNear','lkSnow']);
export const LOOK_SAMPLERS=Object.freeze(['lkTile','lkShade']);
// Babylon cuts shader text at every semicolon, also inside a comment: words in GLSL are for the reader of this file and are taken out.
export const bare=text=>text.replace(/\/\/[^\n]*/g,'');
export const LOOK_LIGHT_GLSL=bare(`
uniform highp vec4 lkEye;     // where the camera is; w: 1 with "skylight"
uniform highp vec4 lkToward;  // the way TO the light; w: a clock in seconds
uniform highp vec4 lkSun;     // light of the sun or the moon with its strength; w: how far the sky is shut, 0..1
uniform highp vec4 lkSkyA;    // the light of the sky of this hour as spherical harmonics (mean, x, y, z); lkSkyA.w: night 0..1
uniform highp vec4 lkSkyX;    // w: rain now 0..1
uniform highp vec4 lkSkyY;    // w: fog now 0..1
uniform highp vec4 lkSkyZ;
uniform highp vec4 lkFar;     // colour of the distance, away from the light; w: how thick
uniform highp vec4 lkGlow;    // colour of the distance towards the light; w: how fast it thins with height
uniform highp vec4 lkAirAt;   // x: height of the land here, y: metres before it begins, z: most of it, w: how low the sun stands 0..1
uniform highp vec4 lkBrim;    // colour of the sky right over the edge of the land, w: mist that lies on the ground far off (rain, fog, dawn)
uniform highp vec4 lkCloud;   // xy: where the clouds are by now, z: their size, w: how dark their shadow is
uniform highp vec4 lkOut;     // x: exposure, y: contrast-1, z: 1 with "softshadow", w: wetness 0..1
uniform highp vec4 lkShadeAt; // xy: corner of the baked shade on the map, z: 1/its side, w: 1 once it is there; above 1: from this z on it holds alone, near by too (the plains before the village's gate)
uniform highp vec4 lkNear;    // xy: the middle of the game's own shadow map, z: metres to where it begins to end, w: metres to its end
uniform highp vec4 lkSnow;    // x: how deep snow lies, 0 none, .15 dusted, .5 six centimetres, 1 fourteen, y: the same in metres, z: winter 0..1, w: how thick it falls now 0..1
uniform sampler2D lkTile;     // r: clouds, g: gaps between leaves, b: grain, a: dither (256 px, goes on over its edges)
uniform sampler2D lkShade;    // baked once: r: sun past what stands there, g: sun through crowns, b: open sky, a: how far off the shade's giver is
// Three crisp tones: in the shade 0, half turned .56, facing the light 1.
float lkBand(float l){return .56*smoothstep(-.06,.04,l)+.44*smoothstep(.40,.50,l);}
// Light of the sky on a surface that looks along n.
vec3 lkSky(vec3 n){return max(vec3(.0),lkSkyA.rgb+lkSkyX.rgb*n.x+lkSkyY.rgb*n.y+lkSkyZ.rgb*n.z);}
// Shadows of the clouds that go over the land: 1 in the sun.
float lkClouds(vec2 xz){if(lkCloud.w<=0.)return 1.;vec2 p=xz*lkCloud.z+lkCloud.xy;float n=texture2D(lkTile,p).r*.68+texture2D(lkTile,p*2.17+.37).r*.32;return 1.-lkCloud.w*smoothstep(.50,.62,n);}
// The sun through the crowns above p (a point of the ground), 1 where none is: flecks of three sizes without a rim, soft as the sun's own disc makes them, brighter here and fainter there, many in one place and few in
// another, trembling a little with the wind. Far off, where one pixel holds many, only their share of light is left. In a vertex shader too.
float lkThrough(vec3 p,float g){
 if(g>=.995)return 1.;
 vec2 lp=p.xz-p.y*(lkToward.xz/max(lkToward.y,.42));
 // winter: under bare crowns (their share is above .5) lies the shade of twigs, one real net of them (sky-tile.js turnTile), soft by the time it comes down, and now and then a limb's; where several crowns meet it is darker, not denser: no more than a quarter of the ground lies under lines (a closed net of broad ones looked like cracked ice). Firs lay one mass: crisp flecks looked like floes on snow.
 if(lkSnow.z>.5){
  ${WN_FAST?`float sMix=smoothstep(.40,.60,g),fir=sMix<1.?clamp(g+(texture2D(lkTile,lp*.26+.2).r-.54)*.9*smoothstep(.02,.4,g),0.,1.):0.,dec=0.;
  if(sMix>0.){if(lkOut.z>.001){float e=length(p-lkEye.xyz),far=smoothstep(8.,38.,e),stir=sin(lkToward.w*.9+lp.x*.21)*.005,x=min(.27,(1.-g)*.95),soft_=mix(.09,.55,far);vec2 T=normalize(lkToward.xz+.0001);float net=mix(.42,1.,smoothstep(x-soft_,x+soft_,texture2D(lkTile,lp*.235+vec2(stir,stir*.6)).g))*(1.-.48*smoothstep(.16,.58,1.-g)),limb=(1.-smoothstep(.006,.032,abs(texture2D(lkTile,vec2(dot(lp,T)*.016,dot(lp,vec2(-T.y,T.x))*.062)+stir*.3).r-.54)))*(1.-.6*far)*smoothstep(0.,.22,1.-g);dec=mix(1.-(1.-g)*1.2,net*(1.-.45*limb),lkOut.z);}else dec=1.-(1.-g)*1.2;}
  return mix(fir,dec,sMix);`:`float e=length(p-lkEye.xyz),far=smoothstep(8.,38.,e),stir=sin(lkToward.w*.9+lp.x*.21)*.005,x=min(.27,(1.-g)*.95),soft_=mix(.09,.55,far);vec2 T=normalize(lkToward.xz+.0001);
  float net=mix(.42,1.,smoothstep(x-soft_,x+soft_,texture2D(lkTile,lp*.235+vec2(stir,stir*.6)).g))*(1.-.48*smoothstep(.16,.58,1.-g)),limb=(1.-smoothstep(.006,.032,abs(texture2D(lkTile,vec2(dot(lp,T)*.016,dot(lp,vec2(-T.y,T.x))*.062)+stir*.3).r-.54)))*(1.-.6*far)*smoothstep(0.,.22,1.-g);
  return mix(clamp(g+(texture2D(lkTile,lp*.26+.2).r-.54)*.9*smoothstep(.02,.4,g),0.,1.),mix(1.-(1.-g)*1.2,net*(1.-.45*limb),lkOut.z),smoothstep(.40,.60,g));`}
 }
 float d=length(p-lkEye.xyz),many=smoothstep(9.,34.,d),sway=sin(lkToward.w*.9+lp.x*.21)*.03;
 float fleck=mix(.5,texture2D(lkTile,lp*.34+vec2(sway,sway*.6)).g,lkOut.z),spot=(texture2D(lkTile,lp*.12+.37).r-.5)*1.15*lkOut.z,soft=mix(.09,mix(.19,.5,many),lkOut.z),edge=1.-g*.92-spot*(1.-many*.6);
 float faint=${WN_FAST?'lkOut.z*(1.-many)>.001?mix(1.,smoothstep(.36,.60,texture2D(lkTile,lp*.29+.1).r)*.5+.5,lkOut.z*(1.-many)):1.':'mix(1.,smoothstep(.36,.60,texture2D(lkTile,lp*.29+.1).r)*.5+.5,lkOut.z*(1.-many))'};
 return mix(smoothstep(edge-soft,edge+soft,fleck)*faint,1.,smoothstep(.80,1.,g));
}
vec2 lkShadeOn(vec3 p){vec2 u=(p.xz-lkShadeAt.xy)*lkShadeAt.z;if(lkShadeAt.w<=0.||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)return vec2(1.);return texture2D(lkShade,u).rg;}
float lkCrowns(vec3 p){return lkThrough(p,lkShadeOn(p).g);}
// The sun on the ground at p, 0..1: what stands there (sharp at the foot, softer farther off), crowns, clouds.
// live: what the game's own shadow map says there (figures and near solid things), 0 dark .. 1 lit, or -1 where there is none: then the baked shade of the solid things holds near by as well.
float lkSunOnGround(vec3 p,float live){
 vec2 s=lkShadeOn(p);float seen=min(live<0.?1.:live,mix(1.,s.r,live<0.?1.:max(smoothstep(lkNear.z,lkNear.w,distance(p.xz,lkNear.xy)),lkShadeAt.w>1.?smoothstep(lkShadeAt.w-1.5,lkShadeAt.w+1.5,p.z):0.)));
 return min(seen,lkThrough(p,s.g))*lkClouds(p.xz);
}
// The air between p and the eye. x..z: its colour, w: how much of it. Cheap enough for a vertex; mix(c,a.rgb,a.w) in the fragment.
vec4 lkAirOf(vec3 p){
 vec3 v=p-lkEye.xyz;float d=length(v);vec3 r=v/max(d,.001);float k=max(d-lkAirAt.y,0.),t=r.y*lkGlow.w*k,e=abs(t)<.002?1.:(1.-exp(-t))/t,a=min(lkAirAt.z,1.-exp(-lkFar.w*k*e*exp(-lkGlow.w*max(lkEye.y-lkAirAt.x,0.))));
 float s=max(dot(r,lkToward.xyz),0.);s*=s;return vec4(mix(lkFar.rgb,lkGlow.rgb,s*s),a);
}
vec3 lkAir(vec3 c,vec3 p){vec4 a=lkAirOf(p);return mix(c,a.rgb,a.w);}
// Linear light to the screen, as the game's other materials do it.
vec3 lkShow(vec3 c){c=pow(max(c,vec3(0.))*lkOut.x,vec3(1./2.2));c=min(c,vec3(1.));return mix(c,c*c*(3.-2.*c),lkOut.y);}
vec3 lkLinear(vec3 srgb){return pow(srgb,vec3(2.2));}
`);
