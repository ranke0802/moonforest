// The ground's program worked out lean (speed, 2026-12-30; the author: "품질 유지하면서 100배 빠르게"). The same sums as in ground-glsl.js, so the same picture, but nothing is worked out twice and nothing for nought:
//   - what is the same all over the land lies ready in a small table (ground-cache.js: lgRows): the rows of colours as linear light, the section through a wheel track
//   - what changes slowly over metres is worked out at the corners of the net: the clouds' shadow, the air before the place, the light of the sky, how far off it is, the light through the blades, and where each picture is read
//   - road, leaves, bank, rock, snow, rain, prints: each only where it lies; of two copies of a paint the second only where they meet (lgTwo); no turf or earth where pebbles cover it
//   - colours are counted in half floats (mediump): twice as many of them in the time of one, on a phone
// Counted on the real plains, both programs side by side: 1,380 -> 511 sums a dot on the road, 1,340 -> 360 in the meadow, 1,886 -> 812 in snow; in groups of 128 dots, as a chip works, 1,427 -> 610, 1,365 -> 396, 1,961 -> 972. Readings of pictures (in the
// phone's 810 x 1463): 24 -> 19, 18 -> 14, at the stream 24 -> 16. COUNTED. What it is worth on a chip is much less: the author's RTX 4060
// (19:42, the ground alone, 3200 x 1800) takes 2.08 ms for 2.48 on the road, 2.01 for 2.16 straight down, 1.66 for 2.06 far off, a fifth to a fourteenth less. So the sums were not what cost there; what does is not known yet. No phone has measured it.
// The pictures: fourteen situations (road, feet, flat look, meadow, slope, stream, rain, snow, a dusting, evening, night, prints, a tree gone) are .1 to .5 of 255 apart on the average, 99 dots of 100 no more than 6. Where a chip takes the size of a reading from
// neighbouring dots the full program has thin lines at the seams of its two copies (lgTap); this one has none, and there the two are up to 1.4 apart. ?ground-cache=0 has the full program.
// Why no kept picture of the ground: the paint has 213 dots a metre, a dot of the phone at her feet covers three millimetres and thirty on a hill sixty metres off. A map round her that is sharp enough for that has 300 MB; one of 16 MB was built and measured:
// good near by, but it blurred every hill (1.2 to 1.7 of 255 on the average, single dots 146). That is the reason, not its speed: how much its fewer reads would have saved on a chip was never timed.
// There are four of it, by two words among its defines: MOONFOREST_LOOK_SNOW (what lies) and MOONFOREST_LOOK_PRINTS (what feet have pressed in). On Windows the browser's own compiler takes 7.7 s over the one with both, .67 over the one without prints, .52 without
// either (the author's PC, 2026-12-30, 20:04). So the land begins with the smallest that shows what is there, and the next is built unseen beside it (ground-cover.js know()).
// Whoever changes something in GROUND_BODY (ground-glsl.js) has to change it here as well, and then write down FULL anew (tests/v04-look-ground-lean.test.js says so and gives the new number).
import {ROWS} from './ground-colours.js';
import {GONE,MEADOW} from './ground-glsl.js';
import {fastOn} from '../../fast-switch.js';
const WN_FAST=fastOn('winternight');
const f=n=>Number.isInteger(n)?n+'.':String(n);
/** the number of the full program's text this one goes with (tests/v04-look-ground-lean.test.js) */
export const FULL='5c1cb069208b';
/** What stands for the footprints (trace-glsl.js) in a program without them: nobody has trodden anywhere. */
export const NO_PRINTS=`
vec3 lkTraceMore=vec3(0.);
const float lkTraceShade=0.;
const float lkTraceGrain=0.;
const highp uint trIds=0u;
vec4 lkTraceOf(vec2 xz){return vec4(0.);}
float lkTraceBare(float here){return 0.;}
vec4 lkTraceDeep(vec2 xz,vec3 v,float D,out vec2 lean){lean=vec2(0.);return vec4(0.,1.,1.,0.);}
`;
/** the table: so many dots wide; its rows. LONG: metres across the way that the row of the wheel track covers */
export const TABLE=Object.freeze({wide:128,high:8,turf:0,soil:1,stone:2,leaf:3,rock:4,wheel:5,LONG:2.6});
const row=n=>f((n+.5)/TABLE.high),at=x=>`(${x})*${f((TABLE.wide-1)/TABLE.wide)}+${f(.5/TABLE.wide)}`;

