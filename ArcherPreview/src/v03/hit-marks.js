import {Constants, Mesh, ShaderMaterial, Vector3, VertexData} from '@babylonjs/core';
import {prepareModelShaders} from '../boss-shader-warmup.js';
import {CAVE_FOG_GLSL} from '../cave-fog-cover.js';
import {bindCaveFogMaterial} from '../cave-fog-binding.js';
import {GREAT_ATTACK_IMPACT} from './great-attack.js';
import {VFX_GLSL_HUE_RAMP} from './vfx-palette.js';
import {acquireVfxAtlas,releaseVfxAtlas} from './vfx-atlas.js';

// Hit feel, step 1 (2026-11-30): sword marks on the ground and a contact flash.
//
// Sword marks: when the plain heavy attack (Judgment) lands, a glowing groove opens along the strike's
// centerline on the ground, hot white-yellow at first, cooling through orange and dark red and gone in
// MARK_SECONDS, with a short burst of sparks thrown along it. The authored Judgment blade sweeps at
// chest height (its tip never goes below ~1.7 m in the clip), so the groove is placed where Starfall
// places its landing: at clip time GREAT_ATTACK_IMPACT, from the feet forward along the strike heading.
// Starfall keeps its own crack web, which already carries a cooling starlit core: no groove there.
// All live marks share ONE batched mesh (a ring of MARK_CAPACITY slots, one draw call while any is
// visible, disabled when none). Terrain heights are read once per mark, when it is made.
//
// Sword wave scars (2026-11-30, sword-wave.js): the same groove, longer and thinner, without sparks,
// opening at the wave's own speed (reveal seconds) and cut short (trim) where the wave ended early.
// They share the ring of MARK_CAPACITY slots with the heavy's marks.
//
// Contact flash: a small billboarded star (core glow and eight rays, premultiplied additive) at the
// blade-foe contact point, sized by the hit kind, from ONE pooled mesh with FLASH_CAPACITY thin
// instances. Disabled (zero draws) when no flash is alive.
//
// Both shaders always carry the cave sight mask (sword-trail.js approach: a uniform branch, one program
// on every map) and are prepared through prepareModelShaders when this object is made, which boot.js
// does when a scene first becomes ready and again behind each map-loading cover.
// Lifetime: scene-scoped. reset() on map leave empties both pools; dispose() on scene disposal or boot
// disposal releases the two meshes, their geometry and materials. Nothing here keeps a map object:
// ground/clear are read through callbacks at the moment a mark is made, the last blade is copied into
// a fixed Float32Array, and the cave runtime rebinds its sampler to the scene fallback when it closes.

export const MARK_CAPACITY=6;
export const MARK_SECONDS=1.5;
// Judgment clip time at which the strike lands (the moment Starfall cracks the ground).
export const MARK_AT=GREAT_ATTACK_IMPACT;
export const MARK_FROM=.45,MARK_LENGTH=2.2,MARK_MIN=.6;
// The strip is MARK_HALF_WIDTH to each side; the cut itself is the inner MARK_CUT of it and the rest
// is the heat glow on the ground around the cut.
export const MARK_HALF_WIDTH=.24,MARK_CUT=.55,MARK_LIFT=.025;
// Feet this far from the terrain (a bridge, a crate, mid-air) leave no groove; nor does a step
// this high along the line (it stops before the ledge).
export const MARK_STAND=.35,MARK_LEDGE=.6;
export const MARK_STATIONS=13,MARK_SPARKS=14;
// How long the cut takes to race from the warrior's end to the far end (the heavy's groove).
export const MARK_REVEAL=.07;
export const FLASH_CAPACITY=8;
// Star radius in metres, lifetime in seconds, tint row in the shader.
// 2026-12-03 (user on the phone: "이펙트 눈에 안띔"): the stars were 0.36-0.8 m for 0.10-0.16 s, thin rays of
// pale light added onto bright grass. Now about 1.5x the size and 1.6x the time, rays 1.7x as wide, a solid
// core with a dark rim behind it and a ring that runs outward, so a hit reads against any ground.
export const FLASH_KINDS=Object.freeze({
 light:Object.freeze({size:.28,seconds:.16,tint:0}),
 // Wall hits leave a short seam and eight tumbling chips in the existing flash mesh.
 rockChip:Object.freeze({size:.30,seconds:.44,tint:8}),
 fracture:Object.freeze({size:.42,seconds:.42,tint:6}),
 echo:Object.freeze({size:.18,seconds:.11,tint:0}),
 heavy:Object.freeze({size:.46,seconds:.21,tint:1}),
 counter:Object.freeze({size:.42,seconds:.20,tint:2}),
 kill:Object.freeze({size:.52,seconds:.26,tint:3}),
 signatureKill:Object.freeze({size:.68,seconds:.36,tint:3}),
 starfall:Object.freeze({size:.58,seconds:.24,tint:4}),
 // Sword wave (sword-wave.js): a foe it cuts, and the small burst where a wall or rock stops it.
 wave:Object.freeze({size:.44,seconds:.19,tint:7}),
 waveKill:Object.freeze({size:.56,seconds:.26,tint:7}),
 waveBurst:Object.freeze({size:.32,seconds:.15,tint:5}),
 // Blows the warrior takes: compact subdued ink-crimson hurt flash & cool monochrome guard star (zero glare).
 hurt:Object.freeze({size:.38,seconds:.21,tint:9}),
 guard:Object.freeze({size:.34,seconds:.18,tint:10}),
 // Crisp daylight-readable 4-ray anamorphic eye glints (1-DC pooled mesh, 0 new shaders).
 glint:Object.freeze({size:.56,seconds:.40,tint:11}),
 glintDanger:Object.freeze({size:.78,seconds:.46,tint:12}),
 // Compact high-contrast hollow monochrome sumi-silver double parry ring + 4-ray cross spark.
 parry:Object.freeze({size:.50,seconds:.28,tint:13}),
});
// A copied blade older than this is not used for a contact point (the foe's body is used instead).
const BLADE_FRESH=.3;
const GROOVE_VERTICES=MARK_STATIONS*3,SPARK_VERTICES=MARK_SPARKS*4,MARK_VERTICES=GROOVE_VERTICES+SPARK_VERTICES;
const GROOVE_INDICES=(MARK_STATIONS-1)*12,MARK_INDICES=GROOVE_INDICES+MARK_SPARKS*6;

const markVertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec2 uv;
 attribute vec4 markInfo;
 attribute vec4 markMotion;
 uniform mat4 viewProjection, view;
 uniform float elapsed;
 varying vec3 markPoint;
 varying vec4 markLook;
 varying vec2 markCut;
 void main(){
   float age=elapsed-markInfo.x,life=markInfo.z;
   vec3 p=position;
   markCut=vec2(1.,${MARK_REVEAL.toFixed(2)});
   if(markInfo.w<0.5){
     // Groove: positions are world points on the terrain, written when the mark was made.
     // markMotion.x: how much of it stays (a wave that ended early), .y: seconds its cut takes to open.
     markLook=vec4(uv.x,uv.y,age,markInfo.y);
     markCut=markMotion.xy;
   }else{
     // Spark: thrown from the groove, falls, and never sinks below its own start.
     markLook=vec4(uv.x,clamp(age/life,0.,1.),uv.y,-1.);
     if(age<0.||age>life){markPoint=p;gl_Position=vec4(2.,2.,2.,1.);return;}
     vec3 g=vec3(0.,-9.,0.);
     vec3 head=p+markMotion.xyz*age+0.5*g*age*age;
     head.y=max(head.y,p.y);
     vec3 dir=markMotion.xyz+g*age;
     float speed=length(dir);
     dir/=max(speed,0.0001);
     vec3 forward=vec3(view[0][2],view[1][2],view[2][2]);
     vec3 side=cross(dir,forward);
     float s2=dot(side,side);
     side=s2>0.000001?side*inversesqrt(s2):vec3(view[0][0],view[1][0],view[2][0]);
     float k=age/life;
     float len=markMotion.w*(0.08+0.045*speed);
     float width=(0.02+0.018*(1.-k))*(0.35+0.65*uv.y);
     p=head-dir*len*(1.-uv.y)+side*uv.x*width;
   }
   markPoint=p;
   gl_Position=viewProjection*vec4(p,1.0);
 }`;
const markFragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 varying vec3 markPoint;
 varying vec4 markLook;
 varying vec2 markCut;
 ${CAVE_FOG_GLSL}
 ${VFX_GLSL_HUE_RAMP}
 void main(){
   if(caveFogHidesInk(markPoint))discard;
   if(markLook.w<0.){
     // Style A velocity-stretched ember spark ribbon: soft glowing teardrop head + flickering tail
     float k=markLook.y,side=abs(markLook.x),along=markLook.z;
     float wEnv=smoothstep(0.,0.75,along)*(1.-smoothstep(0.84,1.,along));
     float dNorm=side/max(0.08,wEnv);
     float core=exp(-dNorm*dNorm*3.8);
     float fade=1.-smoothstep(0.35,1.,k);
     vec3 col=vfxHueRamp(clamp(core*along*(1.-k*0.4),0.,1.),vec3(0.12,0.125,0.14),vec3(0.66,0.68,0.70),vec3(0.92,0.93,0.95));
     float a=clamp(core*fade*0.76,0.,0.86);
     gl_FragColor=vec4(col*core*fade*0.95,a);
     return;
   }
   float along=markLook.y,power=markLook.w,opening=max(markCut.y,0.001);
   float reveal=clamp(markLook.z/opening,0.,1.);
   if(along>min(reveal*1.04+0.001,markCut.x+0.001))discard;
   float age=opening>0.1?max(0.,markLook.z-along*opening):markLook.z;
   vec4 tex=texture2D(uAtlas,vec2(along*2.4,markLook.x*0.5+0.5));
   float taper=mix(0.35,1.,smoothstep(0.,0.12,along))*mix(0.2,1.,smoothstep(1.,0.55,along/max(markCut.x,0.05)));
   float a=abs(markLook.x)/max(taper,0.05);
   if(a>1.)discard;
   float g=a/${MARK_CUT.toFixed(2)};
   float erode=smoothstep(0.25,1.45,age);
   float level=(1.-smoothstep(0.95,1.5,age))*(0.58+0.42*power);
   float coreWidth=mix(0.62,0.26,smoothstep(0.,0.75,age));
   float core=exp(-g*g/(coreWidth*coreWidth)*2.4)*(0.72+0.28*tex.r);
   float flare=(1.-smoothstep(0.,0.12,age))*exp(-g*g*1.6)*0.58;
   float front=reveal<1.?exp(-(reveal-along)*(reveal-along)*144.)*core:0.;
   float cool=smoothstep(0.08,1.10,age);
   vec3 seamCol=vfxHueRamp(clamp((1.-cool)*0.95,0.,1.),vec3(0.10,0.105,0.12),vec3(0.56,0.58,0.60),vec3(0.90,0.91,0.93));
   vec3 glow=seamCol*(core*0.72+flare*0.65+front*0.75)*level;
   // Calligraphic sumi-charcoal scorched ink border cooling organically via uAtlas erosion
   float fade=(1.-smoothstep(0.95,1.5,age))*(0.62+0.38*power);
   float brushRim=smoothstep(erode*0.75,erode*0.75+0.18,(1.-smoothstep(0.62,1.18,g))*(0.68+0.42*tex.g));
   float dark=clamp((0.54*(1.-smoothstep(0.72,1.04,g))+0.26*brushRim)*fade,0.,0.86);
   gl_FragColor=vec4(vec3(0.07,0.05,0.06)*dark+glow,clamp(dark+core*level*0.42,0.,0.94));
 }`;

