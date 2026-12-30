// The words of the ground's shader (new look of the land, L1, 2026-12-30). One text for the ground itself and for whatever takes its colour from it (grass, pebbles).
// Four numbers switch it (lgOn: surface noise, relief, gloss, contact shade, each 0..1): the same program always, so a switch never builds a shader.
import {EDGE_IN,EDGE_OUT,FOOT_REACH,WAY_REACH} from './ground-site.js';
import {RAMP_COUNT,ROWS} from './ground-colours.js';
import {SNOW_GLSL} from './ground-snow-glsl.js';
/** So many trees and rocks can have given way to the eye at a time (tone.gone in ground-cover.js). */
export const GONE=12;
const f=n=>Number.isInteger(n)?n+'.':String(n);
/** the tone of the meadow taken all together, see LG_TONE below */
export const MEADOW=Object.freeze({tone:1.03,warm:.055,through:.52});

/** what everybody needs: the site map, the noise, the rows of colours. `sampler` names stay those of the ground's own textures. */
export const SITE_GLSL=`
const vec4 LG_FLAT=vec4(.5);
// where a place lies in the map of roads and feet (lgFrom: the middle of that map, 0,0 but for the land beyond the village's gate)
vec2 lgAt(vec2 xz){return (xz-lgFrom.xy+lgSite.x)*lgSite.y;}
vec3 lgRow5(int o,float k){k=clamp(k,0.,1.)*4.;vec3 c=mix(lgRamp[o].rgb,lgRamp[o+1].rgb,min(k,1.));c=mix(c,lgRamp[o+2].rgb,clamp(k-1.,0.,1.));c=mix(c,lgRamp[o+3].rgb,clamp(k-2.,0.,1.));return mix(c,lgRamp[o+4].rgb,clamp(k-3.,0.,1.));}
vec3 lgRow4(int o,float k){k=clamp(k,0.,1.)*3.;vec3 c=mix(lgRamp[o].rgb,lgRamp[o+1].rgb,min(k,1.));c=mix(c,lgRamp[o+2].rgb,clamp(k-1.,0.,1.));return mix(c,lgRamp[o+3].rgb,clamp(k-2.,0.,1.));}
vec3 lgRow3(int o,float k){k=clamp(k,0.,1.)*2.;return mix(mix(lgRamp[o].rgb,lgRamp[o+1].rgb,min(k,1.)),lgRamp[o+2].rgb,clamp(k-1.,0.,1.));}
// patches of the meadow (tens of metres), their break-up (metres): every reader turns them the same way
vec2 lgFar(vec2 xz){return xz*.0187+vec2(.31,.12);}
vec2 lgMid(vec2 xz){return vec2(.8*xz.x+.6*xz.y,.8*xz.y-.6*xz.x)*.0855;}
vec2 lgFine(vec2 xz){return vec2(.6*xz.x-.8*xz.y,.6*xz.y+.8*xz.x)*.343+.5;}
// The meadow is painted in broad calm masses, as the wood in the distance is: a light one, a middle one and a cool deep one, metres wide, and what is trodden or lies in a hollow
// leans to its side. 'stroke' (the coat of short strokes, .47 in the middle) only frays their borders. x: place in the row of colours, y: how light
vec2 lgMass(float stroke,float farX,float midX,float midY,float worn,float crown,float damp){
 float m=.5+(farX-.5)*1.05+(midX-.5)*.85+(midY-.5)*.06+worn*.08-damp*.30-crown*.20+(stroke-.47)*.95;
 float up=smoothstep(.53,.57,m),down=1.-smoothstep(.375,.415,m);
 return vec2(.43+.085*up-.105*down+(farX-.5)*.20+worn*.11+(stroke-.47)*.26,.985+.042*up-.062*down+(stroke-.47)*.50);
}
// between the feet of the grass it is dark; where the last blades have sunk away the ground is as light as blades and gaps together. d: metres to the eye
float lgUnder(float d,float bare,float lush){return mix(1.,mix(mix(.90,.80,lush),.94,smoothstep(66.,108.,d)),1.-smoothstep(.45,.80,bare));}
// how much earth and how much turf the ground shows where it is so bare: the paint ends before the tufts do, they stand out over it
float lgEarth(float bare,float fray){return smoothstep(.10,.34,bare+fray*smoothstep(.0,.2,bare)*smoothstep(.8,.3,bare));}
// where the grass stands high and thick (0..1): low fields, by patches a few steps wide
float lgLush(float farX,float midY,float fineX){return smoothstep(.40,.66,fineX*.50+midY*.26+(1.-farX)*.24);}
float lgFoot(float a){return a*a*${f(FOOT_REACH)};}
float lgEdge(float b){return b*${f(EDGE_IN+EDGE_OUT)}-${f(EDGE_IN)};}
vec2 lgAcross(vec2 rg){return (rg*2.-1.)*${f(WAY_REACH)};}
// the border of a road wanders, and nowhere like an airbrush: metres to add to the distance to its edge
float lgWander(float midX,float fineY){return (midX-.5)*1.5+(fineY-.5)*.62;}
// how bare a place is, how worn, how far across the track (it wanders in the road), metres to the wandering border
vec4 lgBareness(vec4 way,float grow,float crown,float damp,vec4 nA,vec4 nB,float fineY){
 float e=lgEdge(way.z)+lgWander(nB.x,fineY),q=length(lgAcross(way.xy))+(nA.y-.5)*.30+(nB.x-.5)*.16,bare=smoothstep(.40,-.42,e);
 bare-=way.w*smoothstep(.50,.20,q)*smoothstep(.40,.62,nA.x+(nB.y-.5)*.22)*1.05;                 // grass on the hump between the wheels
 bare=max(bare,smoothstep(.94,1.16,nB.x*.72+nA.y*.52)*.13*(1.-damp));                             // seldom a place where a little earth looks through, never a plate
 return vec4(clamp(max(bare,smoothstep(.55,.18,grow)*(1.-crown*.6)),0.,1.),smoothstep(2.7,.1,e),q,e);
}
// The little light the glow-worms give about her at night (theme: fireflyLight; lgWorm: where, how much): a breath of moon-blue, so that one sees where she stands. The meadow must not glow by itself: it stays as dark as stems and crates
// (main, 2026-12-30: until then it was a bright green pool, twice as light as all else in the picture).
vec3 lgWormLight(vec3 stuff,float d,float much){float g=1.-smoothstep(.5,7.5,d);return stuff*vec3(.060,.050,.088)*(g*g*much);}
// By moonlight the eye loses green first (lkSkyA.w: how much night): leaves go dark and grey-blue like the stems beside them, earth, stone and petals keep what they have.
vec3 lgNight(vec3 stuff){float v=clamp((stuff.g-max(stuff.r,stuff.b))/max(stuff.g,.001)*2.2,0.,1.)*lkSkyA.w;return mix(stuff,stuff*.33+dot(stuff,vec3(.2126,.7152,.0722))*vec3(.28,.30,.20),v);}
// The meadow has one tone, whether one sees its blades or only the ground they stand on, at sixty metres and at six, by day, in the rain and against the sun: how light the visible part of a blade is on the whole (LG_TONE) and
// how far up its row of colours (LG_WARM). Measured on the picture (look-lab/L1/soft, MEASURE), not guessed: change the light along a blade (lgBlade) and measure again.
const float LG_TONE=${f(MEADOW.tone)},LG_WARM=${f(MEADOW.warm)};
// wet by the rain (lkOut.w): grass goes a little darker and cooler (a wet leaf shines more than it darkens), bare earth by a third (turf: 1 grass .. 0 earth)
vec3 lgRain(float turf){return mix(vec3(1.),mix(vec3(.70,.68,.655),vec3(.80,.825,.845),turf),lkOut.w);}
// the sun behind a blade shines through it, more towards its tip (t 0..1). v: to the eye. lgSite.w: the switch 'scatter'
vec3 lgThrough(vec3 v,float t){float b=max(0.,-dot(v,lkToward.xyz)*.72+.28);return vec3(1.10,1.20,.34)*(lgSite.w*b*b*b*t*1.1);}
// Snow on the land (the words of it: ground-snow-glsl.js). lgDrift: where the wind has laid more of it and where less, by the same three sizes of noise as everything else; lgSnowHigh: how high it lies at a place over what it takes to
// hide it - below 0 the place looks out, from .4 on nothing is seen of it. sky: how open the place is above, foot: metres to the next trunk or stone (about them it sinks in), slope: 0 level .. 1 a wall
float lgDrift(vec4 nA,vec4 nB,vec4 nC){return (nA.x-.5)*.34+(nB.x-.5)*.66+(nC.x-.5)*.50;}
float lgSnowHigh(float drift,float sky,float foot,float slope){return lkSnowMuch()-.5+drift*(.50+.50*smoothstep(.12,.45,lkSnow.x))-(1.-sky)*1.05-(1.-smoothstep(.04,.36,foot))*.34-smoothstep(.20,.46,slope)*1.7;}
// how much of the sun a piece of relief takes, in bands: turned away, half, light (flat ground, at any hour), and what turns to the sun. 'lit' = how much more or less than the flat ground it faces it
float lgBands(float lit,float soft_){return .16+.36*smoothstep(.36-soft_,.36+soft_,lit)+.48*smoothstep(.615-soft_,.615+soft_,lit)+.26*smoothstep(.905-soft_,.905+soft_,lit);}
`;

