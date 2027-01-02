// The words of the meadow's shader (new look, L1). Everything is decided at the root of a blade, in the vertex shader: whether it stands there at all (the same border of the road as on the
// ground), how tall, which colour (the ground's own), whether the sun falls on it. A pixel has nothing left to do.
import {SITE_GLSL,STAND_GLSL} from './ground-glsl.js';
import {KNEE,NECK,PART,WIDE} from './ground-blades.js';
import {fastOn} from '../../fast-switch.js';
const foliageVs=fastOn('foliagevs');
const f=n=>Number.isInteger(n)?n+'.':String(n);
export const TURN_GLSL=`
// one square in eight turns
vec2 lgTurn(vec2 p,float code){vec2 s=vec2(mod(code,2.),step(2.,mod(code,4.)))*2.-1.;p=p*s;return code>=4.?p.yx:p;}
`;
/** which turn a square has (c, r: its number across and down): the same in ground-grass.js turnOf */
export const TURN_OF_GLSL=`float lgTurnOf(ivec2 c){uint h=uint(c.x)*374761393u^uint(c.y)*668265263u;h=(h^(h>>13))*1274126177u;return float((h>>16)&7u);}`;
export const BLADE_GLSL=STAND_GLSL+TURN_GLSL+`
// How much of the full meadow is told apart d metres away (manyAt in ground-blades.js): more than 1 up to lgThin.x, then less and less, each blade standing for more of them and broader for it; from lgThin.y on
// they keep their breadth. Nothing else changes with the distance: neither height nor place nor, taken all together, tone.
float lgMany(float d){float k=lgThin.x/max(min(d,lgThin.y),.1);k*=k;return d>lgThin.y?k*pow(lgThin.y/d,1.5):k;}
// A blade from foot (0) to tip (1), a metre long: an arch. It leaves the ground a little aslant and bends on evenly; l: how much. A folded one breaks at its knee and hangs down from there. x: to its side, y: up
vec2 lgArch(float t,float l,float fold){
 float a=.32*l,b=1.15*l+.12,k=fold>0.?min(t,.44):t;vec2 p=vec2(cos(a)-cos(a+b*k),sin(a+b*k)-sin(a))/b;
 if(t>k){float c=a+b*k+fold;p+=vec2(sin(c),cos(c))*(t-k);}return p;
}
// (in winter every second one)
float lgFold(float seed,float kind){return step(mix(.86,.52,lkSnow.z),fract(seed*13.7))*step(kind,1.5)*1.25;}
// Which tussock steps farther out over the earth than the others: from whole numbers, so that every chip and the processor (ground-grow.js luckOf) have the same one. (Until 2026-12-30 it was the fraction of a large sine: that is another number on every chip.)
float lgLuck(vec2 mid,vec2 own){
 uvec2 a=uvec2(ivec2(floor(mid))+4096),b=uvec2(ivec2(floor(own*512.))+1024);uint h=(a.x*374761393u)^(a.y*668265263u)^(b.x*1103515245u)^(b.y*2654435761u);
 h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h&65535u)/65536.;
}
// i: which blade of the square (lgTile: three rows, and a fourth that ground-pick.js reads), corner: 0,1 foot, 2,3 knee, 4,5 neck, 6 tip, tile: middle of the square and its turn
void lgBlade(int i,int corner,vec3 tile){
 gl_Position=vec4(2.,2.,2.,1.);vCol=vec3(0.);
${foliageVs?` vec4 A=texelFetch(lgTile,ivec2(i,0),0);
 vec2 at=tile.xy+lgTurn(A.xy,tile.z);
 float d=length(vec3(at.x,lkEye.y-1.4,at.y)-lkEye.xyz);
 if(d>lgThin.z)return;
 vec4 C=texelFetch(lgTile,ivec2(i,2),0);
 float many=lgMany(d),rank=C.w,kind=C.z,seed=C.y;
 if(rank>=many)return;
 // --- what lies here
 vec2 tuft=tile.xy+lgTurn(A.zw,tile.z),uv=lgAt(tuft);if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return;
 vec4 plc=texture(lgPlace,uv);if(plc.w<=.12)return;
 float crown=plc.y,damp=plc.z,foot=lgFoot(texture(lgPlace,lgAt(at)).x);if(foot<=.015)return;
 vec4 way=texture(lgWay,uv);
 vec4 nA=lgOn.x>0.?mix(LG_FLAT,texture(lgNoise,lgFar(tuft)),lgOn.x):LG_FLAT,nB=lgOn.x>0.?mix(LG_FLAT,texture(lgNoise,lgMid(tuft)),lgOn.x):LG_FLAT,nC=lgOn.x>0.?mix(LG_FLAT,texture(lgNoise,lgFine(tuft)),lgOn.x):LG_FLAT;`:` vec4 A=texelFetch(lgTile,ivec2(i,0),0),B=texelFetch(lgTile,ivec2(i,1),0),C=texelFetch(lgTile,ivec2(i,2),0);
 vec2 at=tile.xy+lgTurn(A.xy,tile.z),tuft=tile.xy+lgTurn(A.zw,tile.z);
 float d=length(vec3(at.x,lkEye.y-1.4,at.y)-lkEye.xyz),many=lgMany(d),rank=C.w,kind=C.z,seed=C.y;
 if(rank>=many||d>lgThin.z)return;
 // --- what lies here
 vec2 uv=lgAt(tuft);if(max(abs(uv.x-.5),abs(uv.y-.5))>.5)return;
 vec4 way=texture(lgWay,uv),plc=texture(lgPlace,uv);float crown=plc.y,damp=plc.z,foot=lgFoot(texture(lgPlace,lgAt(at)).x);
 vec4 nA=mix(LG_FLAT,texture(lgNoise,lgFar(tuft)),lgOn.x),nB=mix(LG_FLAT,texture(lgNoise,lgMid(tuft)),lgOn.x),nC=mix(LG_FLAT,texture(lgNoise,lgFine(tuft)),lgOn.x);`}
 vec4 br=lgBareness(way,plc.w,crown,damp,nA,nB,nC.y);float worn=br.y,lush=lgLush(nA.x,nB.y,nC.x);
 // the meadow is closed; it opens only under crowns and where the road begins, and there one tussock steps farther out over the earth than the other, a few stand alone a step before the hem, hardly one in the middle of the way. None out of a stone or a trunk
 float luck=lgLuck(tile.xy,A.zw),step_=.56+.62*nC.z+(.55*smoothstep(.62,.74,luck)*smoothstep(-1.25,-.35,br.w)+.6*step(.985,luck)),grow=(1.-smoothstep(step_-.16,step_+.10,br.x))*smoothstep(.015,.06,foot)*mix(.74,1.,smoothstep(.28,.50,nC.x*.55+nB.x*.45))*(1.-.50*crown)*smoothstep(.12,.5,plc.w);
 // in winter a good third of it has rotted away
 float cold=lkSnow.z;grow*=1.-.36*cold;
 // clover keeps to the trodden border (what would be clover farther in is turf there), stalks with seed to where nobody walks
 float clover=kind>2.5?smoothstep(.20,.70,worn):0.;bool stalk=kind>1.5&&kind<2.5;if(stalk)grow*=(1.-smoothstep(.05,.5,worn))*smoothstep(.47,.62,nA.y);
 float place=rank/max(grow,.0001);if(place>=1.||place>=many)return;
${foliageVs?' vec4 B=texelFetch(lgTile,ivec2(i,1),0);\n':''} // --- Nothing grows before one's eyes. Where one is just near enough to tell this blade from the one it was part of, it lies on it with every corner; over the next third of the way it comes out of it to its own place, and only from
 // there it is a blade of its own. A stalk, higher than all others and thin, is there from where it is as broad as a pixel.
 float own=smoothstep(1.,${f(PART)},many/place),a=seed*37.7,fold=lgFold(seed,kind),tint=(fract(seed*5.3)-.5)*.07;int of=int(B.w);vec2 bow=B.xy,look=vec2(cos(a),sin(a));float h=B.z,broad=C.x;
 if(own<1.&&of>=0){
  vec4 p=texelFetch(lgTile,ivec2(of,0),0),q=texelFetch(lgTile,ivec2(of,1),0),s=texelFetch(lgTile,ivec2(of,2),0);
  at=tile.xy+lgTurn(mix(p.xy,A.xy,own),tile.z);foot=lgFoot(texture(lgPlace,lgAt(at)).x);bow=mix(q.xy,bow,own);h=mix(q.z,h,own);broad=mix(s.x,broad,own);a=s.y*37.7;look=mix(vec2(cos(a),sin(a)),look,own);fold=mix(lgFold(s.y,s.z),fold,own);tint=mix((fract(s.y*5.3)-.5)*.07,tint,own);
 }
 float seen=of<0?own:1.;
 // --- how tall: lush in the hollows, low on the crests, trodden down at the road, high round posts and stones where no foot comes
 vec2 mass=lgMass(.47,nA.x,nB.x,nB.y,worn,crown,damp);
 float low=mix(1.,.66,worn*worn)*mix(1.,.72,smoothstep(.30,.80,br.x)),tall=h*mix(.82,1.24,lush)*(1.+.22*damp)*(1.-.20*crown)*(1.+.40*exp(-(foot-.16)*(foot-.16)*22.));
 tall*=kind>2.5?mix(2.3,1.,clover):low;float wide=mix(1.,sqrt(low),.7)*(stalk?1.:max(1.,min(d,lgThin.y)*.90/lgThin.x));
 // --- winter: what is left is dry, bent and low, only the stalks still stand. The snow rises about it (the same drifts as on the ground: lgSnowHigh); what is under it is not drawn
 tall*=1.-cold*(stalk?.10:.40);float white=0.,sink=0.;
 if(lkSnow.x>0.){float lay=lgSnowHigh(lgDrift(nA,nB,nC),lkSnowSky(vec3(at.x,0.,at.y)),foot,0.);white=smoothstep(-.35,.15,lay);sink=lkSnow.y*clamp(lay*1.4+.42,0.,1.15);if(tall<=sink)return;}
 // the very last of them, a hundred metres off and a few pixels high, sink into the ground they have the colour of
 tall*=1.-smoothstep(lgThin.z*.62,lgThin.z,d);
 vec4 stand=lgStand(at);vec3 root=vec3(at.x,stand.x-.020-sink,at.y);
 // --- which way it leans: out of its tuft, all a little down the wind, and with the slow waves of it
 vec2 way_=normalize(lgWind.xy+1e-4);float along=dot(at,way_),side_=dot(at,vec2(-way_.y,way_.x)),strong=length(lgWind.xy);
 float wave=sin(along*.42-lgWind.w*1.9+sin(side_*.21+lgWind.w*.23)*1.4),small=sin(along*2.1-lgWind.w*4.3+seed*6.28)*.5+sin(lgWind.w*6.1+seed*40.)*.22;
 // (the whole place lies the same way: what makes a meadow look combed, not strewn)
 vec2 lay=(nB.zw*2.-1.)*1.5,lean=lgTurn(bow,tile.z)*.62+clamp(lay,-.55,.55)+way_*(.10+strong*(.13*wave+.16*max(wave,0.)*lgWind.z+.045*small));
 lean*=1.+.45*cold*(1.-.8*float(stalk));
 // --- who walks through it presses it aside
 vec2 off=at-lgHero.xz;float gap=length(off),press=(1.-smoothstep(.10,lgHero.w,gap))*step(abs(root.y-lgHero.y),1.2);lean+=off/max(gap,.05)*press*1.25;tall*=1.-.45*press;
 // --- where somebody has trodden it lies, pushed on the way he went, and gets up again within half a minute (L4: trace-glsl.js)
 vec3 trod=lkTraceGrass(at);lean=mix(lean,trod.xy/max(trod.z,.01)*1.55+lean*.25,trod.z);tall*=1.-.38*trod.z;
 // at the border it hangs over the road
 lean-=lgAcross(way.xy)/max(length(lgAcross(way.xy)),.1)*.62*smoothstep(.70,-.05,br.w)*(1.-smoothstep(-.3,-1.1,br.w));
 // nothing before the lens, and nothing high over what lies or is drawn on the ground (warnings, loot, traps: lgClear x, z, radius, how far)
 tall*=smoothstep(.30,1.25,distance(root+vec3(0.,.15,0.),lkEye.xyz));for(int k=0;k<lgClearings;k++){vec4 z=lgClear[k];tall*=mix(1.,min(1.,.085/max(tall,.01)),(1.-smoothstep(z.z,z.z+.45,distance(at,z.xy)))*z.w);}
 // --- its shape. Before a blade is drawn with fewer triangles (lgKnees: where its neck, where its knee goes) it has straightened to just that shape: nothing jumps
 float t=corner<2?0.:corner<4?${f(KNEE)}:corner<6?${f(NECK)}:1.,hand=corner==6?0.:mod(float(corner),2.)*2.-1.;
 float l=min(length(lean),1.5),edge=kind<.5||kind>2.5?lgKnees.x:lgKnees.y,flat_=smoothstep(edge*.62,edge-.6,d),neck=kind<.5||kind>2.5?1.:smoothstep(lgKnees.x*.62,lgKnees.x-.4,d);vec2 dir=lean/max(length(lean),.001);
 vec2 T=lgArch(1.,l,fold),K=mix(lgArch(${f(KNEE)},l,fold),T*${f(KNEE)},flat_),q=corner<2?vec2(0.):corner<4?K:corner<6?mix(lgArch(${f(NECK)},l,fold),mix(K,T,.586),neck):T,g=corner<4?K+vec2(0.,.02):T-K;vec3 p=vec3(dir.x*q.x,q.y,dir.y*q.x),grain=normalize(vec3(dir.x*g.x,g.y,dir.y*g.x));
 float foot_=broad*(stalk?.55:${f(WIDE[0])}),half_=corner<2?mix(foot_,foot_*1.31,flat_):corner<4?mix(broad*(stalk?.50:1.),foot_*.76,flat_):corner<6?mix(broad*(stalk?1.6:${f(WIDE[2])}),mix(broad*(stalk?.50:1.),foot_*.76,flat_)*.414,neck):0.;
 p=root+p*tall;vec3 toEye=lkEye.xyz-p;float D=length(toEye),px=lgThin.w*D;
 // broad side mostly to the eye, a little its own way (it never flips over when one walks round it); never narrower than a pixel and a half
 vec3 own_=vec3(look.x,0.,look.y),face=normalize(cross(grain,toEye));own_*=clamp(dot(own_,face)*2.5,-1.,1.);vec3 across=normalize(face+own_*.55);
 half_=max(half_*wide,px*(corner<4?.80:corner<6?.55:0.))*smoothstep(0.,.40,seen);p+=across*half_*hand;
 // --- colour: broad planes. All blades of a place have the ground's own colour; dark at the foot, light at the tip, one side of a blade in a half-shade. What it stands in - sun, shade of a crown - is its foot's. Farther off light
 // and dark come nearer to each other, but they close about the same middle: a piece of meadow has one tone at sixty metres and at six (LG_TONE, LG_WARM: what the ground there is painted with).
 float calm=smoothstep(4.,46.,d),sun_=lkSunOnGround(root+vec3(0.,.03,0.),-1.);
 vec3 n=normalize(vec3(stand.y+lean.x*.30,1.,stand.z+lean.y*.30));float band=mix(lgBands(dot(normalize(vec3(stand.y,1.,stand.z)),lkToward.xyz)-lkToward.y+.785,.05),lgBands(dot(n,lkToward.xyz)-lkToward.y+.785,.05),.70-.28*calm),turn_=dot(normalize(lean+1e-4),normalize(lkToward.xz));
 float row=mass.x+tint+(stalk?.10:kind>.5?-.12*clover:.03);vec3 base=lgRow5(0,row+mix(.10*t,LG_WARM,calm*.8))*mass.y;if(stalk&&corner>3)base=mix(base,vec3(.70,.61,.38),.62*own);
 vec3 turf=lkLinear(lgRow5(0,mass.x+LG_WARM)*mass.y)*LG_TONE*mix(1.,lgUnder(d,br.x,lush),lgOn.w),earth=lkLinear(lgRow4(5,.42)*.92),under=mix(turf,earth,lgEarth(br.x,0.));
 // the light along a blade: foot, knee, neck, tip. One that has become a straight triangle has the same on the whole
 float dark=mix(.66,.885,calm),light=mix(mix(1.30,1.10,lkSkyA.w),mix(1.135,1.05,lkSkyA.w),calm),knee=mix(1.02,mix(dark,light,${f(KNEE)})+.06,flat_),along_=corner<2?mix(dark-.06,dark+.06,flat_):corner<4?knee:corner<6?mix(light,mix(knee,light,.586),neck):light;
 float shade_=mix(1.05,along_,lgOn.w),two=1.+(.09*hand*sign(turn_+.001)*(1.-calm)+.07*turn_*(1.-.5*calm))*lgOn.y;
 vec3 stuff=mix(under,lkLinear(base)*shade_*two*mix(1.,.72,exp(-foot*3.)*(1.-t)*lgOn.w),seen);stuff=lgNight(stuff*lgRain(1.)*(1.-.17*trod.z));
 // a little snow lies on the back of every blade, more on the one than on the other
 stuff=mix(stuff,LK_SNOW,white*smoothstep(.08,.75,t)*(.18+.56*fract(seed*7.13))*(stalk?.55:1.));
 float roof=1.-.16*crown*lgOn.w;vec3 c=stuff*(lkSun.rgb*band*sun_*mix(1.,roof,.62)+lkSky(vec3(n.x*.5,1.,n.z*.5))*roof);
 // the white ground throws light up at it
 c+=stuff*(white*.30*(1.-.6*t))*(lkSun.rgb*sun_*.7+lkSky(vec3(0.,1.,0.)));
 // --- the sun behind it shines through the upper half
 c+=stuff*lkSun.rgb*lgThrough(normalize(toEye),t)*sun_*seen;
 if(lgWorm.w>.001)c+=lgWormLight(stuff,length(p-lgWorm.xyz),lgWorm.w);
 vCol=lkShow(lkAir(c,p));gl_Position=viewProjection*vec4(p,1.);
}
`;
/** for the software picture (look-lab/L1/soft): the same text as a function */
export const GRASS_SOFT=BLADE_GLSL;
export {SITE_GLSL};
