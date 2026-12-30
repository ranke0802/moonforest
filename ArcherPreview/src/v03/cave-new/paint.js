// The paint of the cave's stone, as one piece of shader for whatever is made of it: the rock (walls, roof, cliffs: view.js, a program of its own) and the floor one walks on (view.js, inside the floor's
// material, so that shadows fall on it). Both call caveStonePaint with the same numbers, so there is no line where one ends and the other begins.
// Wet limestone and slate in beds that run through the whole cave: the beds, joints and chips are one painted picture (files/cave-rock.webp, scripts/look/paint_cave_rock.py) laid on from three sides
// in two sizes, so there are blocks of metres, of a hand and cracks of a finger. It is dark; light is only where a source throws it (light.js, worked out for every point with the way it comes from: a face
// that looks at a crystal is lit, its neighbour is not). Where water ran down it is darker and glints. Moss sits in the cracks and thins out. On the floor lie gravel, old leaves by the mouth, puddles.
//  light  rgb: root of the linear light, a: how open (dark in clefts)      kind  x wet, y green, z floor, w gravel      tint  rgb the zone's stone, a: old leaves
//  lay    xyz where the light comes from, as long as it is one-sided (0: from everywhere), w 1 stone that ran: no joints, .5 made by people, .2 a step        shade 1 lit .. 0 in somebody's shadow
import {STONES} from './light.js';
import {placeAt} from './fields.js';
export const TONES=Object.freeze({
 // one line a zone, in the order of ZONES (skin.js): mouth, roots, mana, mine and laboratory, her room, lake, sanctuary, dawn, wood of the roots
 stone:Object.freeze([[.056,.050,.041],[.054,.046,.035],[.042,.046,.047],[.049,.043,.045],[.062,.049,.036],[.043,.046,.049],[.051,.051,.057],[.064,.053,.045],[.040,.028,.018]]),
 air:Object.freeze([.0030,.0046,.0092]),moss:Object.freeze([.0080,.0125,.0060]),mossTip:Object.freeze([.0215,.0300,.0120]),mossDry:Object.freeze([.0330,.0320,.0110]),ochre:Object.freeze([.0370,.0262,.0105]),lamp:Object.freeze([.185,.140,.092]),leaf:Object.freeze([.068,.040,.019]),
});
/** A leaf where it stands and at its tip (litter.js). */
export const ROOTED=Object.freeze([.0095,.0150,.0070]),TIPS=Object.freeze([.0400,.0560,.0200]);
/** The colour of the stone lies in the skin (skin.js tint), blended from TONES.stone, this many times as bright. */
export const TINT_SCALE=8;
/** Crystals a puddle can show (light.js STONES, the largest first). */
export const MIRRORED=8;
const v3=c=>`vec3(${c.map(v=>v.toFixed(4)).join(',')})`,v4=c=>`vec4(${c.map(v=>v.toFixed(3)).join(',')})`;
const shown=[...STONES].sort((a,b)=>b[3]-a[3]).slice(0,MIRRORED),many=rows=>`vec4[${MIRRORED}](${rows.map(v4).join(',')})`;
export const STONE_PAINT_GLSL=`
uniform highp sampler2DArray caveStoneArt;uniform sampler2D caveRockArt;
// where the great crystals stand: foot and height; colour and how wide
const vec4 caveGems[${MIRRORED}]=${many(shown.map(([x,z,,size])=>[x,placeAt(x,z).height,z,2.02*size]))};
const vec4 caveGemTone[${MIRRORED}]=${many(shown.map(([,,,size,,violet])=>[...(violet?[.42,.16,.85]:[.05,.52,.72]),.42*size]))};
vec4 caveLay(vec2 uv,float k){return caveArt>.5?texture(caveStoneArt,vec3(uv,k)):vec4(.55,0.,.5,.5);}
vec4 caveTile(vec2 uv){return caveArt>.5?texture(caveRockArt,uv):vec4(.56,1.,.5,.5);}
float caveHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float caveSoft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(caveHash(i),caveHash(i+vec2(1.,0.)),f.x),mix(caveHash(i+vec2(0.,1.)),caveHash(i+vec2(1.,1.)),f.x),f.y);}
vec3 caveStonePaint(vec3 p,vec3 normal,vec4 light,vec4 kind,vec4 tint,vec4 lay,vec3 eye,vec4 lamp,float shade){
 vec3 way=lay.xyz;float made=step(.3,lay.w)*step(lay.w,.7),flow=step(.7,lay.w);vec3 n=normalize(normal),to=eye-p;float far=length(to);to/=far;
 // an edge of the rock is an edge: where the face itself and the smoothed slant part, the face is right
 vec3 g=cross(dFdx(p),dFdy(p));g*=dot(g,n)<0.?-1.:1.;g/=max(length(g),1e-9);n=normalize(mix(n,g,smoothstep(.012,.09,1.-dot(g,n))*.82*(1.-kind.z)*(1.-flow)));
 vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;
 float patchy=caveSoft(p.xz*.21+p.y*.17),dip=p.y+p.x*.12-p.z*.075+caveSoft(p.xz*.045)*2.4;// the beds lie a little aslant, the same on every side of a corner
 // --- blocks of metres (12 m a tile) and of a hand (3.1 m a tile)
 vec4 near=vec4(0.),great=vec4(0.);vec3 tilt=vec3(0.);
 if(w.x>.03){vec4 a=caveTile(vec2(p.z,dip)*.323+vec2(.37,.0)),b=caveTile(vec2(p.z,dip)*.0823+vec2(.11,.43));near+=a*w.x;great+=b*w.x;vec2 q=(a.ba-.5)*1.5+(b.ba-.5)*1.9;tilt+=vec3(0.,q.y,q.x)*w.x;}
 if(w.z>.03){vec4 a=caveTile(vec2(p.x,dip)*.323+vec2(.71,.0)),b=caveTile(vec2(p.x,dip)*.0823+vec2(.62,.43));near+=a*w.z;great+=b*w.z;vec2 q=(a.ba-.5)*1.5+(b.ba-.5)*1.9;tilt+=vec3(q.x,q.y,0.)*w.z;}
 if(w.y>.03){vec4 a=caveTile(mat2(.80,.60,-.60,.80)*p.xz*.281),b=caveTile(mat2(.34,-.94,.94,.34)*p.xz*.0875+.2);near+=a*w.y;great+=b*w.y;vec2 q=mat2(.80,-.60,.60,.80)*(a.ba-.5)*1.5+mat2(.34,.94,-.94,.34)*(b.ba-.5)*1.4;tilt+=vec3(q.x,0.,q.y)*w.y;}
 float all=1./max(w.x*step(.03,w.x)+w.y*step(.03,w.y)+w.z*step(.03,w.z),.01);near*=all;great*=all;tilt*=all;
float tone=near.r*.52+great.r*.48,strong=mix(1.25,.46,kind.z);
 // where the beds are broken there are joints of every size; between lie long stretches of one mass, worn by water
 float broken=smoothstep(.50,.66,caveSoft(p.xz*.115+p.y*.10+9.)*.70+patchy*.30),fine_=mix(.94,.34,broken),open=mix(1.,smoothstep(.06,.62,near.g),1.-fine_)*mix(1.,smoothstep(.06,.55,great.g),mix(.26,.92,broken));
 open=mix(open,mix(1.,smoothstep(.10,.60,great.g),.55),kind.z);strong*=mix(.72,1.,max(broken,kind.z));
 // the beds themselves: seams that run through the whole hall at one slope, some a hair, some a hand; the lip under each is paler
 float seam=0.,slate=.22,streak=0.;
 if(kind.z<.95){
 float level=dip*.54+caveSoft(vec2(dip*.37,3.7))*1.7,k0=floor(level),f0=fract(level),heavy=caveHash(vec2(k0,5.)),ragged=(caveSoft(vec2(p.x+p.z,p.x-p.z)*1.7+k0*3.)-.5)*.055+(near.r-.5)*.05,off=f0-.5+ragged;seam=(1.-smoothstep(.004+.020*heavy*heavy,.014+.050*heavy*heavy,abs(off)))*(.35+.65*heavy)*smoothstep(.26,.56,caveSoft(vec2((p.x+p.z)*.23+k0*7.1,(p.x-p.z)*.23)))*(1.-smoothstep(.45,.85,abs(n.y)))*(1.-kind.z);
 open*=1.-.86*seam;tone+=(smoothstep(.02,.05,-off)-smoothstep(.05,.20,-off))*.10*heavy*(1.-smoothstep(.45,.85,abs(n.y)))*(1.-kind.z);tilt.y+=(smoothstep(-.10,-.01,off)-smoothstep(.01,.10,off))*.55*heavy*(1.-abs(n.y))*(1.-kind.z);
 slate=smoothstep(.42,.58,caveSoft(vec2(dip*.52,p.x*.02+7.)));
 float run=caveSoft(vec2((p.x+p.z)*.85+caveSoft(vec2(p.y*.6,p.x+p.z))*.35,p.y*.075+(p.x-p.z)*.05));streak=smoothstep(.56,.70,run)*(1.-smoothstep(.35,.75,abs(n.y)))*(1.+.4*step(.7,lay.w));
 }
 // stone that ran down: no beds, no joints; thin flutes from above to below, a ring where each coat ended
 if(flow>.01){float a=(p.x+p.z)*3.4,b=(p.x-p.z)*3.4,r=caveSoft(vec2(a,p.y*.42))+caveSoft(vec2(b+7.,p.y*.35)),r2=caveSoft(vec2(a+.35,p.y*.42))+caveSoft(vec2(b+7.35,p.y*.35)),coat=caveSoft(vec2(p.y*2.6+caveSoft(p.xz*2.)*1.4,3.));vec3 side=normalize(vec3(n.z,0.,-n.x)+1e-4);seam*=1.-flow;tilt=mix(tilt,side*(r2-r)*1.1+vec3(0.,(coat-.5)*.42,0.),flow*.62);open=mix(open,.80+.20*smoothstep(.55,1.15,r),flow*.66);tone=mix(tone,.50+.13*r*.5+.12*(coat-.5),flow*.55);}
 if(made>.5){tilt=vec3(0.);open=1.;tone=.565+(caveSoft(p.xz*23.+p.y*31.)-.5)*.10;}
 vec3 m=normalize(n-tilt*strong);
 // --- its colour: paler beds of limestone, darker of slate; here warmer, there colder; stains that ran down
 vec3 stone=made>.5?tint.rgb*2.*(.20+1.42*tone):tint.rgb*mix(vec3(1.20,1.14,1.02),vec3(.70,.75,.82),slate*(1.-.5*kind.z)*(1.-flow))*mix(vec3(1.07,1.,.92),vec3(.92,1.,1.09),patchy)*(.20+1.42*tone);
 // --- the floor: gravel along the walls and in hollows, old leaves the wind has carried in at the mouth
 float loose=0.;
 if(w.y>.4&&(kind.w>.02||kind.z>.5)){vec4 r=caveLay(p.xz*.62,3.),r2=caveLay(p.zx*.21+.3,3.);float on=smoothstep(.0,.10,max(kind.w*1.25-.62+(patchy-.5)*.7,(1.-smoothstep(.12,.74,great.g))*1.15*kind.z-.62)+(r.r-.5)*.55);loose=on;stone=mix(stone,tint.rgb*vec3(1.10,1.04,.94)*(.16+1.55*mix(r.r,r2.r,.35)),on);m=normalize(mix(m,n-vec3(r.b-.5,0.,r.a-.5)*1.5,on));open=mix(open,.45+.75*r.r,on*.8);}
 if(tint.a>.02&&w.y>.4){vec4 r=caveLay(mat2(.8,.6,-.6,.8)*p.xz*.52,2.);float on=smoothstep(.0,.05,tint.a*1.3-.95+(caveSoft(p.xz*.9)-.5)*.9+(r.r-.5)*.9);stone=mix(stone,${v3(TONES.leaf)}*(.25+1.35*r.r)*mix(vec3(1.),vec3(.62,.70,.80),caveSoft(p.xz*2.3)),on*.92);m=normalize(mix(m,n-vec3(r.b-.5,0.,r.a-.5)*1.3,on));open=mix(open,.5+.6*r.r,on*.7);loose=max(loose,on);}
 // --- water: what has run down the wall, what drips on the floor, and puddles where it stands
 float damp=clamp(kind.x*(.55+.6*caveSoft(p.xz*.5+p.y*.8))+streak*(.30+.55*kind.x)+(1.-open)*.25*kind.x,0.,1.),pool=0.;
 if(kind.z>.5&&kind.x>.03){float low=caveSoft(p.xz*.33+2.7)*.66+caveSoft(p.xz*1.05)*.22+(1.-near.g)*.10;float fall=low-(.80-.25*kind.x)-loose*.10;fall-=step(abs(lay.w-.2),.1);pool=smoothstep(.0,.030,fall);damp=max(damp,smoothstep(-.13,.0,fall)*.9);}
 stone*=1.-.50*damp;
 // --- moss: in the cracks and on what lies level, thinner and thinner outward, in tufts of a finger
 if(kind.y>.02){float tuft=caveLay(p.xz*.95+p.y*.31,0.).r,seat=smoothstep(.25,.80,n.y),joint=1.-near.g*mix(1.,great.g,.7),grow=kind.y*(.34*seat+.46*smoothstep(.50,.80,patchy)*seat+.80*joint*(.35+.65*seat))-(.52+(tuft-.5)*1.05+(caveSoft(p.xz*2.1+p.y)-.5)*.46)-pool*.7-loose*.10;
  float on=smoothstep(.0,.20,grow);float sort=caveSoft(p.xz*.62+31.),dry=smoothstep(.52,.70,sort);vec3 green=mix(${v3(TONES.moss)},mix(${v3(TONES.mossTip)},${v3(TONES.mossDry)},dry),clamp(tuft*1.4-.30+grow*.5,0.,1.));stone=mix(stone,mix(green,${v3(TONES.ochre)}*(.5+tuft),smoothstep(.64,.76,caveSoft(p.xz*1.7+5.)*.6+sort*.4)*.65),on*(.45+.50*smoothstep(.04,.34,grow)));m=normalize(mix(m,n+vec3(tuft-.5,.2,.5-tuft)*.5,on*.6));damp*=1.-.6*on;}
 // --- the light: as strong as it was worked out for the plain face, more or less as this face turns to where it comes from; in washes, as all in the land is drawn
 vec3 L=light.rgb*light.rgb*mix(.42,1.,shade);float one=length(way),flat_=max(0.,dot(n,way)),bent=max(0.,dot(m,way));L*=clamp((.26*(1.-.55*one)+bent)/(.26*(1.-.55*one)+flat_),.22,2.1);
 vec3 hers=lamp.xyz-p;float close=length(hers);hers/=max(close,.01);float fill=lamp.w*(1.-smoothstep(.6,7.5,close))*(.22+.78*max(0.,dot(m,hers)));L+=${v3(TONES.lamp)}*fill*mix(.6,1.,shade);
 float s=max(max(L.r,L.g),max(L.b,1e-4)),q=sqrt(s)+(tone-.5)*.05+(patchy-.5)*.05,wash=.10+.15*smoothstep(.17,.25,q)+.24*smoothstep(.36,.47,q)+.34*smoothstep(.62,.74,q)+.50*smoothstep(.92,1.08,q);wash=mix(wash*wash*1.20+wash*.16,s,.45);
 vec3 lit=L/s*wash*7.2,col=stone*lit;
 // dark in every joint and cleft
 col*=mix(.17,1.,smoothstep(.10,.90,open))*mix(.42,1.,smoothstep(.34,.86,light.a));
 // --- wet stone shows its source as a sharp glint in the film that runs over it
 vec3 film=normalize(mix(n,m,.55)),h=normalize(way/max(one,.05)+to);float glint=pow(max(0.,dot(film,h)),mix(14.,60.,damp))*damp*one;col+=lit*glint*.085+${v3(TONES.air)}*damp*2.5*pow(1.-max(dot(film,to),0.),4.);
 if(pool>.01){vec3 r=reflect(-to,normalize(vec3((caveSoft(p.xz*3.1)-.5)*.055+tilt.x*.02,1.,(caveSoft(p.zx*3.1+4.)-.5)*.055+tilt.z*.02)));float f=.05+.95*pow(1.-max(to.y,0.),4.);vec3 seen=${v3(TONES.air)}*1.6+lit*pow(max(0.,dot(r,way/max(one,.05))),24.)*.06*one;
  for(int k=0;k<${MIRRORED};k++){vec4 e=caveGems[k];vec2 d=e.xz-p.xz;float rr=dot(r.xz,r.xz),t=dot(d,r.xz)/max(rr,1e-4);if(t<=0.||t>40.)continue;float up=(p.y+r.y*t-e.y)/e.w,off=length(p.xz+r.xz*t-e.xz);seen+=caveGemTone[k].rgb*(1.-smoothstep(.15,1.15,off/(caveGemTone[k].a*max(.05,1.05-up*.85))))*smoothstep(-.12,.05,up)*(1.-smoothstep(.45,1.1,up))*.80;}
  col=mix(col*(1.-.35*pool),mix(col*.42,seen,clamp(f+.16,0.,1.)),pool*.94);}
 // --- a thin run of water: over the lip of the sanctuary, down the right side of the moonlight stair and across the shore into the lake
 if(p.z<4.4&&p.z>-16.4&&abs(p.x-34.5)<1.7&&n.y+n.z>.3){
  float mid=34.5+.30*sin(p.z*.8)+.20*sin(p.z*2.1+1.),wide=.30+.30*caveSoft(vec2(p.z*.8,4.)),off=abs(p.x-mid)/wide+(caveSoft(p.xz*4.3)-.5)*.7,rill=smoothstep(1.2,.72,off)*smoothstep(-16.2,-14.4,p.z)*smoothstep(4.4,3.2,p.z);
  if(rill>.01){float falls=smoothstep(.45,.85,n.z);
   float down=caveSoft(vec2(p.x*19.,p.y*3.4+caveTime*2.7))*.6+caveSoft(vec2(p.x*37.+4.,p.y*6.+caveTime*4.1))*.45,on=caveSoft(vec2(p.x*7.+sin(p.z*5.)*.3,p.z*2.6-caveTime*1.5))*.6+caveSoft(vec2(p.x*17.+3.,p.z*6.5-caveTime*2.3))*.45;
   float white=mix(smoothstep(.60,.86,on)*.55,.25+.95*smoothstep(.44,.80,down),falls);vec3 back=reflect(-to,normalize(vec3((on-.5)*.35,1.,(caveSoft(p.zx*6.+caveTime*.8)-.5)*.30)));
   vec3 sheet=col*.40+lit*(.010+.085*white)+vec3(.020,.026,.036)*(.35+white)+lit*pow(max(0.,dot(back,way/max(one,.05))),18.)*.10*one+${v3(TONES.air)}*2.2*pow(1.-max(to.y,0.),3.);col=mix(col,sheet,rill);}}
 float haze=1.-exp(-max(0.,far-7.)*.0105);col=mix(col,${v3(TONES.air)}*(1.+1.5*L/s*min(1.,s*2.)),haze*.74);
 col*=1.9;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);return pow(clamp(col,0.,1.),vec3(.4545));
}`;