/** where a thing stands: needs lgHold (heights of the terrain) and lgHoldAt */
export const STAND_GLSL=`
// height of the ground and its slopes, on the very triangles of the ground mesh. lgHoldAt: half the map, corners a metre, corners-1
vec4 lgStand(vec2 xz){
 xz-=lgFrom.xy;vec2 g=clamp(vec2(xz.x+lgHoldAt.x,lgHoldAt.x-xz.y)*lgHoldAt.y,vec2(0.),vec2(lgHoldAt.z-.001)),c=floor(g),q=g-c;ivec2 i=ivec2(c);
 vec4 a=texelFetch(lgHold,i,0),d=texelFetch(lgHold,i+ivec2(1,1),0),m=texelFetch(lgHold,q.x>=q.y?i+ivec2(1,0):i+ivec2(0,1),0);
 float hi=max(q.x,q.y),lo=min(q.x,q.y);return a*(1.-hi)+m*(hi-lo)+d*lo;
}
`;
export const GROUND_DEFINITIONS=`
precision highp sampler2DArray;
uniform highp vec4 lgSite;uniform highp vec4 lgFrom;uniform highp vec4 lgLay;uniform highp vec4 lgOn;uniform highp vec4 lgSun;uniform highp vec4 lgWorm;uniform highp vec4 lgGone[${GONE}];uniform highp vec4 lgRamp[${RAMP_COUNT}];
uniform highp sampler2DArray lgLayers;uniform sampler2D lgNoise;uniform sampler2D lgWay;uniform sampler2D lgPlace;
${SNOW_GLSL}
${SITE_GLSL}
// a layer without a visible repeat: two copies pushed apart, chosen by slow noise; where they meet the higher one wins
vec4 lgTap(float layer,vec2 uv,vec2 dx,vec2 dy,float slow){
 float k=slow*9.,i=floor(k),q=k-i;vec2 oa=fract(vec2(.371,.713)*i),ob=fract(vec2(.371,.713)*(i+1.));
 if(q<.16)return textureGrad(lgLayers,vec3(uv+oa,layer),dx,dy);if(q>.84)return textureGrad(lgLayers,vec3(uv+ob,layer),dx,dy);
 vec4 a=textureGrad(lgLayers,vec3(uv+oa,layer),dx,dy),b=textureGrad(lgLayers,vec3(uv+ob,layer),dx,dy);return mix(a,b,smoothstep(.28,.72,q+(b.x-a.x)*.35));
}
// A piece of another map, laid turned and shifted against this one (lgLay: cos, sin, shift): everything painted is read in its own metres.
vec2 lgOf(vec2 p){return vec2(lgLay.x*p.x+lgLay.y*p.y+lgLay.z,lgLay.x*p.y-lgLay.y*p.x+lgLay.w);}
vec2 lgBack(vec2 d){return vec2(lgLay.x*d.x-lgLay.y*d.y,lgLay.y*d.x+lgLay.x*d.y);}
vec2 lgHash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// a hoof print now and then along the way: a shoe open at the heel, pressed a finger deep. x,y the lean it gives the ground, z how deep
vec3 lgHoof(vec2 xz,vec2 along){
 vec2 c=xz/.62,id=floor(c),h=lgHash(id);if(h.x>.62)return vec3(0.);
 float s=h.y>.5?1.:-1.,t=(h.x-.31)*1.5;vec2 a=vec2(along.x*cos(t)-along.y*sin(t),along.x*sin(t)+along.y*cos(t))*s,p=(fract(c)-.5-(h-.5)*.42)*.62,u=vec2(dot(p,vec2(-a.y,a.x)),dot(p,a));
 float r=length(u)+.0001,g=(r-.055)/.015,shoe=exp(-g*g)*smoothstep(-.044,-.026,u.y),sole=smoothstep(.052,.030,r)*.35;
 vec2 out_=(vec2(-a.y,a.x)*u.x+a*u.y)/r;return vec3(out_*(-2.*g*shoe)*.62,shoe+sole);
}
`;