const flashVertex=`
 precision highp float;
 attribute vec3 position;
 attribute vec4 flashInfo;
 #ifdef INSTANCES
 attribute vec4 world0;
 attribute vec4 world1;
 attribute vec4 world2;
 attribute vec4 world3;
 #else
 uniform mat4 world;
 #endif
 uniform mat4 viewProjection, view;
 uniform float clock;
 varying vec3 flashPoint;
 varying vec4 flashLook;
 varying vec3 flashTint;
 void main(){
   #ifdef INSTANCES
   vec3 center=world3.xyz;float size=world0.x;
   #else
   vec3 center=world[3].xyz;float size=world[0][0];
   #endif
   float age=clock-flashInfo.x,life=max(flashInfo.y,0.001),seed=flashInfo.w,tint=flashInfo.z;
   float k=clamp(age/life,0.,1.);
   // Pure achromatic sumi-e monochrome impact palette (eliminates blinding yellow/orange glare; keeps danger glint readable)
   flashTint=tint<0.5?vec3(0.84,0.85,0.87):tint<1.5?vec3(0.78,0.79,0.82):tint<2.5?vec3(0.88,0.89,0.91):tint<3.5?vec3(0.74,0.75,0.78):tint<4.5?vec3(0.86,0.87,0.89):tint<8.5?vec3(0.82,0.83,0.85):tint<9.5?vec3(0.74,0.34,0.32):tint<10.5?vec3(0.84,0.85,0.88):tint<11.5?vec3(0.86,0.87,0.89):tint<12.5?vec3(0.92,0.20,0.14):vec3(0.90,0.91,0.93);
   vec3 right=vec3(view[0][0],view[1][0],view[2][0]);
   vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
   // Handedness-independent surgical pull toward camera: clears character surface under LEQUAL
   // while STILL properly occluding behind walls, rocks and terrain!
   vec3 eye=-(view[3].xyz*mat3(view));
   vec3 toEye=normalize(eye-center+vec3(0.0001));
   center+=toEye*min(0.38,size*0.30);
   vec2 q;
   float part=position.z;
   if(tint>12.5){
     // Single high-contrast parry double shockwave ring (hollow center so hero/foe silhouette stays clean) + 4-ray cross spark.
     float snap=smoothstep(0.,0.12,k);
     float hold=1.-smoothstep(0.42,1.,k);
     if(part<0.5){
       float expand=0.45+0.78*(1.-(1.-k)*(1.-k));
       q=position.xy*size*expand;
       flashLook=vec4(position.xy,k,7.5);
     }else{
       float i=part-1.;
       if(mod(i,2.)>0.5){
         q=vec2(0.);
         flashLook=vec4(0.,1.,1.,6.5);
       }else{
         float angle=i*0.78539816+0.35+(seed-0.5)*0.22;
         bool major=mod(i,4.)<0.5;
         float len=size*(major?1.58:1.10)*(0.35+0.65*snap)*(0.22+0.78*hold);
         float width=size*0.098*(0.30+0.70*hold);
         vec2 d=vec2(cos(angle),sin(angle)),n=vec2(-d.y,d.x);
         q=d*(len*position.x+size*0.06)+n*position.y*width*(1.-position.x*0.86);
         flashLook=vec4(position.y,position.x,k,6.5);
       }
     }
   }else if(tint>10.5){
     // Daylight-readable 4-ray anamorphic eye glint: instant snap -> clear hold (14%-55%) -> crisp vanish.
     float snap=smoothstep(0.,0.14,k);
     float hold=1.-smoothstep(0.55,1.,k);
     if(part<0.5){
       q=position.xy*size*(0.52+0.26*snap)*(0.32+0.68*hold);
       flashLook=vec4(position.xy,k,5.5);
     }else{
       float i=part-1.;
       if(mod(i,2.)>0.5){
         q=vec2(0.);
         flashLook=vec4(0.,1.,1.,6.5);
       }else{
         float tilt=(seed-0.5)*0.16;
         float angle=i*0.78539816+tilt;
         bool horiz=mod(i,4.)<0.5;
         float len=size*(horiz?2.15:1.05)*(0.25+0.75*snap)*(0.20+0.80*hold);
         float width=size*(horiz?0.125:0.095)*(0.30+0.70*hold);
         vec2 d=vec2(cos(angle),sin(angle)),n=vec2(-d.y,d.x);
         q=d*(len*position.x+size*0.02)+n*position.y*width*(1.-position.x*0.88);
         flashLook=vec4(position.y,position.x,k,6.5);
       }
     }
   }else if(tint>7.5&&tint<8.5){
     // The existing eight ray quads become short-lived flecks of rock, in the contact plane.
     if(part<.5){
       q=position.xy*size*.38;
       flashLook=vec4(position.xy,k,2.25);
     }else{
       float noise=fract(sin(part*12.77+seed*37.)*1253.7);
       float angle=part*.7854+seed*3.,spin=angle+k*(2.+noise);
       vec2 travel=vec2(cos(angle)*(.38+.48*noise)*k,(.55+.68*noise+.18*sin(angle))*k-1.32*k*k);
       vec2 local=vec2(position.x*2.-1.,position.y);
       vec2 offset=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*local;
       q=size*(travel+offset*vec2(.06+.06*noise,.048+.04*noise)*(1.-k*.42));
       flashLook=vec4(local,k,4.+noise);
     }
   }else if(part<0.5){
     // The fracture keeps its own frame; every other star's quad also carries the ring that runs outward.
     bool crack=tint>5.5&&tint<6.5;
     q=position.xy*size*(crack?0.42+0.35*k:0.95+0.55*k);
     flashLook=vec4(position.xy,k,crack?2.:0.);
   }else{
     float i=part-1.;
     float angle=6.2831853*(seed+i*0.125)+0.35*sin(seed*91.+i*7.3);
     float reach=mod(i,2.)<0.5?1.:0.62;
     float len=size*reach*(0.55+0.9*(1.-(1.-k)*(1.-k)));
     float width=size*0.13*(1.-0.6*k);
     vec2 d=vec2(cos(angle),sin(angle)),n=vec2(-d.y,d.x);
     // Two opposing rays make one tapered cut across the struck body.
     if(((tint>6.5&&tint<7.5)||(tint>8.5&&tint<9.5))&&i<1.5){
       float slashAngle=.58+.35*seed;
       d=vec2(cos(slashAngle),sin(slashAngle))*(i<.5?1.:-1.);
       n=vec2(-d.y,d.x);len=size*(.95+.65*k);width=size*.2*(1.-.55*k);
     }
     q=d*(len*position.x+size*0.08)+n*position.y*width*(1.-position.x*0.9);
     flashLook=vec4(position.y,position.x,k,tint>5.5&&tint<6.5?3.:1.);
   }
   vec3 p=center+right*q.x+up*q.y;
   flashPoint=p;
   gl_Position=age<0.||age>life?vec4(2.,2.,2.,1.):viewProjection*vec4(p,1.0);
 }`;
