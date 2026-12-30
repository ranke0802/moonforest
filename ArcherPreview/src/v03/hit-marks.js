import {Constants, Mesh, ShaderMaterial, Vector3, Vector4, VertexData} from '@babylonjs/core';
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
// Contact flash: at the blade-foe contact point, sized by the hit kind, from ONE pooled mesh with
// FLASH_CAPACITY thin instances. Disabled (zero draws) when no flash is alive.
// 2026-12-23: it was the same small grey star for every blow, turned at random. A blow is now a cut line
// along the way the blade went (the instance's second row carries that way in the world), splinters flying
// the same way and, for the strong ones, a torn blot of ink: light: one slim line; heavy: a broad line with a
// second beside it; counter: the same in ember; kill: the longest pair with a wide blot; guard: one short line,
// steel on steel. Colour only where it says something. No rings, no crosses, no stars.
// Perfect parry: a hard thin line where the edges drag over each other and the foe's weapon thrown aside as a short
// smear of ink, both along the way given to flash(). Its sparks fall in boss-skill-vfx.js.
// Broken posture (rupture()): a thin black gash torn across the foe's guard, embers in its depth for a moment, which stays on
// the foe and smoulders for as long as its own stagger lasts: that, and nothing else, says "strike now".
//
// Heavy longsword cuts (cut(), same day): in the two-handed stance the plain Judgment does not swing, so no
// heavy blow marked the ground. The groove now also follows the path of the point over the ground, as wide as
// the point came near it; a cut that stays high leaves none.
//
// On the land of 0.4 (land(), 2026-12-31) the point does not write with ink: it throws cut grass and crumbs of earth, on a way earth
// alone, on snow lumps of snow, in the light of the hour, and the furrow is torn earth. Black slivers lay in the painted meadow
// beside her foot (seen in the film's shots and in plain play). In the cave, on its stone, it stays as it was.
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
// A heavy longsword cut marks the ground where its point passes lower than this (metres).
export const CUT_NEAR=.85,CUT_SHORT=.9;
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
 // The Chain of Light takes hold (light-chain.js): a small burst of its own gold round the hook.
 chain:Object.freeze({size:.30,seconds:.24,tint:4}),
 // Blows the warrior takes: compact subdued ink-crimson hurt flash & cool monochrome guard star (zero glare).
 hurt:Object.freeze({size:.38,seconds:.21,tint:9}),
 guard:Object.freeze({size:.34,seconds:.18,tint:10}),
 // The eyes of a foe that has drawn back to strike: they catch fire and the flame is torn upward (2026-12-23; a four-pointed
 // star with a ring until then, which with the mark of a straight blow made a red gun sight). The red of the way the blow will go
 // (foresight-fx.js), brighter and larger for a charge or a heavy one. The direction given is half the way from one eye to the other.
 glint:Object.freeze({size:.15,seconds:.42,tint:11}),
 glintDanger:Object.freeze({size:.21,seconds:.50,tint:12}),
 // Edge dragged over edge, and the weapon thrown aside. The same hand draws the plain block (a short scratch, 'guard')
 // and the guard that is beaten down: the line snaps and the foe's weapon comes through.
 parry:Object.freeze({size:.57,seconds:.30,tint:13}),
 guardBreak:Object.freeze({size:.60,seconds:.30,tint:13.25}),
});
// The fissure of a broken posture: its row in the shader, seconds it takes to close, the least it is shown.
export const RUPTURE=Object.freeze({tint:14,close:.28,least:.45,sample:1/12});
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
 uniform vec4 land, landGrows;
 varying vec3 markPoint;
 varying vec4 markLook;
 varying vec2 markCut;
 void main(){
   float age=elapsed-markInfo.x,life=markInfo.z;
   vec3 p=position;
   markCut=vec2(1.,${MARK_REVEAL.toFixed(2)});
   if(land.a>0.5&&markInfo.w>0.5)life*=1.7;
   if(markInfo.w<0.5){
     // Groove: positions are world points on the terrain, written when the mark was made.
     // markMotion.x: how much of it stays (a wave that ended early), .y: seconds its cut takes to open.
     markLook=vec4(uv.x,uv.y,age,markInfo.y);
     markCut=markMotion.xy;
   }else{
     // Spark: thrown from the groove, falls, and never sinks below its own start.
     markLook=vec4(uv.x,clamp(age/life,0.,1.),uv.y,-1.);
     markCut.x=fract(markInfo.x*37.3+markMotion.w*7.1);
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
     float len=markMotion.w*(0.05+0.030*speed);
     float width=0.022*(1.-0.4*k)*(0.7+0.6*fract(markMotion.w*13.7));
     if(land.a>0.5){
       // Blades of grass, slender and tumbling, and crumbs between them (markInfo.y: how bare the ground is there). The air holds them back.
       float own=fract(markMotion.w*91.7),far=(1.-exp(-2.4*age))/2.4,crumb=step(own,0.30+0.70*max(markInfo.y,landGrows.a)),fall=mix(5.5,9.,crumb);
       head=p+vec3(markMotion.x*far,markMotion.y*mix(0.75,1.,crumb)*age-0.5*fall*age*age,markMotion.z*far);
       head.y=max(head.y,p.y+0.01);
       len=mix(0.075+0.065*own,0.016+0.030*fract(own*17.3),crumb);
       width=mix(0.0072+0.0034*own,len*0.46,crumb);
       float roll=(own-0.5)*22.*min(age,0.55)+own*9.;
       vec3 across=normalize(cross(forward,dir)+vec3(0.0001,0.,0.)),over=dir*cos(roll)+across*sin(roll);
       side=normalize(cross(over,forward)+vec3(0.0001,0.,0.));dir=over;
       markCut=vec2(own,crumb);
     }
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
 uniform vec4 land, landGrows;
 ${CAVE_FOG_GLSL}
 ${VFX_GLSL_HUE_RAMP}
 void main(){
   if(caveFogHidesInk(markPoint))discard;
   if(markLook.w<0.&&land.a>0.5){
     // Grass or earth (or snow), painted flat with a light and a darker side, in the light of the hour.
     float k=markLook.y,x=markLook.z,own=markCut.x,fade=1.-smoothstep(0.74,1.,k);vec3 col;
     if(markCut.y>0.5){
       vec2 q=vec2(markLook.x,x*2.-1.);
       if(max(abs(q.x)*0.92+abs(q.y)*0.42,abs(q.y)*0.96+abs(q.x)*0.26)>0.96)discard;
       col=mix(mix(vec3(0.270,0.200,0.135),vec3(0.440,0.345,0.240),fract(own*29.3)),vec3(0.86,0.89,0.95),landGrows.a)*(q.x*0.6+q.y>0.?1.06:0.80);
     }else{
       float half0=x<0.22?0.45+0.55*x/0.22:pow(max(0.,1.-(x-0.22)/0.78),0.8);
       if(abs(markLook.x)>half0)discard;
       col=landGrows.rgb*mix(0.72,1.28,fract(own*29.3))*(markLook.x>0.?1.:0.84);
     }
     gl_FragColor=vec4(col*land.rgb*fade,fade);
     return;
   }
   if(markLook.w<0.){
     // Clods and splinters thrown along the cut: every third one is a bright fleck of steel.
     float k=markLook.y,x=markLook.z,kind=markCut.x;
     float half0=x>0.62?(1.-x)/0.38:0.15+0.85*pow(max(0.,x/0.62),1.2);
     float side=abs(markLook.x)/max(0.06,half0);
     if(side>1.)discard;
     float lit=step(0.66,kind)*(1.-smoothstep(0.30,0.66,side)),fade=1.-smoothstep(0.55,1.,k);
     vec3 col=mix(vec3(0.050,0.043,0.044),mix(vec3(0.96,0.97,1.),vec3(0.42,0.56,0.80),smoothstep(0.1,0.7,k)),lit);
     gl_FragColor=vec4(col*fade*0.94,fade*0.94);
     return;
   }
   float along=markLook.y,power=markLook.w,opening=max(markCut.y,0.001);
   float reveal=clamp(markLook.z/opening,0.,1.);
   if(along>min(reveal*1.04+0.001,markCut.x+0.001))discard;
   float age=opening>0.1?max(0.,markLook.z-along*opening):markLook.z;
   // The ground is cut: a dark furrow with torn lips, a thin line of heat in it that is gone in a third of a second,
   // earth thrown to both sides as dry brush. It closes from its ends.
   vec4 tex=texture2D(uAtlas,vec2(along*1.7+markPoint.x*0.13,markLook.x*0.42+0.5));
   vec4 fine=texture2D(uAtlas,vec2(along*4.3,markLook.x*0.9+0.31));
   float reachable=along/max(markCut.x,0.05),shut=smoothstep(0.55,1.45,age);
   float taper=smoothstep(0.,0.16,along-shut*0.30)*pow(max(0.,1.-smoothstep(0.52,1.,reachable+shut*0.30)),0.7);
   if(taper<0.02)discard;
   float a=abs(markLook.x),g=a/(${MARK_CUT.toFixed(2)}*taper);
   vec4 stone=texture2D(uAtlas,markPoint.xz*0.62);
   float jag=(fine.g-0.5)*1.05+(tex.g-0.5)*0.55+(tex.r-0.5)*0.30;
   float furrow=1.-smoothstep(0.52,0.62,g*1.25+jag);
   // Cracks run out of it into the ground and close with it.
   float vein=smoothstep(0.62,0.80,stone.b)*(1.-smoothstep(0.25,0.95,a+(tex.g-0.5)*0.5+shut*0.6))*taper;
   furrow=max(furrow,vein*0.85);
   float lip=smoothstep(0.52,0.62,g*1.25+jag)*(1.-smoothstep(0.70,0.92,g*1.25+jag));
   float spray=smoothstep(0.50,0.78,tex.r*0.8+fine.g*0.35-a*0.55*(1.+0.8*age))*(1.-smoothstep(0.55,1.,a))*taper;
   float level=0.55+0.45*power,fade=1.-smoothstep(1.05,1.5,age);
   float hot=(1.-smoothstep(0.02,0.36,age))*(1.-smoothstep(0.16,0.26,g+jag*0.45))*level;
   float front=reveal<1.?exp(-(reveal-along)*(reveal-along)*120.)*(1.-smoothstep(0.2,0.6,g)):0.;
   float dark=clamp(furrow*0.80+spray*0.40*(1.-smoothstep(0.35,1.0,age)),0.,0.86)*fade*(0.62+0.38*power);
   vec3 heat=vfxHueRamp(clamp(hot+front*0.8,0.,1.),vec3(0.16,0.20,0.28),vec3(0.50,0.62,0.80),vec3(0.95,0.97,1.));
   float glow=clamp(hot*0.95+front*0.7,0.,1.),edge=lip*fade*0.30*(0.6+0.4*fine.r);
   vec3 earth=vec3(0.052,0.044,0.046),rim=vec3(0.46,0.44,0.42);
   if(land.a>0.5){earth=mix(vec3(0.165,0.122,0.084),vec3(0.60,0.66,0.76),landGrows.a)*land.rgb;rim=mix(vec3(0.42,0.33,0.225),vec3(0.92,0.94,0.98),landGrows.a)*land.rgb;glow*=0.6;}
   gl_FragColor=vec4(earth*dark*(1.-glow)+rim*edge*(1.-dark)+heat*glow,clamp(max(dark,glow*0.9)+edge*0.7,0.,0.94));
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
   vec3 center=world3.xyz,sweep=world1.xyz,along3=world2.xyz;float size=world0.x;
   #else
   vec3 center=world[3].xyz,sweep=world[1].xyz,along3=world[2].xyz;float size=world[0][0];
   #endif
   float age=clock-flashInfo.x,life=max(flashInfo.y,0.001),seed=flashInfo.w,tint=flashInfo.z;
   float k=clamp(age/life,0.,1.);
   // Steel and ink; colour only where it means something: ember for the answer to a perfect parry, gold for Starfall and
   // for the parry itself, crimson for her own wound.
   flashTint=tint<0.5?vec3(0.62,0.72,0.84):tint<1.5?vec3(0.42,0.58,0.88):tint<2.5?vec3(0.98,0.34,0.09):tint<3.5?vec3(0.58,0.68,0.86):tint<4.5?vec3(0.98,0.62,0.20):tint<5.5?vec3(0.42,0.64,0.94):tint<6.5?vec3(0.86,0.87,0.89):tint<7.5?vec3(0.42,0.64,0.94):tint<8.5?vec3(0.82,0.83,0.85):tint<9.5?vec3(0.78,0.13,0.12):tint<10.5?vec3(0.56,0.68,0.84):tint<11.5?vec3(0.86,0.87,0.89):tint<12.5?vec3(0.92,0.20,0.14):tint<13.1?vec3(0.80,0.86,0.94):vec3(0.86,0.12,0.08);
   vec3 right=vec3(view[0][0],view[1][0],view[2][0]);
   vec3 up=vec3(view[0][1],view[1][1],view[2][1]);
   // Handedness-independent surgical pull toward camera: clears character surface under LEQUAL
   // while STILL properly occluding behind walls, rocks and terrain!
   vec3 eye=-(view[3].xyz*mat3(view));
   vec3 toEye=normalize(eye-center+vec3(0.0001));
   center+=toEye*(tint>13.5?sweep.y+0.25*abs(dot(along3,toEye)):min(0.38,size*0.30));
   vec2 q;
   float part=position.z;
   if(tint>13.5){
     // The fissure: one card on the foe's body, as wide as that body looks from here. sweep.x: when it began to close (less
     // than none: still open), sweep.y: half the body's thickness; along3: its length (a beast's), from the chest.
     float wide=(sweep.y+0.40*abs(dot(along3,right)))/size;
     q=part<0.5?position.xy*vec2(wide,1.)*size:vec2(0.);
     flashTint=vec3(seed,sweep.x<0.?0.:clamp((clock-sweep.x)/${RUPTURE.close.toFixed(2)},0.,1.),wide);
     flashLook=vec4(position.xy,age,part<0.5?9.:3.);
   }else if(tint>12.5||(tint>9.5&&tint<10.5)){
     // Steel met steel: everything goes one way (sweep), the way the weapon that gave in was thrown.
     bool held=tint<12.5,beaten=tint>13.1;
     vec2 flat2=vec2(dot(sweep,right),dot(sweep,up));
     float seen=length(flat2);
     vec2 d=seen>0.12?flat2/seen:vec2(seed>0.5?0.86:-0.86,0.51),n=vec2(-d.y,d.x);
     if(d.x<0.)n=-n;
     if(part<0.5&&!held){
       float u=position.x*0.5+0.5;
       // The sweep of the thrown weapon starts outside the face of the one who held it.
       q=(d*(u*(beaten?1.50:1.24)+(beaten?0.04:0.52))+n*(position.y*(beaten?0.40:0.32)+(beaten?0.10:0.22)))*size*(beaten?1.25:1.);flashLook=vec4(u,position.y,k,7.6);
     }else if(part>0.5&&part<1.5){
       float u=position.x;
       q=(d*(u*1.70-0.60)*(held?0.72:1.)+n*position.y*(beaten?0.110:0.036))*size;flashLook=vec4(u*2.-1.,position.y,k,beaten?7.2:7.1);
     }else{q=vec2(0.);flashLook=vec4(0.,2.,1.,7.1);}
   }else if(tint>10.5&&tint<12.5){
     // Two eyes: one card each, its outer corner to +x. sweep: from between them to the one; the face looks along (-z,x).
     float apart=length(sweep.xz),faces=apart>0.001?dot(vec3(-sweep.z,0.,sweep.x)/apart,toEye):1.;
     vec2 to=apart>0.001?vec2(dot(sweep,right),dot(sweep,up)):vec2(0.055,0.);
     float x=part<0.5?position.x:position.x*2.-1.,y=position.y,which=part<0.5?1.:-1.,outer=(to.x<0.?-1.:1.)*which;
     q=to*which+vec2((x*0.62+0.30)*outer,y*0.72+0.42)*size;
     if(part>1.5||faces<-0.15)q=vec2(0.);
     flashLook=vec4(x*0.62+0.30,part>1.5?9.:y*0.72+0.42,k,part<0.5?5.2:5.6);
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
   }else if(tint>5.5&&tint<6.5){
     // The seam in a struck wall keeps its own frame.
     if(part<0.5){q=position.xy*size*(0.42+0.35*k);flashLook=vec4(position.xy,k,2.);}
     else{q=vec2(0.);flashLook=vec4(0.,1.,1.,3.);}
   }else{
     // A blow: one line along the way the blade went, what it breaks off flying the same way, a torn blot of ink behind.
     // A point that comes straight at or away from the eye (a thrust) has no way on the screen: it bursts all round.
     vec2 flat2=vec2(dot(sweep,right),dot(sweep,up));
     float seen=length(flat2),pierce=1.-smoothstep(0.22,0.46,seen),loose=0.55+0.5*seed;
     vec2 d=seen>0.22?flat2/seen:vec2(cos(loose),-sin(loose)),n=vec2(-d.y,d.x);
     bool strong=(tint>0.5&&tint<4.5)||tint>7.5,felled=tint>2.5&&tint<3.5;
     float reach=felled?2.75:tint<0.5?1.70:strong?2.30:1.7;
     float heft=felled?0.27:tint<0.5?0.17:strong?0.24:0.18;
     if(part<0.5){
       float grow=0.62+0.55*(1.-(1.-k)*(1.-k)*(1.-k));
       vec2 blot=!strong?vec2(0.62,0.42):felled?vec2(1.55,0.95):vec2(1.25,0.70);
       q=(d*position.x*blot.x+n*position.y*blot.y)*size*grow+d*size*0.22*k;
       flashLook=vec4(position.xy,k,0.);
     }else if(part<2.5){
       float second=part-1.;
       float late=second*0.10,kk=clamp((k-late)/(1.-late),0.,1.);
       float run=1.-pow(1.-min(1.,kk*5.),3.);
       if(second>0.5){if(!strong)run=0.;else{reach*=0.66;heft*=0.55;}}
       float x=position.x*2.-1.,at=mix(-1.,x,run);
       // Most of it lies on the way out: a line as long behind as ahead ran back over the one who struck.
       q=d*((at*0.72+0.30)*reach*size+size*0.20*kk)+n*position.y*size*heft*(1.-0.55*kk)+(second>0.5?n*size*0.34:vec2(0.));
       flashLook=run>0.001&&k>=late?vec4(x,position.y,kk,second>0.5?0.8:0.7):vec4(0.,2.,1.,0.7);
     }else{
       float i=part-3.,h=fract(sin(part*12.77+seed*37.)*1253.7),h2=fract(sin(part*41.3+seed*17.)*917.3);
       bool gone=i>(tint<0.5?2.5:5.5);
       float off=(h-0.5)*mix(felled?2.1:1.25,6.2832,pierce)+(i>4.5&&felled?3.1416:0.);
       vec2 w=vec2(d.x*cos(off)-d.y*sin(off),d.x*sin(off)+d.y*cos(off));
       float out2=1.-(1.-k)*(1.-k),far=size*(strong?2.6:1.7)*(0.45+0.75*h2);
       vec2 at=w*(size*0.16+far*out2)-vec2(0.,size*(0.50+0.7*h)*k*k);
       vec2 lie=normalize(w*far*2.*(1.-k)-vec2(0.,size*(1.0+1.4*h)*k)+vec2(0.0001)),aside=vec2(-lie.y,lie.x);
       float length2=size*(0.26+0.34*h2)*(1.-0.35*k)*(strong?1.25:1.),thick=size*(0.034+0.026*h)*(1.-0.3*k);
       q=gone?vec2(0.):at+lie*(position.x*2.-1.)*length2+aside*position.y*thick;
       flashLook=gone?vec4(0.,2.,1.,1.):vec4(position.x*2.-1.,position.y,k,h2>0.46?1.3:1.);
     }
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
 float crackHash(float n){return fract(sin(n*12.9898+4.137)*4375.85453);}
 void main(){
   if(caveFogHidesInk(flashPoint))discard;
   float k=flashLook.z,fade=1.-k*k*(0.4+0.6*k);
   vec3 warmCore=vec3(0.92,0.93,0.95);
   bool isDanger=flashTint.r>flashTint.g*4.0&&flashTint.g>0.15;
   vec3 deepInk=isDanger?vec3(0.36,0.06,0.05):vec3(0.034,0.036,0.048);

   if(flashLook.w>=8.){
     // The breach: its guard is torn open. One ragged gash across the chest and three short tears that leave it, thin and black.
     // For a breath the edge of a coal glows in the depth, then it is only dark, and it is gone long before a long stagger is.
     // (2026-12-23: until then plates of a cracked shell with a glowing hole, which on fur looked stuck on.)
     float age=flashLook.z,closing=flashTint.y,seed=floor(flashTint.x*37.),open=1.-pow(1.-min(1.,age*11.),3.),gone=max(closing,smoothstep(0.80,1.25,age));
     vec2 p=flashLook.xy*vec2(flashTint.z,1.);
     vec4 grain=texture2D(uAtlas,p*0.55+seed*0.37),fine=texture2D(uAtlas,p*1.6-seed*0.21);
     float lean=mix(0.62,1.02,crackHash(seed))*(crackHash(seed+2.)>0.5?1.:-1.),depth=0.,glow=0.;
     vec2 d=vec2(sin(lean),cos(lean)),q=p+vec2(grain.g-0.5,grain.r-0.5)*0.20+(fine.gr-0.5)*0.07;
     float along=dot(q,d),across=dot(q,vec2(d.y,-d.x))-0.10*along*along;
     for(int i=0;i<4;i++){
       float n=float(i),h=crackHash(seed+n*3.7),x,y,wide;
       if(i==0){x=along/(0.74*open+0.001);y=across;wide=0.066;}
       else{float at=-0.52+0.34*n+0.16*h,turn=(mod(n,2.)<0.5?1.:-1.)*(0.62+0.5*h),u=(along-at)*cos(turn)+across*sin(turn),len=(0.24+0.18*h)*open;y=across*cos(turn)-(along-at)*sin(turn);x=u<0.?9.:u*1.8/(len+0.001)-0.80;wide=0.036;}
       float half0=wide*sqrt(max(0.,1.-x*x))*(0.62+0.75*fine.r)*(1.-0.72*gone);
       if(abs(x)<1.&&half0>0.003)depth=max(depth,1.-abs(y)/half0);
       if(i==0)glow=exp(-y*y*60.)*max(0.,1.-x*x);
     }
     float ink=smoothstep(0.02,0.26,depth),burst=1.-smoothstep(0.03,0.26,age),coal=(0.55*(1.-smoothstep(0.35,1.05,age))+0.45*burst)*smoothstep(0.34,0.60,grain.a*0.6+fine.g*0.5+0.3*burst);
     float lit=smoothstep(0.52,0.95,depth+0.22*(fine.g-0.5))*coal,a=ink*(1.-gone)*0.94,halo=glow*0.20*burst;
     if(max(a,halo)<0.012)discard;
     vec3 light=mix(vec3(0.62,0.070,0.026),vec3(1.,0.66,0.34),burst*smoothstep(0.62,1.,depth));
     gl_FragColor=vec4(mix(deepInk*0.55,light,lit)*a+vec3(0.60,0.060,0.028)*halo*(1.-a),max(a,halo*0.4));
     return;
   }
   if(flashLook.w>=7.){
     if(flashLook.w<7.3){
       // Edge over edge: a hair of white in a hem of ink, there for three frames; the scratch of ink stays a moment longer.
       float x=flashLook.x,y=flashLook.y;
       // Beaten down, it snaps: two pieces out of line, a gap between them.
       if(flashLook.w>7.15){float snapped=x+0.16*y;if(abs(snapped+0.08)<0.045+0.10*k)discard;y=y*3.05+(snapped>-0.08?1.05:-0.95)*(0.55+0.45*min(1.,k*5.));}
       float half0=pow(max(0.,(1.+x)*0.5),0.70)*pow(max(0.,1.-x),0.30)*1.12,side=abs(y)/max(0.05,half0);
       if(side>1.||k>0.42)discard;
       float a=1.-smoothstep(0.24,0.42,k),white=1.-smoothstep(0.56,0.70,side+max(0.,k-0.16)*5.);
       gl_FragColor=vec4(mix(deepInk,vec3(1.,0.995,0.98),white)*a,a);
       return;
     }
     // The weapon thrown aside: one short swipe of a loaded brush, a band as broad as the blade is, bent a little by the arm:
     // wet where it starts, split into dry hairs where it ends; it is gone from its beginning on, the way the weapon went.
     float u=flashLook.x,run=min(1.,0.34+k*7.),bow=0.30-0.95*(u-0.62)*(u-0.62),half0=0.36*(1.-0.42*u),e=(flashLook.y-bow)/half0;
     if(abs(e)>1.1||u>run)discard;
     float strandy=texture2D(uAtlas,vec2(u*0.13+0.21,e*0.17+0.62)).r,fine=texture2D(uAtlas,vec2(u*0.22+0.63,e*0.36+0.50)).r,brush=strandy*0.45+fine*0.62;
     float gone=(k-0.16)*1.75,dry=0.06+0.66*smoothstep(0.22,1.,u)+0.10*e*e+0.9*smoothstep(gone-0.30,gone+0.12,gone+gone-u);
     float a=smoothstep(dry-0.06,dry+0.06,brush)*(1.-smoothstep(0.80,1.02,abs(e)+0.35*(0.5-fine)))*smoothstep(0.02,0.05,u-0.10*fine-0.05*abs(e))*(1.-smoothstep(0.62,0.90,k))*0.92;
     if(a<0.02)discard;
     // A few hairs of the brush carry the steel's light, or nothing of it would be seen at night.
     float strand=smoothstep(0.66,0.78,fine)*smoothstep(0.10,0.45,u)*(flashTint.g<0.5?0.95:0.50);
     gl_FragColor=vec4(mix(deepInk,flashTint*0.70,strand)*a,a);
     return;
   }
   if(flashLook.w>=5.){
     // A burning eye: a narrow slit, its outer end up, and a lick of flame from it, up and out, torn to rags as it dies.
     vec2 p=flashLook.xy;
     if(p.y>2.)discard;
     float seed=flashLook.w,open=smoothstep(0.,0.10,k)*(1.-smoothstep(0.62,0.95,k));
     vec4 smoke=texture2D(uAtlas,vec2(p.x*0.45+seed-k*0.80,p.y*0.50)),fine=texture2D(uAtlas,vec2(p.x*0.95-seed-k*1.4,p.y*1.3));
     vec2 e=vec2(p.x*0.93+p.y*0.36,p.y*0.93-p.x*0.36);
     float slit=1.-smoothstep(0.55,1.,abs(e.y)/(0.070*open*max(0.,1.-e.x*e.x/0.050)+0.001));
     // The flame: streams from the outer corner, outward and a little up, broad at the eye, drawn out behind.
     float out1=clamp((p.x-0.02)/(0.30+0.62*smoothstep(0.02,0.40,k)),0.,1.),at=0.05+0.36*out1*out1+0.16*out1+(smoke.g-0.5)*0.34*out1,wide=0.105*(1.-out1)*smoothstep(-0.02,0.10,p.x)*open;
     float lick=(1.-smoothstep(0.60,1.,abs(p.y-at)/(wide+0.001)))*smoothstep(k*0.95-0.22,k*0.95+0.03,fine.g*0.70+0.42*(1.-out1));
     float halo=exp(-dot(p,p)*16.)*open;
     vec3 low=vec3(0.30,0.018,0.034),hot=vec3(1.,0.74,0.70);
     vec3 mid=mix(vec3(0.769,0.118,0.133),vec3(1.,0.227,0.188),step(flashTint.g*2.,flashTint.r));
     vec3 flame=mix(low,mid,smoothstep(0.75,0.20,out1+0.35*(0.5-fine.r)));
     float a=clamp(max(slit,lick*0.92),0.,1.);
     // Dark round the flame, or a pale one is lost on a bright meadow.
     float dark=halo*0.50;
     gl_FragColor=vec4(mix(flame,hot,slit)*a+mid*halo*0.30*(1.-a),max(a*0.96,dark));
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
     // The blot: a torn patch of ink that eats itself up from the middle; its hem carries the colour of the blow.
     float r=length(flashLook.xy);
     if(r>1.)discard;
     float ang=atan(flashLook.y,flashLook.x+0.0001)/6.2831853+0.5;
     vec4 tex=texture2D(uAtlas,flashLook.xy*0.34+vec2(0.37,0.61)),rim=texture2D(uAtlas,vec2(ang*3.0,0.55));
     float edge=r+(tex.g-0.5)*0.72+(rim.r-0.5)*0.30;
     float body=1.-smoothstep(0.58,0.70,edge),hollow=smoothstep(k*1.05-0.12,k*1.05+0.10,edge);
     float hem=(1.-smoothstep(0.,0.075,abs(edge-0.60)))*(1.-k);
     float a=body*hollow*(1.-smoothstep(0.45,1.,k))*0.62;
     gl_FragColor=vec4(mix(deepInk,flashTint*0.55,0.12)*a+flashTint*hem*0.55*(1.-k),clamp(a+hem*0.34,0.,0.86));
     return;
   }
   if(flashLook.w<0.9){
     // The line of the cut, one stroke of a loaded brush: thin where the blade came in, widest near the way out, paper
     // white inside, a tone of the blow, ink round it. Flat tones with torn borders.
     float x=flashLook.x,half0=min(1.,1.32*pow(max(0.,(1.+x)*0.5),0.62)*pow(max(0.,1.-x),0.40));
     vec4 hair=texture2D(uAtlas,vec2(x*0.42+0.2,flashLook.y*0.30+0.60)),fine=texture2D(uAtlas,vec2(x*0.9+0.4,flashLook.y*0.8+0.3));
     float brush=hair.r*0.6+fine.r*0.4,side=abs(flashLook.y)/max(0.04,half0)+(brush-0.55)*0.34;
     if(abs(flashLook.y)>half0*1.15)discard;
     float life=1.-k,a=(1.-smoothstep(0.86,0.94,side))*smoothstep(k*1.05-0.16,k*1.05-0.06,brush*0.72+life*0.46);
     float heart=1.-smoothstep(0.36*life+0.02,0.36*life+0.08,side+(x<-0.2?0.10:0.)),mid=1.-smoothstep(0.62,0.68,side+k*0.25);
     vec3 col=mix(mix(deepInk,flashTint,mid),warmCore,heart*step(k,0.72)*step(flashLook.w,0.75));
     a*=0.95*(1.-smoothstep(0.80,1.,k));
     if(a<0.02)discard;
     gl_FragColor=vec4(col*a,a);
     return;
   }
   // Splinters: a sharp nose, a drawn-out tail, a chipped side.
   float x=flashLook.x,half0=x>0.30?(1.-x)/0.70:0.10+0.90*pow(max(0.,(x+1.)/1.30),1.3);
   float side=abs(flashLook.y)/max(0.05,half0);
   if(side>1.)discard;
   float lit=step(1.15,flashLook.w)*(1.-smoothstep(0.62,0.74,side)),fadeOut=1.-smoothstep(0.70,1.,k);
   vec3 col=mix(deepInk,mix(warmCore,flashTint,smoothstep(0.10,0.70,k)),lit);
   gl_FragColor=vec4(col*fadeOut*0.94,fadeOut*0.94);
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

// What a colour painted by day becomes in the light of an hour: sun and sky (linear, the landscape's own) against those of eleven o'clock.
const DAY=[.961,.955,.836],GROWS=Object.freeze({spring:[.47,.585,.26],summer:[.45,.575,.25],autumn:[.62,.53,.27],winter:[.55,.52,.38]});
export function landLight(here,tint,grows){
 tint.set(1,1,1,here?1:0);const g=GROWS[here?.season]??GROWS.summer;grows.set(g[0],g[1],g[2],here?Math.min(1,(here.snow??0)*4):0);if(!here)return;
 const s=here.sun,a=here.sky,f=(sun,sky,day)=>Math.max(.12,Math.min(1.25,((sun*.72+sky)/day)**(1/2.2)));
 tint.x=f(s.r,a.r,DAY[0]);tint.y=f(s.g,a.g,DAY[1]);tint.z=f(s.b,a.b,DAY[2]);
}

// land(): the landscape under her as {sun, sky (Color3), season, snow 0..1, bare(x,z) 0 grass .. 1 a way}, asked once for each mark; null: stone, or the look of 0.3.
export function createHitMarks({scene,ground=()=>NaN,clear=()=>true,land=()=>null,now=()=>performance.now()}){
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
 marks.material=hitMarkMaterial(scene,'v03-sword-marks',markVertex,markFragment,['position','uv','markInfo','markMotion'],['elapsed','land','landGrows'],['uAtlas']);
 const tint=new Vector4(1,1,1,0),grows=new Vector4(0,0,0,0);landLight(null,tint,grows);marks.material.setVector4('land',tint);marks.material.setVector4('landGrows',grows);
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
 // The foe a fissure sits on (null: an ordinary flash), its middle against the foe's place and when it was last measured.
 const torn=new Array(FLASH_CAPACITY).fill(null),tornAt=new Float32Array(FLASH_CAPACITY*4);
 // Eyes that burn go with the head they are in: its bone and their place in the bone's own space.
 const heads=new Array(FLASH_CAPACITY).fill(null),eyesOf=new Array(FLASH_CAPACITY).fill(null);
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
 const blade=new Float32Array(6),sweep=new Float32Array(3),PATH=24,path=new Float32Array(PATH*3),stationX=new Float32Array(MARK_STATIONS),stationZ=new Float32Array(MARK_STATIONS);
 let sweepAt=-Infinity,pathId=null,pathCount=0,pathLow=Infinity,pathDone=true;
 const feetAt={x:0,y:0,z:0},lineFrom={x:0,y:0,z:0},lineTo={x:0,y:0,z:0},point={x:0,y:0,z:0};
 let bladeAt=-Infinity,watchAction=null,lastClip=Infinity,serial=0,disposed=false;
 const stats={marks:0,skipped:0,flashesMade:0};

 let ready=false;
 const preparation=prepareModelShaders({meshes:[marks,flash]},{includeInstanceVariants:false,keepPrograms:false})
  .then(()=>{ready=!disposed;})
  .catch(error=>{if(!disposed&&!scene.isDisposed)console.warn('[MoonForest 0.4] hit marks preparation',error);});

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
  matrices.copyWithin(to*16,from*16,from*16+16);flashInfo.copyWithin(to*4,from*4,from*4+4);flashEnd[to]=flashEnd[from];torn[to]=torn[from];tornAt.copyWithin(to*4,from*4,from*4+4);heads[to]=heads[from];eyesOf[to]=eyesOf[from];
 }
 function flashNow(){return useFlashSim?flashSimClock:seconds(flashEpoch);}
 function expireFlashes(){
  if(!live)return;
  const clock=flashNow();let changed=false;
  for(let i=0;i<live;i++){
   if(clock<flashEnd[i])continue;
   live--;if(i<live)moveFlash(live,i);torn[live]=null;heads[live]=eyesOf[live]=null;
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
  const fx=Math.sin(heading),fz=Math.cos(heading);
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
  for(let i=0;i<MARK_STATIONS;i++){const s=from+length*i/(MARK_STATIONS-1);stationX[i]=feet.x+fx*s;stationZ[i]=feet.z+fz*s;}
  return openGroove(base,power,MARK_HALF_WIDTH*(.75+.25*power),reveal,sparks);
 }
 // Opens a groove along the prepared stations (stationX/Z), its heights read here once.
 function openGroove(base,power,width,reveal,sparks){
  expireMarks();
  const stamp=now(),here=land()??null;landLight(here,tint,grows);marks.material.setVector4('land',tint);marks.material.setVector4('landGrows',grows);
  if(!count)markEpoch=stamp;
  if(count===MARK_CAPACITY){head=(head+1)%MARK_CAPACITY;count--;}
  const slot=(head+count)%MARK_CAPACITY,time=(stamp-markEpoch)/1000,last=MARK_STATIONS-1;
  born[slot]=time;ends[slot]=time+MARK_SECONDS+(reveal>.1?reveal:0);serial++;slotSerial[slot]=serial;
  let v=slot*MARK_VERTICES,lowY=Infinity,highY=-Infinity,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<MARK_STATIONS;i++){
   const cx=stationX[i],cz=stationZ[i],a=Math.max(0,i-1),b=Math.min(last,i+1);
   let tx=stationX[b]-stationX[a],tz=stationZ[b]-stationZ[a];const t=Math.sqrt(tx*tx+tz*tz)||1;tx/=t;tz/=t;
   for(let c=-1;c<=1;c++){
    const x=cx+tz*width*c,z=cz-tx*width*c;let h=ground(x,z);
    if(!Number.isFinite(h))h=base;
    positions[3*v]=x;positions[3*v+1]=h+MARK_LIFT;positions[3*v+2]=z;
    markInfo[4*v]=time;markInfo[4*v+1]=power;markInfo[4*v+2]=MARK_SECONDS;markInfo[4*v+3]=0;
    markMotion[4*v]=1;markMotion[4*v+1]=reveal;markMotion[4*v+2]=markMotion[4*v+3]=0;
    lowY=Math.min(lowY,h);highY=Math.max(highY,h);v++;
   }
   minX=Math.min(minX,cx);maxX=Math.max(maxX,cx);minZ=Math.min(minZ,cz);maxZ=Math.max(maxZ,cz);
  }
  // Sparks follow the cut as it opens: thrown up, forward along the strike, and a little aside.
  const first=slot*MARK_VERTICES;
  for(let k=0;k<MARK_SPARKS;k++){
   const n=serial*31+k*7.31,along=Math.min(1,(k+.5+.6*(noise(n)-.5))/MARK_SPARKS);
   const station=along*(MARK_STATIONS-1),i0=Math.min(MARK_STATIONS-2,Math.floor(station)),f=station-i0;
   const a=first+i0*3+1,b=a+3;
   const ox=positions[3*a]+(positions[3*b]-positions[3*a])*f,oy=positions[3*a+1]+(positions[3*b+1]-positions[3*a+1])*f,oz=positions[3*a+2]+(positions[3*b+2]-positions[3*a+2])*f;
   const up=(1.6+1.8*noise(n+1))*(.7+.3*power),side=(noise(n+2)-.5)*2.4,forward=.9+1.9*noise(n+3);
   let fx=stationX[i0+1]-stationX[i0],fz=stationZ[i0+1]-stationZ[i0];const run=Math.sqrt(fx*fx+fz*fz)||1;fx/=run;fz/=run;
   const vx=fx*forward+fz*side,vz=fz*forward-fx*side;
   const delay=along*.07+.03*noise(n+4),life=.30+.18*noise(n+5),length=.8+.6*noise(n+6);
   for(let corner=0;corner<4;corner++){
    positions[3*v]=ox;positions[3*v+1]=oy;positions[3*v+2]=oz;
    markInfo[4*v]=time+delay;markInfo[4*v+1]=here?.bare?.(ox,oz)??0;markInfo[4*v+2]=sparks?life:0;markInfo[4*v+3]=1;
    markMotion[4*v]=vx;markMotion[4*v+1]=up;markMotion[4*v+2]=vz;markMotion[4*v+3]=length;v++;
   }
  }
  // Bounds: the groove plus the reach of its sparks (about 0.6 m up and 1.4 m aside at most).
  const pad=sparks?1.6:.4;
  slotMin[slot*3]=minX-pad;slotMin[slot*3+1]=lowY-.2;slotMin[slot*3+2]=minZ-pad;
  slotMax[slot*3]=maxX+pad;slotMax[slot*3+1]=highY+1.2;slotMax[slot*3+2]=maxZ+pad;
  uploadMark(slot);
  count++;stats.marks++;
  marks.material.setFloat('elapsed',time);
  syncMarks();
  return serial;
 }
 // The path of the point over the ground, once per heavy cut: from the first place under CUT_NEAR to the last, clipped
 // where the ground steps or something stands between it and the feet.
 function groovePath(feet){
  if(!pathCount)return false;
  const deep=pathLow<.12;
  const base=ground(feet.x,feet.z);
  if(!Number.isFinite(base)||Math.abs(base-feet.y)>MARK_STAND){stats.skipped++;return false;}
  feetAt.x=feet.x;feetAt.y=feet.y;feetAt.z=feet.z;
  const near=unit(1-(pathLow-.12)/(CUT_NEAR-.12));
  // A cut that comes straight down passes over a hand's breadth of ground: it opens along its own line, away from her.
  let run=0;for(let i=1;i<pathCount;i++)run+=Math.hypot(path[i*3]-path[i*3-3],path[i*3+1]-path[i*3-2]);
  if(run<CUT_SHORT){
   let low=0;for(let i=1;i<pathCount;i++)if(path[i*3+2]<path[low*3+2])low=i;
   const x=path[low*3],z=path[low*3+1],dx=x-feet.x,dz=z-feet.z,d=Math.hypot(dx,dz);if(d<.2){stats.skipped++;return false;}
   return mark(feet,Math.atan2(dx,dz),.45+.55*near,Math.max(.3,d-.40),(deep?1.05:.75)+.55*near);
  }
  let total=0,use=1;
  for(let i=1;i<pathCount;i++){
   const a=i*3,h=ground(path[a],path[a+1]);lineTo.x=path[a];lineTo.y=h;lineTo.z=path[a+1];
   if(!Number.isFinite(h)||Math.abs(h-base)>MARK_LEDGE||!clear(feetAt,lineTo))break;
   total+=Math.hypot(path[a]-path[a-3],path[a+1]-path[a-2]);use=i+1;
  }
  if(use<2||total<MARK_MIN){stats.skipped++;return false;}
  let k=0,walked=0,step=Math.hypot(path[3]-path[0],path[4]-path[1]);
  for(let i=0;i<MARK_STATIONS;i++){
   const at=total*i/(MARK_STATIONS-1);
   while(k<use-2&&walked+step<at){walked+=step;k++;step=Math.hypot(path[k*3+3]-path[k*3],path[k*3+4]-path[k*3+1]);}
   const f=step>1e-6?unit((at-walked)/step):0,a=k*3;
   stationX[i]=path[a]+(path[a+3]-path[a])*f;stationZ[i]=path[a+1]+(path[a+4]-path[a+1])*f;
  }
  return openGroove(base,.35+.65*near,MARK_HALF_WIDTH*(.55+.65*near),MARK_REVEAL,true);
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

 // A free slot, or the flash closest to its end.
 function claim(){
  expireFlashes();
  if(!live){flashEpoch=now();if(useFlashSim)flashSimClock=0;}
  let slot=live;
  if(live===FLASH_CAPACITY){slot=0;for(let i=1;i<live;i++)if(flashEnd[i]<flashEnd[slot])slot=i;}else live++;
  torn[slot]=null;heads[slot]=eyesOf[slot]=null;return slot;
 }
 // way: true (the way of the last blade), false (none) or a direction {x,y,z}; with {node, eyes}: eyes in that head.
 function flashAt(kind,x,y,z,scale=1,way=true){
  if(disposed||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return false;
  const spec=FLASH_KINDS[kind]??FLASH_KINDS.light;
  const mul=Number.isFinite(scale)&&scale>0?scale:1;
  const slot=claim(),clock=flashNow();
  // Low hits (the finishing thrust) are lifted clear of the ground, which would cut the picture straight across.
  const low=ground(x,z)+spec.size*mul*.8;if(low>y&&low-y<1.2)y=low;
  const m=slot*16;
  matrices.fill(0,m,m+16);
  matrices[m]=spec.size*mul;
  // The way the blade went, for the cut line (none when no fresh blade: the shader takes a slant of its own).
  if(way&&way!==true){matrices[m+4]=way.x;matrices[m+5]=way.y;matrices[m+6]=way.z;}
  else if(way&&(now()-sweepAt)/1000<=BLADE_FRESH){matrices[m+4]=sweep[0];matrices[m+5]=sweep[1];matrices[m+6]=sweep[2];}
  matrices[m+12]=x;matrices[m+13]=y;matrices[m+14]=z;matrices[m+15]=1;
  if(way?.node&&way.eyes){heads[slot]=way.node;eyesOf[slot]=way.eyes;setEyes(slot);matrices[m]*=Math.max(.85,Math.min(1.9,Math.hypot(matrices[m+4],matrices[m+5],matrices[m+6])/.062));}
  const i=slot*4;
  flashInfo[i]=clock;flashInfo[i+1]=spec.seconds;flashInfo[i+2]=spec.tint;flashInfo[i+3]=noise(stats.flashesMade*3.7+x*1.3+z*.7);
  flashEnd[slot]=clock+spec.seconds;
  stats.flashesMade++;
  flash.material.setFloat('clock',clock);
  syncFlash();
  return true;
 }

 function setEyes(slot){
  const node=heads[slot],e=eyesOf[slot],m=slot*16;if(node.isDisposed?.()){heads[slot]=null;return;}
  const w=node.getWorldMatrix().m;
  for(let c=0;c<3;c++){matrices[m+4+c]=w[c]*e[0];matrices[m+12+c]=w[4+c]*e[1]+w[8+c]*e[2]+w[12+c];}
 }

 // ---- a broken posture: the fissure on the foe's body ----
 // The chest bone, or a place on the body where a chest would be; the size from the hurt capsules (a few times a second:
 // the pose of a staggered foe moves slowly). Kept against the foe's place, so that the fissure goes with it every frame.
 function measureTorn(slot,foe,clock){
  const at=foe.actor.position,o=slot*4,m=slot*16,first=tornAt[o+3]<=0;let low=Infinity,high=-Infinity,x=0,z=0,n=0,thick=0,capsules=null;
  try{capsules=foe.hurtCapsules?.()??null;}catch{capsules=null;}
  if(capsules)for(let i=0;i<capsules.length;i++){
   const p=capsules[i]?.points,r=capsules[i]?.radius??0;if(!p?.[0]||!p[1])continue;
   low=Math.min(low,p[0][1]-r,p[1][1]-r);high=Math.max(high,p[0][1]+r,p[1][1]+r);x+=p[0][0]+p[1][0];z+=p[0][2]+p[1][2];n+=2;thick=Math.max(thick,r);
  }
  if(!n){low=at.y;high=at.y+(Number.isFinite(foe.height)?foe.height:1.6);x=at.x;z=at.z;n=1;thick=Number.isFinite(foe.radius)?foe.radius:.4;}
  x/=n;z/=n;let y=low+(high-low)*.66;
  const chest=(foe.nodes?.Chest??foe.nodes?.['mixamorig:Spine2']??foe.nodes?.chest)?.getAbsolutePosition?.();
  if(chest&&Math.abs(chest.y-y)<high-low){x=chest.x;y=Math.min(chest.y,high-(high-low)*.36);z=chest.z;}
  // On four legs the head stands before the chest: there it looked scratched across the face. The breach is on the withers.
  if(foe.nodes?.chest&&foe.nodes?.head){const w=foe.actor.rotation?.y??0;y=Math.min(high-(high-low)*.26,y+(high-low)*.08);x-=Math.sin(w)*(high-low)*.14;z-=Math.cos(w)*(high-low)*.14;}
  const mix=first?1:.35;
  tornAt[o]+=(x-at.x-tornAt[o])*mix;tornAt[o+1]+=(y-at.y-tornAt[o+1])*mix;tornAt[o+2]+=(z-at.z-tornAt[o+2])*mix;tornAt[o+3]=clock+RUPTURE.sample;
  if(!first)return;
  const tall=high-low,yaw=foe.actor.rotation?.y??0,fx=Math.sin(yaw),fz=Math.cos(yaw);let long=0;
  if(capsules)for(let i=0;i<capsules.length;i++){const p=capsules[i]?.points;if(p?.[0]&&p[1])long=Math.max(long,Math.abs((p[0][0]-x)*fx+(p[0][2]-z)*fz),Math.abs((p[1][0]-x)*fx+(p[1][2]-z)*fz));}
  // Upright: only as wide as the trunk. On four legs: its length counts too, as far as the eye sees it from the side.
  if(long<tall*.42)long=0;
  matrices[m]=Math.max(.26,Math.min(1.15,tall*.29));matrices[m+5]=Math.max(.20,Math.min(1,Math.min(thick*1.15,tall*.21)));
  matrices[m+8]=fx*Math.min(1.6,long);matrices[m+10]=fz*Math.min(1.6,long);
 }
 function followTorn(clock){
  let moved=false;
  for(let i=0;i<live;i++){
   if(heads[i]){setEyes(i);moved=true;}
   const foe=torn[i];if(!foe)continue;
   const m=i*16,o=i*4,at=foe.actor?.position,brain=foe.brain,started=flashInfo[o],closing=matrices[m+4]>=0;
   if(!closing&&(!at||!brain||brain.hp<=0||foe.active===false||(!(brain.stagger>0)&&clock-started>RUPTURE.least))){matrices[m+4]=clock;flashInfo[o+1]=clock-started+RUPTURE.close;flashEnd[i]=clock+RUPTURE.close;}
   if(at){if(clock>=tornAt[o+3]&&!closing)measureTorn(i,foe,clock);matrices[m+12]=at.x+tornAt[o];matrices[m+13]=at.y+tornAt[o+1];matrices[m+14]=at.z+tornAt[o+2];}
   moved=true;
  }
  if(moved)syncFlash();
 }
 // The posture of a foe breaks: open until its stagger has run out (the game's own time), then it closes.
 function rupture(foe){
  if(disposed||!foe?.actor?.position)return false;
  let slot=-1;for(let i=0;i<live;i++)if(torn[i]===foe)slot=i;
  if(slot<0)slot=claim();
  const clock=flashNow(),m=slot*16,o=slot*4;
  matrices.fill(0,m,m+16);matrices[m+4]=-1;matrices[m+15]=1;torn[slot]=foe;tornAt.fill(0,o,o+4);
  flashInfo[o]=clock;flashInfo[o+1]=1e4;flashInfo[o+2]=RUPTURE.tint;flashInfo[o+3]=noise(stats.flashesMade*3.7+foe.actor.position.x*1.3);flashEnd[slot]=clock+1e4;
  measureTorn(slot,foe,clock);stats.flashesMade++;flash.material.setFloat('clock',clock);followTorn(clock);
  return true;
 }

 function turn(x,y,z){
  const d=Math.sqrt(x*x+y*y+z*z);if(!(d>.03))return;
  sweep[0]=x/d;sweep[1]=y/d;sweep[2]=z/d;sweepAt=now();
 }
 function dispose(){
  if(disposed)return;disposed=true;torn.fill(null);heads.fill(null);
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
    if((now()-bladeAt)/1000<.12)turn(b[0]-blade[3],b[1]-blade[4],b[2]-blade[5]);
    blade[0]=a[0];blade[1]=a[1];blade[2]=a[2];blade[3]=b[0];blade[4]=b[1];blade[5]=b[2];bladeAt=now();
   }
   if(result.state!=='judgment'||result.greatAttack||result.actionId==null){watchAction=null;return;}
   const clip=result.clipTime;
   if(watchAction!==result.actionId){watchAction=result.actionId;lastClip=clip;}
   if(lastClip<MARK_AT&&clip>=MARK_AT)mark(feet,heading,1);
   lastClip=clip;
  },
  // Every frame of a longsword cut (boot.strikeFrame, the trail's own sample; null when none is swung): the way of the
  // blade for the flash and, for a heavy one, the groove under its point.
  cut(swing,feet){
   if(disposed)return;
   const contact=swing?.contacts?.[0],tip=contact?.blade?.[1],hilt=contact?.blade?.[0],from=contact?.previous?.[1];
   if(!tip||!feet){if(!pathDone){pathDone=true;if(feet)groovePath(feet);}pathId=null;return;}
   if(swing.pierces)turn(tip[0]-hilt[0],tip[1]-hilt[1],tip[2]-hilt[2]);
   else if(from)turn(tip[0]-from[0],tip[1]-from[1],tip[2]-from[2]);
   if(swing.actionId!==pathId){
    if(!pathDone&&pathId!==null)groovePath(feet);
    pathId=swing.actionId;pathCount=0;pathLow=Infinity;pathDone=!(swing.powerTier>=3)||(!!swing.pierces&&!swing.finishes);
   }
   if(pathDone)return;
   if(!swing.activeCut){if(pathCount){pathDone=true;groovePath(feet);}return;}
   const h=ground(tip[0],tip[2]),high=tip[1]-h;
   if(high<CUT_NEAR&&pathCount<PATH){path[pathCount*3]=tip[0];path[pathCount*3+1]=tip[2];path[pathCount*3+2]=high;pathCount++;if(high<pathLow)pathLow=high;}
  },
  mark,trim,rupture,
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
   expireMarks();expireFlashes();if(live)followTorn(flashNow());
  },
  reset(){
   watchAction=null;lastClip=Infinity;bladeAt=sweepAt=-Infinity;flashSimClock=0;pathId=null;pathDone=true;pathCount=0;
   if(count){count=0;head=0;syncMarks();}
   torn.fill(null);heads.fill(null);if(live){live=0;syncFlash();}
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