export const LEAN_DEFINITIONS=`
uniform mediump sampler2D lgRows;
varying highp vec4 vLgAt;      // xy: metres of the map of roads, zw: the same as a place in its pictures
varying highp vec4 vLgOut;     // where the noise is read: fields, patches
varying highp vec4 vLgIn;      // xy: hands, zw: the baked shade
varying mediump vec4 vLgFar;   // x: near 0..1, y: how still the strokes are, z: metres to the eye, w: light that shines through the blades
varying mediump vec4 vLgAir;   // the air between the eye and the place
varying mediump vec4 vLgSky;   // rgb: light of the sky on it, w: the clouds' shadow
${WN_FAST?`varying mediump vec4 vLgSnow;  // x: lkSnowMuch(), yz: normalize(lkToward.xz), w: length(lkToward.xz)
mediump vec3 lgSnowLightOf(mediump vec3 sky,mediump float lit,mediump float rim,mediump float sun,mediump float open){
 mediump float s=(.20+.28*smoothstep(-.46,-.24,lit)+.38*smoothstep(-.25,-.03,lit)+.14*smoothstep(.04,.22,lit))*sun;
 return LK_SNOW*(mix(vec3(dot(lkSun.rgb,vec3(.3333))),lkSun.rgb,.80)*s+mix(vec3(dot(sky,vec3(.3333))),sky,.80)*open)*(1.-.20*rim);
}`:''}
mediump vec3 lgRowOf(highp float x,highp float y){return textureLod(lgRows,vec2(${at('x')},y),0.).rgb;}
mediump float lgStep3(mediump float x){x=clamp(x,0.,1.);return x*x*(3.-2.*x);}
// lgBands with half floats. w: 1/(2*soft)
mediump float lgBandsOf(mediump float lit,mediump float w){mediump vec3 t=clamp((lit-vec3(.36,.615,.905))*w+.5,0.,1.);return dot(t*t*(3.-2.*t),vec3(.36,.48,.26))+.16;}
mediump vec3 lgShowOf(mediump vec3 c){mediump float k=lkOut.y,e=lkOut.x;c=min(pow(max(c,vec3(0.))*e,vec3(.4545455)),vec3(1.));return mix(c,c*c*(3.-2.*c),k);}
mediump float lgPower(mediump float x){return pow(max(x,0.),2.2);}
// Two copies of a layer pushed apart (lgTap), and both read only where they really meet: over a stride or two near by, from twelve metres on over less and less, past twenty-four over a hand's breadth (seam: 1 .. .1).
// A cut between two pieces of the same paint is not seen there, and nearly every dot reads one instead of two.
// The even copies are one reading, the odd ones the other: so each goes on to its next copy just where it does not count, and neighbouring dots never read far apart (some chips take the size of a reading from the neighbours: there would be a line).
mediump vec4 lgTwo(highp float layer,highp vec2 uv,highp vec2 dx,highp vec2 dy,highp float slow,mediump float seam){
 highp float k=slow*9.,i=floor(k),two=floor(k*.5)*2.;mediump float q=k-i-.5;bool odd=i>two;highp vec2 a=uv+vec2(.371,.713)*(odd?two+2.:two),b=uv+vec2(.371,.713)*(two+1.);if(odd)q=-q;
 mediump vec4 A=vec4(0.),B=vec4(0.);mediump float most=.31*seam;if(q<most)A=textureGrad(lgLayers,vec3(a,layer),dx,dy);if(q>-most)B=textureGrad(lgLayers,vec3(b,layer),dx,dy);
 return q<=-most?A:q>=most?B:mix(A,B,lgStep3(((B.x-A.x)*.35+q/seam)*2.272727+.5));
}
`;
export const LEAN_VERTEX_DEFINITIONS=`
uniform highp vec4 lgSite;uniform highp vec4 lgFrom;
varying highp vec4 vLgAt;varying highp vec4 vLgOut;varying highp vec4 vLgIn;varying mediump vec4 vLgFar;varying mediump vec4 vLgAir;varying mediump vec4 vLgSky;${WN_FAST?'varying mediump vec4 vLgSnow;':''}
`;
export const LEAN_VERTEX=`{
 highp vec3 lgP=worldPos.xyz,lgV=lkEye.xyz-lgP;highp float lgD=length(lgV),lgB=max(0.,-dot(lgV/lgD,lkToward.xyz)*.72+.28);
 vLgAt=vec4(lgP.xz,(lgP.xz-lgFrom.xy+lgSite.x)*lgSite.y);highp vec2 lgQ=lgP.xz;vLgOut=vec4(lgQ*.0187+vec2(.31,.12),vec2(.8*lgQ.x+.6*lgQ.y,.8*lgQ.y-.6*lgQ.x)*.0855);vLgIn=vec4(vec2(.6*lgQ.x-.8*lgQ.y,.6*lgQ.y+.8*lgQ.x)*.343+.5,(lgQ-lkShadeAt.xy)*lkShadeAt.z);
 vLgFar=vec4(1.-smoothstep(14.,40.,lgD),smoothstep(7.,26.,lgD),lgD,lgB*lgB*lgB);
 vLgAir=lkAirOf(lgP);vLgSky=vec4(lkSky(normalize(vNormalW)),lkClouds(lgP.xz));${WN_FAST?'highp float lgTlen=length(lkToward.xz);vLgSnow=vec4(lkSnow.x>0.?1.62*pow(max(lkSnow.x,.0001),.62):0.,normalize(lkToward.xz+.0001),lgTlen);':''}
}`;
export const LEAN_BODY=`
vec3 lgShown;
{
 precision mediump float;
 highp vec3 lgP=vPositionW;highp vec2 xz=vLgAt.xy;vec3 lgN=normalW,lgL=lkToward.xyz,sunny=lkSun.rgb;float near=vLgFar.x,still=vLgFar.y,lgD=vLgFar.z,steep=1.-lgN.y,strokes=lgOn.x,relief=lgOn.y,feet=lgOn.w;
 vec4 way=texture(lgWay,vLgAt.zw),plc=texture(lgPlace,vLgAt.zw),nA=texture(lgNoise,vLgOut.xy),nB=texture(lgNoise,vLgOut.zw);${WN_FAST?'vec4 nC=near>.001&&strokes>.001?(texture(lgNoise,vLgIn.xy)-.5)*(near*strokes):vec4(0.);':'vec4 nC=texture(lgNoise,vLgIn.xy);'}
 if(abs(vLgAt.z-.5)>.5||abs(vLgAt.w-.5)>.5){way=vec4(1.,.5,1.,0.);plc=vec4(1.,0.,0.,.9);}if(strokes<1.){nA=mix(LG_FLAT,nA,strokes);nB=mix(LG_FLAT,nB,strokes);}
 ${WN_FAST?'':'nC=(nC-.5)*(near*strokes);'}   // the finest noise, 0 in the middle
 float edge=way.z*6.4-2.4,cart=way.w,crown=plc.y,damp=plc.z,foot=plc.x*plc.x*${f(3.2)};
 if(lgGone[0].w>0.)for(int i=0;i<${GONE};i++){highp vec4 t=lgGone[i];if(t.w<=0.)break;float k=t.w*(1.-smoothstep(t.z*.6,t.z,distance(lgP.xz,t.xy)));foot=mix(foot,max(foot,1.6),k);crown*=1.-.75*k;}
 // --- how bare it is: a road with a frayed border, floors and banks, seldom a spot in the meadow
 float border=edge+nB.x*1.5+nC.y*.62-.75,worn=lgStep3(1.0384615-border*.3846154),bare=0.,rut=0.,berm=0.,shut=0.,spot=nB.x*.72+nA.y*.52;vec2 lean=vec2(0.);vec3 hoof=vec3(0.);
 if(foot<2.6||crown>.004)shut=1.-max(.47,(.58+.42*lgStep3(foot*2.083333))*(1.-.20*exp(-foot*2.1))*(1.-.15*crown));
 if(border<.40){
  vec2 across=lgAcross(way.xy);float l=length(across);bare=lgStep3((.40-border)*1.219512);
  if(cart>.004){
   float q=l+(nA.y-.5)*.30+(nB.x-.5)*.16,one=.35+.95*nA.y,two=lgStep3((nA.x-.40)*3.333333);vec4 wheel=textureLod(lgRows,vec2(${at(`q*${f(1/2.6)}`)},${row(5)}),0.);   // both tracks, the rims between them, the grass on the hump
   rut=cart*(wheel.x*one+wheel.y*two)*mix(.45,1.,near);berm=cart*wheel.z*nA.y;lean=across*(cart*(wheel.x*one*(3.35-4.40771*q)+wheel.y*two*(2.708333-2.083333*q))*mix(.35,1.,near)/max(l,.06));
   bare-=cart*wheel.w*lgStep3((nA.x+(nB.y-.5)*.22-.40)*4.545455);shut=1.-max(.47,(1.-shut)*(1.-.10*min(rut,1.)));
  }
  if(lgD<17.&&bare>.35&&l<2.1){float much=(1.-smoothstep(7.,17.,lgD))*smoothstep(.35,.9,bare)*smoothstep(2.1,1.5,l)*(.25+.75*cart);if(much>.01)hoof=lgHoof(xz,vec2(-across.y,across.x)/max(l,.06))*much;}
 }
 if(spot>.94)bare=max(bare,lgStep3((spot-.94)*4.545455)*.13*(1.-damp));if(plc.w<.55)bare=max(bare,lgStep3((.55-plc.w)*2.702703)*(1.-crown*.6));bare=clamp(bare,0.,1.);
 // --- what feet have pressed in; the stream, its bank, the rain
 vec4 trod=lkTraceOf(lgP.xz);vec3 trodHow=lkTraceMore;float gives=smoothstep(.12,.55,bare);highp vec4 lgW=vec4(-9.,0.,0.,0.);vec3 lgV=vec3(0.,1.,0.);
 bool water=wgWet.x+wgWet.y>.004||wgSpot.w>0.||(lgP.x>wgBox.x&&lgP.x<wgBox.y&&lgP.z>wgBox.z&&lgP.z<wgBox.w);
 if(water)lgW=waterSite(lgP,clamp(rut*.85+hoof.z*.3+trod.x*gives*(.25+.75*trodHow.y)*(1.-min(1.,lkSnow.x*12.)),0.,1.));if(trodHow.x>0.)lgW.y=max(lgW.y,trodHow.x*.85*gives*step(lgW.x,0.));
 if(${WN_FAST?'water':'water||lkSnow.x>0.'})lgV=normalize(lkEye.xyz-lgP);
 vec3 shade=vec3(1.);if(lkShadeAt.w>0.&&max(abs(vLgIn.z-.5),abs(vLgIn.w-.5))<.5)shade=texture2D(lkShade,vLgIn.zw).rgb;
 // --- snow: how high it lies over what it has fallen on (as in ground-glsl.js)
 float lay=-9.,deep=0.,hang=0.,sole=0.,tone=1.,few=1.;highp float here=0.;
#ifdef MOONFOREST_LOOK_SNOW
 if(lkSnow.x>0.){
  deep=smoothstep(.12,.45,lkSnow.x);hang=lgStep3((steep-.10)*9.090909);float ledge=0.;
  if(hang>.0){vec2 k=lgN.xz*lgN.xz;ledge=(mix(textureGrad(lgNoise,lgP.xy*vec2(.034,.21),dFdx(lgP.xy)*vec2(.034,.21),dFdy(lgP.xy)*vec2(.034,.21)).x,textureGrad(lgNoise,lgP.zy*vec2(.034,.21)+.4,dFdx(lgP.zy)*vec2(.034,.21),dFdy(lgP.zy)*vec2(.034,.21)).x,k.x/(k.x+k.y+.0001))-.5)*.72*hang*strokes;}
  float drift=((nA.x-.5)*.34+(nB.x-.5)*.66+nC.x*.50)*(1.-.6*hang),slope=steep+(nC.x*.22+(nB.y-.5)*.16)*(1.-hang)+ledge;
  lay=${WN_FAST?'vLgSnow.x':'lkSnowMuch()'}-.5+drift*(.50+.50*deep)-(1.-shade.b)*1.05-(1.-smoothstep(.04,.36,foot))*.34-smoothstep(.20,.46,slope)*1.7-min(rut,1.)*mix(-.22,.70,deep);
  if(bare>0.)lay-=deep*bare*(1.-cart)*(.08+.62*smoothstep(1.15,.20,length(lgAcross(way.xy))+(nB.x-.5)*1.3+nC.x*.35));if(water)lay-=1.5*lgW.z*smoothstep(.25,.70,bare)*(1.-.5*lkSnow.z)+3.*smoothstep(-.07,.0,lgW.x);
  lgW.y=max(lgW.y,.42*deep*bare*smoothstep(1.3,.9,lkSnow.x));here=lkSnow.y*clamp(lay*1.4+.42,0.,1.15);
  if(trod.x+trod.y>0.){
   sole=lkTraceBare(here)*smoothstep(.05,.40,trod.x);few=1.-smoothstep(.003,.012,here);lay=mix(max(lay+trod.y*.30,min(.16,trod.y*2.6*gives-.80)-.62*smoothstep(.08,-.08,nC.y*.6+nC.x*.4)-2.*max(0.,.6-deep)),min(lay,-.075-.33*few+.30*(.62-trod.x)-.24*nC.w+(.74-.34*few)*lkTraceGrain),sole);
   float was=max(lgW.y,lgW.z);lgW.y=max(lgW.y,.50*sole);tone=mix(1.,(.88-.30*few+.40*lkTraceGrain)*(1.-.44*was)/(1.-.44*max(lgW.y,lgW.z)),sole);
  }else few=1.-smoothstep(.003,.012,here);
 }
#endif
 float shore=0.;if(lgW.x>-1.||damp>.58)shore=lgW.x>-1.?smoothstep(.62,.0,-lgW.x+(nB.y-.5)*.34):(damp-.62)*.9+(nB.y-.5)*.3;
 bool open_=lay<.46,pebbly=shore>.83&&steep<.13,buried=!open_&&deep>=1.&&lgD<30.;   // buried: nothing of the ground is seen here
 // --- the painted grounds, only those that show here: turf ends at .62 of bareness, earth begins at .05
 highp vec2 dx=dFdx(xz)*.82,dy=dFdy(xz)*.82;float seam=1.-.9*lgStep3(lgD*.0833333-1.),stroke=0.,height=.54,rank=.25,tone_=.25,stone=0.,w=0.,smoothness=0.;vec2 tn=vec2(0.),en=vec2(0.),s=vec2(0.);vec3 stuff=vec3(0.);
 if(open_&&!pebbly&&bare<.62&&still<.98){vec4 tf=lgTwo(0.,xz*${f(1/2.4)},dx*${f(1/2.4)},dy*${f(1/2.4)},nA.x,seam);float k=strokes*(1.-still);stroke=(tf.x-.47)*k;tn=(tf.zw-.5)*(2.*k);}
 if(open_&&!pebbly&&bare>.05){
  vec4 er=lgTwo(1.,xz*${f(1/2.4)}+.37,dx*${f(1/2.4)},dy*${f(1/2.4)},nA.y,seam);if(strokes<1.)er=mix(vec4(.54,.25,.5,.5),er,strokes);rank=tone_=er.y;height=er.x;en=er.zw*2.-1.;
  if(rank>.5){float want=.30+smoothstep(.03,.16,steep)*.55+smoothstep(-1.3,-.1,edge)*.26-rut*.35+(nB.y-.5)*.5;stone=lgStep3((rank-mix(1.,.52,clamp(want,0.,1.)))*33.33333+.5);height=mix(.54+nC.x*.3,height,stone);tone_=mix(.25,rank,stone);en*=stone;}
  w=lgStep3((bare+((height-.54)*.30-stroke*.50)*lgStep3(bare*5.)*lgStep3((.8-bare)*2.)-.10)*4.166667);
 }
 bool grassy=w<1.,printed=trod.x+trod.y>0.;
 if(!buried){
  if(grassy){
   // the meadow in broad masses (lgMass), dark between its feet (lgUnder)
   float m=nA.x*1.05+nB.x*.85+nB.y*.06+worn*.08-damp*.30-crown*.20+stroke*.95-.48,high=lgStep3(m*25.-13.25),low=lgStep3(10.375-m*25.);
   float under=.90-.10*lgStep3(nC.x*1.923077+nB.y-nA.x*.923077+.346154);if(lgD>66.)under=mix(under,.94,smoothstep(66.,108.,lgD));if(bare>.45)under=mix(under,1.,lgStep3((bare-.45)*2.857143));
   float light_=(.985+.042*high-.062*low+stroke*.50)*(1.-(1.-under)*feet*(1.-sole*(1.-few)));if(trodHow.z>0.)light_*=1.-.22*trodHow.z*(1.-gives)*(1.-sole);
   stuff=lgRowOf(.085*high-.105*low+nA.x*.20+worn*.11+stroke*.26+${f(.33+MEADOW.warm)},${row(0)})*lgPower(light_);
  }
  if(w>0.){
   float pressed=0.;if(printed)pressed=trod.y*mix(.26,.10,trodHow.y)*(1.-stone)-trod.x*(1.-sole)*mix(.15,.32,trodHow.y)*(1.-stone*.8);
   vec3 soil=lgRowOf(tone_*2.05+nA.y*.55+nB.x*.35-.45-rut*.40-hoof.z*.18,${row(1)})*lgPower(.76+.46*height);if(stone>0.)soil=mix(soil,lgRowOf(fract(rank*37.),${row(2)})*lgPower(.62+.62*height),stone);
   soil*=lgPower(1.-.11*min(rut,1.)*(1.-stone)-.10*hoof.z+.05*berm+pressed);stuff=grassy?mix(stuff,soil,w):soil;
  }
 }
 // how the ground leans: strokes or grains, swells of a stride, ruts and prints
 ${WN_FAST?'if(!buried){':''}float grain=.35+.65*near;
 if(w>0.){s=mix(tn,en*mix(.62,1.25,stone),w)*grain+(nB.zw-.5)*(strokes*mix(.30-.24*still,.20,w))+nC.zw*(.26*w)+(lean+hoof.xy)*((1.-stone*.6)*mix(.35,1.,w));smoothness=.10*stone;}
 else s=tn*grain+(nB.zw-.5)*(strokes*(.30-.24*still))+lean*.35;
 if(printed)s+=trod.zw*(mix(1.40,1.55,trodHow.y)*(1.-stone*.75)*gives);
 // --- leaves under the crowns
 float fall=-1.;if(crown>.004||nB.x>.80)fall=nB.x*.75+nC.y*.22-.595-.40*lgStep3((.5-edge)*.9090909);if(crown>.004)fall+=lgSite.z*smoothstep(.25,1.,crown)+.30*(1.-smoothstep(.1,1.1,foot))*crown;
 if(open_&&!pebbly&&fall>.12){vec4 lf=lgTwo(2.,xz*.5,dx*.5,dy*.5,nA.y,seam);float h=mix(.34,lf.x,.45+.55*near),g=lgStep3((fall+(h-.32)*.55-.40)*4.545455)*strokes;stuff=mix(stuff,lgRowOf(lf.y+(nA.x-.5)*.25,${row(3)})*lgPower(.66+.94*h),g);s=mix(s,(lf.zw*2.-1.)*(1.05*mix(.5,1.,near)),g);w=max(w,g*.7);}
 // --- the bed and the wet bank: pebbles in mud
 if(open_&&shore>.12){{highp vec2 b=lgW.x>0.?waterBend(lgP,lgV,lgW):vec2(0.);vec4 pb=lgTwo(3.,(xz+b)*.625,dx*.625,dy*.625,nA.x,seam);float h=mix(.46,pb.x,.30+.70*near),sorted=smoothstep(.36,.62,nC.x*.55+.275+nB.y*.45),g=smoothstep(.30,.62,shore+(h-.42)*.5),peb=smoothstep(.42,.56,h)*mix(.25,1.,sorted);
   stuff=mix(stuff,mix(lgRowOf(.34+(nB.x-.5)*.5,${row(1)})*vec3(.793,.832,.832),lgRowOf(pb.y*.8,${row(2)})*vec3(.755,.793,.755),peb)*lgPower(mix(.93,.66+.62*h,.35+.65*sorted)),g);s=mix(s,(pb.zw*2.-1.)*(mix(.3,1.05,sorted)*mix(.4,1.,near)),g);w=max(w,g);smoothness=max(smoothness,g*.30);}
 }${WN_FAST?'}':''}
 // --- where no grass can hold: the layered rock, on its two upright sides
 if(steep>.13){float cliff=smoothstep(.27,.43,steep+(nB.y-.5)*.12+nC.x*.08+.16*hang);
  if(cliff>.003){
   vec2 side=lgN.xz*lgN.xz;side*=side;side/=side.x+side.y+1e-4;vec4 rk=vec4(0.);vec3 rs=vec3(0.);
   if(side.y>.03){vec4 r=textureGrad(lgLayers,vec3(lgP.xy/3.,4.),dFdx(lgP.xy)/3.,dFdy(lgP.xy)/3.);rk+=r*side.y;vec2 n=r.zw*2.-1.;rs+=vec3(n,0.)*side.y;}
   if(side.x>.03){vec4 r=textureGrad(lgLayers,vec3(lgP.zy/3.+.41,4.),dFdx(lgP.zy)/3.,dFdy(lgP.zy)/3.);rk+=r*side.x;vec2 n=r.zw*2.-1.;rs+=vec3(0.,n.yx)*side.x;}
   float g=smoothstep(.30,.62,cliff+(rk.x-.55)*.5),moss=smoothstep(.60,.78,lgN.y+(rk.x-.5)*.25+(nB.y-.5)*.3)*(1.-smoothstep(.0,.3,rs.y));
   stuff=mix(stuff,mix(lgRowOf(rk.y+(nA.y-.5)*.3,${row(4)}),lgRowOf(.30,${row(0)})*${f(+(Math.pow(.92,2.2)/MEADOW.tone).toFixed(5))},moss*.75)*lgPower(.46+.90*rk.x),g);
   lgN=normalize(lgN+rs*relief*g*1.1);s*=1.-g;w=max(w,g);
  }
 }
 // --- light in bands that follow the relief: the sun past everything that stands there, the sky from above
 float live=1.;if(lgSun.w>.5&&numLights>0.)live=clamp(1.-numLights*(1.-aggShadow),0.,1.);
 float sun_=live;if(shade.r<1.){float far_=smoothstep(lkNear.z,lkNear.w,distance(lgP.xz,lkNear.xy));if(lkShadeAt.w>1.)far_=max(far_,smoothstep(lkShadeAt.w-1.5,lkShadeAt.w+1.5,lgP.z));sun_=min(live,mix(1.,shade.r,far_));}if(shade.g<.995)sun_=min(sun_,lkThrough(lgP,shade.g));sun_*=vLgSky.w;
 float shut_=feet*shut,trace_=lkTraceShade*sole;vec3 c=vec3(0.);shut_+=(1.-shut_)*.16*trace_;
 if(!buried){
  s*=relief;vec3 N=vec3(lgN.x+s.x,lgN.y,lgN.z+s.y);N*=inversesqrt(dot(N,N));float grass=1.-w,wet=lgW.y,width_=.5/(.030+lgD*.0014);
  float band=lgBandsOf(dot(N,lgL)-lgL.y+.785,width_)*sun_;if(trace_>0.)band*=1.-.52*trace_;
  if(damp>.40){wet=max(wet,smoothstep(.55,.95,damp+(nB.y-.5)*.3)*.35);stuff*=mix(1.,.86,smoothstep(.55,.95,damp)*(1.-lgW.y));}
  stuff*=tone;if(lkOut.w>0.)stuff*=lgRain(grass);if(max(lgW.y,lgW.z)>0.){highp vec3 a=stuff;waterAlbedo(a,lgP,lgW);stuff=a;}if(lkSkyA.w>0.)stuff=lgNight(stuff);
  vec3 through=lkSun.rgb*vec3(1.10,1.20,.34)*(lgSite.w*1.1*${f(MEADOW.through)});
  c=stuff*(sunny*(band*(1.-shut_*.62))+through*(vLgFar.w*sun_*grass)+lkSky(N)*(1.-shut_));
  float shine=(smoothness+wet*w*.8)*lgOn.z;if(shine>.3){vec3 H=normalize(normalize(lkEye.xyz-lgP)+lgL);c+=sunny*(.42*smoothstep(.0,.012,dot(N,H)-mix(1.02,.958,min(shine,1.)))*sun_*min(1.,shine*1.6));}
  if(max(lgW.x,max(lgW.y,lgW.z))>.004&&grass<1.){highp vec3 a=c;waterLight(a,lgP,N,normalize(lkEye.xyz-lgP),lgW,sun_);c=mix(a,c,grass);}
 }
 // --- the snow over it (as in ground-glsl.js)
#ifdef MOONFOREST_LOOK_SNOW
 if(lkSnow.x>0.){
  float on=lay+mix(-stroke*.62,(.54-height)*mix(.34,.60,cart)-.26*stone,w)*(mix(1.5,1.,deep)*(1.-.6*still)*(1.-.88*hang));
  if(on>-.32){
   float soft_=mix(.22,.055,deep)+.08*still+.10*hang,x=smoothstep(-soft_,soft_,on)*mix(.86,1.,deep)*(1.-.30*smoothstep(1.05,.40,lkSnow.x)*(1.-bare)*smoothstep(30.,104.,lgD)),rim=(1.-clamp(on*2.3,0.,1.))*deep;highp vec2 T=${WN_FAST?'vLgSnow.yz':'normalize(lkToward.xz+.0001)'};
   c*=1.-.24*deep*smoothstep(-.32,-.02,on);
   if(x>.004){
    highp vec2 step_=vec2(.8*T.x+.6*T.y,.8*T.y-.6*T.x)*.014535;highp float size_=max(2.,.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-8))+4.738);float calm=strokes*(1.-.70*smoothstep(12.,60.,lgD)),rise=(textureLod(lgNoise,vLgOut.zw-step_,size_).x-textureLod(lgNoise,vLgOut.zw+step_,size_).x)*.72*calm;
    if(rim>.01&&near>0.)rise+=(nC.x-(textureGrad(lgNoise,lgFine(xz+T*.07),dx*.343,dy*.343).x-.5)*(near*strokes))*rim*calm*near;
    highp vec2 down=vec2(0.);vec4 pit=vec4(0.,1.,1.,0.);if(trod.x+trod.y>0.||trIds!=0u)pit=lkTraceDeep(lgP.xz,normalize(lkEye.xyz-lgP),here,down);float in_=step(.0005,pit.x);
    ${WN_FAST?`bool flatN=down.x==0.&&down.y==0.;vec3 n_=flatN?lgN:normalize(vec3(lgN.x+down.x*relief,lgN.y,lgN.z+down.y*relief));`:`vec3 n_=normalize(vec3(lgN.x+down.x*relief,lgN.y,lgN.z+down.y*relief));`}
    float dirt=0.;if(on<.42&&max(cart,bare)>0.)dirt=max(cart,bare*.8)*smoothstep(.42,-.05,on)*smoothstep(.35,.62,height*.5+nC.y*.5+.25)*deep;
    float lit=dot(n_,lgL)-lgL.y+(rise*(1.5+4.*rim)*(1.-in_)+dot(lean*.55+hoof.xy*.30,T))*relief*${WN_FAST?'vLgSnow.w':'length(lgL.xz)'}+.10*pit.w;
    vec3 white=${WN_FAST?'flatN&&steep<=.13?lgSnowLightOf(vLgSky.rgb,lit,rim*(1.-in_),sun_*pit.y,mix(.62,1.,shade.b)*(1.-shut_*.40)*pit.z):lkSnowLight(n_,lit,rim*(1.-in_),sun_*pit.y,mix(.62,1.,shade.b)*(1.-shut_*.40)*pit.z)':'lkSnowLight(n_,lit,rim*(1.-in_),sun_*pit.y,mix(.62,1.,shade.b)*(1.-shut_*.40)*pit.z)'};if(pit.x>0.)white*=mix(vec3(1.),vec3(.64,.82,1.),min(1.,pit.x*14.)*(1.-.40*pit.y));if(dirt>0.)white*=mix(vec3(1.),vec3(.70,.60,.50),dirt*.75);if(sole>0.)white*=mix(vec3(1.),vec3(.70,.69,.67)*(1.-.30*lkTraceShade),min(1.,sole*2.5));
    if(rim>.01){${WN_FAST?'if(!water)lgV=normalize(lkEye.xyz-lgP);':''}float back=max(0.,-dot(lgV,lgL));white+=LK_SNOW*sunny*(rim*back*back*.40*sun_*lgSite.w);}
    if(lgD<3.8&&lgOn.z>0.){${WN_FAST?'if(!water&&rim<=.01)lgV=normalize(lkEye.xyz-lgP);':''}highp vec2 g=xz*180.,id=floor(g),h=lgHash(id);vec2 r=fract(g)-.5;float flash=fract(h.x*17.3+dot(lgV.xz,vec2(h.y*31.,h.x*27.)));white+=sunny*(1.5*sun_*lgOn.z*step(.93,h.y)*smoothstep(.90,.98,flash)*(1.-smoothstep(.12,.46,length(r)))*(1.-smoothstep(2.4,3.8,lgD)));}
    c=mix(c,white,x);stuff=mix(stuff,LK_SNOW*.45,x);
   }
  }
 }
#endif
 if(lgWorm.w>.001)c+=lgWormLight(stuff,length(lgP-lgWorm.xyz),lgWorm.w);
 lgShown=lgShowOf(mix(c,vLgAir.rgb,vLgAir.w));
}`;
/** The table as numbers (r, g, b as linear light, four a dot): the colours of the season as ramp (ground-colours.js), then the section through a wheel track. Only the colours change (season). */
export function tableNumbers(ramp,out=new Float32Array(TABLE.wide*TABLE.high*4)){
 const {wide,LONG}=TABLE,colours=(line,[first,count],k)=>{for(let i=0;i<wide;i++){const x=i/(wide-1)*(count-1),a=Math.min(count-2,Math.floor(x)),t=x-a,o=(line*wide+i)*4;for(let j=0;j<3;j++){const p=ramp[(first+a)*4+j],q=ramp[(first+a+1)*4+j];out[o+j]=Math.pow(p+(q-p)*t,2.2)*k;}out[o+3]=1;}};
 colours(TABLE.turf,ROWS.turf,MEADOW.tone);colours(TABLE.soil,ROWS.soil,1);colours(TABLE.stone,ROWS.stone,1);colours(TABLE.leaf,ROWS.leaf,1+(MEADOW.tone-1)*.3);colours(TABLE.rock,ROWS.rock,1);
 for(let i=0;i<wide;i++){
  const q=i/(wide-1)*LONG,a=(q-.76)/.165,b=(q-1.30)/.24,h=Math.min(1,Math.max(0,(.50-q)/.30)),o=(TABLE.wheel*wide+i)*4;
  out[o]=Math.exp(-a*a);out[o+1]=Math.exp(-b*b)*.60;out[o+2]=Math.exp(-((Math.abs(a)-2)**2)*1.7)*.4;out[o+3]=h*h*(3-2*h)*1.05;
 }
 return out;
}