const flashFragment=`
 precision highp float;
 uniform sampler2D uAtlas;
 varying vec3 flashPoint;
 varying vec4 flashLook;
 varying vec3 flashTint;
 ${CAVE_FOG_GLSL}
 ${VFX_GLSL_HUE_RAMP}
 void main(){
   if(caveFogHidesInk(flashPoint))discard;
   float k=flashLook.z,fade=1.-k*k*(0.4+0.6*k);
   vec3 warmCore=vec3(0.92,0.93,0.95);
   bool isDanger=flashTint.r>flashTint.g*2.0;
   vec3 deepInk=isDanger?vec3(0.36,0.06,0.05):vec3(0.05,0.055,0.065);

   if(flashLook.w>=7.){
     // Style A Parry: crisp hollow monochrome sumi-silver double shockwave ring (zero glare!)
     float r=length(flashLook.xy);
     if(r>1.)discard;
     float ang=atan(flashLook.y,flashLook.x)/6.2831853+0.5;
     vec4 tex=texture2D(uAtlas,vec2(ang*2.0,r-k*0.55));
     float easeOut=1.-pow(1.-k,2.8);
     float ringAt=0.30+0.62*easeOut;
     float thick=0.084*(1.-0.42*k)+0.020;
     float dist=abs(r-ringAt+(tex.g-0.5)*0.032);
     float cut=mix(0.14,0.92,k*0.90);
     float band=(1.-smoothstep(0.,thick,dist))*(1.-smoothstep(0.90,1.,r));
     float brushRing=smoothstep(cut,cut+0.14,band*(0.74*tex.r+0.38*tex.g+0.25))*(1.-k*k);
     float innerAt=max(0.18,ringAt-0.22);
     float innerDist=abs(r-innerAt);
     float innerLine=(1.-smoothstep(0.,thick*0.56,innerDist))*(1.-k)*(1.-smoothstep(0.84,1.,r))*0.60*(0.68+0.32*tex.r);
     float hot=exp(-(dist*dist)/(thick*thick*0.24))*(1.-k*0.8);
     vec3 col=vfxHueRamp(clamp(hot*0.85+brushRing*0.40,0.,1.),deepInk,flashTint,warmCore);
     float inkRim=clamp((brushRing*0.58+innerLine*0.36),0.,0.82);
     gl_FragColor=vec4(mix(deepInk,col,0.55)*inkRim+col*(brushRing*0.62+innerLine*0.48),clamp(inkRim+hot*0.24,0.,0.86));
     return;
   }
   if(flashLook.w>=6.){
     // Style A crisp tapered calligraphic cut-rays (subdued sumi-white gleam)
     float side=abs(flashLook.x),along=flashLook.y;
     vec4 tex=texture2D(uAtlas,vec2(along*1.6,side*0.5+0.5));
     float env=smoothstep(0.,0.12,k)*(1.-smoothstep(0.50,1.,k));
     float cut=mix(0.10,0.92,smoothstep(0.35,1.,k));
     float beam=smoothstep(cut,cut+0.14,pow(max(0.,1.-side*1.25),1.5)*pow(max(0.,1.-along),1.05)*(0.72+0.38*tex.r))*env;
     float spine=exp(-side*side*9.)*pow(max(0.,1.-along),1.15)*env;
     vec3 col=vfxHueRamp(clamp(spine*0.88+beam*0.38,0.,1.),deepInk,flashTint,warmCore);
     float inkA=clamp(beam*0.58,0.,0.78);
     gl_FragColor=vec4(mix(col,deepInk,0.36)*inkA+col*(beam*0.42+spine*0.88),clamp(inkA+spine*0.30,0.,0.86));
     return;
   }
   if(flashLook.w>=5.){
     // Style A Enemy Eye Glint: tight predator diamond + collapsing lock-on iris
     float r=length(flashLook.xy);
     if(r>1.)discard;
     float env=smoothstep(0.,0.12,k)*(1.-smoothstep(0.58,1.,k));
     float eyeRingAt=mix(0.76,0.14,1.-pow(1.-k,2.2));
     float iris=(1.-smoothstep(0.,0.042,abs(r-eyeRingAt)))*(1.-smoothstep(0.76,1.,k))*0.95;
     float pupil=(1.-smoothstep(0.03,0.22,abs(flashLook.x)+abs(flashLook.y)))*env;
     vec3 col=vfxHueRamp(clamp(pupil*0.88+iris*0.50,0.,1.),deepInk,flashTint,warmCore);
     float backing=(iris*0.42+pupil*0.52)*env;
     gl_FragColor=vec4(deepInk*0.42*backing+col*(pupil*1.10+iris*0.78),clamp(backing+pupil*0.36,0.,0.88));
     return;
   }
   if(flashLook.w>=4.){
     vec2 q=flashLook.xy;
     if(abs(q.x+.24*q.y)+.69*abs(q.y)>1.12)discard;
     float facet=step(q.y,.36*q.x+.05);
     vec3 stone=mix(vec3(.22,.20,.24),vec3(.58,.55,.59),.24*(flashLook.w-4.)+.72*facet);
     gl_FragColor=vec4(stone*fade,fade);
     return;
   }
   if(flashLook.w>1.5){
     if(flashLook.w>2.5)discard;
     vec2 q=flashLook.xy;
     float r=length(q);
     float a=atan(q.y,q.x+0.0001)*3.+r*2.8+abs(r-.43)*4.;
     float crack=abs(sin(a))*r;
     float branch=abs(sin(a-3.1*(r-.4)))*r;
     if(r>.4&&r<.74)crack=min(crack,branch);
     float line=(1.-smoothstep(.018,.065,crack))*(1.-smoothstep(.66,1.,r))*fade;
     vec3 seam=flashLook.w>2.1?vec3(.28,.29,.31):vec3(.74,.76,.78);
     gl_FragColor=vec4(seam*line,line);
     return;
   }
   if(flashLook.w<0.5){
     // Style A Contact Core: compact sumi-ink splash ripple + crisp understated cut line (ZERO blinding glare!)
     float r=length(flashLook.xy);
     if(r>1.)discard;
     float ang=atan(flashLook.y,flashLook.x)/6.2831853+0.5;
     vec4 tex=texture2D(uAtlas,vec2(ang*2.0,r-k*0.45));
     vec2 diag=vec2(flashLook.x*0.82-flashLook.y*0.57,flashLook.x*0.57+flashLook.y*0.82);
     float flashEnv=smoothstep(0.,0.10,k)*(1.-smoothstep(0.36,0.84,k));
     float slashCut=exp(-abs(diag.y)/(0.044*(0.4+0.6*flashEnv)))*smoothstep(0.84,0.,abs(diag.x))*flashEnv;
     float at=0.36+0.52*(1.-pow(1.-k,2.4)),thick=0.088*(1.-0.55*k)+0.020;
     float ringBand=(1.-smoothstep(0.,thick,abs(r-at+(tex.g-0.5)*0.03)))*(1.-smoothstep(0.88,1.,r));
     float cut=mix(0.14,0.92,k*0.88);
     float brushRing=smoothstep(cut,cut+0.14,ringBand*(0.72*tex.r+0.38*tex.g+0.20))*(1.-k*0.85);
     vec3 col=vfxHueRamp(clamp(slashCut*0.88+brushRing*0.38,0.,1.),deepInk,flashTint,warmCore);
     float pigA=clamp(brushRing*0.62+slashCut*0.36,0.,0.82);
     gl_FragColor=vec4(mix(deepInk,col,0.45)*pigA+col*(slashCut*0.72+brushRing*0.42),clamp(pigA+slashCut*0.24,0.,0.86));
     return;
   }else{
     // Style A tapered dry-brush ink splatter rays radiating from blade contact (zero glare)
     float side=abs(flashLook.x),along=flashLook.y;
     vec4 tex=texture2D(uAtlas,vec2(along*1.5,side*0.5+0.5));
     float cut=mix(0.10,0.92,k*0.88);
     float streak=smoothstep(cut,cut+0.16,(1.-side*side)*(1.-along)*(0.70+0.42*tex.r))*fade;
     vec3 col=vfxHueRamp(clamp((1.-along)*0.75,0.,1.),deepInk,flashTint,warmCore);
     float inkA=clamp(streak*0.62,0.,0.80);
     gl_FragColor=vec4(mix(deepInk,col,0.48)*inkA+col*streak*0.48,clamp(inkA+streak*0.16,0.,0.84));
   }
 }`;

