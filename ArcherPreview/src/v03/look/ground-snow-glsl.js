// Snow that lies (winter, L1, 2026-12-30): one text for everything it falls on, so that it is the same snow on the ground, on a roof, on a limb and on a hat. How much of it there is and whether it is winter say the four
// numbers of lkSnow (sky-light.js); with lkSnow.x at 0 nobody asks for any of this. It is part of a shader that already has the light of the land (sky-glsl.js), and it reads only that one's noise. Goes into a vertex shader as well.
//   vec2 snow = lkSnowOn(p, n, open, fray);              // x: covered 0..1, y: how far inside its border 0..1.  open: how much of the sky is over the place, fray: + where it lies first (a hollow), - where it lies last (what stands out), up to .3
//   if(snow.x>0.) c = mix(c, lkSnowLit(p, n, snow, sun, open), snow.x);   // finished, linear, before the air (lkAir) and the screen (lkShow).  sun: how much of the sun gets there 0..1
import {bare} from './sky-glsl.js';
import {fastOn} from '../../fast-switch.js';
const WN_FAST=fastOn('winternight');
export const SNOW_GLSL=bare(`
const vec3 LK_SNOW=vec3(.735,.745,.765);
// How much there is to go round. .5: half of what lies level is white (a dusting), 1: only what stands out or is worn away is not (six centimetres), 1.6: everything but what is steep (fourteen).
float lkSnowMuch(){return 1.62*pow(max(lkSnow.x,.0001),.62);}
// The open sky over a place of the land: 0 under a roof, what a crown lets through, 1 in the open.
float lkSnowSky(vec3 p){vec2 u=(p.xz-lkShadeAt.xy)*lkShadeAt.z;if(lkShadeAt.w<=0.||u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)return 1.;return texture2D(lkShade,u).b;}
// The light on it. lit: how much more or less than level ground it faces the sun; rim: 1 at its very border, where it goes down to what it lies on; open: how much of the sky it sees. Three tones that melt into each
// other, softer than those of stone: warm white where it lies open, half of it on what turns away, and a clear blue in the shade, never grey: that is the sky alone.
vec3 lkSnowLight(vec3 n,float lit,float rim,float sun,float open){
 float s=(.20+.28*smoothstep(-.46,-.24,lit)+.38*smoothstep(-.25,-.03,lit)+.14*smoothstep(.04,.22,lit))*sun;vec3 sky=lkSky(n);
 return LK_SNOW*(mix(vec3(dot(lkSun.rgb,vec3(.3333))),lkSun.rgb,.80)*s+mix(vec3(dot(sky,vec3(.3333))),sky,.80)*open)*(1.-.20*rim);
}
${WN_FAST?`// Reuse fine noise sample & eye distance from lkSnowOn inside lkSnowLit (?fast-winternight=0 reverts to double read)
float lkSnowFine=.54;float lkSnowDist=-1.;
float lkSnowSwell(vec3 p){lkSnowFine=texture2D(lkTile,p.xz*.31+p.y*.23+.37).r;return (texture2D(lkTile,p.xz*.083+p.y*.061).r-.54)*.60+(lkSnowFine-.54)*.46;}
vec2 lkSnowOn(vec3 p,vec3 n,float open,float fray){
 lkSnowDist=-1.;
 if(lkSnow.x<=0.||n.y<.30||open<.05)return vec2(0.);
 lkSnowDist=distance(p,lkEye.xyz);
 float far=smoothstep(16.,60.,lkSnowDist),on=lkSnowMuch()-.5+(lkSnowSwell(p)+fray)*(1.-.6*far)-(1.-smoothstep(.28,.80,n.y))*1.7-(1.-open)*1.05,soft=mix(.22,.055,smoothstep(.12,.45,lkSnow.x))+.10*far;
 return vec2(smoothstep(-soft,soft,on),clamp((on+soft)*2.2,0.,1.));
}
vec3 lkSnowLit(vec3 p,vec3 n,vec2 snow,float sun,float open){
 float rim=(1.-snow.y)*smoothstep(.10,.45,lkSnow.x),dist=lkSnowDist>=0.?lkSnowDist:distance(p,lkEye.xyz),near=1.-smoothstep(14.,48.,dist),roll=0.;
 if(near>.001){vec2 way=normalize(lkToward.xz+.0001);float r0=lkSnowDist>=0.?lkSnowFine:texture2D(lkTile,p.xz*.31+p.y*.23+.37).r;roll=(r0-texture2D(lkTile,(p.xz+way*.16)*.31+p.y*.23+.37).r)*near;}
 return lkSnowLight(n,dot(n,lkToward.xyz)-lkToward.y+roll*(1.1+3.*rim),rim,sun,mix(.62,1.,open));
}`:`// its long low swells and the lumps on them, -.4 .. .4: where it is high it has come to lie first
float lkSnowSwell(vec3 p){return (texture2D(lkTile,p.xz*.083+p.y*.061).r-.54)*.60+(texture2D(lkTile,p.xz*.31+p.y*.23+.37).r-.54)*.46;}
vec2 lkSnowOn(vec3 p,vec3 n,float open,float fray){
 if(lkSnow.x<=0.||n.y<.30||open<.05)return vec2(0.);
 float far=smoothstep(16.,60.,distance(p,lkEye.xyz)),on=lkSnowMuch()-.5+(lkSnowSwell(p)+fray)*(1.-.6*far)-(1.-smoothstep(.28,.80,n.y))*1.7-(1.-open)*1.05,soft=mix(.22,.055,smoothstep(.12,.45,lkSnow.x))+.10*far;
 return vec2(smoothstep(-soft,soft,on),clamp((on+soft)*2.2,0.,1.));
}
vec3 lkSnowLit(vec3 p,vec3 n,vec2 snow,float sun,float open){
 // one look a hand's breadth towards the light tells which side of a swell, and which side of its own border, is turned to it
 vec2 way=normalize(lkToward.xz+.0001);float rim=(1.-snow.y)*smoothstep(.10,.45,lkSnow.x),near=1.-smoothstep(14.,48.,distance(p,lkEye.xyz)),roll=(texture2D(lkTile,p.xz*.31+p.y*.23+.37).r-texture2D(lkTile,(p.xz+way*.16)*.31+p.y*.23+.37).r)*near;
 return lkSnowLight(n,dot(n,lkToward.xyz)-lkToward.y+roll*(1.1+3.*rim),rim,sun,mix(.62,1.,open));
}`}
`);