// Takes vPositionW, normalW and the game's shadow share; leaves the finished colour (air, exposure and contrast in it) in lgShown.
// Water is L4's word (water-ground.js): waterSite says how deep a place lies in the stream, how wet it is, where a puddle stands; waterBend, waterAlbedo and waterLight do the rest.
export const GROUND_BODY=`
vec3 lgShown;
{
 vec3 lgP=vPositionW,lgN=normalize(normalW),lgV=lkEye.xyz-lgP;float lgD=length(lgV);lgV/=lgD;vec2 xz=lgOf(lgP.xz),at=lgAt(xz);
 vec4 way=texture(lgWay,at),plc=texture(lgPlace,at);
 float inside=step(max(abs(at.x-.5),abs(at.y-.5)),.5);way=mix(vec4(1.,.5,1.,0.),way,inside);plc=mix(vec4(1.,0.,0.,.9),plc,inside);
 vec2 across=lgAcross(way.xy);float edge=lgEdge(way.z),cart=way.w,foot=lgFoot(plc.x),crown=plc.y,damp=plc.z;
 // A tree or a rock that gives way to the eye (sky-veil.js) takes the dark earth at its foot along: alone in the grass it looked like the place of a fire (seen from above on the cherry road, 2026-12-30). lgGone: x, z, how far it reaches, how much of it is gone
 if(lgGone[0].w>0.)for(int i=0;i<${GONE};i++){vec4 t=lgGone[i];if(t.w<=0.)break;float k=t.w*(1.-smoothstep(t.z*.6,t.z,distance(lgP.xz,t.xy)));foot=mix(foot,max(foot,1.6),k);crown*=1.-.75*k;}
 float near=1.-smoothstep(14.,40.,lgD),close=1.-smoothstep(7.,17.,lgD);
 // --- three sizes of noise: fields, patches, hands
 vec4 nA=mix(LG_FLAT,texture(lgNoise,lgFar(xz)),lgOn.x),nB=mix(LG_FLAT,texture(lgNoise,lgMid(xz)),lgOn.x),nC=mix(LG_FLAT,texture(lgNoise,lgFine(xz)),lgOn.x*near);
 float steep=1.-lgN.y;
 // --- how bare it is, two wheel ruts, now deep now nearly gone, a shallower pair beside them, and hoof prints
 vec4 br=lgBareness(way,plc.w,crown,damp,nA,nB,nC.y);float bare=br.x,worn=br.y,q=br.z,l=length(across);vec2 o=across/max(l,.06);
 float a1=(q-.76)/.165,a2=(q-1.30)/.24,d1=exp(-a1*a1)*(.35+.95*nA.y),d2=exp(-a2*a2)*.60*smoothstep(.40,.70,nA.x);
 float rut=cart*(d1+d2)*mix(.45,1.,near),berm=cart*exp(-(abs(a1)-2.)*(abs(a1)-2.)*1.7)*.4*nA.y;vec2 lean=o*cart*(-2.*a1/.165*d1-2.*a2/.24*d2)*.060*mix(.35,1.,near);
 vec3 hoof=close>.01?lgHoof(xz,vec2(-o.y,o.x))*close*smoothstep(.35,.9,bare)*smoothstep(2.1,1.5,l)*(.25+.75*cart):vec3(0.);
 // --- what feet have pressed in (L4: trace-glsl.js). Turf keeps no print, its blades lie down there (lgBlade)
 vec4 trod=lkTraceOf(lgP.xz);vec3 trodHow=lkTraceMore;float gives=smoothstep(.12,.55,bare);
 // --- the stream, its bank and the puddles of the last rain: they stand in the ruts first, then in deep prints; a wet sole leaves its own mark
 vec4 lgW=waterSite(lgP,clamp(rut*.85+hoof.z*.3+trod.x*gives*(.25+.75*trodHow.y)*(1.-min(1.,lkSnow.x*12.)),0.,1.));lgW.y=max(lgW.y,trodHow.x*.85*gives*step(lgW.x,0.));
 // --- snow: how high it lies over what it has fallen on. It fills the hollows first; later wheels and feet have worn it thin; none lies on water. Where it lies thick nothing below it is painted at all
 float lay=-9.,deep=smoothstep(.12,.45,lkSnow.x),roof=1.,hang=0.,here=0.,sole=0.,tone=1.,few=1.;
 if(lkSnow.x>0.){roof=lkSnowSky(lgP);hang=smoothstep(.10,.21,steep);float ledge=.5;
  // on a steep side it lies in long slanting tongues and on ledges, and the bare rock comes out in few wide pieces along the layers: one slow noise drawn out sideways, seen from the two upright sides of the world
  if(hang>.0){vec2 k=lgN.xz*lgN.xz;ledge=mix(textureGrad(lgNoise,lgP.xy*vec2(.034,.21),dFdx(lgP.xy)*vec2(.034,.21),dFdy(lgP.xy)*vec2(.034,.21)).x,textureGrad(lgNoise,lgP.zy*vec2(.034,.21)+.4,dFdx(lgP.zy)*vec2(.034,.21),dFdy(lgP.zy)*vec2(.034,.21)).x,k.x/(k.x+k.y+.00001));}
  lay=lgSnowHigh(lgDrift(nA,nB,nC)*(1.-.6*hang),roof,foot,steep+((nC.x-.5)*.22+(nB.y-.5)*.16)*(1.-hang)+(ledge-.5)*.72*hang*lgOn.x)-min(rut,1.)*mix(-.22,.70,deep)-deep*bare*(1.-cart)*(.08+.62*smoothstep(1.15,.20,l+(nB.x-.5)*1.3+(nC.x-.5)*.35))-1.5*lgW.z*smoothstep(.25,.70,bare)*(1.-.5*lkSnow.z)-3.*smoothstep(-.07,.0,lgW.x);lgW.y=max(lgW.y,.42*deep*bare*smoothstep(1.3,.9,lkSnow.x));
  // (L4) for a step counts what lies HERE, not how much has fallen: in a dusting, or on a road worn thin in the deepest winter, a sole goes down to the ground, which shows dark and wet, and what lay there stands round it as a rim; where feet have worn the way bare, the shoe leaves the snow it carries at the edge of the print
  here=lkSnow.y*clamp(lay*1.4+.42,0.,1.15);sole=lkTraceBare(here)*smoothstep(.05,.40,trod.x);few=1.-smoothstep(.003,.012,here);lay=mix(max(lay+trod.y*.30,min(.16,trod.y*2.6*gives-.80)-.62*smoothstep(.58,.42,nC.y*.6+nC.x*.4)-2.*max(0.,.6-deep)),min(lay,-.075-.33*few+.30*(.62-trod.x)-.24*(nC.w-.5)+(.74-.34*few)*lkTraceGrain),sole);float k0=max(lgW.y,lgW.z);lgW.y=max(lgW.y,.50*sole);tone=mix(1.,(.88-.30*few+.40*lkTraceGrain)*(1.-.44*k0)/(1.-.44*max(lgW.y,lgW.z)),sole);}
 bool open_=lay<.46;
 // --- the painted grounds, only those that lie here
 vec2 dx=dFdx(xz)*.82,dy=dFdy(xz)*.82;vec4 tf=vec4(.47,.42,.5,.5),er=vec4(.54,.25,.5,.5);float detail=1.-smoothstep(46.,80.,lgD);
 if(open_&&bare<.985)tf=mix(tf,lgTap(0.,xz/2.4,dx/2.4,dy/2.4,nA.x),lgOn.x);if(open_&&bare>.015)er=mix(er,lgTap(1.,xz/2.4+.37,dx/2.4,dy/2.4,nA.y),lgOn.x);
 // stones: as many as the place wants (washed out where it slopes, pushed to the border, few in the wheel's way)
 float want=.30+smoothstep(.03,.16,steep)*.55+smoothstep(-1.3,-.1,edge)*.26-rut*.35+(nB.y-.5)*.5,rank=er.y,stone=smoothstep(-.015,.015,rank-mix(1.,.52,clamp(want,0.,1.)))*step(.5,rank);
 // the strokes of the turf are seen under one's feet, not from afar, where they would run together into stripes: there the tufts themselves are the pattern
 float still=smoothstep(7.,26.,lgD);tf=mix(tf,vec4(.47,.42,.5,.5),still);
 float hidden=step(.5,rank)*(1.-stone);er=mix(er,vec4(.54+(nC.x-.5)*.3,.25,.5,.5),hidden);
 float lush=lgLush(nA.x,nB.y,nC.x),w=lgEarth(bare,(er.x-.54)*.30-(tf.x-.47)*.50);
 vec2 mass=lgMass(tf.x,nA.x,nB.x,nB.y,worn,crown,damp);
 vec3 turf=lgRow5(${ROWS.turf[0]},mass.x+LG_WARM)*mass.y,soil=mix(lgRow4(${ROWS.soil[0]},er.y*2.05+(nA.y-.5)*.55+(nB.x-.5)*.35-rut*.40-hoof.z*.18),lgRow3(${ROWS.stone[0]},fract(rank*37.)),stone)*mix(.76+.46*er.x,.62+.62*er.x,stone);
 soil*=1.-.11*min(rut,1.)*(1.-stone)-.10*hoof.z+.05*berm-trod.x*(1.-sole)*mix(.15,.32,trodHow.y)*(1.-stone*.8)+trod.y*mix(.26,.10,trodHow.y)*(1.-stone);turf*=mix(1.,lgUnder(lgD,bare,lush),lgOn.w*(1.-sole*(1.-few)))*(1.-.22*trodHow.z*(1.-gives)*(1.-sole));
 vec3 alb=mix(turf,soil,w);vec2 s=(mix(tf.zw,er.zw,w)*2.-1.)*mix(.35,1.,near)*mix(1.,mix(.62,1.25,stone),w);
 s+=(nB.zw*2.-1.)*mix(.15*(1.-.8*still),.10,w)+(nC.zw*2.-1.)*.13*near*w;s+=(lean+hoof.xy)*(1.-stone*.6)*mix(.35,1.,w)+trod.zw*mix(1.40,1.55,trodHow.y)*(1.-stone*.75)*gives;
 float smoothness=.10*stone;
 // --- under the crowns: leaves on dark mould, in drifts
 float fall=lgSite.z*smoothstep(.25,1.,crown)+(nB.x-.5)*.75+(nC.y-.5)*.22+.30*(1.-smoothstep(.1,1.1,foot))*crown-.22-.40*smoothstep(.5,-.6,edge);
 if(open_&&fall>.12){vec4 lf=lgTap(2.,xz/2.,dx/2.,dy/2.,nA.y);lf.x=mix(.34,lf.x,.45+.55*near);float g=smoothstep(.40,.62,fall+(lf.x-.32)*.55)*lgOn.x;alb=mix(alb,lgRow5(${ROWS.leaf[0]},lf.y+(nA.x-.5)*.25)*(.66+.94*lf.x),g);s=mix(s,(lf.zw*2.-1.)*1.05*mix(.5,1.,near),g);w=max(w,g*.7);}
 // --- the bed and the wet bank: pebbles in mud. Under water they seem to rise and to sway
 float shore=lgW.x>-1.?smoothstep(.62,.0,-lgW.x+(nB.y-.5)*.34):(damp-.62)*.9+(nB.y-.5)*.3;
 if(open_&&shore>.12){vec2 b=lgW.x>0.?waterBend(lgP,lgV,lgW):vec2(0.);vec4 pb=lgTap(3.,(xz+b)/1.6,dx/1.6,dy/1.6,nA.x);pb.x=mix(.46,pb.x,.30+.70*near);
  // sand here, pebbles there: the water has sorted them
  float sorted=smoothstep(.36,.62,nC.x*.55+nB.y*.45),g=smoothstep(.30,.62,shore+(pb.x-.42)*.5),peb=smoothstep(.42,.56,pb.x)*mix(.25,1.,sorted);
  alb=mix(alb,mix(lgRow4(${ROWS.soil[0]},.34+(nB.x-.5)*.5)*vec3(.90,.92,.92),lgRow3(${ROWS.stone[0]},pb.y*.8)*vec3(.88,.90,.88),peb)*mix(.93,.66+.62*pb.x,.35+.65*sorted),g);s=mix(s,(pb.zw*2.-1.)*mix(.3,1.05,sorted)*mix(.4,1.,near),g);w=max(w,g);smoothness=max(smoothness,g*.30);}
 // --- where no grass can hold: the layered rock, on its two upright sides
 float cliff=smoothstep(.27,.43,steep+(nB.y-.5)*.12+(nC.x-.5)*.08+.16*hang);
 if(cliff>.003){
  vec2 side=lgN.xz*lgN.xz;side*=side;side/=side.x+side.y+1e-6;vec4 rk=vec4(0.);vec3 rs=vec3(0.);
  if(side.y>.03){vec4 r=textureGrad(lgLayers,vec3(lgP.xy/3.,4.),dFdx(lgP.xy)/3.,dFdy(lgP.xy)/3.);rk+=r*side.y;vec2 n=r.zw*2.-1.;rs+=vec3(n,0.)*side.y;}
  if(side.x>.03){vec4 r=textureGrad(lgLayers,vec3(lgP.zy/3.+.41,4.),dFdx(lgP.zy)/3.,dFdy(lgP.zy)/3.);rk+=r*side.x;vec2 n=r.zw*2.-1.;rs+=vec3(0.,n.yx)*side.x;}
  float g=smoothstep(.30,.62,cliff+(rk.x-.55)*.5),moss=smoothstep(.60,.78,lgN.y+(rk.x-.5)*.25+(nB.y-.5)*.3)*(1.-smoothstep(.0,.3,rs.y));
  vec3 rock=mix(lgRow4(${ROWS.rock[0]},rk.y+(nA.y-.5)*.3),lgRow5(0,.30)*.92,moss*.75)*(.46+.90*rk.x);alb=mix(alb,rock,g);
  lgN=normalize(lgN+rs*lgOn.y*g*1.1);s*=1.-g;w=max(w,g);
 }
 // --- light in bands that follow the relief: the sun past everything that stands there (live: the game's own shadow map near by), the sky from above
 float live=1.;if(lgSun.w>.5&&numLights>0.)live=clamp(1.-numLights*(1.-aggShadow),0.,1.);
 float sun_=lkSunOnGround(lgP,live);s=lgBack(s)*lgOn.y;vec3 N=normalize(vec3(lgN.x+s.x,lgN.y,lgN.z+s.y));float band=lgBands(dot(N,lkToward.xyz)-lkToward.y+.785,.030+lgD*.0014)*sun_*(1.-.52*lkTraceShade*sole);
 // --- shade where things meet the ground, under crowns, in the ruts: all of it together takes no more than half of the sky, and at a foot it fades out over half a metre (in the rain a bush stood in a black hole)
 float shut=lgOn.w*(1.-max(.47,(1.-.42*(1.-smoothstep(.0,.48,foot)))*(1.-.20*exp(-foot*2.1))*(1.-.15*crown)*(1.-.10*min(rut,1.))));shut+=(1.-shut)*.16*lkTraceShade*sole;
 // --- wet: darker, fuller; the smooth and wet give one crisp glint
 float wet=max(lgW.y,smoothstep(.55,.95,damp+(nB.y-.5)*.3)*.35);float grass=1.-w;vec3 stuff=lkLinear(alb)*tone*mix(1.,.86,smoothstep(.55,.95,damp)*(1.-lgW.y))*mix(1.,LG_TONE,grass)*lgRain(grass);waterAlbedo(stuff,lgP,lgW);stuff=lgNight(stuff);
 vec3 c=stuff*(lkSun.rgb*band*(1.-shut*.62)+lkSky(N)*(1.-shut));
 vec3 H=normalize(lgV+lkToward.xyz);float shine=(smoothness+wet*w*.8)*lgOn.z,spec=smoothstep(.0,.012,dot(N,H)-mix(1.02,.958,min(shine,1.)))*sun_;
 c+=lkSun.rgb*.42*spec*min(1.,shine*1.6);if(grass>.01)c+=stuff*lkSun.rgb*lgThrough(lgV,${f(MEADOW.through)})*(sun_*grass);
 // (the sheen of rain lies on bare earth and stone; on grass it is broken up by the blades, which do not have it either)
 {vec3 dull=c;waterLight(c,lgP,N,lgV,lgW,sun_);c=mix(c,dull,grass);}
 // --- the snow over it. Its border is round and has a little shade of its own, the bare ground beside it lies in it; what it is lit by is asked a hand's breadth further on: there it is higher or lower than here
 float on=lay+mix((.47-tf.x)*.62,(.54-er.x)*mix(.34,.60,cart)-.26*stone,w)*mix(1.5,1.,deep)*(1.-.6*still)*(1.-.88*hang);
 if(on>-.32){
  float soft_=mix(.22,.055,deep)+.08*still+.10*hang,x=smoothstep(-soft_,soft_,on)*mix(.86,1.,deep)*(1.-.30*smoothstep(1.05,.40,lkSnow.x)*(1.-bare)*smoothstep(30.,104.,lgD)),rim=(1.-clamp(on*2.3,0.,1.))*deep;vec2 T=normalize(lkToward.xz+.0001);
  c*=1.-.24*deep*smoothstep(-.32,-.02,on);
  if(x>.004){
   // (swells a stride long, without their small lumps: those would look like dirt. Only at a border the lumps count too)
   vec2 q=lgOf(lgP.xz+T*.17),o_=lgOf(lgP.xz-T*.17),gx=max(abs(dx*.0855),vec2(.014,0.)),gy=max(abs(dy*.0855),vec2(0.,.014));float calm=lgOn.x*(1.-.70*smoothstep(12.,60.,lgD)),rise=(textureGrad(lgNoise,lgMid(o_),gx,gy).x-textureGrad(lgNoise,lgMid(q),gx,gy).x)*.72*calm;
   if(rim>.01)rise+=(nC.x-textureGrad(lgNoise,lgFine(lgOf(lgP.xz+T*.07)),dx*.343,dy*.343).x)*rim*calm*near;
   // a step is a hole one looks into (L4): how deep the place one really sees lies, whether the sun gets down there, how much of the sky; a little wall thrown up beside it
   vec2 down;vec4 pit=lkTraceDeep(lgP.xz,lgV,here,down);float in_=step(.0005,pit.x);vec3 n_=normalize(vec3(lgN.x+down.x*lgOn.y,lgN.y,lgN.z+down.y*lgOn.y));
   float dirt=max(cart,bare*.8)*smoothstep(.42,-.05,on)*smoothstep(.35,.62,er.x*.5+nC.y*.5)*deep,lit=dot(n_,lkToward.xyz)-lkToward.y+(rise*(1.5+4.*rim)*(1.-in_)+dot(lgBack(lean*.55+hoof.xy*.30),T))*lgOn.y*length(lkToward.xz)+.10*pit.w;
   vec3 white=lkSnowLight(n_,lit,rim*(1.-in_),sun_*pit.y,mix(.62,1.,roof)*(1.-shut*.40)*pit.z)*mix(vec3(1.),vec3(.64,.82,1.),min(1.,pit.x*14.)*(1.-.40*pit.y))*mix(vec3(1.),vec3(.70,.60,.50),dirt*.75)*mix(vec3(1.),vec3(.70,.69,.67)*(1.-.30*lkTraceShade),min(1.,sole*2.5));
   // light goes into it and comes out again: its thin border glows against the sun. And within three steps of the eye single flakes flash, others with every step
   float back=max(0.,-dot(lgV,lkToward.xyz));white+=LK_SNOW*lkSun.rgb*(rim*back*back*.40*sun_*lgSite.w);
   if(lgD<3.8&&lgOn.z>0.){vec2 g=xz*180.,id=floor(g),h=lgHash(id),r=fract(g)-.5;float flash=fract(h.x*17.3+dot(lgV.xz,vec2(h.y*31.,h.x*27.)));white+=lkSun.rgb*(1.5*sun_*lgOn.z*step(.93,h.y)*smoothstep(.90,.98,flash)*(1.-smoothstep(.12,.46,length(r)))*(1.-smoothstep(2.4,3.8,lgD)));}
   c=mix(c,white,x);stuff=mix(stuff,LK_SNOW*.45,x);
  }
 }
 if(lgWorm.w>.001)c+=lgWormLight(stuff,length(lgP-lgWorm.xyz),lgWorm.w);
 lgShown=lkShow(lkAir(c,lgP));
}`;