const CAVE_UNIFORMS=['caveFogRect','caveFogActive','caveFogOrigin'];
export function hitMarkMaterial(scene,name,vertexSource,fragmentSource,attributes,uniforms,extraSamplers=[]){
 const result=new ShaderMaterial(name,scene,{vertexSource,fragmentSource},{
  attributes,uniforms:['viewProjection','view',...uniforms,...CAVE_UNIFORMS],samplers:['caveFogMap',...extraSamplers],needAlphaBlending:true,
 });
 result.backFaceCulling=false;result.disableDepthWrite=true;result.alphaMode=Constants.ALPHA_PREMULTIPLIED;
 result.depthFunction=Constants.LEQUAL;
 bindCaveFogMaterial(scene,result);
 result.onBindObservable.add(()=>bindCaveFogMaterial(scene,result,result._activeEffect));
 return result;
}

function markGeometry(){
 const uv=new Float32Array(MARK_VERTICES*2),indices=[];
 let v=0;
 for(let i=0;i<MARK_STATIONS;i++)for(let c=0;c<3;c++){uv[2*v]=c-1;uv[2*v+1]=i/(MARK_STATIONS-1);v++;}
 for(let i=0;i<MARK_STATIONS-1;i++)for(let c=0;c<2;c++){
  const a=i*3+c,b=a+3;indices.push(a,a+1,b,b,a+1,b+1);
 }
 for(let k=0;k<MARK_SPARKS;k++){
  const s=v;
  for(const [x,y] of [[-1,0],[1,0],[-1,1],[1,1]]){uv[2*v]=x;uv[2*v+1]=y;v++;}
  indices.push(s,s+1,s+2,s+2,s+1,s+3);
 }
 // Every slot is the same block; indices repeat so a wrapped run of live slots is one range.
 const data=new VertexData();
 data.positions=new Float32Array(MARK_VERTICES*3*MARK_CAPACITY);
 data.uvs=new Float32Array(MARK_VERTICES*2*MARK_CAPACITY);
 for(let slot=0;slot<MARK_CAPACITY;slot++)data.uvs.set(uv,slot*uv.length);
 data.indices=new Uint16Array(MARK_INDICES*(2*MARK_CAPACITY-1));
 for(let slot=0;slot<2*MARK_CAPACITY-1;slot++){
  const offset=(slot%MARK_CAPACITY)*MARK_VERTICES;
  for(let j=0;j<MARK_INDICES;j++)data.indices[slot*MARK_INDICES+j]=indices[j]+offset;
 }
 return data;
}

function flashGeometry(){
 const positions=[],indices=[];
 for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]])positions.push(x,y,0);
 indices.push(0,1,2,2,1,3);
 for(let ray=0;ray<8;ray++){
  const s=positions.length/3;
  for(const [along,side] of [[0,-1],[0,1],[1,-1],[1,1]])positions.push(along,side,ray+1);
  indices.push(s,s+1,s+2,s+2,s+1,s+3);
 }
 const data=new VertexData();data.positions=positions;data.indices=indices;
 return data;
}

// Deterministic spark scatter: no Math.random in the effect, so a mark looks the same in tests and play.
const fract=x=>x-Math.floor(x);
const noise=n=>fract(Math.sin(n*12.9898+78.233)*43758.5453);

// Closest points between the blade (a..b) and a capsule axis (c..d): writes the blade parameter.
const closest={s:0,d2:Infinity};
const unit=x=>x<0?0:x>1?1:x;
function bladeToAxis(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz){
 const ux=bx-ax,uy=by-ay,uz=bz-az,vx=dx-cx,vy=dy-cy,vz=dz-cz,wx=ax-cx,wy=ay-cy,wz=az-cz;
 const a=ux*ux+uy*uy+uz*uz,b=ux*vx+uy*vy+uz*vz,c=vx*vx+vy*vy+vz*vz,d=ux*wx+uy*wy+uz*wz,e=vx*wx+vy*wy+vz*wz;
 let s,t;
 if(a<1e-10){s=0;t=c<1e-10?0:unit(e/c);}
 else if(c<1e-10){t=0;s=unit(-d/a);}
 else{
  const den=a*c-b*b;
  s=den>1e-10?unit((b*e-c*d)/den):0;
  t=(b*s+e)/c;
  if(t<0){t=0;s=unit(-d/a);}else if(t>1){t=1;s=unit((b-d)/a);}
 }
 const x=wx+ux*s-vx*t,y=wy+uy*s-vy*t,z=wz+uz*s-vz*t;
 closest.s=s;closest.d2=x*x+y*y+z*z;
 return closest;
}

// Where a blow met a foe: the blade point nearest the foe's hurt capsules, or (no fresh blade, or a
// Starfall shock) the foe's body centre, moved toward the warrior by its radius.
export function contactPoint(foe,blade,from,out){
 let capsules=null;
 try{capsules=foe?.hurtCapsules?.()??null;}catch{capsules=null;}
 if(blade&&capsules?.length){
  let best=Infinity,s=.5;
  for(let i=0;i<capsules.length;i++){
   const p=capsules[i]?.points;if(!p?.[0]||!p[1])continue;
   const r=bladeToAxis(blade[0],blade[1],blade[2],blade[3],blade[4],blade[5],p[0][0],p[0][1],p[0][2],p[1][0],p[1][1],p[1][2]);
   const gap=Math.sqrt(r.d2)-(capsules[i].radius??0);
   if(gap<best){best=gap;s=r.s;}
  }
  if(best<Infinity){
   out.x=blade[0]+(blade[3]-blade[0])*s;out.y=blade[1]+(blade[4]-blade[1])*s;out.z=blade[2]+(blade[5]-blade[2])*s;
   return out;
  }
 }
 const at=foe?.actor?.position;
 if(!at)return null;
 let x=at.x,y=at.y+.8,z=at.z,radius=Number.isFinite(foe.radius)?foe.radius:.4;
 if(capsules?.length){
  let n=0,sx=0,sy=0,sz=0,r=0;
  for(let i=0;i<capsules.length;i++){
   const p=capsules[i]?.points;if(!p?.[0]||!p[1])continue;
   sx+=p[0][0]+p[1][0];sy+=p[0][1]+p[1][1];sz+=p[0][2]+p[1][2];n+=2;r=Math.max(r,capsules[i].radius??0);
  }
  if(n){x=sx/n;y=sy/n;z=sz/n;radius=Math.max(r,.2);}
 }
 if(from){
  const dx=from.x-x,dz=from.z-z,d=Math.hypot(dx,dz);
  if(d>1e-4){const step=Math.min(radius,d*.5)/d;x+=dx*step;z+=dz*step;}
 }
 out.x=x;out.y=y;out.z=z;
 return out;
}

export function createHitMarks({scene,ground=()=>NaN,clear=()=>true,now=()=>performance.now()}){
 const engine=scene.getEngine();
 const atlas=acquireVfxAtlas(scene);
 // ---- sword marks: one batched mesh, a ring of MARK_CAPACITY slots ----
 const marks=new Mesh('v03-sword-marks',scene);
 markGeometry().applyToMesh(marks,true);
 const positions=new Float32Array(MARK_VERTICES*3*MARK_CAPACITY);
 const markInfo=new Float32Array(MARK_VERTICES*4*MARK_CAPACITY),markMotion=new Float32Array(MARK_VERTICES*4*MARK_CAPACITY);
 const dynamic=[['position',positions,3],['markInfo',markInfo,4],['markMotion',markMotion,4]];
 for(const [kind,array,stride] of dynamic)marks.setVerticesData(kind,array,true,stride);
 const markBuffers=dynamic.map(([kind])=>marks.getVertexBuffer(kind));
 marks.material=hitMarkMaterial(scene,'v03-sword-marks',markVertex,markFragment,['position','uv','markInfo','markMotion'],['elapsed'],['uAtlas']);
 if(atlas)marks.material.setTexture('uAtlas',atlas);
 // Lifted 2.5 cm and pulled forward in depth so the groove never sinks into the terrain between stations.
 marks.material.zOffset=-2;
 marks.isPickable=false;marks.alwaysSelectAsActiveMesh=true;marks.receiveShadows=false;marks.setEnabled(false);
 const draw=marks.subMeshes[0],markBounds=marks.getBoundingInfo();
 draw.setBoundingInfo(markBounds);
 const born=new Float64Array(MARK_CAPACITY),ends=new Float64Array(MARK_CAPACITY),slotSerial=new Float64Array(MARK_CAPACITY);
 const slotMin=new Float32Array(MARK_CAPACITY*3),slotMax=new Float32Array(MARK_CAPACITY*3);
 const minimum=new Vector3(),maximum=new Vector3();
 let head=0,count=0,markEpoch=0;

 // ---- contact flash: one mesh, FLASH_CAPACITY thin instances ----
 const flash=new Mesh('v03-contact-flash',scene);
 flashGeometry().applyToMesh(flash,false);
 const matrices=new Float32Array(FLASH_CAPACITY*16),flashInfo=new Float32Array(FLASH_CAPACITY*4),flashEnd=new Float64Array(FLASH_CAPACITY);
 flash.doNotSyncBoundingInfo=true;
 flash.thinInstanceSetBuffer('matrix',matrices,16,false);
 flash.thinInstanceSetBuffer('flashInfo',flashInfo,4,false);
 // Keep at least one instance so the instanced program is the one prepared and drawn.
 flash.thinInstanceCount=1;
 flash.material=hitMarkMaterial(scene,'v03-contact-flash',flashVertex,flashFragment,['position','flashInfo'],['clock','world'],['uAtlas']);
 if(atlas)flash.material.setTexture('uAtlas',atlas);
 // Normal LEQUAL depth testing + surgical camera-forward bias: clears struck surfaces without piercing walls!
 flash.material.depthFunction=Constants.LEQUAL;
 flash.isPickable=false;flash.alwaysSelectAsActiveMesh=true;flash.receiveShadows=false;flash.setEnabled(false);
 const flashBounds=flash.getBoundingInfo();
 let live=0,flashEpoch=0,flashSimClock=0,useFlashSim=false;

 // ---- strike watch and the last blade (copied; the strike sample is not kept) ----
 const blade=new Float32Array(6),feetAt={x:0,y:0,z:0},lineFrom={x:0,y:0,z:0},lineTo={x:0,y:0,z:0},point={x:0,y:0,z:0};
 let bladeAt=-Infinity,watchAction=null,lastClip=Infinity,serial=0,disposed=false;
 const stats={marks:0,skipped:0,flashesMade:0};

 let ready=false;
 const preparation=prepareModelShaders({meshes:[marks,flash]},{includeInstanceVariants:false,keepPrograms:false})
  .then(()=>{ready=!disposed;})
  .catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.3] hit marks preparation',error);});

 function seconds(epoch){return (now()-epoch)/1000;}
 // A slot's views of the dynamic arrays, made at its first mark (the arrays are never replaced).
 const slotViews=new Array(dynamic.length*MARK_CAPACITY).fill(null);
 function uploadMark(slot){
  for(let k=0;k<dynamic.length;k++){
   const array=dynamic[k][1],stride=dynamic[k][2],start=slot*MARK_VERTICES*stride;
   const view=slotViews[k*MARK_CAPACITY+slot]??=array.subarray(start,start+MARK_VERTICES*stride);
   engine.updateDynamicVertexBuffer(markBuffers[k].getBuffer(),view,start*array.BYTES_PER_ELEMENT);
  }
 }
 // The line being clipped (mark()): a point `t` of the way along it, ground height included.
 let reachX=0,reachZ=0,reachFx=0,reachFz=0,reachFrom=0,reachLength=0;
 function reach(t){lineTo.x=reachX+reachFx*(reachFrom+reachLength*t);lineTo.z=reachZ+reachFz*(reachFrom+reachLength*t);lineTo.y=ground(lineTo.x,lineTo.z);return lineTo;}
 function syncMarks(){
  draw.indexStart=head*MARK_INDICES;draw.indexCount=count*MARK_INDICES;
  if(marks.isEnabled(false)!==count>0)marks.setEnabled(count>0);
  if(!count)return;
  minimum.set(Infinity,Infinity,Infinity);maximum.set(-Infinity,-Infinity,-Infinity);
  for(let n=0;n<count;n++){
   const slot=(head+n)%MARK_CAPACITY,i=slot*3;
   minimum.minimizeInPlaceFromFloats(slotMin[i],slotMin[i+1],slotMin[i+2]);
   maximum.maximizeInPlaceFromFloats(slotMax[i],slotMax[i+1],slotMax[i+2]);
  }
  markBounds.reConstruct(minimum,maximum,marks.getWorldMatrix());
 }
 function expireMarks(){
  if(!count)return;
  const elapsed=seconds(markEpoch);let expired=0;
  while(expired<count&&elapsed>=ends[(head+expired)%MARK_CAPACITY])expired++;
  if(expired){count-=expired;head=count?(head+expired)%MARK_CAPACITY:0;syncMarks();}
  if(count)marks.material.setFloat('elapsed',elapsed);
 }
 function syncFlash(){
  flash.thinInstanceCount=Math.max(1,live);
  flash.thinInstanceBufferUpdated('matrix');flash.thinInstanceBufferUpdated('flashInfo');
  if(flash.isEnabled(false)!==live>0)flash.setEnabled(live>0);
  if(!live)return;
  minimum.set(Infinity,Infinity,Infinity);maximum.set(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<live;i++){
   const m=i*16,r=matrices[m]*2.2;
   minimum.minimizeInPlaceFromFloats(matrices[m+12]-r,matrices[m+13]-r,matrices[m+14]-r);
   maximum.maximizeInPlaceFromFloats(matrices[m+12]+r,matrices[m+13]+r,matrices[m+14]+r);
  }
  flashBounds.reConstruct(minimum,maximum,flash.getWorldMatrix());
 }
 function moveFlash(from,to){
  matrices.copyWithin(to*16,from*16,from*16+16);flashInfo.copyWithin(to*4,from*4,from*4+4);flashEnd[to]=flashEnd[from];
 }
 function flashNow(){return useFlashSim?flashSimClock:seconds(flashEpoch);}
 function expireFlashes(){
  if(!live)return;
  const clock=flashNow();let changed=false;
  for(let i=0;i<live;i++){
   if(clock<flashEnd[i])continue;
   live--;if(i<live)moveFlash(live,i);
   i--;changed=true;
  }
  if(changed)syncFlash();
  if(live)flash.material.setFloat('clock',clock);
 }

 // A groove along the strike heading from just ahead of the feet, clipped before walls and ledges.
 // from/length: where it starts ahead of the feet and how long it runs; reveal: seconds the cut takes to
 // open; sparks: thrown along it (the heavy) or not (a sword wave's scar). Returns the mark's id or false.
 function mark(feet,heading,power=1,from=MARK_FROM,span=MARK_LENGTH,reveal=MARK_REVEAL,sparks=true){
  if(disposed||!feet)return false;
  const base=ground(feet.x,feet.z);
  if(!Number.isFinite(base)||Math.abs(base-feet.y)>MARK_STAND){stats.skipped++;return false;}
  const fx=Math.sin(heading),fz=Math.cos(heading),px=fz,pz=-fx;
  let length=span;
  // Stop before a step or drop along the line.
  for(let i=1;i<MARK_STATIONS;i++){
   const s=from+span*i/(MARK_STATIONS-1),h=ground(feet.x+fx*s,feet.z+fz*s);
   if(!Number.isFinite(h)||Math.abs(h-base)>MARK_LEDGE){length=span*(i-1)/(MARK_STATIONS-1);break;}
  }
  // Keep the far end on the warrior's side of a wall or rock (Starfall's placeImpact does the same).
  feetAt.x=feet.x;feetAt.y=feet.y;feetAt.z=feet.z;
  reachX=feet.x;reachZ=feet.z;reachFx=fx;reachFz=fz;reachFrom=from;reachLength=length;
  lineFrom.x=feet.x+fx*from;lineFrom.z=feet.z+fz*from;lineFrom.y=ground(lineFrom.x,lineFrom.z);
  if(!clear(feetAt,lineFrom)){stats.skipped++;return false;}
  if(!clear(feetAt,reach(1))){
   let low=0,high=1;
   for(let i=0;i<7;i++){const mid=(low+high)/2;if(clear(feetAt,reach(mid)))low=mid;else high=mid;}
   length*=low;
  }
  if(length<MARK_MIN){stats.skipped++;return false;}
  expireMarks();
  const stamp=now();
  if(!count)markEpoch=stamp;
  if(count===MARK_CAPACITY){head=(head+1)%MARK_CAPACITY;count--;}
  const slot=(head+count)%MARK_CAPACITY,time=(stamp-markEpoch)/1000,width=MARK_HALF_WIDTH*(.75+.25*power);
  born[slot]=time;ends[slot]=time+MARK_SECONDS+(reveal>.1?reveal:0);serial++;slotSerial[slot]=serial;
  let v=slot*MARK_VERTICES,lowY=Infinity,highY=-Infinity;
  for(let i=0;i<MARK_STATIONS;i++){
   const s=from+length*i/(MARK_STATIONS-1),cx=feet.x+fx*s,cz=feet.z+fz*s;
   for(let c=-1;c<=1;c++){
    const x=cx+px*width*c,z=cz+pz*width*c;let h=ground(x,z);
    if(!Number.isFinite(h))h=base;
    positions[3*v]=x;positions[3*v+1]=h+MARK_LIFT;positions[3*v+2]=z;
    markInfo[4*v]=time;markInfo[4*v+1]=power;markInfo[4*v+2]=MARK_SECONDS;markInfo[4*v+3]=0;
    markMotion[4*v]=1;markMotion[4*v+1]=reveal;markMotion[4*v+2]=markMotion[4*v+3]=0;
    lowY=Math.min(lowY,h);highY=Math.max(highY,h);v++;
   }
  }
  // Sparks follow the cut as it opens: thrown up, forward along the strike, and a little aside.
  const first=slot*MARK_VERTICES;
  for(let k=0;k<MARK_SPARKS;k++){
   const n=serial*31+k*7.31,along=Math.min(1,(k+.5+.6*(noise(n)-.5))/MARK_SPARKS);
   const station=along*(MARK_STATIONS-1),i0=Math.min(MARK_STATIONS-2,Math.floor(station)),f=station-i0;
   const a=first+i0*3+1,b=a+3;
   const ox=positions[3*a]+(positions[3*b]-positions[3*a])*f,oy=positions[3*a+1]+(positions[3*b+1]-positions[3*a+1])*f,oz=positions[3*a+2]+(positions[3*b+2]-positions[3*a+2])*f;
   const up=(1.6+1.8*noise(n+1))*(.7+.3*power),side=(noise(n+2)-.5)*2.4,forward=.4+1.4*noise(n+3);
   const vx=fx*forward+px*side,vz=fz*forward+pz*side;
   const delay=along*.07+.03*noise(n+4),life=.30+.18*noise(n+5),length=.8+.6*noise(n+6);
   for(let corner=0;corner<4;corner++){
    positions[3*v]=ox;positions[3*v+1]=oy;positions[3*v+2]=oz;
    markInfo[4*v]=time+delay;markInfo[4*v+1]=power;markInfo[4*v+2]=sparks?life:0;markInfo[4*v+3]=1;
    markMotion[4*v]=vx;markMotion[4*v+1]=up;markMotion[4*v+2]=vz;markMotion[4*v+3]=length;v++;
   }
  }
  // Bounds: the groove plus the reach of its sparks (about 0.6 m up and 1.4 m aside at most).
  const x0=feet.x+fx*from,z0=feet.z+fz*from,x1=feet.x+fx*(from+length),z1=feet.z+fz*(from+length),pad=sparks?1.6:.4;
  slotMin[slot*3]=Math.min(x0,x1)-pad;slotMin[slot*3+1]=lowY-.2;slotMin[slot*3+2]=Math.min(z0,z1)-pad;
  slotMax[slot*3]=Math.max(x0,x1)+pad;slotMax[slot*3+1]=highY+1.2;slotMax[slot*3+2]=Math.max(z0,z1)+pad;
  uploadMark(slot);
  count++;stats.marks++;
  marks.material.setFloat('elapsed',time);
  syncMarks();
  return serial;
 }
 // A sword wave that ended early: its scar stays only up to `cut` (0..1) of its length.
 function trim(id,cut){
  if(disposed||!id)return false;
  for(let n=0;n<count;n++){
   const slot=(head+n)%MARK_CAPACITY;if(slotSerial[slot]!==id)continue;
   const value=Math.max(0,Math.min(1,cut));
   for(let v=slot*MARK_VERTICES,last=v+GROOVE_VERTICES;v<last;v++)markMotion[4*v]=value;
   uploadMark(slot);return true;
  }
  return false;
 }

 function flashAt(kind,x,y,z,scale=1){
  if(disposed||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return false;
  const spec=FLASH_KINDS[kind]??FLASH_KINDS.light;
  const mul=Number.isFinite(scale)&&scale>0?scale:1;
  expireFlashes();
  const stamp=now();
  if(!live){flashEpoch=stamp;if(useFlashSim)flashSimClock=0;}
  const clock=useFlashSim?flashSimClock:(stamp-flashEpoch)/1000;
  let slot=live;
  if(live===FLASH_CAPACITY){
   // Full: the flash closest to its end gives way.
   slot=0;for(let i=1;i<live;i++)if(flashEnd[i]<flashEnd[slot])slot=i;
  }else live++;
  const m=slot*16;
  matrices.fill(0,m,m+16);
  matrices[m]=matrices[m+5]=matrices[m+10]=spec.size*mul;
  matrices[m+12]=x;matrices[m+13]=y;matrices[m+14]=z;matrices[m+15]=1;
  const i=slot*4;
  flashInfo[i]=clock;flashInfo[i+1]=spec.seconds;flashInfo[i+2]=spec.tint;flashInfo[i+3]=noise(stats.flashesMade*3.7+x*1.3+z*.7);
  flashEnd[slot]=clock+spec.seconds;
  stats.flashesMade++;
  flash.material.setFloat('clock',clock);
  syncFlash();
  return true;
 }

 function dispose(){
  if(disposed)return;disposed=true;
  scene.onDisposeObservable.remove(observer);
  for(const mesh of [marks,flash]){const owned=mesh.material;mesh.dispose();owned?.dispose();}
  releaseVfxAtlas(scene);
 }
 const observer=scene.onDisposeObservable.addOnce(dispose);
 return {
  scene,
  get ready(){return ready;},
  preparation,
  get active(){return count>0||live>0;},
  // main.js, every warrior frame after the strike sample (through boot.strikeFrame):
  // the plain Judgment lands at MARK_AT and leaves a groove; the blade is copied for contact points.
  strike(result,sampleBlade,feet,heading){
   if(disposed||!result)return;
   if(sampleBlade?.[0]&&sampleBlade[1]){
    const a=sampleBlade[0],b=sampleBlade[1];
    blade[0]=a[0];blade[1]=a[1];blade[2]=a[2];blade[3]=b[0];blade[4]=b[1];blade[5]=b[2];bladeAt=now();
   }
   if(result.state!=='judgment'||result.greatAttack||result.actionId==null){watchAction=null;return;}
   const clip=result.clipTime;
   if(watchAction!==result.actionId){watchAction=result.actionId;lastClip=clip;}
   if(lastClip<MARK_AT&&clip>=MARK_AT)mark(feet,heading,1);
   lastClip=clip;
  },
  mark,trim,
  // A flash at a point, or at the contact with a foe (combat-feel's onImpact through boot.js).
  flash:flashAt,
  flashFoe(kind,foe,from){
   if(disposed)return false;
   // Starfall's shock and a sword wave meet the body, not the blade.
   const fresh=kind!=='starfall'&&kind!=='wave'&&kind!=='waveKill'&&(now()-bladeAt)/1000<=BLADE_FRESH;
   const at=contactPoint(foe,fresh?blade:null,from,point);
   return at?flashAt(kind,at.x,at.y,at.z):false;
  },
  tick(dt,scale){
   if(disposed)return;
   if(Number.isFinite(dt)&&dt>0&&Number.isFinite(scale)){
    useFlashSim=true;
    if(live)flashSimClock+=dt*Math.max(.12,Math.min(2,scale));
   }
   expireMarks();expireFlashes();
  },
  reset(){
   watchAction=null;lastClip=Infinity;bladeAt=-Infinity;flashSimClock=0;
   if(count){count=0;head=0;syncMarks();}
   if(live){live=0;syncFlash();}
  },
  inspect(){
   return {...stats,live:count,flashes:live,ready,marksEnabled:marks.isEnabled(false),flashEnabled:flash.isEnabled(false),
    indexStart:draw.indexStart,indexCount:draw.indexCount,instances:flash.thinInstanceCount,
    markVertices:MARK_VERTICES,markIndices:MARK_INDICES,flashVertices:flash.getTotalVertices(),flashIndices:flash.getTotalIndices()};
  },
  meshes:[marks,flash],
  dispose,
 };
}
